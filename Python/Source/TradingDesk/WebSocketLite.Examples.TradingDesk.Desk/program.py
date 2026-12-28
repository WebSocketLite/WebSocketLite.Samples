# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""The dealing desks.

Started without arguments it starts desk1, desk2 and desk3 as processes of their own. Each is an agent that listens nowhere, takes
orders from the durable queue and fills them in as many legs as its number says.
"""
import asyncio

from order_worker import OrderWorker
from websocketlite import RpcServer
from websocketlite.examples.tradingdesk.shared import infrastructure as desk

_DESKS = 3
"""How many desks there are."""


async def main(stop):
    """Runs until Ctrl+C."""
    number = desk.argument("--desk")
    if number is None:
        desks = [desk.child(__file__, "--desk", str(number)) for number in range(1, _DESKS + 1)]
        print(f"started {_DESKS} dealing desks (processes {', '.join(str(process.pid) for process in desks)}). Ctrl+C stops them.")
        # When the launcher goes, this process goes, and its desks follow.
        await stop.wait()
        return
    call_sign = f"desk{number}"
    async with RpcServer(call_sign, **desk.options(desk.agent(call_sign, "execution", False))) as server:
        # It does not listen, so nothing dials the seeds on its own.
        server.mesh.dial()
        print(f"{call_sign} started: fills in {number} leg(s).")
        working = asyncio.create_task(OrderWorker(server.mesh, int(number), 0.2 + 0.2 * int(number)).run())
        await stop.wait()
        working.cancel()


if __name__ == "__main__":
    desk.run(main)
