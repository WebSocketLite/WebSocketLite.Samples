// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.shared.constants;

/** What the desk allows. */
public final class Limits {
    /** The largest order the execution workers take; larger ones are refused on every attempt and end as Rejected. */
    public static final long MAX_ORDER_QUANTITY = 1_000_000;

    /** Never made. */
    private Limits() {
    }
}
