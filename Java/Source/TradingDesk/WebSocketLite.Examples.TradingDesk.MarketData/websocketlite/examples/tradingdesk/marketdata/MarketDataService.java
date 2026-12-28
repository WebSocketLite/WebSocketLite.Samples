// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.marketdata;

import java.util.List;
import java.util.concurrent.CancellationException;
import java.util.concurrent.CompletableFuture;
import java.util.stream.Stream;
import websocketlite.examples.tradingdesk.shared.contracts.MarketDataBase;
import websocketlite.examples.tradingdesk.shared.models.Instrument;
import websocketlite.examples.tradingdesk.shared.models.PriceQuote;
import websocketlite.examples.tradingdesk.shared.models.PriceTick;

/** IMarketData over the simulated book. */
final class MarketDataService extends MarketDataBase {
    /** The market. */
    private final MarketBook book;
    /** This node, named in quotes. */
    private final String callSign;

    /** The service of one channel. */
    MarketDataService(MarketBook book, String callSign) {
        this.book = book;
        this.callSign = callSign;
    }

    /** All instruments. */
    @Override
    protected CompletableFuture<List<Instrument>> instrumentsAsync() {
        return CompletableFuture.completedFuture(book.list());
    }

    /** A firm quote for a quantity. */
    @Override
    protected CompletableFuture<PriceQuote> quoteAsync(String symbol, int side, long quantity) {
        int index = book.indexOf(symbol);
        if (index < 0) {
            throw new IllegalArgumentException("Unknown symbol " + symbol + ".");
        }
        MarketBook.Price price = book.price(index, quantity);
        return CompletableFuture.completedFuture(new PriceQuote(symbol, price.bid(), price.ask(), callSign));
    }

    /** The prices now, then every move. */
    @Override
    protected Stream<PriceTick> ticksAsync(List<String> symbols) {
        // Symbols resolved once per stream.
        int[] indexes = symbols.stream().mapToInt(book::indexOf).filter(index -> index >= 0).toArray();
        return indexes.length == 0 ? Stream.empty() : Stream.generate(new Ticks(indexes)::next);
    }

    /** The prices of some instruments, one after the other, again after each move of the market. */
    private final class Ticks {
        /** The instruments. */
        private final int[] indexes;
        /** The next one. */
        private int at;
        /** The move whose prices are being sent. */
        private long seq = book.moved.count();

        /** Starts with the first. */
        Ticks(int[] indexes) {
            this.indexes = indexes;
        }

        /** The next price; waits for the market. A slow reader skips moves: it gets the price of now. */
        PriceTick next() {
            if (at == indexes.length) {
                at = 0;
                try {
                    book.moved.await(seq);
                } catch (InterruptedException cancelled) {
                    throw new CancellationException();
                }
                seq = book.moved.count();
            }
            int index = indexes[at++];
            MarketBook.Price price = book.price(index, 0);
            return new PriceTick(book.symbolAt(index), price.bid(), price.ask(), seq);
        }
    }
}
