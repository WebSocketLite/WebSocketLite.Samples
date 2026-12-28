// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.db;

import java.sql.PreparedStatement;
import websocketlite.examples.tradingdesk.shared.models.ExecType;
import websocketlite.examples.tradingdesk.shared.models.ExecutionReport;
import websocketlite.examples.tradingdesk.shared.models.Side;

/** The executions as rows, for reports and queries; the journal of the orders node is what the traders' reports come from. */
final class TradeStore {
    /** The file. */
    private final Database database;

    /** The table, made when it is missing. */
    TradeStore(Database database) {
        this.database = database;
        database.execute("""
            CREATE TABLE IF NOT EXISTS executions (
                exec_id     TEXT    NOT NULL PRIMARY KEY,
                seq         INTEGER NOT NULL,
                account     TEXT    NOT NULL COLLATE NOCASE,
                cl_ord_id   INTEGER NOT NULL,
                leg         INTEGER NOT NULL,
                type        TEXT    NOT NULL,
                symbol      TEXT    NOT NULL,
                side        TEXT    NOT NULL,
                quantity    INTEGER NOT NULL,
                last_qty    INTEGER NOT NULL,
                last_px     TEXT    NOT NULL,
                cum_qty     INTEGER NOT NULL,
                executed_by TEXT    NOT NULL,
                transact_ms INTEGER NOT NULL,
                stored_ms   INTEGER NOT NULL
            )""");
        database.execute("CREATE INDEX IF NOT EXISTS executions_account ON executions (account, seq)");
    }

    /** How many executions there are. */
    long count() {
        return database.count("executions");
    }

    /** Stores an execution; false when it is there already. */
    boolean save(ExecutionReport report) {
        return database.with(db -> {
            try (PreparedStatement insert = db.prepareStatement("""
                INSERT OR IGNORE INTO executions (exec_id, seq, account, cl_ord_id, leg, type, symbol, side, quantity, last_qty,
                    last_px, cum_qty, executed_by, transact_ms, stored_ms)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""")) {
                insert.setString(1, report.clOrdId() + "-" + report.leg());
                insert.setLong(2, report.seq());
                insert.setString(3, report.account());
                insert.setLong(4, report.clOrdId());
                insert.setInt(5, report.leg());
                insert.setString(6, report.type() == ExecType.FILL ? "Fill" : report.type() == ExecType.PARTIAL_FILL ? "PartialFill" : "Rejected");
                insert.setString(7, report.symbol());
                insert.setString(8, report.side() == Side.BUY ? "Buy" : "Sell");
                insert.setLong(9, report.quantity());
                insert.setLong(10, report.lastQty());
                // Decimal as text: exact, and readable in any SQLite browser.
                insert.setString(11, report.lastPx().toPlainString());
                insert.setLong(12, report.cumQty());
                insert.setString(13, report.executedBy());
                insert.setLong(14, report.transactTimeUtc().toEpochMilli());
                insert.setLong(15, System.currentTimeMillis());
                return insert.executeUpdate() == 1;
            }
        });
    }
}
