// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.marketdata;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.atomic.AtomicLongArray;
import websocketlite.examples.tradingdesk.shared.infrastructure.Pulse;
import websocketlite.examples.tradingdesk.shared.models.Instrument;

/**
 * A simulated market: mid prices that random-walk four times a second. Struct of arrays (symbols, mids, decimals) indexed by
 * instrument; mids are longs in units of 1e-5.
 */
final class MarketBook {
    /** Digits behind the point of a mid. */
    private static final int SCALE = 5;
    /** Half a basis point. */
    private static final BigDecimal HALF_SPREAD = new BigDecimal("0.00005");
    /** What the desk trades: symbol, mid in units, decimals, name. */
    private static final Object[][] LIST = {
        {"EURUSD", 108_500L, 5, "Euro / US dollar"},
        {"GBPUSD", 127_000L, 5, "British pound / US dollar"},
        {"USDJPY", 15_120_000L, 3, "US dollar / Japanese yen"},
        {"USDCHF", 88_100L, 5, "US dollar / Swiss franc"},
        {"AUDUSD", 65_800L, 5, "Australian dollar / US dollar"},
        {"USDCAD", 136_200L, 5, "US dollar / Canadian dollar"},
        {"NZDUSD", 60_500L, 5, "New Zealand dollar / US dollar"},
        {"EURGBP", 85_400L, 5, "Euro / British pound"},
        {"EURJPY", 16_410_000L, 3, "Euro / Japanese yen"},
        {"XAUUSD", 235_000_000L, 2, "Gold / US dollar"},
        {"XAGUSD", 2_840_000L, 3, "Silver / US dollar"},
        {"BTCUSD", 6_400_000_000L, 2, "Bitcoin / US dollar"}
    };

    /** Bid and ask. */
    record Price(BigDecimal bid, BigDecimal ask) {
    }

    /** Instrument symbols. */
    private final String[] symbols = new String[LIST.length];
    /** Instrument descriptions. */
    private final String[] descriptions = new String[LIST.length];
    /** Decimals per instrument. */
    private final int[] decimals = new int[LIST.length];
    /** Mid prices in units. */
    private final AtomicLongArray mids = new AtomicLongArray(LIST.length);
    /** Symbol to index: looked up once per stream or quote, never per tick. */
    private final Map<String, Integer> index = new HashMap<>();
    /** Fires after each move; its count is the number of the move. */
    final Pulse moved = new Pulse();

    /** The instruments the desk trades. */
    MarketBook() {
        for (int i = 0; i < LIST.length; i++) {
            symbols[i] = (String) LIST[i][0];
            mids.set(i, (long) LIST[i][1]);
            decimals[i] = (int) LIST[i][2];
            descriptions[i] = LIST[i][3] + ". Spot, T+2 settlement. Traded 24 hours from Sunday 22:00 to Friday 22:00 UTC. "
                + "Quoted to " + decimals[i] + " decimals; quotes widen with size above 1,000,000 units. Market orders only on this desk; "
                + "orders over the desk's risk limit are refused by the execution workers and rejected after three attempts.";
            index.put(symbols[i], i);
        }
    }

    /** The index of a symbol, or -1. */
    int indexOf(String symbol) {
        return index.getOrDefault(symbol, -1);
    }

    /** The symbol at an index. */
    String symbolAt(int at) {
        return symbols[at];
    }

    /** All instruments with their mids. */
    List<Instrument> list() {
        var list = new ArrayList<Instrument>(symbols.length);
        for (int i = 0; i < symbols.length; i++) {
            list.add(new Instrument(symbols[i], descriptions[i], decimals[i], mid(i)));
        }
        return list;
    }

    /** Bid and ask for a quantity (0: the screen price). */
    Price price(int at, long quantity) {
        BigDecimal mid = mid(at);
        // Half a basis point at screen size, wider for size.
        BigDecimal half = mid.multiply(HALF_SPREAD).multiply(BigDecimal.valueOf(1_000_000 + quantity, 6));
        return new Price(mid.subtract(half).setScale(decimals[at], RoundingMode.HALF_EVEN), mid.add(half).setScale(decimals[at], RoundingMode.HALF_EVEN));
    }

    /** Moves the prices four times a second. */
    void run() {
        try {
            while (true) {
                Thread.sleep(250);
                for (int i = 0; i < symbols.length; i++) {
                    long mid = mids.get(i);
                    // Up to 1 bp a move.
                    long step = mid / 10_000;
                    mids.set(i, mid + ThreadLocalRandom.current().nextLong(-step, step + 1));
                }
                moved.fire();
            }
        } catch (InterruptedException stopped) {
            Thread.currentThread().interrupt();
        }
    }

    /** The mid of an instrument. */
    private BigDecimal mid(int at) {
        return BigDecimal.valueOf(mids.get(at), SCALE);
    }
}
