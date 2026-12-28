// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.gettingstarted.client;

import io.github.websocketlite.RpcClient;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.concurrent.CompletionException;
import websocketlite.examples.SampleCertificate;
import websocketlite.examples.gettingstarted.shared.DemoServiceProxy;

/** Connects to the server (start it first, that of any language), signs in and reads commands. */
public final class Program {
    /** How a time is shown. */
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm:ss").withZone(ZoneId.systemDefault());

    /** Never made. */
    private Program() {
    }

    /** Runs until /quit. */
    public static void main(String[] args) throws Exception {
        var input = new BufferedReader(new InputStreamReader(System.in));
        System.out.print("Your name: ");
        System.out.flush();
        String typed = input.readLine();
        String name = typed == null || typed.isBlank() ? "guest" : typed.strip();

        System.out.println("Connecting to wss://localhost:8080 (start the server first)...");
        // Trusts the certificate of the samples. Every other link setting comes from the server when it connects.
        var options = new RpcClient.Options().ssl(SampleCertificate.context());
        try (var client = new RpcClient(URI.create("wss://localhost:8080/ws"), name, options).connect()) {
            // A channel to the server's DemoService. Messages the server sends on it go to onMessage.
            DemoServiceProxy demo = DemoServiceProxy.open(client);
            demo.onMessage(message -> System.out.println("[" + message.user() + "] " + message.text()));

            String welcome = demo.authenticateAsync(name, "demo").join();
            System.out.println(welcome != null ? welcome : "Sign-in refused.");
            System.out.println("Type a message, or /sum 1 2 3, /price MSFT, /case Hello, /upload <file>, /quit");

            String line;
            while ((line = input.readLine()) != null && !line.equals("/quit")) {
                if (line.isBlank()) {
                    continue;
                }
                try {
                    run(demo, line.strip());
                } catch (CompletionException e) {
                    System.out.println("Error: " + e.getCause().getMessage());
                } catch (Exception e) {
                    System.out.println("Error: " + e.getMessage());
                }
            }
        }
    }

    /** One command, or a line for everybody. */
    private static void run(DemoServiceProxy demo, String line) throws Exception {
        String[] words = line.split(" +", 2);
        String argument = words.length > 1 ? words[1] : "";
        switch (words[0]) {
            case "/sum" -> {
                int[] n = new int[3];
                String[] numbers = argument.isEmpty() ? new String[0] : argument.split(" +");
                for (int i = 0; i < Math.min(numbers.length, 3); i++) {
                    n[i] = Integer.parseInt(numbers[i]);
                }
                System.out.println("= " + demo.sumAsync(n[0], n[1], n[2]).join());
            }
            case "/price" -> {
                var price = demo.getPriceAsync(argument.isEmpty() ? "MSFT" : argument).join();
                System.out.printf("%s %,.4f at %s%n", price.symbol(), price.price(), TIME.format(price.timestamp()));
            }
            case "/case" -> {
                var both = demo.getUpperLowerCaseAsync(argument).join();
                System.out.println(both.upperCase() + " / " + both.lowerCase());
            }
            case "/upload" -> {
                Path file = Path.of(argument);
                long received = demo.uploadAsync(file.getFileName().toString(), Files.readAllBytes(file)).join();
                System.out.printf("Uploaded %,d bytes%n", received);
            }
            // One-way: nothing comes back but the server's Message to every client (this one too).
            default -> demo.sendMessageOneWay(line);
        }
    }
}
