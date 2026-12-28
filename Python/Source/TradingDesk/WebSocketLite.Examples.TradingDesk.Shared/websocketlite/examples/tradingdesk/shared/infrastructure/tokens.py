# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""Sign-in tokens: expiry (8 bytes, Unix seconds), user, HMAC-SHA256 of both."""
import hashlib
import hmac
import struct
import time

_MAC = 32
"""Bytes of the HMAC."""


class UnauthorizedAccessException(Exception):
    """Nobody signed in, or with a wrong password. The app knows it by its name, which is that of the .NET exception."""


def issue(key, user, seconds):
    """A token for a user."""
    body = struct.pack("<q", int(time.time()) + seconds) + user.encode()
    return body + hmac.digest(key, body, hashlib.sha256)


def verify(key, token):
    """For how many seconds a token is still valid; 0 when it is not."""
    if token is None or len(token) < 8 + _MAC or not hmac.compare_digest(hmac.digest(key, token[:-_MAC], hashlib.sha256), token[-_MAC:]):
        return 0
    return max(0, struct.unpack_from("<q", token)[0] - time.time())


def user_of(token):
    """The user of a token that was verified."""
    return token[8:-_MAC].decode()
