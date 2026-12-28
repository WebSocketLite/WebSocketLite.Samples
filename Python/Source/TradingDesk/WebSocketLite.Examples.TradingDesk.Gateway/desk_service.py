# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""The apps' trading API."""
import re
from datetime import datetime, timedelta, timezone

from auth import authorize, vouch
from websocketlite.examples.tradingdesk.shared.contracts import DeskBase
from websocketlite.examples.tradingdesk.shared.infrastructure import TOKEN_KEY, UnauthorizedAccessException, issue
from websocketlite.examples.tradingdesk.shared.models import Order, OrderAck, Side, SignInResult

_NAME = re.compile(r"[A-Za-z0-9_-]{1,20}")
"""1 to 20 letters, digits, '-' or '_'."""


class DeskService(DeskBase):
    """SignIn and PlaceOrder arrive encrypted and end here.

    The gateway stamps the account from the signed-in channel and puts the order on the durable queue over its plain link to the orders
    node. Reports is the account's execution report stream, read from the journal on the orders node and passed on.
    """

    backend = None
    """Channels to the back end."""
    floor = None
    """Notices to a trader's tabs."""

    async def sign_in_async(self, user, password):
        """Checks the password with the db node (the accounts database) and issues a token.

        An app whose endpoint name is the account becomes the gateway's child agent "gateway/<account>": other apps reach it peer to
        peer through the gateway.
        """
        name = user.strip()
        if not _NAME.fullmatch(name) or not 0 < len(password) <= 200:
            raise UnauthorizedAccessException("Wrong account or password.")
        accounts = None
        try:
            accounts = await self.backend.accounts.get()
            login = await accounts.verify_async(name, password)
        except Exception:
            await self.backend.accounts.reset(accounts)
            raise ConnectionError("The accounts database is not reachable; try again in a moment.") from None
        if not login.ok:
            raise UnauthorizedAccessException(login.message)
        call_sign = vouch(self.channel, login.account)
        print(f"signed in: {login.account}" + (f" as {call_sign}" if call_sign else ""))
        return SignInResult(login.account, issue(TOKEN_KEY, login.account, 8 * 3600), call_sign, login.display_name, login.previous_login_utc)

    async def place_order_async(self, order):
        """Publishes the order to the durable queue and answers when it is stored (on disk) on the orders node."""
        user = authorize(self.channel)
        if order.quantity <= 0 or not order.symbol or order.side not in (Side.BUY, Side.SELL):
            raise ValueError("An order needs a symbol, a side and a positive quantity.")
        queue = None
        try:
            queue = await self.backend.orders.get()
            # Confirmed once the orders node has it on disk. An order no worker takes within 10 minutes expires and is reported Rejected
            # (the queue dead-letters it as expired).
            await queue.publish(Order(user, order.cl_ord_id, order.symbol, order.side, order.quantity, datetime.now(timezone.utc)), ttl=timedelta(minutes=10))
        except Exception:
            await self.backend.orders.reset(queue)
            raise
        side = Side(order.side).name.title()
        print(f"queued: {user} {order.cl_ord_id} {side} {order.quantity} {order.symbol}")
        self.floor.tell(user, f"Order {order.cl_ord_id} ({side} {order.quantity:,} {order.symbol}) is queued.")
        return OrderAck(order.cl_ord_id, datetime.now(timezone.utc))

    async def reports_async(self, after_seq):
        """The signed-in account's reports after a number, then live: the journal's stream, passed on item by item."""
        user = authorize(self.channel)
        journal = await self.backend.executions.get()
        try:
            async with journal.replay_async(user, after_seq) as replay:
                async for report in replay:
                    yield report
        except Exception:
            # When the orders node went away, so did its stream: the app opens it again from its last number.
            await self.backend.executions.reset(journal)
            raise
