// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.desk;

import io.github.websocketlite.RpcServer;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import websocketlite.examples.tradingdesk.shared.infrastructure.DeskConfig;
import websocketlite.examples.tradingdesk.shared.infrastructure.Node;

/**
 * The dealing desks: started without arguments it starts desk1, desk2 and desk3 as processes of their own. Each is an agent that
 * listens nowhere, takes orders from the durable queue and fills them in as many legs as its number says.
 */
public final class Program {
    /** How many desks there are. */
    private static final int DESKS = 3;

    /** Never made. */
    private Program() {
    }

    /** Runs until Ctrl+C. */
    public static void main(String[] args) throws Exception {
        String number = Node.argument(args, "--desk");
        if (number == null) {
            startDesks(args);
            return;
        }
        int desk = Integer.parseInt(number);
        String callSign = "desk" + desk;
        var server = new RpcServer(callSign, DeskConfig.options(DeskConfig.agent(callSign, "execution", false)));
        // It does not listen, so nothing dials the seeds on its own.
        server.mesh().dial();
        System.out.println(callSign + " started: fills in " + desk + " leg(s).");
        var worker = new OrderWorker(server.mesh(), desk, Duration.ofMillis(200 + 200 * desk));
        Thread.ofVirtual().start(worker::run);
        Node.run(args, server);
    }

    /** Starts the desks and waits for them. */
    private static void startDesks(String[] args) throws Exception {
        Path java = Path.of(System.getProperty("java.home"), "bin", "java");
        var desks = new ArrayList<Process>();
        for (int i = 1; i <= DESKS; i++) {
            var command = new ArrayList<>(List.of(java.toString(), "-Xmx64m", "-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1", "-cp", System.getProperty("java.class.path"),
                Program.class.getName(), "--desk", Integer.toString(i), "--parent", Long.toString(ProcessHandle.current().pid())));
            desks.add(new ProcessBuilder(command).inheritIO().start());
        }
        System.out.println("started " + DESKS + " dealing desks (processes " + String.join(", ", desks.stream().map(desk -> Long.toString(desk.pid())).toList())
            + "). Ctrl+C stops them.");
        // When the launcher goes, this process goes, and its desks follow.
        String parent = Node.argument(args, "--parent");
        if (parent != null) {
            ProcessHandle.of(Long.parseLong(parent)).ifPresentOrElse(process -> process.onExit().thenRun(() -> System.exit(0)), () -> System.exit(0));
        }
        for (Process desk : desks) {
            desk.waitFor();
        }
    }
}
