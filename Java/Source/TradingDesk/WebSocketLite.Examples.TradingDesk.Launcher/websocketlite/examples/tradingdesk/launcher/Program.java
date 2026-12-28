// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.launcher;

import java.awt.Desktop;
import java.io.BufferedReader;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import websocketlite.examples.tradingdesk.shared.infrastructure.DeskConfig;

/** Starts every node of the desk in this console, one after the other, prints what they print, and opens the page. */
public final class Program {
    /**
     * A process of the desk.
     *
     * @param name what stands before its lines
     * @param project its jar
     * @param port where it listens; 0: nowhere
     * @param color the terminal's number of its color
     */
    private record NodeInfo(String name, String project, int port, int color) {
    }

    /** The processes, in the order they start. */
    private static final List<NodeInfo> NODES = List.of(new NodeInfo("hub", "Hub", DeskConfig.HUB, 90), new NodeInfo("db", "Db", DeskConfig.DB, 33),
        new NodeInfo("orders", "Orders", DeskConfig.ORDERS, 93), new NodeInfo("market", "MarketData", DeskConfig.MARKET_DATA, 96),
        new NodeInfo("desks", "Desk", 0, 92), new NodeInfo("gateway", "Gateway", DeskConfig.PAGE, 95));
    /** The time before each line. */
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss.SSS");

    /** Never made. */
    private Program() {
    }

    /** Runs until Ctrl+C. "--no-browser" leaves the browser alone. */
    public static void main(String[] args) throws Exception {
        // This class is in out/TradingDesk.Launcher.jar; what the nodes store goes to out/data and out/storage.
        Path out = Path.of(Program.class.getProtectionDomain().getCodeSource().getLocation().toURI()).getParent();
        var running = new ArrayList<Process>();
        // The nodes end by themselves when this process does: they watch it.
        for (NodeInfo node : NODES) {
            if (node.port != 0 && isListening(node.port)) {
                say("Port " + node.port + " is in use: is another copy of the desk running?");
                return;
            }
        }
        for (NodeInfo node : NODES) {
            Process process = start(out, node);
            running.add(process);
            if (node.port != 0 && !waitFor(node, process)) {
                say("Stopping.");
                running.forEach(Process::destroy);
                return;
            }
        }
        say("all up: open " + DeskConfig.GATEWAY_URL + " (alice / alice-demo, bob / bob-demo, carol / carol-demo). Ctrl+C stops everything.");
        if (!List.of(args).contains("--no-browser") && Desktop.isDesktopSupported() && Desktop.getDesktop().isSupported(Desktop.Action.BROWSE)) {
            Desktop.getDesktop().browse(URI.create(DeskConfig.GATEWAY_URL));
        }
        for (Process process : running) {
            process.waitFor();
        }
    }

    /** Starts a node with little memory, which is all it needs. */
    private static Process start(Path out, NodeInfo node) throws IOException {
        Path jar = out.resolve("TradingDesk." + node.project + ".jar");
        if (!Files.exists(jar)) {
            throw new IOException(jar + " is missing: run java Build.java first.");
        }
        Process process = new ProcessBuilder(Path.of(System.getProperty("java.home"), "bin", "java").toString(), "-Xmx96m", "-XX:+UseSerialGC",
            "-XX:TieredStopAtLevel=1", "-jar", jar.toString(), "--parent", Long.toString(ProcessHandle.current().pid()))
            .directory(out.toFile()).redirectErrorStream(true).start();
        Thread.ofVirtual().start(() -> {
            try (BufferedReader lines = process.inputReader()) {
                String line;
                while ((line = lines.readLine()) != null) {
                    write(node.name, node.color, line);
                }
            } catch (IOException ended) {
                // The process is over.
            }
            write(node.name, node.color, "exited.");
        });
        return process;
    }

    /** Waits until a node listens, at most 30 seconds. */
    private static boolean waitFor(NodeInfo node, Process process) throws InterruptedException {
        for (int i = 0; i < 150; i++) {
            if (!process.isAlive()) {
                say(node.name + " exited before it listened on port " + node.port + ".");
                return false;
            }
            if (isListening(node.port)) {
                return true;
            }
            Thread.sleep(200);
        }
        say(node.name + " does not listen on port " + node.port + " after 30 s.");
        return false;
    }

    /** Whether something listens on a port. */
    private static boolean isListening(int port) {
        try (var probe = new Socket()) {
            probe.connect(new InetSocketAddress("localhost", port), 500);
            return true;
        } catch (IOException nothing) {
            return false;
        }
    }

    /** Prints a line of the launcher. */
    private static void say(String line) {
        write("launcher", 97, line);
    }

    /** Prints a line with the time and, in its color, who wrote it. */
    private static synchronized void write(String name, int color, String line) {
        System.out.println("\u001b[90m" + LocalDateTime.now().format(TIME) + " \u001b[" + color + "m" + String.format("%-11s", "[" + name + "]") + "\u001b[0m" + line);
    }
}
