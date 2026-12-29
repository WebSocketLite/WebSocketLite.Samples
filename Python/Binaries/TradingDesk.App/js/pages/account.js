// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.

import { dateAndTime, fill, h, text } from "../dom.js";

/** When a token expires, as it says (for display; the gateway checks it): its first 8 bytes are the seconds since 1970. */
function expires(token) {
    return new Date(Number(new DataView(token.buffer, token.byteOffset, 8).getBigInt64(0, true)) * 1000);
}

/** The trader's account: who is signed in, the sign-in and the link, and who else is on the floor. A second page, so the chat docked
 * on the right can be seen following the trader (it belongs to the session, not to a page). */
export class AccountPage {
    /** The page's title. */
    title = "Account - trading desk";
    #stop = new AbortController();

    constructor(session) {
        const { signIn, floor } = session, seen = Number(localStorage.getItem(`wsl-desk:${signIn.account}:seen`) ?? 0);
        const status = h("td"), traders = h("div.traders");
        const row = (name, ...value) => h("tr", null, h("th", null, name), h("td", null, ...value));
        this.element = h("div.page", null,
            h("h2", null, signIn.displayName),
            h("table.facts", null,
                row("Account", signIn.account),
                row("Previous login", signIn.previousLoginUtc === null ? "This is your first" : dateAndTime(signIn.previousLoginUtc)),
                row("Sign-in valid until", `${dateAndTime(expires(signIn.token))} `, h("span.muted", null, "(a signed token, checked once per channel by the gateway)")),
                row("Call sign", h("code", null, `@${signIn.callSign}`), " ", h("span.muted", null, "(other apps send private messages there, relayed by the gateway)")),
                h("tr", null, h("th", null, "Link"), status),
                row("Execution reports", seen === 0 ? "None shown in this browser yet" : `Shown in this browser up to #${seen}`)),
            h("h3", null, "On the floor"), traders,
            h("p.muted", null, "The floor chat on the right comes with you to every page: it lives in the tab's session, with the floor channel, not in a page. " +
                "Sign-ins and sign-outs of other traders pop up wherever you are; a click on a pop-up opens the chat."));

        const refresh = () => {
            text(status, floor.status);
            fill(traders, floor.traders.map(name => h(name === signIn.account ? "span.trader.me" : "span.trader", null, name)));
        };
        floor.addEventListener("changed", refresh, { signal: this.#stop.signal });
        refresh();
    }

    /** Stops listening to the floor. */
    close() {
        this.#stop.abort();
    }
}
