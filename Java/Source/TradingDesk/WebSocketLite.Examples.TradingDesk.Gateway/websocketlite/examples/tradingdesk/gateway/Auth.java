// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.gateway;

import io.github.websocketlite.RpcChannel;
import io.github.websocketlite.RpcServer;
import java.time.Duration;
import websocketlite.examples.tradingdesk.shared.infrastructure.Tokens;
import websocketlite.examples.tradingdesk.shared.infrastructure.UnauthorizedAccessException;

/** Checks the sign-in token a channel carries, once per channel and token. */
final class Auth {
    /** Never made. */
    private Auth() {
    }

    /**
     * The user of a channel's token, or an UnauthorizedAccessException. The first call on a channel verifies the HMAC and remembers
     * the decision (trust) and the user; later calls cost a reference compare and a look at the clock.
     */
    static String authorize(RpcChannel channel, byte[] key) {
        String known = channel.user();
        if (channel.trust() == 1 && known != null) {
            return known;
        }
        byte[] token = channel.token();
        Duration left = Tokens.verify(key, token);
        if (left.isZero()) {
            // Refusals are remembered briefly too, so a bad token is not checked again on every call.
            channel.trust(token, 0, Duration.ofSeconds(10));
            throw new UnauthorizedAccessException("Sign in first (the channel has no valid token).");
        }
        String user = Tokens.userOf(token);
        channel.user(user);
        channel.trust(token, 1, left);
        return user;
    }

    /**
     * Makes the app of a user the gateway's child agent "gateway/&lt;user&gt;", so other apps reach it peer to peer through the gateway.
     * Only when the app's endpoint name is the signed-in user (the name is what identifies a child), so an app gets only its own.
     * Called at sign-in and again when an app joins the floor after the gateway restarted (a child list lives in memory). Returns
     * the call sign, or an empty string.
     */
    static String vouch(RpcChannel channel, String user) {
        if (!user.equals(channel.peer().remoteName())) {
            return "";
        }
        return RpcServer.of(channel).mesh().addChild(user, java.util.List.of("trader"), "Trader app", java.util.Map.of());
    }
}
