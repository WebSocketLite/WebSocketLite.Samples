// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.db;

import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.sql.PreparedStatement;
import java.time.Instant;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import websocketlite.examples.tradingdesk.shared.models.LoginResult;

/**
 * The trader accounts: salted PBKDF2 hashes, never passwords. Five wrong passwords lock an account for a minute, and an unknown
 * account takes as long to refuse as a wrong password.
 */
final class AccountStore {
    /** PBKDF2 rounds for new accounts. */
    private static final int ITERATIONS = 100_000;
    /** Bytes of a salt and of a hash. */
    private static final int HASH_BYTES = 32;
    /** Wrong passwords in a row until the account is locked. */
    private static final int MAX_FAILURES = 5;
    /** How long it is locked, in milliseconds. */
    private static final long LOCK_FOR = 60_000;
    /** The same answer for an unknown account and a wrong password. */
    private static final String REFUSED = "Wrong account or password.";
    /** The answer while an account is locked. */
    private static final String LOCKED = "Too many wrong passwords: the account is locked for a minute.";
    /** Makes salts. */
    private static final SecureRandom RANDOM = new SecureRandom();

    /** A row of the table. */
    private record Row(String account, String displayName, byte[] salt, byte[] hash, int iterations, Instant lastLogin, long failures, long lockedUntil) {
    }

    /** The file. */
    private final Database database;

    /** The table, made when it is missing. */
    AccountStore(Database database) {
        this.database = database;
        database.execute("""
            CREATE TABLE IF NOT EXISTS traders (
                account      TEXT    NOT NULL PRIMARY KEY COLLATE NOCASE,
                display_name TEXT    NOT NULL,
                salt         BLOB    NOT NULL,
                hash         BLOB    NOT NULL,
                iterations   INTEGER NOT NULL,
                last_login   INTEGER NULL,
                failures     INTEGER NOT NULL DEFAULT 0,
                locked_until INTEGER NOT NULL DEFAULT 0
            )""");
    }

    /** How many accounts there are. */
    long count() {
        return database.count("traders");
    }

    /** Adds an account unless it is there; whether it was added. */
    boolean seed(String account, String displayName, String password) {
        var salt = new byte[HASH_BYTES];
        RANDOM.nextBytes(salt);
        byte[] hash = hash(password, salt, ITERATIONS);
        return database.with(db -> {
            try (PreparedStatement insert = db.prepareStatement(
                "INSERT OR IGNORE INTO traders (account, display_name, salt, hash, iterations) VALUES (?, ?, ?, ?, ?)")) {
                insert.setString(1, account);
                insert.setString(2, displayName);
                insert.setBytes(3, salt);
                insert.setBytes(4, hash);
                insert.setInt(5, ITERATIONS);
                return insert.executeUpdate() == 1;
            }
        });
    }

    /** Checks a password. */
    LoginResult verify(String account, String password) {
        long now = System.currentTimeMillis();
        Row row = find(account);
        if (row == null) {
            hash(password, new byte[HASH_BYTES], ITERATIONS);
            return refused(REFUSED);
        }
        if (row.lockedUntil > now) {
            return refused(LOCKED);
        }
        // Outside the database's lock: it takes a while.
        if (MessageDigest.isEqual(hash(password, row.salt, row.iterations), row.hash)) {
            update("UPDATE traders SET last_login = ?, failures = 0, locked_until = 0 WHERE account = ?", now, row.account);
            return new LoginResult(true, row.account, row.displayName, row.lastLogin, "");
        }
        if (row.failures + 1 >= MAX_FAILURES) {
            update("UPDATE traders SET failures = 0, locked_until = ? WHERE account = ?", now + LOCK_FOR, row.account);
            return refused(LOCKED);
        }
        update("UPDATE traders SET failures = failures + ? WHERE account = ?", 1, row.account);
        return refused(REFUSED);
    }

    /** An answer that says no. */
    private static LoginResult refused(String message) {
        return new LoginResult(false, "", "", null, message);
    }

    /** The row of an account, or null. */
    private Row find(String account) {
        return database.with(db -> {
            try (PreparedStatement select = db.prepareStatement(
                "SELECT account, display_name, salt, hash, iterations, last_login, failures, locked_until FROM traders WHERE account = ?")) {
                select.setString(1, account);
                try (var row = select.executeQuery()) {
                    if (!row.next()) {
                        return null;
                    }
                    long last = row.getLong(6);
                    return new Row(row.getString(1), row.getString(2), row.getBytes(3), row.getBytes(4), row.getInt(5),
                        last == 0 ? null : Instant.ofEpochMilli(last), row.getLong(7), row.getLong(8));
                }
            }
        });
    }

    /** Changes a row with one number. */
    private void update(String sql, long value, String account) {
        database.with(db -> {
            try (PreparedStatement update = db.prepareStatement(sql)) {
                update.setLong(1, value);
                update.setString(2, account);
                return update.executeUpdate();
            }
        });
    }

    /** PBKDF2 with SHA-256. */
    private static byte[] hash(String password, byte[] salt, int iterations) {
        try {
            var key = new PBEKeySpec(password.toCharArray(), salt, iterations, HASH_BYTES * 8);
            return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(key).getEncoded();
        } catch (GeneralSecurityException error) {
            throw new IllegalStateException(error);
        }
    }
}
