// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.db;

import java.util.concurrent.CompletableFuture;
import websocketlite.examples.tradingdesk.shared.contracts.TradeStoreBase;
import websocketlite.examples.tradingdesk.shared.models.ExecutionReport;
import websocketlite.examples.tradingdesk.shared.models.Side;

/** ITradeStore over the table. */
final class TradeStoreService extends TradeStoreBase {
    /** The executions. */
    private final TradeStore store;

    /** The service of one channel. */
    TradeStoreService(TradeStore store) {
        this.store = store;
    }

    /** Stores an execution; false when it is there already. */
    @Override
    protected CompletableFuture<Boolean> saveAsync(ExecutionReport report) {
        boolean added = store.save(report);
        String id = report.clOrdId() + "-" + report.leg();
        System.out.println(added
            ? "execution: " + report.account() + " #" + report.seq() + " " + id + " " + (report.side() == Side.BUY ? "Buy " : "Sell ") + report.lastQty() + " "
                + report.symbol() + " @ " + report.lastPx() + " by " + report.executedBy()
            : "execution: " + id + " again from " + report.executedBy() + ": stored already");
        return CompletableFuture.completedFuture(added);
    }
}
