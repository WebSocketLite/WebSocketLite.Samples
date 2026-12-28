// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.shared.infrastructure;

import io.github.websocketlite.RpcMesh;
import io.github.websocketlite.RpcServer;

/** What every process of the desk does alike. */
public final class Node {
    /** Never made. */
    private Node() {
    }

    /** Prints the agents that come and go. */
    public static void watch(RpcMesh mesh) {
        mesh.onJoined(agent -> System.out.println("joined: " + agent.callSign() + " " + agent.networks()));
        mesh.onLeft(callSign -> System.out.println("left: " + callSign));
    }

    /**
     * Runs until Ctrl+C, or until the launcher ends that started this process ("--parent" and its process id), then closes the
     * server: the others see the agent leave at once.
     */
    public static void run(String[] args, RpcServer server) throws InterruptedException {
        Runtime.getRuntime().addShutdownHook(new Thread(server::close));
        String parent = argument(args, "--parent");
        if (parent != null) {
            ProcessHandle.of(Long.parseLong(parent)).ifPresentOrElse(process -> process.onExit().thenRun(() -> System.exit(0)), () -> System.exit(0));
        }
        Thread.currentThread().join();
    }

    /** The value behind a name on the command line, or null. */
    public static String argument(String[] args, String name) {
        for (int i = 0; i + 1 < args.length; i++) {
            if (args[i].equals(name)) {
                return args[i + 1];
            }
        }
        return null;
    }
}
