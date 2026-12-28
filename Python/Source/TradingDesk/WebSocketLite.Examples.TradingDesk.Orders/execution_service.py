# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""IExecutions over the journal."""
from websocketlite.examples.tradingdesk.shared.contracts import ExecutionsBase
from websocketlite.examples.tradingdesk.shared.models import ExecType, Side

_TYPES = {ExecType.PARTIAL_FILL: "PartialFill", ExecType.FILL: "Fill", ExecType.REJECTED: "Rejected"}
"""The names of the types of a report."""


class ExecutionService(ExecutionsBase):
    """Every channel has its own instance, and all of them the same journal."""

    journal = None
    """The journal."""
    floor = None
    """The tape."""

    async def record_async(self, report):
        """Stores a report and gives its number; the same leg again gets the number it has."""
        seq, is_new = await self.journal.append(report)
        name = f"{report.cl_ord_id}-{report.leg}"
        if is_new:
            print(f"journal: {report.account} #{seq} {_TYPES.get(report.type)} {name} {Side(report.side).name.title()} {report.last_qty} {report.symbol} "
                  f"@ {report.last_px} by {report.executed_by}")
            self.floor.tape(report)
        else:
            print(f"journal: {report.account} {name} again from {report.executed_by}: already #{seq}")
        return seq

    async def replay_async(self, account, after_seq):
        """An account's reports after a number, then live, without a gap."""
        book = self.journal.book(account)
        at = max(0, after_seq)
        while True:
            seen = book.added.count
            while at < len(book.items):
                yield book.items[at]
                at += 1
            await book.added.wait(seen)
