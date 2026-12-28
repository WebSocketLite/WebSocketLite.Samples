# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""The floor on the gateway, where the apps are members."""
from auth import authorize, vouch
from websocketlite.examples.tradingdesk.shared.contracts import FloorBase, FloorGroup
from websocketlite.examples.tradingdesk.shared.models import PresenceChange


class Floor:
    """What all channels of the floor share.

    "floor" is a mesh group (this endpoint is a mesh agent): the orders node sends fills to it from its own copy of the service. Presence
    comes from the group's on_changed, chat goes to the group, notices to user(account), which is every tab of one trader. A member whose
    link drops stays a member for the grace period and is restored when it reconnects, without joining again.
    """

    def __init__(self, server):
        self._groups = server.groups(FloorGroup)
        # The network the floor lives in: "backend", the one the orders node shares (the gateway is in two).
        self._groups.network = "backend"
        self._group = self._groups["floor"]
        self._group.on_changed(self._changed)
        self._floor = FloorGroup(self._group)
        self._counted = {}
        """The members counted as tabs, with their account."""
        self._tabs = {}
        """Tabs per account: presence is announced when the first joins and when the last leaves."""
        self._leaving = set()
        """Members that called leave: their leaving is a sign-out, not a lost link."""

    def join(self, channel, resumed):
        """Joins a channel.

        Apps call it again after a reconnect: a membership survives a dropped link (with the channel's user), and after a gateway restart the
        app's reconnect names the floor again (the membership comes back), but the channel's user and the app's child agent are gone. The
        first tab of a trader makes the others see "signed in" (or "back").
        """
        user = authorize(channel)
        # Counted before it is added, so that _changed finds it counted and the others see "signed in", not "back". Also counts a member the
        # reconnect put back before its user was known.
        self._count(channel, user, PresenceChange.BACK if resumed else PresenceChange.SIGNED_IN)
        self._group.add(channel)
        vouch(channel, user)

    def leave(self, channel):
        """Leaves the floor: when it was the trader's last tab, the others see "signed out"."""
        authorize(channel)
        self._leaving.add(channel)
        if not self._group.remove(channel):
            # Not a member (left already): nothing will tell of a change.
            self._leaving.discard(channel)

    def traders(self, channel):
        """The traders with an app on the floor (on this gateway), in name order."""
        authorize(channel)
        return sorted(self._tabs)

    def say(self, channel, text):
        """A chat line to everyone on the floor."""
        self._floor.chat_one_way(authorize(channel), text[:500])

    def tell(self, account, text):
        """A note to every tab of an account."""
        FloorGroup(self._groups.user(account)).notice_one_way(text)

    def _changed(self, channel, joined):
        """A member joined or left (a lost link removes it; the reconnect puts it back): presence for the others."""
        if joined:
            # Its user is known when the reconnect brought it back (else join counts it).
            if channel.user is not None:
                self._count(channel, channel.user, PresenceChange.BACK)
            return
        change = PresenceChange.SIGNED_OUT if channel in self._leaving else PresenceChange.DISCONNECTED
        self._leaving.discard(channel)
        account = self._counted.pop(channel, None)
        if account is None:
            return
        self._tabs[account] -= 1
        if not self._tabs[account]:
            del self._tabs[account]
            self._floor.presence_one_way(account, change)

    def _count(self, channel, user, change):
        """Counts a channel as a tab of a user once; the first tab of the trader tells the floor (its own app ignores its own presence)."""
        if channel in self._counted:
            return
        self._counted[channel] = user
        self._tabs[user] = self._tabs.get(user, 0) + 1
        if self._tabs[user] == 1:
            self._floor.presence_one_way(user, change)


class FloorService(FloorBase):
    """What the apps call of the floor; every channel has its own instance, and all of them the same Floor."""

    floor = None
    """The floor."""

    async def join_async(self, resumed):
        """Joins the channel to the floor (it must carry a valid token)."""
        self.floor.join(self.channel, resumed)

    async def leave_async(self):
        """Leaves the floor before the app signs out."""
        self.floor.leave(self.channel)

    async def traders_async(self):
        """The traders with an app on the floor, in name order."""
        return self.floor.traders(self.channel)

    async def say_async(self, text):
        """A chat line to everyone on the floor, the sender included (its echo is its confirmation)."""
        self.floor.say(self.channel, text)

    async def _to_apps(self, *_):
        """What the apps get nobody calls here."""
        raise NotImplementedError("The gateway sends these.")

    print_async = chat_async = presence_async = notice_async = _to_apps
