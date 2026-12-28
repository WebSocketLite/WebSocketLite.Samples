// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.gettingstarted.server;

import io.github.websocketlite.RpcServer;
import java.net.InetSocketAddress;
import websocketlite.examples.SampleCertificate;

/** Hosts IDemoService on wss://localhost:8080. */
public final class Program {
    /** Never made. */
    private Program() {
    }

    /** Runs until Enter. */
    public static void main(String[] args) throws Exception {
        // wss, with the certificate of the samples. No Unix sockets, so that a client on this machine stays on wss too. Uploads up
        // to 100 MB.
        var options = new RpcServer.Options().ssl(SampleCertificate.context()).unixSocket(false).maxMessageSize(100 * 1024 * 1024);
        try (var server = new RpcServer("server", options, DemoService::new)) {
            server.start(new InetSocketAddress("localhost", 8080));
            System.out.println("Listening on wss://localhost:8080. Press Enter to stop.");
            System.in.read();
        }
    }
}
