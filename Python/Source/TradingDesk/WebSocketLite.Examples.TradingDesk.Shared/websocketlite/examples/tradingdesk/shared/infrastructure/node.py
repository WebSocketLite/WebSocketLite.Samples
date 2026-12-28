# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""What every process of the desk does alike."""
import asyncio
import os
import subprocess
import sys
import threading


def watch(mesh):
    """Prints the agents that come and go."""
    mesh.on_joined(lambda agent: print(f"joined: {agent.call_sign} [{', '.join(agent.networks)}]"))
    mesh.on_left(lambda call_sign: print(f"left: {call_sign}"))


def argument(name):
    """The value behind a name on the command line, or None."""
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv[:-1] else None


def child(program, *arguments, **settings):
    """Starts a program of the desk that ends when this process does: it reads from a pipe that nobody writes to, until that breaks."""
    return subprocess.Popen([sys.executable, "-u", program, *arguments, "--child"], stdin=subprocess.PIPE, **settings)


def run(main):
    """Runs a program until Ctrl+C, or until the process ends that started it with child. main gets an event that is set then."""
    async def started():
        stop = asyncio.Event()
        if "--child" in sys.argv:
            loop = asyncio.get_running_loop()

            def wait():
                """The pipe breaks with the other process. Read without a buffer: Python would wait for its lock on exit."""
                while os.read(0, 1):
                    pass
                loop.call_soon_threadsafe(stop.set)

            threading.Thread(target=wait, daemon=True).start()
        await main(stop)

    # Lines at once, also into a pipe.
    sys.stdout.reconfigure(line_buffering=True)
    try:
        asyncio.run(started())
    except KeyboardInterrupt:
        pass
