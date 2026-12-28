// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.gateway;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpsConfigurator;
import com.sun.net.httpserver.HttpsServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.URISyntaxException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.concurrent.Executors;
import javax.net.ssl.SSLContext;
import websocketlite.examples.tradingdesk.shared.infrastructure.DeskConfig;

/** Serves the app: the files of ../Binaries/TradingDesk.App, which is the Blazor app of the .NET sample, already built. */
final class Page {
    /** What the browser is told about a file, by its ending. */
    private static final Map<String, String> TYPES = Map.of("html", "text/html; charset=utf-8", "js", "text/javascript", "css", "text/css", "json", "application/json",
        "wasm", "application/wasm", "svg", "image/svg+xml", "png", "image/png", "ico", "image/x-icon", "woff2", "font/woff2");

    /** The files. */
    private final Path folder;
    /** The app's settings: where it dials. */
    private final byte[] settings;

    /** Serves a folder. */
    private Page(Path folder, int port) {
        this.folder = folder;
        settings = """
            {
              "TradingDesk": { "Backend": "Java" },
              "Rpc": { "Endpoints": { "gateway": { "Dial": [ { "Host": "localhost", "Port": %d } ], "UseTls": true } } }
            }
            """.formatted(port).getBytes(StandardCharsets.UTF_8);
    }

    /** Listens on this machine alone, over HTTPS. */
    static void start(int port, int apps, SSLContext tls) throws IOException, URISyntaxException {
        // This class is in out/TradingDesk.Gateway.jar.
        Path jar = Path.of(Page.class.getProtectionDomain().getCodeSource().getLocation().toURI());
        Path folder = jar.resolve("../../../Binaries/TradingDesk.App").normalize();
        if (!Files.isRegularFile(folder.resolve("index.html"))) {
            throw new IOException("The app is not at " + folder);
        }
        HttpsServer server = HttpsServer.create(DeskConfig.at(port), 0);
        server.setHttpsConfigurator(new HttpsConfigurator(tls));
        server.createContext("/", new Page(folder, apps)::handle);
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        server.start();
    }

    /** Answers a request. */
    private void handle(HttpExchange exchange) throws IOException {
        try (exchange) {
            String method = exchange.getRequestMethod();
            if (!method.equals("GET") && !method.equals("HEAD")) {
                exchange.sendResponseHeaders(405, -1);
                return;
            }
            String path = exchange.getRequestURI().getPath().substring(1);
            byte[] body;
            String type;
            if (path.equals("appsettings.json")) {
                body = settings;
                type = "application/json";
            } else {
                Path file = folder.resolve(path).normalize();
                if (!file.startsWith(folder) || !Files.isRegularFile(file)) {
                    if (path.contains(".")) {
                        exchange.sendResponseHeaders(404, -1);
                        return;
                    }
                    // A page of the app: it finds its own way from index.html.
                    file = folder.resolve("index.html");
                }
                body = Files.readAllBytes(file);
                String name = file.getFileName().toString();
                type = TYPES.getOrDefault(name.substring(name.lastIndexOf('.') + 1), "application/octet-stream");
            }
            exchange.getResponseHeaders().set("Content-Type", type);
            exchange.getResponseHeaders().set("Cache-Control", "no-cache");
            boolean isHead = method.equals("HEAD");
            exchange.sendResponseHeaders(200, isHead || body.length == 0 ? -1 : body.length);
            if (!isHead && body.length != 0) {
                try (OutputStream out = exchange.getResponseBody()) {
                    out.write(body);
                }
            }
        }
    }
}
