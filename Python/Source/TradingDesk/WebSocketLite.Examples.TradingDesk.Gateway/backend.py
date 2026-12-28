# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""The gateway's channels to the back end, opened by call sign on first use and shared by every app."""
import asyncio

from websocketlite.examples.tradingdesk.shared.contracts import AccountsProxy, ExecutionsProxy
from websocketlite.examples.tradingdesk.shared.models import Order


class Shared:
    """A channel that is opened on first use."""

    def __init__(self, open):
        self._open = open
        self._lock = asyncio.Lock()
        self._current = None

    async def get(self):
        """The open one."""
        if self._current is None:
            async with self._lock:
                if self._current is None:
                    self._current = await self._open()
        return self._current

    async def reset(self, failed):
        """Drops it after a failure: the next use opens it again."""
        if self._current is failed and failed is not None:
            self._current = None
            try:
                await failed.close()
            except Exception:
                # It is of no use any more.
                pass


class Backend:
    """They survive reconnects, and a failure drops them so the next use opens them again."""

    def __init__(self, mesh):
        self.orders = Shared(lambda: mesh.durable_queue("orders", "orders", Order.CODEC))
        """The durable queue "orders" on the orders node."""
        self.executions = Shared(lambda: mesh.proxy(ExecutionsProxy, "orders"))
        """The execution journal on the orders node."""
        self.accounts = Shared(lambda: mesh.proxy(AccountsProxy, "db"))
        """The trader accounts on the db node."""
