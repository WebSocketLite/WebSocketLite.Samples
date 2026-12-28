# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""The database node: the trader accounts and the executions, in SQLite."""
from accounts import AccountsService, AccountStore
from database import Database
from trades import TradeStore, TradeStoreService
from websocketlite import RpcServer
from websocketlite.examples.tradingdesk.shared import infrastructure as desk


async def main(stop):
    """Runs until Ctrl+C."""
    database = Database(desk.DATABASE)
    accounts, trades = AccountStore(database), TradeStore(database)
    added = sum(accounts.seed(*trader) for trader in desk.TRADERS)
    AccountsService.store, TradeStoreService.store = accounts, trades
    server = RpcServer("db", [AccountsService, TradeStoreService], **desk.options(desk.agent("db", "db", False)))
    desk.watch(server.mesh)
    await server.start("localhost", desk.DB)
    async with server:
        print(f"db on port {desk.DB}: {database.path}, {database.count('traders')} traders ({added} added now), {database.count('executions')} executions. "
              "Ctrl+C to stop.")
        await stop.wait()


if __name__ == "__main__":
    desk.run(main)
