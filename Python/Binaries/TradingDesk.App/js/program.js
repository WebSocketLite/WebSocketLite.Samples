// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.

// The trading desk in plain JavaScript: the same app as the Blazor one, file by file, with the same look. No framework and no
// build: the browser loads these modules as they are. Pages are chosen by the hash (#, #account, #login), so that any web
// server can serve them.

import { MainLayout } from "./layout/main-layout.js";
import { AccountPage } from "./pages/account.js";
import { LoginPage } from "./pages/login.js";
import { TradingPage } from "./pages/trading.js";
import { TraderSession } from "./trader-session.js";

const app = document.getElementById("app");
/** The signed-in trader of this tab and the link to the gateway. */
const session = new TraderSession();
/** What is shown: the login page or the layout with a page in it. */
let shown = /** @type {{ close(): void } | null} */ (null);
/** Counts the visits, so that one that waited for the session does not show its page over a later one. */
let visit = 0;

/** Goes to a page: "", "account" or "login". */
function go(page) {
    if (location.hash.slice(1) === page) {
        show();
    }
    else {
        location.hash = page;
    }
}

/** Shows the page of the address. */
async function show() {
    const now = ++visit, page = location.hash.slice(1);
    if (page === "login") {
        shown?.close();
        shown = new LoginPage(app, session, go);
        return;
    }
    if (!(shown instanceof MainLayout)) {
        shown?.close();
        shown = null;
        const waiting = document.createElement("div");
        waiting.className = "signin";
        waiting.innerHTML = "<span class=\"muted\">Connecting...</span>";
        app.replaceChildren(waiting);
        const isOpen = await session.open();
        if (now !== visit) {
            return;
        }
        if (!isOpen) {
            go("login");
            return;
        }
        shown = new MainLayout(app, session, go);
    }
    shown.show(page === "account" ? new AccountPage(session) : new TradingPage(session), page);
}

addEventListener("hashchange", show);
show();
