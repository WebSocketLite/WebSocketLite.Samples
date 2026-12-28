# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""The executions as rows, for reports and queries: ITradeStore over a table.

The journal of the orders node is what the traders' reports come from.
"""
import asyncio
import time

from websocketlite.examples.tradingdesk.shared.contracts import TradeStoreBase
from websocketlite.examples.tradingdesk.shared.models import ExecType, Side

_TYPES = {ExecType.PARTIAL_FILL: "PartialFill", ExecType.FILL: "Fill", ExecType.REJECTED: "Rejected"}
"""The names of the types of a report."""


class TradeStore:
    """The table."""

    def __init__(self, database):
        self._database = database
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
            )""")
        database.execute("CREATE INDEX IF NOT EXISTS executions_account ON executions (account, seq)")

    def save(self, report):
        """Stores an execution; False when it is there already."""
        # The price as text: exact, and readable in any SQLite browser.
        return self._database.execute(
            """INSERT OR IGNORE INTO executions (exec_id, seq, account, cl_ord_id, leg, type, symbol, side, quantity, last_qty, last_px, cum_qty,
                   executed_by, transact_ms, stored_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            f"{report.cl_ord_id}-{report.leg}", report.seq, report.account, report.cl_ord_id, report.leg, _TYPES[report.type], report.symbol,
            Side(report.side).name.title(), report.quantity, report.last_qty, format(report.last_px, "f"), report.cum_qty, report.executed_by,
            int(report.transact_time_utc.timestamp() * 1000), time.time_ns() // 1_000_000) == 1


class TradeStoreService(TradeStoreBase):
    """Every channel has its own instance, and all of them the same store."""

    store = None
    """The executions."""

    async def save_async(self, report):
        """Stores an execution; False when it is there already."""
        added = await asyncio.to_thread(self.store.save, report)
        name = f"{report.cl_ord_id}-{report.leg}"
        if added:
            print(f"execution: {report.account} #{report.seq} {name} {Side(report.side).name.title()} {report.last_qty} {report.symbol} @ {report.last_px} "
                  f"by {report.executed_by}")
        else:
            print(f"execution: {name} again from {report.executed_by}: stored already")
        return added
