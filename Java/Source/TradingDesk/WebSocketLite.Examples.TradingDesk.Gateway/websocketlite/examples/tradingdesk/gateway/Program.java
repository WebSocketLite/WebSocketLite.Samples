// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.gateway;

import io.github.websocketlite.RpcServer;
import websocketlite.examples.tradingdesk.shared.infrastructure.DeskConfig;
import websocketlite.examples.tradingdesk.shared.infrastructure.Node;

/**
 * The gateway: serves the page, takes the links of the apps and passes on what is not for itself. Orders go to the durable queue,
 * reports come from the journal, and prices reach the apps by a route through the mesh ("@marketdata") that nothing here reads.
 */
public final class Program {
    /** Never made. */
    private Program() {
    }

    /** Runs until Ctrl+C. */
    public static void main(String[] args) throws Exception {
        // clientNetworks: the apps, which are no agents, may open channels to the members of "market". Direct links off: the gateway
        // has links to the hub, the orders node and the db node, and dials nobody else.
        var mesh = DeskConfig.agent("gateway", "gateway", true).clientNetworks("market").directLinks(false)
            .seeds(DeskConfig.uri(DeskConfig.HUB), DeskConfig.uri(DeskConfig.ORDERS), DeskConfig.uri(DeskConfig.DB));
        var floor = new Floor(DeskConfig.TOKEN_KEY);
        var backend = new Backend();
        // The links of the apps are encrypted by WebSocketLite itself, so the page needs no certificate. Anything real is served
        // over HTTPS and wss instead: Options.ssl.
        var server = new RpcServer("gateway", DeskConfig.options(mesh).encryption("auto"), () -> new DeskService(DeskConfig.TOKEN_KEY, backend, floor),
            () -> new FloorService(floor));
        backend.open(server.mesh());
        floor.open(server);
        Node.watch(server.mesh());
        server.start(DeskConfig.at(DeskConfig.APPS));
        Page.start(DeskConfig.PAGE, DeskConfig.APPS);
        System.out.println("gateway on " + DeskConfig.GATEWAY_URL + ": open it in up to three browser windows and sign in with different names (alice / alice-demo).");
        Node.run(args, server);
    }
}
