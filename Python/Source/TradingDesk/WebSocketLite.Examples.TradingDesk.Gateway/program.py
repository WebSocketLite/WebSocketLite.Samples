# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""The gateway: serves the page, takes the links of the apps and passes on what is not for itself.

Orders go to the durable queue, reports come from the journal, and prices reach the apps by a route through the mesh
("@marketdata") that nothing here reads.
"""
import page
from backend import Backend
from desk_service import DeskService
from floor import Floor, FloorService
from websocketlite import RpcServer
from websocketlite.examples.tradingdesk.shared import infrastructure as desk


async def main(stop):
    """Runs until Ctrl+C."""
    # client_networks: the apps, which are no agents, may open channels to the members of "market". Direct links off: the gateway has
    # links to the hub, the orders node and the db node, and dials nobody else.
    mesh = desk.agent("gateway", "gateway", True, client_networks=["market"], direct_links=False,
                      seeds=[desk.uri(desk.HUB), desk.uri(desk.ORDERS), desk.uri(desk.DB)])
    # The links of the apps are encrypted by WebSocketLite itself, so the page needs no certificate. Anything real is served over
    # HTTPS and wss instead: the ssl of start.
    server = RpcServer("gateway", [DeskService, FloorService], encryption="auto", **desk.options(mesh))
    floor = Floor(server)
    FloorService.floor = DeskService.floor = floor
    DeskService.backend = Backend(server.mesh)
    desk.watch(server.mesh)
    await server.start("localhost", desk.APPS)
    async with server:
        page.start(desk.PAGE, desk.APPS)
        print(f"gateway on {desk.GATEWAY_URL}: open it in up to three browser windows and sign in with different names (alice / alice-demo).")
        await stop.wait()


if __name__ == "__main__":
    desk.run(main)
