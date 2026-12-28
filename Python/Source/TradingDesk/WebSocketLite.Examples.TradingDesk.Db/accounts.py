# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""The trader accounts: IAccounts over a table."""
import asyncio
import hashlib
import hmac
import os
import time
from datetime import datetime, timezone

from websocketlite.examples.tradingdesk.shared.contracts import AccountsBase
from websocketlite.examples.tradingdesk.shared.models import LoginResult

_ITERATIONS = 100_000
"""PBKDF2 rounds for new accounts."""
_HASH_BYTES = 32
"""Bytes of a salt and of a hash."""
_MAX_FAILURES = 5
"""Wrong passwords in a row until the account is locked."""
_LOCK_FOR = 60_000
"""How long it is locked, in milliseconds."""
_REFUSED = LoginResult(False, "", "", None, "Wrong account or password.")
"""The same answer for an unknown account and a wrong password."""
_LOCKED = LoginResult(False, "", "", None, "Too many wrong passwords: the account is locked for a minute.")
"""The answer while an account is locked."""


def _hash(password, salt, iterations):
    """PBKDF2 with SHA-256."""
    return hashlib.pbkdf2_hmac("sha256", password.encode(), salt, iterations, _HASH_BYTES)


class AccountStore:
    """Salted PBKDF2 hashes, never passwords.

    Five wrong passwords lock an account for a minute, and an unknown account takes as long to refuse as a wrong password.
    """

    def __init__(self, database):
        self._database = database
        database.execute("""
            CREATE TABLE IF NOT EXISTS traders (
                account      TEXT    NOT NULL PRIMARY KEY COLLATE NOCASE,
                display_name TEXT    NOT NULL,
                salt         BLOB    NOT NULL,
                hash         BLOB    NOT NULL,
                iterations   INTEGER NOT NULL,
                last_login   INTEGER NULL,
                failures     INTEGER NOT NULL DEFAULT 0,
                locked_until INTEGER NOT NULL DEFAULT 0
            )""")

    def seed(self, account, display_name, password):
        """Adds an account unless it is there; whether it was added."""
        salt = os.urandom(_HASH_BYTES)
        return self._database.execute("INSERT OR IGNORE INTO traders (account, display_name, salt, hash, iterations) VALUES (?, ?, ?, ?, ?)",
                                      account, display_name, salt, _hash(password, salt, _ITERATIONS), _ITERATIONS) == 1

    def verify(self, account, password):
        """Checks a password. Takes a while, so it is called on another thread."""
        now = time.time_ns() // 1_000_000
        row = self._database.row(
            "SELECT account, display_name, salt, hash, iterations, last_login, failures, locked_until FROM traders WHERE account = ?", account)
        if row is None:
            _hash(password, bytes(_HASH_BYTES), _ITERATIONS)
            return _REFUSED
        account, display_name, salt, stored, iterations, last_login, failures, locked_until = row
        if locked_until > now:
            return _LOCKED
        if hmac.compare_digest(_hash(password, salt, iterations), stored):
            self._database.execute("UPDATE traders SET last_login = ?, failures = 0, locked_until = 0 WHERE account = ?", now, account)
            return LoginResult(True, account, display_name, last_login and datetime.fromtimestamp(last_login / 1000, timezone.utc), "")
        if failures + 1 >= _MAX_FAILURES:
            self._database.execute("UPDATE traders SET failures = 0, locked_until = ? WHERE account = ?", now + _LOCK_FOR, account)
            return _LOCKED
        self._database.execute("UPDATE traders SET failures = failures + 1 WHERE account = ?", account)
        return _REFUSED


class AccountsService(AccountsBase):
    """Every channel has its own instance, and all of them the same store."""

    store = None
    """The accounts."""

    async def verify_async(self, account, password):
        """Checks a password."""
        account = account.strip()
        result = await asyncio.to_thread(self.store.verify, account, password)
        print(f"login: {result.account}" if result.ok else f"login refused: {account} ({result.message})")
        return result
