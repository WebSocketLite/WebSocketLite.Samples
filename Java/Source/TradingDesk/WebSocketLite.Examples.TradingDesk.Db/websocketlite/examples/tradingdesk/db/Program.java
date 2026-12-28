// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.db;

import io.github.websocketlite.RpcServer;
import websocketlite.examples.tradingdesk.shared.infrastructure.DeskConfig;
import websocketlite.examples.tradingdesk.shared.infrastructure.Node;

/** The database node: the trader accounts and the executions, in SQLite. */
public final class Program {
    /** Never made. */
    private Program() {
    }

    /** Runs until Ctrl+C. */
    public static void main(String[] args) throws Exception {
        var database = new Database(DeskConfig.DATABASE);
        var accounts = new AccountStore(database);
        var trades = new TradeStore(database);
        int added = 0;
        for (DeskConfig.Trader trader : DeskConfig.TRADERS) {
            if (accounts.seed(trader.account(), trader.name(), trader.password())) {
                added++;
            }
        }
        var server = new RpcServer("db", DeskConfig.options(DeskConfig.agent("db", "db", false)),
            () -> new AccountsService(accounts), () -> new TradeStoreService(trades));
        Node.watch(server.mesh());
        server.start(DeskConfig.at(DeskConfig.DB));
        System.out.println("db on port " + DeskConfig.DB + ": " + database.path() + ", " + accounts.count() + " traders (" + added + " added now), "
            + trades.count() + " executions. Ctrl+C to stop.");
        Node.run(args, server);
    }
}
