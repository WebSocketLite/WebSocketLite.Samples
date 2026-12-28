# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""IMarketData over the simulated book."""
from websocketlite.examples.tradingdesk.shared.contracts import MarketDataBase
from websocketlite.examples.tradingdesk.shared.models import PriceQuote, PriceTick


class MarketDataService(MarketDataBase):
    """Every channel has its own instance, and all of them the same book."""

    book = None
    """The market."""
    call_sign = None
    """This node, named in quotes."""

    async def instruments_async(self):
        """All instruments."""
        return self.book.list()

    async def quote_async(self, symbol, side, quantity):
        """A firm quote for a quantity."""
        index = self.book.index.get(symbol)
        if index is None:
            raise ValueError(f"Unknown symbol {symbol}.")
        bid, ask = self.book.price(index, quantity)
        return PriceQuote(symbol, bid, ask, self.call_sign)

    async def ticks_async(self, symbols):
        """The prices now, then every move. A slow reader skips moves: it gets the price of now."""
        book = self.book
        # Symbols resolved once per stream.
        indexes = [book.index[symbol] for symbol in symbols if symbol in book.index]
        while indexes:
            seq = book.moved.count
            for index in indexes:
                bid, ask = book.price(index, 0)
                yield PriceTick(book.symbols[index], bid, ask, seq)
            await book.moved.wait(seq)
