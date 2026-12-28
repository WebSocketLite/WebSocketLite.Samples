# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""The hub: an agent without services. Every other node dials it, and finds the others through it."""
from websocketlite import RpcServer
from websocketlite.examples.tradingdesk.shared import infrastructure as desk


async def main(stop):
    """Runs until Ctrl+C."""
    server = RpcServer("hub", **desk.options(desk.agent("hub", "hub", True)))
    desk.watch(server.mesh)
    await server.start("localhost", desk.HUB)
    async with server:
        print(f"hub on port {desk.HUB}. Ctrl+C to stop.")
        await stop.wait()


if __name__ == "__main__":
    desk.run(main)
