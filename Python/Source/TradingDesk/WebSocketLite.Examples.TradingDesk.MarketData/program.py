# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""The market data node: instruments, firm quotes and live prices, for the desks and (through the gateway) for the apps."""
import asyncio

from market_book import MarketBook
from market_data_service import MarketDataService
from websocketlite import RpcServer
from websocketlite.examples.tradingdesk.shared import infrastructure as desk


async def main(stop):
    """Runs until Ctrl+C."""
    book = MarketBook()
    MarketDataService.book, MarketDataService.call_sign = book, "marketdata"
    server = RpcServer("marketdata", [MarketDataService], **desk.options(desk.agent("marketdata", "marketdata", True)))
    desk.watch(server.mesh)
    await server.start("localhost", desk.MARKET_DATA)
    async with server:
        print(f"market data on port {desk.MARKET_DATA}. Ctrl+C to stop.")
        moving = asyncio.create_task(book.run())
        await stop.wait()
        moving.cancel()


if __name__ == "__main__":
    desk.run(main)
