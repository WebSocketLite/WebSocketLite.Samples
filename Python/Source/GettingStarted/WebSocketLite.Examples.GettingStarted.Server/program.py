# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""Hosts IDemoService on wss://localhost:8080."""
import asyncio

import sample_certificate
from demo_service import DemoService
from websocketlite import RpcServer


async def main():
    """Runs until Enter."""
    # wss, with the certificate of the samples. No Unix sockets, so that a client on this machine stays on wss too. Uploads up to
    # 100 MB.
    server = RpcServer("server", [DemoService], unix_socket=False, max_message_size=100 * 1024 * 1024)
    await server.start("localhost", 8080, ssl=sample_certificate.server_context())
    async with server:
        print("Listening on wss://localhost:8080. Press Enter to stop.", flush=True)
        await asyncio.to_thread(input)


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except (KeyboardInterrupt, EOFError):
        pass
