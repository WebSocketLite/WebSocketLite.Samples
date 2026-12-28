// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.shared.infrastructure;

import io.github.websocketlite.RpcMeshOptions;
import io.github.websocketlite.RpcServer;
import java.net.InetSocketAddress;
import java.net.URI;
import java.util.Base64;
import java.util.List;
import websocketlite.examples.tradingdesk.shared.contracts.DeskProxy;

/**
 * The whole desk in one file: every process takes its endpoint from here. The values are those of TradingDesk.json of the .NET
 * sample, so a node of either can take the place of the other's.
 */
public final class DeskConfig {
    /** Where the hub listens, which links all agents. */
    public static final int HUB = 9300;
    /** Where the orders node listens: the durable queues and the execution journal. */
    public static final int ORDERS = 9301;
    /** Where the market data node listens. */
    public static final int MARKET_DATA = 9302;
    /** Where the database node listens. */
    public static final int DB = 9303;
    /** Where the gateway serves the page. */
    public static final int PAGE = 7443;
    /** Where the gateway takes the links of the apps (wss). */
    public static final int APPS = 7444;
    /** What to open in the browser. */
    public static final String GATEWAY_URL = "https://localhost:" + PAGE;

    /** Signs the traders' tokens. A sample: generate your own for anything real. */
    public static final byte[] TOKEN_KEY = Base64.getDecoder().decode("n+jeXzmfkq6rdEKibsqKNR2VMgqfLE73cM2/bty1M88=");
    /** The database of the db node, below the folder it runs in. */
    public static final String DATABASE = "data/tradingdesk.db";
    /** The queues and the journal of the orders node. */
    public static final String STORAGE = "storage";
    /** Added by the db node on its first start. */
    public static final List<Trader> TRADERS = List.of(new Trader("alice", "Alice Martin", "alice-demo"),
        new Trader("bob", "Bob Chen", "bob-demo"), new Trader("carol", "Carol Diaz", "carol-demo"));

    /**
     * A trader of the desk.
     *
     * @param account what to sign in with
     * @param name the name shown
     * @param password the password
     */
    public record Trader(String account, String name, String password) {
    }

    /** Never made. */
    private DeskConfig() {
    }

    /** The address of a node. */
    public static URI uri(int port) {
        return URI.create("ws://localhost:" + port + "/ws");
    }

    /** Where a node listens: at this machine alone. */
    public static InetSocketAddress at(int port) {
        return new InetSocketAddress("localhost", port);
    }

    /**
     * The agent of a node. backend: every agent. market: what browser apps may reach through the gateway (market data, the apps).
     * All of them link to the hub; which networks an agent is in decides who finds it.
     */
    public static RpcMeshOptions agent(String callSign, String role, boolean isInMarket) {
        var mesh = new RpcMeshOptions(callSign).roles(role).openNetwork("backend").seeds(uri(HUB));
        return isInMarket ? mesh.openNetwork("market") : mesh;
    }

    /**
     * The settings behind the gateway: plain links (no TLS, no link encryption, no compression: the defaults) on a trusted
     * network. Methods with RequireEncryption are encrypted on them anyway. Unix sockets off, so the hops are WebSockets on one
     * machine too. zstd for the methods that require compression: browsers have no Brotli. The contracts are named for the nodes that pass channels on without hosting a service themselves.
     */
    public static RpcServer.Options options(RpcMeshOptions mesh) {
        return new RpcServer.Options().mesh(mesh).unixSocket(false).requiredCompression("zstd").contracts(DeskProxy.CONTRACTS);
    }
}
