// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.shared.infrastructure;

import java.util.List;
import java.util.concurrent.CompletableFuture;
import websocketlite.examples.tradingdesk.shared.contracts.FloorBase;
import websocketlite.examples.tradingdesk.shared.models.TapePrint;

/** IFloor without anyone to answer: a node overrides what it has. What the apps get (Print, Chat, Presence, Notice) nobody calls on a node. */
public class FloorCalls extends FloorBase {
    /** The answer. */
    private static <T> CompletableFuture<T> notHere() {
        return CompletableFuture.failedFuture(new UnsupportedOperationException("This node does not have the method."));
    }

    @Override
    protected CompletableFuture<Void> joinAsync(boolean resumed) {
        return notHere();
    }

    @Override
    protected CompletableFuture<Void> leaveAsync() {
        return notHere();
    }

    @Override
    protected CompletableFuture<List<String>> tradersAsync() {
        return notHere();
    }

    @Override
    protected CompletableFuture<Void> sayAsync(String text) {
        return notHere();
    }

    @Override
    protected CompletableFuture<Void> printAsync(TapePrint print) {
        return notHere();
    }

    @Override
    protected CompletableFuture<Void> chatAsync(String user, String text) {
        return notHere();
    }

    @Override
    protected CompletableFuture<Void> presenceAsync(String user, int change) {
        return notHere();
    }

    @Override
    protected CompletableFuture<Void> noticeAsync(String text) {
        return notHere();
    }
}
