// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.gettingstarted.server;

import io.github.websocketlite.RpcGroups;
import java.time.Instant;
import java.util.Locale;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ThreadLocalRandom;
import websocketlite.examples.gettingstarted.shared.DemoServiceBase;
import websocketlite.examples.gettingstarted.shared.DemoServiceGroup;
import websocketlite.examples.gettingstarted.shared.GetPriceResponse;
import websocketlite.examples.gettingstarted.shared.GetUpperLowerCaseResponse;

/**
 * The server side of IDemoService: every client's channel gets an instance of its own, and {@code channel()} leads back
 * to that client. What a method returns goes back to the caller.
 */
final class DemoService extends DemoServiceBase {
    /** Any name with the password "demo": the name becomes the channel's user. */
    @Override
    protected CompletableFuture<String> authenticateAsync(String userName, String password) {
        if (!password.equals("demo") || userName.isBlank()) {
            return CompletableFuture.completedFuture(null);
        }
        channel().user(userName);
        System.out.println(userName + " signed in");
        return CompletableFuture.completedFuture("Welcome, " + userName);
    }

    /** Passes the line to every client (the sender too) with one group send: serialized once for all of them. */
    @Override
    protected CompletableFuture<Void> sendMessageAsync(String text) {
        String user = channel().user();
        if (user == null) {
            throw new IllegalStateException("Authenticate first.");
        }
        System.out.println("[" + user + "] " + text);
        new DemoServiceGroup(RpcGroups.of(channel()).all()).messageOneWay(user, text);
        return CompletableFuture.completedFuture(null);
    }

    /** Clients do not send it (it goes from the server to them). */
    @Override
    protected CompletableFuture<Void> messageAsync(String user, String text) {
        return CompletableFuture.completedFuture(null);
    }

    /** The text in upper and lower case. */
    @Override
    protected CompletableFuture<GetUpperLowerCaseResponse> getUpperLowerCaseAsync(String text) {
        return CompletableFuture.completedFuture(new GetUpperLowerCaseResponse(text.toUpperCase(Locale.ROOT), text.toLowerCase(Locale.ROOT)));
    }

    /** A random price. */
    @Override
    protected CompletableFuture<GetPriceResponse> getPriceAsync(String symbol) {
        double price = Math.round((100 + ThreadLocalRandom.current().nextDouble() * 50) * 10_000) / 10_000.0;
        return CompletableFuture.completedFuture(new GetPriceResponse(symbol.toUpperCase(Locale.ROOT), price, Instant.now()));
    }

    /** a + b + c. */
    @Override
    protected CompletableFuture<Integer> sumAsync(int a, int b, int c) {
        return CompletableFuture.completedFuture(a + b + c);
    }

    /** Counts the bytes (a real server would store them). */
    @Override
    protected CompletableFuture<Long> uploadAsync(String fileName, byte[] data) {
        System.out.println(fileName + ": " + data.length + " bytes");
        return CompletableFuture.completedFuture((long) data.length);
    }
}
