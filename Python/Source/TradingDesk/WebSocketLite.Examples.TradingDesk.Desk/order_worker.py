# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""Takes orders from the queue on the orders node, two at a time, and executes them."""
import asyncio
from datetime import datetime, timezone

from websocketlite.examples.tradingdesk.shared.contracts import ExecutionsProxy, MarketDataProxy, TradeStoreProxy
from websocketlite.examples.tradingdesk.shared.infrastructure import MAX_ORDER_QUANTITY
from websocketlite.examples.tradingdesk.shared.models import ExecType, ExecutionReport, Order, Side


class OrderWorker:
    """An order is acknowledged once all its legs are journaled and stored.

    When this process dies in between, the queue gives the order to another desk, and the journal and the table recognize the legs
    that are done.
    """

    def __init__(self, mesh, legs, work):
        self._mesh = mesh
        self._legs = legs
        """How many fills an order gets."""
        self._work = work
        """How many seconds an order takes."""
        self._market = None
        """Firm quotes, opened on first use."""
        self._gone = asyncio.Event()
        """The orders node went away."""
        self._orders = set()
        """The orders under way."""
        mesh.on_left(lambda call_sign: self._gone.set() if call_sign == "orders" else None)

    async def run(self):
        """Works until the process ends; when a node goes away, again from the start once it is back."""
        me = self._mesh.call_sign
        while True:
            try:
                await self._mesh.wait_for_agent("orders")
                await self._mesh.wait_for_agent("db")
                self._gone.clear()
                await self._take()
                print(f"{me}: the orders node is gone.")
            except Exception as error:
                print(f"{me}: {error}. Retrying in 2 s.")
            await asyncio.sleep(2)

    async def _take(self):
        """Takes orders until the orders node is gone."""
        # By call sign: over a direct link to the node (dialed when it is no neighbour yet), else through the mesh.
        executions = await self._mesh.proxy(ExecutionsProxy, "orders")
        database = await self._mesh.proxy(TradeStoreProxy, "db")
        queue = await self._mesh.durable_queue("orders", "orders", Order.CODEC)
        try:
            async with queue.consume(2) as orders:
                print(f"{self._mesh.call_sign}: taking orders (2 at a time).")

                async def take():
                    async for delivery in orders:
                        order = asyncio.create_task(self._execute(delivery, executions, database))
                        self._orders.add(order)
                        order.add_done_callback(self._orders.discard)

                taking = asyncio.create_task(take())
                gone = asyncio.create_task(self._gone.wait())
                try:
                    await asyncio.wait((taking, gone), return_when=asyncio.FIRST_COMPLETED)
                    if taking.done():
                        taking.result()
                finally:
                    taking.cancel()
                    gone.cancel()
        finally:
            for each in (queue, database, executions):
                await each.close()

    async def _execute(self, delivery, executions, database):
        """Executes an order and settles it: when it fails, the queue delivers it again after its retry delay, three times at most."""
        try:
            await self._fill(delivery, executions, database)
            delivery.ack()
        except Exception as error:
            print(f"{self._mesh.call_sign}: {delivery.value.cl_ord_id} failed: {error}")
            delivery.nack()

    async def _fill(self, delivery, executions, database):
        """Fills an order leg by leg."""
        order, me = delivery.value, self._mesh.call_sign
        again = f" (attempt {delivery.attempt}, redelivered)" if delivery.is_redelivered else ""
        side = Side(order.side).name.title()
        if order.quantity > MAX_ORDER_QUANTITY:
            raise ValueError(f"{side} {order.quantity} {order.symbol} is over the risk limit of {MAX_ORDER_QUANTITY}{again}")
        await asyncio.sleep(self._work)
        count = self._legs if order.quantity >= self._legs else 1
        done = 0
        for leg in range(1, count + 1):
            quantity = order.quantity - done if leg == count else order.quantity // count
            price = await self._price(order)
            done += quantity
            kind = ExecType.FILL if done == order.quantity else ExecType.PARTIAL_FILL
            details = (order.account, order.cl_ord_id, leg, kind, order.symbol, order.side, order.quantity, quantity, price, done, me, None,
                       datetime.now(timezone.utc))
            # Journaled on disk when this returns; a retry of the same leg gets the same number back.
            seq = await executions.record_async(ExecutionReport(0, *details))
            # Stored with the journal's number; a retry finds the row there and adds nothing.
            await database.save_async(ExecutionReport(seq, *details))
            print(f"{me}: {order.account} #{seq} {order.cl_ord_id}-{leg} {side} {quantity} {order.symbol} @ {price}{again}")

    async def _price(self, order):
        """A firm price from the market data node."""
        if self._market is None:
            # Kept as a task, so that two orders at once open one channel.
            self._market = asyncio.create_task(self._mesh.proxy(MarketDataProxy, "marketdata"))
        market = self._market
        try:
            quote = await (await asyncio.shield(market)).quote_async(order.symbol, order.side, order.quantity)
        except Exception:
            # The next use opens it again.
            if self._market is market:
                self._market = None
            raise
        return quote.ask if order.side == Side.BUY else quote.bid
