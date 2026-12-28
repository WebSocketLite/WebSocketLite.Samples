# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""Connects to the server (start it first, that of any language), signs in and reads commands."""
import asyncio
from pathlib import Path

import sample_certificate
from websocketlite import RpcClient
from websocketlite.examples.gettingstarted.shared import DemoServiceProxy


async def main():
    """Runs until /quit."""
    name = (await read("Your name: ") or "").strip() or "guest"
    print("Connecting to wss://localhost:8080 (start the server first)...")
    # Trusts the certificate of the samples. Every other link setting comes from the server when it connects.
    async with RpcClient("wss://localhost:8080/ws", name, ssl=sample_certificate.client_context()) as client:
        # A channel to the server's DemoService. Messages the server sends on it go to on_message.
        demo = await DemoServiceProxy.open(client)
        demo.on_message(lambda message: print(f"[{message.user}] {message.text}", flush=True))

        print(await demo.authenticate_async(name, "demo") or "Sign-in refused.")
        print("Type a message, or /sum 1 2 3, /price MSFT, /case Hello, /upload <file>, /quit", flush=True)

        while (line := await read()) is not None and line != "/quit":
            if not line.strip():
                continue
            try:
                await run(demo, line.strip())
            except Exception as error:
                print(f"Error: {type(error).__name__}: {error}")


async def run(demo, line):
    """One command, or a line for everybody."""
    command, _, argument = line.partition(" ")
    if command == "/sum":
        numbers = [int(word) for word in argument.split()] + [0, 0, 0]
        print("=", await demo.sum_async(*numbers[:3]))
    elif command == "/price":
        price = await demo.get_price_async(argument or "MSFT")
        print(f"{price.symbol} {price.price:,.4f} at {price.timestamp.astimezone():%H:%M:%S}")
    elif command == "/case":
        both = await demo.get_upper_lower_case_async(argument)
        print(f"{both.upper_case} / {both.lower_case}")
    elif command == "/upload":
        file = Path(argument)
        received = await demo.upload_async(file.name, file.read_bytes())
        print(f"Uploaded {received:,} bytes")
    else:
        # One-way: nothing comes back but the server's Message to every client (this one too).
        demo.send_message_one_way(line)


async def read(prompt=""):
    """A line of the console, or None at its end. The link goes on while this waits."""
    try:
        return await asyncio.to_thread(input, prompt)
    except EOFError:
        return None


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
