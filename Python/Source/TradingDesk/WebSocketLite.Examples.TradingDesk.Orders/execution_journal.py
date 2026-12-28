# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""The execution journal: one file, each report with its length before it, on disk before its number is given out."""
import asyncio
import dataclasses
import os
import struct

from websocketlite.examples.tradingdesk.shared.infrastructure import Pulse
from websocketlite.examples.tradingdesk.shared.models import ExecutionReport


class AccountBook:
    """The reports of one account: number n is at n - 1."""

    def __init__(self):
        self.items = []
        """The reports."""
        self.added = Pulse()
        """There is another one."""
        self.numbers = {}
        """Order and leg to the report's number."""

    def add(self, report):
        """Adds the next report."""
        self.numbers[report.cl_ord_id, report.leg] = report.seq
        self.items.append(report)
        self.added.fire()


class ExecutionJournal:
    """The reports of each account are numbered from 1 on without a gap, so an app can go on exactly behind the last one it has."""

    def __init__(self, folder):
        folder.mkdir(parents=True, exist_ok=True)
        self.path = folder / "executions.journal"
        self.total = 0
        """How many reports it has."""
        self._books = {}
        self._lock = asyncio.Lock()
        end = self._load(self.path.read_bytes()) if self.path.exists() else 0
        self._file = open(self.path, "ab", buffering=0)
        # A torn tail: the last write never finished, so that report was never acknowledged to anyone.
        self._file.truncate(end)

    def book(self, account):
        """The reports of an account."""
        book = self._books.get(account)
        if book is None:
            book = self._books[account] = AccountBook()
        return book

    async def append(self, report):
        """Stores a report under the next number of its account; one of the same order and leg is there once. Returns (number, whether it is new)."""
        async with self._lock:
            book = self.book(report.account)
            known = book.numbers.get((report.cl_ord_id, report.leg))
            if known is not None:
                return known, False
            report = dataclasses.replace(report, seq=len(book.items) + 1)
            body = ExecutionReport.CODEC.encode(report, "LitePack")
            # On disk before anyone sees the number, on another thread meanwhile. One flush per report keeps the example plain; a busy
            # journal would commit a group of reports per flush, as the queues do.
            await asyncio.to_thread(self._write, struct.pack("<i", len(body)) + body)
            book.add(report)
            self.total += 1
            return report.seq, True

    def _write(self, data):
        """Writes a record and waits for the disk."""
        self._file.write(data)
        os.fsync(self._file.fileno())

    def _load(self, data):
        """Reads the file; gives where its whole records end."""
        at = 0
        while len(data) - at >= 4:
            length = struct.unpack_from("<i", data, at)[0]
            if not 0 < length <= len(data) - at - 4:
                break
            try:
                report = ExecutionReport.CODEC.decode(data[at + 4:at + 4 + length], "LitePack")
            except (ValueError, IndexError, struct.error):
                break
            self.book(report.account).add(report)
            self.total += 1
            at += 4 + length
        return at
