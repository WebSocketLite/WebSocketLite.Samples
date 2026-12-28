// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.db;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.concurrent.locks.ReentrantLock;

/** The SQLite file: one connection that its users take in turns, as SQLite writes one at a time anyway. */
final class Database {
    /** Works with the connection. */
    interface Work<T> {
        /** Does it. */
        T run(Connection connection) throws SQLException;
    }

    /** The file. */
    private final Path path;
    /** The connection. */
    private final Connection connection;
    /** Its user. */
    private final ReentrantLock lock = new ReentrantLock();

    /** Opens the file, or makes it. */
    Database(String file) throws IOException, SQLException {
        path = Path.of(file).toAbsolutePath().normalize();
        Files.createDirectories(path.getParent());
        connection = DriverManager.getConnection("jdbc:sqlite:" + path);
        execute("PRAGMA journal_mode = WAL");
    }

    /** The file. */
    Path path() {
        return path;
    }

    /** Does something with the connection. */
    <T> T with(Work<T> work) {
        lock.lock();
        try {
            return work.run(connection);
        } catch (SQLException error) {
            throw new IllegalStateException(error.getMessage(), error);
        } finally {
            lock.unlock();
        }
    }

    /** Runs a statement. */
    void execute(String sql) {
        with(db -> {
            try (Statement statement = db.createStatement()) {
                return statement.execute(sql);
            }
        });
    }

    /** The rows of a table. */
    long count(String table) {
        return with(db -> {
            try (Statement statement = db.createStatement(); var row = statement.executeQuery("SELECT COUNT(*) FROM " + table)) {
                return row.getLong(1);
            }
        });
    }
}
