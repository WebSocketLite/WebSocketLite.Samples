# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""The SQLite file."""
import sqlite3
import threading
from pathlib import Path


class Database:
    """One connection that its users take in turns, as SQLite writes one at a time anyway."""

    def __init__(self, file):
        self.path = Path(file).resolve()
        self.path.parent.mkdir(parents=True, exist_ok=True)
        # Each statement is a transaction of its own.
        self._connection = sqlite3.connect(self.path, isolation_level=None, check_same_thread=False)
        self._lock = threading.Lock()
        self.execute("PRAGMA journal_mode = WAL")

    def execute(self, sql, *values):
        """Runs a statement; returns how many rows it changed."""
        with self._lock:
            return self._connection.execute(sql, values).rowcount

    def row(self, sql, *values):
        """The first row, or None."""
        with self._lock:
            return self._connection.execute(sql, values).fetchone()

    def count(self, table):
        """The rows of a table."""
        return self.row(f"SELECT COUNT(*) FROM {table}")[0]
