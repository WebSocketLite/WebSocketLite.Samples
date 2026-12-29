// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.

import { dateAndTime, fill, h, text } from "../dom.js";
import { ArchitectureView } from "./architecture-view.js";
import { ChatDock } from "./chat-dock.js";
import { FeaturesView } from "./features-view.js";

/** Milliseconds that a pop-up stays, and how many there are at most. */
const TOAST_TIME = 6000, MAX_TOASTS = 4;

/** Every page but the login page: the header with the pages, the page, the floor chat docked on the right and pop-ups. The floor
 * belongs to the session, not to a page, so the chat and its notifications carry on while the trader moves around. */
export class MainLayout {
    #stop = new AbortController();
    #main = h("main");
    #toasts = h("div.toasts", { ariaLive: "polite" });
    /** To the same page of the Blazor app, which has the page under "/" and takes the sign-in over. */
    #switch = h("a.arch-link", { id: "switch", title: "The same app in Blazor; you stay signed in" }, "Blazor version");
    #links;
    #floor;
    /** The page that is shown. */
    #page = null;

    constructor(app, session, go) {
        const { signIn, floor } = session, status = h("span.muted");
        this.#floor = floor;
        this.#links = { "": h("a", { href: "#" }, "Desk"), account: h("a", { href: "#account" }, "Account") };
        const open = View => event => {
            event.preventDefault();
            new View(session);
        };
        const root = h("div.app", null,
            h("div.header", null,
                h("b", null, signIn.displayName),
                h("span.muted", null, signIn.account + (signIn.previousLoginUtc === null ? ", first login" : `, last login ${dateAndTime(signIn.previousLoginUtc)}`)),
                h("nav", null, this.#links[""], this.#links.account),
                h("a.arch-link", { href: "../architecture.svg", onclick: open(ArchitectureView) }, "Architecture"),
                h("a.arch-link", { href: "#", onclick: open(FeaturesView) }, "Features"),
                this.#switch,
                status,
                h("button.signout", { onclick: () => session.signOut(null).then(() => go("login")) }, "Sign out")),
            this.#main, new ChatDock(floor, signIn.account, this.#stop.signal).element);

        const refresh = () => {
            root.classList.toggle("chat-closed", !floor.isChatOpen);
            text(status, floor.status);
        };
        floor.addEventListener("changed", refresh, { signal: this.#stop.signal });
        floor.addEventListener("notified", event => this.#notify(/** @type {CustomEvent} */ (event).detail), { signal: this.#stop.signal });
        refresh();
        fill(app, root, this.#toasts);
    }

    /** Shows a page in the layout. */
    show(page, name) {
        this.#page?.close();
        this.#page = page;
        document.title = page.title;
        fill(this.#main, page.element);
        this.#switch.href = `../${name}`;
        for (const link in this.#links) {
            this.#links[link].classList.toggle("active", link === name);
        }
    }

    /** Shows a pop-up for a while; a click on it opens the chat. */
    #notify({ kind, from, text }) {
        const toast = h(`div.toast.${kind}`, { onclick: () => { toast.remove(); this.#floor.setChatOpen(true); } },
            h("b", null, kind === "whisperin" ? `${from} (private)` : kind === "notice" ? "Desk" : from), h("span", null, text));
        this.#toasts.append(toast);
        if (this.#toasts.childElementCount > MAX_TOASTS) {
            this.#toasts.firstChild.remove();
        }
        setTimeout(() => toast.remove(), TOAST_TIME);
    }

    /** Stops the page and listening to the floor. */
    close() {
        this.#page?.close();
        this.#stop.abort();
    }
}
