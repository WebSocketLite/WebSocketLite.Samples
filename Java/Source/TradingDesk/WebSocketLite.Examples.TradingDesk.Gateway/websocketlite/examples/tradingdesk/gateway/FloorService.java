// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.gateway;

import java.util.List;
import java.util.concurrent.CompletableFuture;
import websocketlite.examples.tradingdesk.shared.infrastructure.FloorCalls;

/** What the apps call of the floor; every channel has its own instance, and all of them the same {@link Floor}. */
final class FloorService extends FloorCalls {
    /** The floor. */
    private final Floor floor;

    /** The service of one channel. */
    FloorService(Floor floor) {
        this.floor = floor;
    }

    /** Joins the channel to the floor (it must carry a valid token). */
    @Override
    protected CompletableFuture<Void> joinAsync(boolean resumed) {
        floor.join(channel(), resumed);
        return CompletableFuture.completedFuture(null);
    }

    /** Leaves the floor before the app signs out. */
    @Override
    protected CompletableFuture<Void> leaveAsync() {
        floor.leave(channel());
        return CompletableFuture.completedFuture(null);
    }

    /** The traders with an app on the floor, in name order. */
    @Override
    protected CompletableFuture<List<String>> tradersAsync() {
        return CompletableFuture.completedFuture(floor.traders(channel()));
    }

    /** A chat line to everyone on the floor, the sender included (its echo is its confirmation). */
    @Override
    protected CompletableFuture<Void> sayAsync(String text) {
        floor.say(channel(), text);
        return CompletableFuture.completedFuture(null);
    }
}
