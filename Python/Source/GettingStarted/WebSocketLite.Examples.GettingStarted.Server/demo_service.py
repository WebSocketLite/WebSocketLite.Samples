# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""The server side of IDemoService."""
import random
from datetime import datetime, timezone

from websocketlite.examples.gettingstarted.shared import DemoServiceBase, DemoServiceGroup, GetPriceResponse, GetUpperLowerCaseResponse


class DemoService(DemoServiceBase):
    """Every client's channel gets an instance of its own, and self.channel leads back to that client.

    What a method returns goes back to the caller.
    """

    async def authenticate_async(self, user_name, password):
        """Any name with the password "demo": the name becomes the channel's user."""
        if password != "demo" or not user_name.strip():
            return None
        self.channel.set_user(user_name)
        print(f"{user_name} signed in")
        return f"Welcome, {user_name}"

    async def send_message_async(self, text):
        """Passes the line to every client (the sender too) with one group send: serialized once for all of them."""
        user = self.channel.user
        if user is None:
            raise PermissionError("Authenticate first.")
        print(f"[{user}] {text}")
        DemoServiceGroup(self.channel.groups.all).message_one_way(user, text)

    async def message_async(self, user, text):
        """Clients do not send it (it goes from the server to them)."""

    async def get_upper_lower_case_async(self, text):
        """The text in upper and lower case."""
        return GetUpperLowerCaseResponse(text.upper(), text.lower())

    async def get_price_async(self, symbol):
        """A random price."""
        return GetPriceResponse(symbol.upper(), round(100 + random.random() * 50, 4), datetime.now(timezone.utc))

    async def sum_async(self, a, b, c):
        """a + b + c."""
        return a + b + c

    async def upload_async(self, file_name, data):
        """Counts the bytes (a real server would store them)."""
        print(f"{file_name}: {len(data):,} bytes")
        return len(data)
