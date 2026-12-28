# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""Sends to the floor from the orders node."""
from websocketlite.examples.tradingdesk.shared.contracts import FloorBase, FloorGroup
from websocketlite.examples.tradingdesk.shared.models import ExecType, TapePrint


class FloorCalls(FloorBase):
    """IFloor without anyone to answer: the node hosts the service only to have its groups."""

    async def _not_here(self, *_):
        """What the apps call is on the gateway."""
        raise NotImplementedError("This node does not have the method.")

    join_async = leave_async = traders_async = say_async = print_async = chat_async = presence_async = notice_async = _not_here


class FloorFeed:
    """The apps are members at the gateway, but the group spans the mesh, so one send from this node reaches them."""

    def __init__(self, server):
        self._groups = server.groups(FloorGroup)
        # The same network as the floor on the gateway, else the groups do not meet.
        self._groups.network = "backend"
        self._floor = FloorGroup(self._groups["floor"])

    def tape(self, report):
        """Puts a fill on the tape."""
        if report.type != ExecType.REJECTED:
            self._floor.print_one_way(TapePrint(report.symbol, report.side, report.last_qty, report.last_px, report.executed_by, report.transact_time_utc))

    def tell(self, account, text):
        """A note to every tab of an account."""
        FloorGroup(self._groups.user(account)).notice_one_way(text)
