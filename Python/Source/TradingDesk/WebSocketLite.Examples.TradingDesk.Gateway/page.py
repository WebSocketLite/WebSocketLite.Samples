# Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
# Sample code under the MIT License: use, copy and change it freely, in any project.
# The WebSocketLite packages it uses have their own license. See LICENSE.txt.
"""Serves the app: the files of ../Binaries/TradingDesk.App, which is the Blazor app of the .NET sample, already built."""
import functools
import http.server
import io
import json
import threading
from pathlib import Path


class _Page(http.server.SimpleHTTPRequestHandler):
    """The files of a folder, and the app's settings: where it dials."""

    protocol_version = "HTTP/1.1"
    # Not from the system, which may have others.
    extensions_map = {".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm",
                      ".svg": "image/svg+xml", "": "application/octet-stream"}
    settings = b""

    def send_head(self):
        """Answers a request; returns what to send behind the headers."""
        path = self.path.partition("?")[0]
        if path == "/appsettings.json":
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(self.settings)))
            self.end_headers()
            return io.BytesIO(self.settings)
        if "." not in path:
            # A page of the app: it finds its own way from index.html.
            self.path = "/index.html"
        return super().send_head()

    def end_headers(self):
        """Newer files are seen at once."""
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, *_):
        """Says nothing."""


class _Server(http.server.ThreadingHTTPServer):
    """Serves over HTTPS. The TLS handshake is done by the thread of each connection, not by the one that accepts them all."""

    def handle_error(self, *_):
        """Says nothing: a browser that does not trust the certificate, or the launcher's look at the port."""


def start(port, apps, tls):
    """Listens on this machine alone, on threads of its own: only the files of the page go this way."""
    folder = Path(__file__).resolve().parents[3] / "Binaries" / "TradingDesk.App"
    if not (folder / "index.html").is_file():
        raise FileNotFoundError(f"The app is not at {folder}")
    _Page.settings = json.dumps({"TradingDesk": {"Backend": "Python"},
                                 "Rpc": {"Endpoints": {"gateway": {"Dial": [{"Host": "localhost", "Port": apps}], "UseTls": True}}}}).encode()
    server = _Server(("localhost", port), functools.partial(_Page, directory=folder))
    server.socket = tls.wrap_socket(server.socket, server_side=True, do_handshake_on_connect=False)
    threading.Thread(target=server.serve_forever, daemon=True).start()
