// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.orders;

import java.util.concurrent.CancellationException;
import java.util.concurrent.CompletableFuture;
import java.util.stream.Stream;
import websocketlite.examples.tradingdesk.shared.contracts.ExecutionsBase;
import websocketlite.examples.tradingdesk.shared.models.ExecType;
import websocketlite.examples.tradingdesk.shared.models.ExecutionReport;
import websocketlite.examples.tradingdesk.shared.models.Side;

/** IExecutions over the journal. */
final class ExecutionService extends ExecutionsBase {
    /** The names of the types of a report. */
    private static final String[] TYPES = {"", "PartialFill", "Fill", "Rejected"};

    /** The journal. */
    private final ExecutionJournal journal;
    /** The tape. */
    private final FloorFeed floor;

    /** The service of one channel. */
    ExecutionService(ExecutionJournal journal, FloorFeed floor) {
        this.journal = journal;
        this.floor = floor;
    }

    /** Stores a report and gives its number; the same leg again gets the number it has. */
    @Override
    protected CompletableFuture<Long> recordAsync(ExecutionReport report) {
        ExecutionJournal.Entry entry = journal.append(report);
        String id = report.clOrdId() + "-" + report.leg();
        if (entry.isNew()) {
            System.out.println("journal: " + report.account() + " #" + entry.seq() + " " + TYPES[report.type() <= ExecType.REJECTED ? report.type() : 0] + " " + id + " "
                + (report.side() == Side.BUY ? "Buy " : "Sell ") + report.lastQty() + " " + report.symbol() + " @ " + report.lastPx() + " by " + report.executedBy());
            floor.tape(report);
        } else {
            System.out.println("journal: " + report.account() + " " + id + " again from " + report.executedBy() + ": already #" + entry.seq());
        }
        return CompletableFuture.completedFuture(entry.seq());
    }

    /** An account's reports after a number, then live, without a gap. */
    @Override
    protected Stream<ExecutionReport> replayAsync(String account, long afterSeq) {
        ExecutionJournal.AccountBook book = journal.book(account);
        var next = new int[] {(int) Math.max(0, afterSeq)};
        return Stream.generate(() -> {
            try {
                return book.await(next[0]++);
            } catch (InterruptedException cancelled) {
                throw new CancellationException();
            }
        });
    }
}
