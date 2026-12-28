# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""Checks the sign-in token a channel carries, once per channel and token."""
from websocketlite.examples.tradingdesk.shared.infrastructure import TOKEN_KEY, UnauthorizedAccessException, user_of, verify


def authorize(channel):
    """The user of a channel's token, or an UnauthorizedAccessException.

    The first call on a channel verifies the HMAC and remembers the decision (trust) and the user; later calls compare a reference and
    look at the clock.
    """
    if channel.trust == 1 and channel.user is not None:
        return channel.user
    token = channel.token
    left = verify(TOKEN_KEY, token)
    if not left:
        # Refusals are remembered briefly too, so a bad token is not checked again on every call.
        channel.set_trust(token, 0, 10)
        raise UnauthorizedAccessException("Sign in first (the channel has no valid token).")
    user = user_of(token)
    channel.set_user(user)
    channel.set_trust(token, 1, left)
    return user


def vouch(channel, user):
    """Makes the app of a user the gateway's child agent "gateway/<user>", so other apps reach it peer to peer through the gateway.

    Only when the app's endpoint name is the signed-in user (the name is what identifies a child), so an app gets only its own.
    Called at sign-in and again when an app joins the floor after the gateway restarted (a child list lives in memory). Returns the
    call sign, or an empty string.
    """
    peer = channel.peer
    return peer.server.mesh.add_child(user, roles=["trader"], description="Trader app") if peer.remote_name == user else ""
