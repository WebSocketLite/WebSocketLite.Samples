// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.shared.infrastructure;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/** Sign-in tokens: expiry (8 bytes, Unix seconds), user, HMAC-SHA256 of both. */
public final class Tokens {
    /** Bytes of the HMAC. */
    private static final int MAC_LENGTH = 32;

    /** Never made. */
    private Tokens() {
    }

    /** A token for a user. */
    public static byte[] issue(byte[] key, String user, Duration validFor) {
        byte[] name = user.getBytes(StandardCharsets.UTF_8);
        ByteBuffer token = ByteBuffer.allocate(8 + name.length + MAC_LENGTH).order(ByteOrder.LITTLE_ENDIAN);
        token.putLong(Instant.now().plus(validFor).getEpochSecond()).put(name);
        return token.put(sign(key, token.array(), 8 + name.length)).array();
    }

    /** How long a token is still valid; zero when it is not. */
    public static Duration verify(byte[] key, byte[] token) {
        if (token == null || token.length < 8 + MAC_LENGTH) {
            return Duration.ZERO;
        }
        int body = token.length - MAC_LENGTH;
        if (!MessageDigest.isEqual(sign(key, token, body), Arrays.copyOfRange(token, body, token.length))) {
            return Duration.ZERO;
        }
        long expires = ByteBuffer.wrap(token).order(ByteOrder.LITTLE_ENDIAN).getLong();
        Duration left = Duration.between(Instant.now(), Instant.ofEpochSecond(expires));
        return left.isNegative() ? Duration.ZERO : left;
    }

    /** The user of a token that was verified. */
    public static String userOf(byte[] token) {
        return new String(token, 8, token.length - 8 - MAC_LENGTH, StandardCharsets.UTF_8);
    }

    /** The HMAC of the first bytes. */
    private static byte[] sign(byte[] key, byte[] data, int length) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key, "HmacSHA256"));
            mac.update(data, 0, length);
            return mac.doFinal();
        } catch (GeneralSecurityException error) {
            throw new IllegalStateException(error);
        }
    }
}
