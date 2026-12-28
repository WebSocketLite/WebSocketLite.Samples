// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.marketdata;

import io.github.websocketlite.RpcServer;
import websocketlite.examples.tradingdesk.shared.infrastructure.DeskConfig;
import websocketlite.examples.tradingdesk.shared.infrastructure.Node;

/** The market data node: instruments, firm quotes and live prices, for the desks and (through the gateway) for the apps. */
public final class Program {
    /** Never made. */
    private Program() {
    }

    /** Runs until Ctrl+C. */
    public static void main(String[] args) throws Exception {
        var book = new MarketBook();
        var server = new RpcServer("marketdata", DeskConfig.options(DeskConfig.agent("marketdata", "marketdata", true)),
            () -> new MarketDataService(book, "marketdata"));
        Node.watch(server.mesh());
        server.start(DeskConfig.at(DeskConfig.MARKET_DATA));
        System.out.println("market data on port " + DeskConfig.MARKET_DATA + ". Ctrl+C to stop.");
        Thread.ofVirtual().start(book::run);
        Node.run(args, server);
    }
}
