# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""The gateway: serves the page, takes the links of the apps and passes on what is not for itself.

Orders go to the durable queue, reports come from the journal, and prices reach the apps by a route through the mesh
("@marketdata") that nothing here reads.
"""
import page
import sample_certificate
from backend import Backend
from desk_service import DeskService
from floor import Floor, FloorService
from websocketlite import RpcServer
from websocketlite.examples.tradingdesk.shared import infrastructure as desk


async def main(stop):
    """Runs until Ctrl+C."""
    # client_networks: the apps, which are no agents, may open channels to the members of "market". Direct links off: the gateway has
    # links to the hub, the orders node and the db node, and dials nobody else. Nothing advertised: nobody dials it but the apps.
    mesh = desk.agent("gateway", "gateway", True, client_networks=["market"], direct_links=False, advertise=[],
                      seeds=[desk.uri(desk.HUB), desk.uri(desk.ORDERS), desk.uri(desk.DB)])
    # The page over HTTPS and the links of the apps over wss, with the certificate of the samples. TLS covers the links, so
    # WebSocketLite skips its own link encryption there (RequireEncryption methods are encrypted on top).
    tls = sample_certificate.server_context()
    server = RpcServer("gateway", [DeskService, FloorService], encryption="auto", **desk.options(mesh))
    floor = Floor(server)
    FloorService.floor = DeskService.floor = floor
    DeskService.backend = Backend(server.mesh)
    desk.watch(server.mesh)
    await server.start("localhost", desk.APPS, ssl=tls)
    async with server:
        page.start(desk.PAGE, desk.APPS, sample_certificate.server_context())
        print(f"gateway on {desk.GATEWAY_URL}: open it in up to three browser windows and sign in with different names (alice / alice-demo).")
        await stop.wait()


if __name__ == "__main__":
    desk.run(main)
