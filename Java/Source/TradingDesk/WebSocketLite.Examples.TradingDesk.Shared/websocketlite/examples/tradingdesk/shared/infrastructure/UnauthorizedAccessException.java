// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.shared.infrastructure;

/** Nobody signed in, or with a wrong password. The app knows it by its name, which is that of the .NET exception. */
public final class UnauthorizedAccessException extends RuntimeException {
    private static final long serialVersionUID = 1;

    /** Says why. */
    public UnauthorizedAccessException(String message) {
        super(message);
    }
}
