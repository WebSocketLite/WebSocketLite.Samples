# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""A simulated market."""
import asyncio
import random
from decimal import ROUND_HALF_EVEN, Decimal

from websocketlite.examples.tradingdesk.shared.infrastructure import Pulse
from websocketlite.examples.tradingdesk.shared.models import Instrument

_SYMBOLS = (
    ("EURUSD", 108_500, 5, "Euro / US dollar"),
    ("GBPUSD", 127_000, 5, "British pound / US dollar"),
    ("USDJPY", 15_120_000, 3, "US dollar / Japanese yen"),
    ("USDCHF", 88_100, 5, "US dollar / Swiss franc"),
    ("AUDUSD", 65_800, 5, "Australian dollar / US dollar"),
    ("USDCAD", 136_200, 5, "US dollar / Canadian dollar"),
    ("NZDUSD", 60_500, 5, "New Zealand dollar / US dollar"),
    ("EURGBP", 85_400, 5, "Euro / British pound"),
    ("EURJPY", 16_410_000, 3, "Euro / Japanese yen"),
    ("XAUUSD", 235_000_000, 2, "Gold / US dollar"),
    ("XAGUSD", 2_840_000, 3, "Silver / US dollar"),
    ("BTCUSD", 6_400_000_000, 2, "Bitcoin / US dollar"),
)
"""What the desk trades: symbol, mid in units of 1e-5, decimals, name."""
_HALF_SPREAD = Decimal("0.00005")
"""Half a basis point."""


class MarketBook:
    """Mid prices that random-walk four times a second: whole numbers in units of 1e-5, by the index of the instrument."""

    def __init__(self):
        self.symbols = [symbol for symbol, *_ in _SYMBOLS]
        self._mids = [mid for _, mid, *_ in _SYMBOLS]
        self._decimals = [decimals for *_, decimals, _ in _SYMBOLS]
        self._steps = [Decimal(1).scaleb(-decimals) for decimals in self._decimals]
        self._descriptions = [
            f"{name}. Spot, T+2 settlement. Traded 24 hours from Sunday 22:00 to Friday 22:00 UTC. Quoted to {decimals} decimals; quotes widen "
            "with size above 1,000,000 units. Market orders only on this desk; orders over the desk's risk limit are refused by the execution "
            "workers and rejected after three attempts." for *_, decimals, name in _SYMBOLS]
        self.index = {symbol: index for index, symbol in enumerate(self.symbols)}
        """Symbol to index: looked up once per stream or quote, never per tick."""
        self.moved = Pulse()
        """Fires after each move; its count is the number of the move."""

    def list(self):
        """All instruments with their mids."""
        return [Instrument(symbol, self._descriptions[index], self._decimals[index], self._mid(index)) for index, symbol in enumerate(self.symbols)]

    def price(self, index, quantity):
        """Bid and ask for a quantity (0: the screen price)."""
        mid = self._mid(index)
        # Half a basis point at screen size, wider for size.
        half = mid * _HALF_SPREAD * (1_000_000 + quantity) / 1_000_000
        step = self._steps[index]
        return (mid - half).quantize(step, ROUND_HALF_EVEN), (mid + half).quantize(step, ROUND_HALF_EVEN)

    async def run(self):
        """Moves the prices four times a second."""
        while True:
            await asyncio.sleep(0.25)
            for index, mid in enumerate(self._mids):
                # Up to 1 bp a move.
                self._mids[index] = mid + random.randint(-(mid // 10_000), mid // 10_000)
            self.moved.fire()

    def _mid(self, index):
        """The mid of an instrument."""
        return Decimal(self._mids[index]).scaleb(-5)
