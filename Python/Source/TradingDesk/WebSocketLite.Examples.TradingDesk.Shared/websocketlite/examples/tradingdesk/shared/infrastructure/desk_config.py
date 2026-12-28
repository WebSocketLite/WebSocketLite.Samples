# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""The whole desk in one file: every process takes its endpoint from here.

The values are those of TradingDesk.json of the .NET sample, so a node of either can take the place of the other's.
"""
import base64

from websocketlite import RpcMeshOptions
from websocketlite.examples.tradingdesk.shared.contracts import DeskProxy

HUB = 9300
"""Where the hub listens, which links all agents."""
ORDERS = 9301
"""Where the orders node listens: the durable queues and the execution journal."""
MARKET_DATA = 9302
"""Where the market data node listens."""
DB = 9303
"""Where the database node listens."""
PAGE = 7443
"""Where the gateway serves the page."""
APPS = 7444
"""Where the gateway takes the links of the apps (wss)."""
GATEWAY_URL = f"https://localhost:{PAGE}"
"""What to open in the browser."""

TOKEN_KEY = base64.b64decode("n+jeXzmfkq6rdEKibsqKNR2VMgqfLE73cM2/bty1M88=")
"""Signs the traders' tokens. A sample: generate your own for anything real."""
DATABASE = "data/tradingdesk.db"
"""The database of the db node, below the folder it runs in."""
STORAGE = "storage"
"""The queues and the journal of the orders node."""
TRADERS = (("alice", "Alice Martin", "alice-demo"), ("bob", "Bob Chen", "bob-demo"), ("carol", "Carol Diaz", "carol-demo"))
"""Added by the db node on its first start: account, name, password."""
MAX_ORDER_QUANTITY = 1_000_000
"""The largest order the execution workers take; larger ones are refused on every attempt and end as Rejected."""

__all__ = ["HUB", "ORDERS", "MARKET_DATA", "DB", "PAGE", "APPS", "GATEWAY_URL", "TOKEN_KEY", "DATABASE", "STORAGE", "TRADERS",
           "MAX_ORDER_QUANTITY", "uri", "agent", "options"]


def uri(port):
    """The address of a node."""
    return f"ws://localhost:{port}/ws"


def agent(call_sign, role, is_in_market, **more):
    """The agent of a node.

    backend: every agent. market: what browser apps may reach through the gateway (market data, the apps). All of them link to the
    hub; which networks an agent is in decides who finds it.
    """
    networks = {"backend": "open", "market": "open"} if is_in_market else {"backend": "open"}
    settings = {"seeds": [uri(HUB)], **more}
    return RpcMeshOptions(call_sign, roles=[role], networks=networks, keys=dict.fromkeys(networks, "open"), **settings)


def options(mesh):
    """The settings behind the gateway, for RpcServer.

    Plain links (no TLS, no link encryption, no compression: the defaults) on a trusted network. Methods with RequireEncryption are
    encrypted on them anyway. Unix sockets off, so the hops are WebSockets on one machine too. zstd for the methods that require
    compression: browsers have no Brotli. The contracts are named for the nodes that pass channels on without hosting a service.
    """
    return {"mesh": mesh, "unix_socket": False, "required_compression": "zstd", "contracts": [DeskProxy.CONTRACTS]}
