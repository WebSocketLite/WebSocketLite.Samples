// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.hub;

import io.github.websocketlite.RpcServer;
import websocketlite.examples.tradingdesk.shared.infrastructure.DeskConfig;
import websocketlite.examples.tradingdesk.shared.infrastructure.Node;

/** The hub: an agent without services. Every other node dials it, and finds the others through it. */
public final class Program {
    /** Never made. */
    private Program() {
    }

    /** Runs until Ctrl+C. */
    public static void main(String[] args) throws Exception {
        var server = new RpcServer("hub", DeskConfig.options(DeskConfig.agent("hub", "hub", true)));
        Node.watch(server.mesh());
        server.start(DeskConfig.at(DeskConfig.HUB));
        System.out.println("hub on port " + DeskConfig.HUB + ". Ctrl+C to stop.");
        Node.run(args, server);
    }
}
