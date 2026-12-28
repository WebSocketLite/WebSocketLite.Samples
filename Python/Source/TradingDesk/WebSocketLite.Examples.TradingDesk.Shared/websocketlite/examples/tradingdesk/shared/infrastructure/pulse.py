# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""Wakes everyone who waits for a change."""
import asyncio


class Pulse:
    """One call for any number of waiting streams, and none misses a change."""

    def __init__(self):
        self.count = 0
        """How many changes there were: read it before the data, then give it to wait."""
        self._changed = asyncio.Event()

    def fire(self):
        """Tells of a change."""
        self.count += 1
        changed, self._changed = self._changed, asyncio.Event()
        changed.set()

    async def wait(self, seen):
        """Waits until there was a change after the given count."""
        while self.count == seen:
            await self._changed.wait()
