# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""Starts every node of the desk in this console, one after the other, prints what they print, and opens the page."""
import datetime
import os
import socket
import subprocess
import sys
import threading
import time
import webbrowser
from pathlib import Path

from websocketlite.examples.tradingdesk.shared import infrastructure as desk

_NODES = (("hub", "Hub", desk.HUB, 90), ("db", "Db", desk.DB, 33), ("orders", "Orders", desk.ORDERS, 93), ("market", "MarketData", desk.MARKET_DATA, 96),
          ("desks", "Desk", None, 92), ("gateway", "Gateway", desk.PAGE, 95))
"""The processes, in the order they start: what stands before their lines, project, port, the terminal's number of the color."""
_lock = threading.Lock()
"""One line at a time."""


def write(name, color, line):
    """Prints a line with the time and, in its color, who wrote it."""
    with _lock:
        print(f"\x1b[90m{datetime.datetime.now():%Y-%m-%d %H:%M:%S.%f}"[:-3] + f" \x1b[{color}m{f'[{name}]':<11}\x1b[0m{line}", flush=True)


def is_listening(port):
    """Whether something listens on a port."""
    try:
        socket.create_connection(("localhost", port), 0.5).close()
        return True
    except OSError:
        return False


def show(name, color, process):
    """Prints what a node prints."""
    for line in process.stdout:
        write(name, color, line.rstrip())
    write(name, color, "exited.")


def wait_for(name, port, process):
    """Waits until a node listens, at most 30 seconds."""
    until = time.monotonic() + 30
    while time.monotonic() < until:
        if process.poll() is not None:
            write("launcher", 97, f"{name} exited before it listened on port {port}.")
            return False
        if is_listening(port):
            return True
        time.sleep(0.2)
    write("launcher", 97, f"{name} does not listen on port {port} after 30 s.")
    return False


def main():
    """Runs until Ctrl+C. "--no-browser" leaves the browser alone."""
    if sys.platform == "win32":
        # Lets an older console show the colors.
        os.system("")
    used = next((port for _, _, port, _ in _NODES if port is not None and is_listening(port)), None)
    if used is not None:
        write("launcher", 97, f"Port {used} is in use: is another copy of the desk running?")
        return
    source = Path(__file__).resolve().parents[1]
    # What the nodes store goes to out/data and out/storage.
    out = source.parent / "out"
    out.mkdir(exist_ok=True)
    running = []
    # The nodes end by themselves when this process does.
    for name, project, port, color in _NODES:
        process = desk.child(source / f"WebSocketLite.Examples.TradingDesk.{project}" / "program.py", cwd=out, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                             text=True, encoding="utf-8", errors="replace", env={**os.environ, "PYTHONIOENCODING": "utf-8"})
        running.append(process)
        threading.Thread(target=show, args=(name, color, process), daemon=True).start()
        if port is not None and not wait_for(name, port, process):
            write("launcher", 97, "Stopping.")
            return
    write("launcher", 97, f"all up: open {desk.GATEWAY_URL} (alice / alice-demo, bob / bob-demo, carol / carol-demo). Ctrl+C stops everything.")
    if "--no-browser" not in sys.argv:
        webbrowser.open(desk.GATEWAY_URL)
    while any(process.poll() is None for process in running):
        time.sleep(1)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
