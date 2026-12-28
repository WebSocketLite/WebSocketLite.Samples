# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""The orders node.

It has the durable queue "orders" between the gateway and the dealing desks, its dead letters, and the execution journal that the
traders' reports are read from. Both are on disk before anyone is told, so nothing is lost when it restarts.
"""
import asyncio
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path

from execution_journal import ExecutionJournal
from execution_service import ExecutionService
from floor_feed import FloorCalls, FloorFeed
from websocketlite import RpcDeadLetterReason, RpcDurableQueueOptions, RpcServer
from websocketlite.examples.tradingdesk.shared import infrastructure as desk
from websocketlite.examples.tradingdesk.shared.models import ExecType, ExecutionReport, Order, Side


async def main(stop):
    """Runs until Ctrl+C."""
    storage = Path(desk.STORAGE).resolve()
    journal = ExecutionJournal(storage)
    server = RpcServer("orders", [ExecutionService, FloorCalls], storage=storage, **desk.options(desk.agent("orders", "orders", False)))
    floor = FloorFeed(server)
    ExecutionService.journal, ExecutionService.floor = journal, floor
    server.queues.declare("orders", RpcDurableQueueOptions(max_attempts=3, retry_delay=timedelta(seconds=1), dead_letter="orders.dead"))
    server.queues.declare("orders.dead")
    desk.watch(server.mesh)
    await server.start("localhost", desk.ORDERS)
    async with server:
        print(f"orders on port {desk.ORDERS}: queues orders, orders.dead, journal {journal.path} ({journal.total} reports).")
        tasks = [asyncio.create_task(_reject(server, journal, floor)), asyncio.create_task(_report(server, journal))]
        await stop.wait()
        for task in tasks:
            task.cancel()


async def _reject(server, journal, floor):
    """Orders that expired or that no worker took become Rejected reports."""
    dead = await server.queues.open("orders.dead", Order.CODEC)
    async with dead.consume(16) as letters:
        async for letter in letters:
            order = letter.value
            why = ("expired in the queue before a worker took it" if letter.dead_letter_reason == RpcDeadLetterReason.EXPIRED
                   else f"refused by the execution workers on every attempt (risk limit {desk.MAX_ORDER_QUANTITY:,})")
            seq, is_new = await journal.append(ExecutionReport(0, order.account, order.cl_ord_id, 0, ExecType.REJECTED, order.symbol, order.side, order.quantity, 0,
                                                               Decimal(0), 0, "orders", why, datetime.now(timezone.utc)))
            if is_new:
                print(f"journal: {order.account} #{seq} Rejected {order.cl_ord_id}: {why}")
                floor.tell(order.account, f"Order {order.cl_ord_id} ({Side(order.side).name.title()} {order.quantity:,} {order.symbol}) rejected: {why}.")
            letter.ack()


async def _report(server, journal):
    """Prints the queue's counters when they change."""
    last = None
    while True:
        info = server.queues.info("orders")
        line = (f"orders: ready {info.ready}, unacked {info.unacked}, delayed {info.delayed}, consumers {info.consumers}, published {info.published}, "
                f"acked {info.acked}, dead-lettered {info.dead_lettered} | journal {journal.total}")
        if line != last:
            print(line)
            last = line
        await asyncio.sleep(1)


if __name__ == "__main__":
    desk.run(main)
