// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.orders;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.channels.FileChannel;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.locks.Condition;
import java.util.concurrent.locks.ReentrantLock;
import websocketlite.examples.tradingdesk.shared.models.ExecutionReport;

/**
 * The execution journal: one file, each report with its length before it, on disk before its number is given out. The reports of
 * each account are numbered from 1 on without a gap, which is what lets an app go on exactly behind the last one it has.
 */
final class ExecutionJournal {
    /**
     * A report in the journal.
     *
     * @param seq its number
     * @param isNew whether it was added now
     */
    record Entry(long seq, boolean isNew) {
    }

    /** The reports of one account. */
    static final class AccountBook {
        /** Guards the reports. */
        private final ReentrantLock lock = new ReentrantLock();
        /** There is another one. */
        private final Condition added = lock.newCondition();
        /** The reports: number n is at n - 1. */
        private final List<ExecutionReport> items = new ArrayList<>();
        /** Order and leg to the report's number; only the journal's writer uses it. */
        private final Map<String, Long> numbers = new HashMap<>();

        /** The report at an index; waits for it. */
        ExecutionReport await(int index) throws InterruptedException {
            lock.lockInterruptibly();
            try {
                while (index >= items.size()) {
                    added.await();
                }
                return items.get(index);
            } finally {
                lock.unlock();
            }
        }

        /** Adds the next report. */
        private void add(ExecutionReport report) {
            numbers.put(report.clOrdId() + "-" + report.leg(), report.seq());
            lock.lock();
            try {
                items.add(report);
                added.signalAll();
            } finally {
                lock.unlock();
            }
        }
    }

    /** One report is written at a time. */
    private final ReentrantLock lock = new ReentrantLock();
    /** The books by account. */
    private final Map<String, AccountBook> books = new HashMap<>();
    /** The file. */
    private final Path path;
    /** The file, at its end. */
    private final FileChannel file;
    /** How many reports it has. */
    private volatile long total;

    /** Opens the journal of a folder and reads what is there. */
    ExecutionJournal(Path folder) throws IOException {
        Files.createDirectories(folder);
        path = folder.resolve("executions.journal");
        file = FileChannel.open(path, StandardOpenOption.CREATE, StandardOpenOption.READ, StandardOpenOption.WRITE);
        // A torn tail: the last write never finished, so that report was never acknowledged to anyone.
        file.truncate(load(Files.readAllBytes(path)));
        file.position(file.size());
    }

    /** The file. */
    Path path() {
        return path;
    }

    /** How many reports it has. */
    long total() {
        return total;
    }

    /** The reports of an account. */
    AccountBook book(String account) {
        lock.lock();
        try {
            return books.computeIfAbsent(account, name -> new AccountBook());
        } finally {
            lock.unlock();
        }
    }

    /** Stores a report under the next number of its account; one of the same order and leg is there once. */
    Entry append(ExecutionReport report) {
        lock.lock();
        try {
            AccountBook book = books.computeIfAbsent(report.account(), name -> new AccountBook());
            Long known = book.numbers.get(report.clOrdId() + "-" + report.leg());
            if (known != null) {
                return new Entry(known, false);
            }
            ExecutionReport numbered = numbered(report, book.numbers.size() + 1);
            byte[] body = ExecutionReport.CODEC.encode(numbered, "LitePack");
            ByteBuffer record = ByteBuffer.allocate(4 + body.length).order(ByteOrder.LITTLE_ENDIAN).putInt(body.length).put(body).flip();
            while (record.hasRemaining()) {
                file.write(record);
            }
            // On disk before anyone sees the number. One flush per report keeps the example plain; a busy journal would commit a
            // group of reports per flush, as the queues do.
            file.force(false);
            book.add(numbered);
            total++;
            return new Entry(numbered.seq(), true);
        } catch (IOException error) {
            throw new UncheckedIOException(error);
        } finally {
            lock.unlock();
        }
    }

    /** The report with its number. */
    private static ExecutionReport numbered(ExecutionReport report, long seq) {
        return new ExecutionReport(seq, report.account(), report.clOrdId(), report.leg(), report.type(), report.symbol(), report.side(), report.quantity(),
            report.lastQty(), report.lastPx(), report.cumQty(), report.executedBy(), report.text(), report.transactTimeUtc());
    }

    /** Reads the file; gives where its whole records end. */
    private long load(byte[] data) {
        ByteBuffer records = ByteBuffer.wrap(data).order(ByteOrder.LITTLE_ENDIAN);
        while (records.remaining() >= 4) {
            int start = records.position();
            int length = records.getInt();
            if (length <= 0 || length > records.remaining()) {
                return start;
            }
            ExecutionReport report;
            try {
                report = ExecutionReport.CODEC.decode(Arrays.copyOfRange(data, start + 4, start + 4 + length), "LitePack");
            } catch (RuntimeException damaged) {
                return start;
            }
            books.computeIfAbsent(report.account(), name -> new AccountBook()).add(report);
            total++;
            records.position(start + 4 + length);
        }
        return records.position();
    }
}
