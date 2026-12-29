// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.

import { clock, fill, h, text } from "../dom.js";
import { messageOf } from "../errors.js";

/** The CSS class of a line of each kind. */
const CSS = { whisperin: "whisper", whisperout: "whisper", notice: "notice", presence: "presence", system: "system", chat: "said" };
/** Who said a line. */
const SPEAKER = { whisperin: from => `${from} \u2192 you:`, whisperout: from => `you \u2192 ${from}:`, chat: from => `${from}:`, presence: from => from };

/** The floor chat, docked on the right of every page: who is on the floor, the chat (floor lines, whispers, notices, sign-ins and
 * sign-outs) and the box to say something to everyone or to one trader. Closed, it is a thin bar with the count of lines that came
 * meanwhile. */
export class ChatDock {
    #floor;
    #user;
    /** Whom to write to (empty: the floor). */
    #to = "";
    /** What the lists were drawn from. */
    #traders = null;
    #shown = /** @type {object[]} */ ([]);

    #online = h("span.muted");
    #names = h("div.traders");
    #lines = h("div.chat");
    #error = h("div.error", { hidden: true });
    #target = h("select", { onchange: () => this.#choose(this.#target.value) });
    #say = h("input", { type: "text", placeholder: "Message", onkeydown: event => { if (event.key === "Enter") { this.#send(); } } });
    #open;
    /** The dock. */
    element = h("aside.dock");

    constructor(floor, user, signal) {
        this.#floor = floor;
        this.#user = user;
        this.#open = [
            h("div.dock-head", null, h("h3", null, "Floor chat ", this.#online),
                h("button.close", { title: "Close the chat", onclick: event => { event.stopPropagation(); floor.setChatOpen(false); } }, "\u2715")),
            this.#names, this.#lines, this.#error,
            h("div.compose", null, this.#target, this.#say, h("button", { onclick: () => this.#send() }, "Send"))];
        this.element.onclick = () => {
            if (!floor.isChatOpen) {
                floor.setChatOpen(true);
            }
        };
        floor.addEventListener("changed", () => this.#refresh(), { signal });
        this.#refresh();
    }

    /** Shows what the floor has: only new lines are drawn, and the traders when they changed. */
    #refresh() {
        const { traders, lines, isChatOpen, unread } = this.#floor;
        this.element.classList.toggle("closed", !isChatOpen);
        this.element.title = isChatOpen ? "" : "Open the floor chat";
        if (!isChatOpen) {
            fill(this.element, h("span.dock-title", null, "Chat"), unread > 0 && h("span.badge", null, String(unread)), h("span.muted", null, `${traders.length} online`));
            return;
        }
        const wasClosed = this.element.firstChild !== this.#open[0];
        if (wasClosed) {
            fill(this.element, this.#open);
        }
        if (traders !== this.#traders) {
            this.#traders = traders;
            text(this.#online, `(${traders.length} online)`);
            this.#showTraders();
        }

        // The floor drops its oldest lines and adds new ones: so do the elements.
        let isNew = wasClosed;
        while (this.#shown.length !== 0 && this.#shown[0] !== lines[0]) {
            this.#shown.shift();
            this.#lines.firstChild.remove();
        }
        for (let i = this.#shown.length; i < lines.length; i++) {
            this.#shown.push(lines[i]);
            this.#lines.append(this.#line(lines[i]));
            isNew = true;
        }
        if (isNew) {
            // Once it is on the page and laid out: the newest line in view.
            requestAnimationFrame(() => { this.#lines.scrollTop = this.#lines.scrollHeight; });
        }
    }

    /** A line of the chat. */
    #line({ time, kind, from, text }) {
        return h(`div.${CSS[kind]}`, null, h("span.muted", null, clock(time)), kind in SPEAKER && h("b", null, SPEAKER[kind](from)), text);
    }

    /** The traders on the floor, and whom to write to. */
    #showTraders() {
        const user = this.#user;
        if (!this.#traders.includes(this.#to)) {
            this.#to = "";
        }
        fill(this.#names, this.#traders.map(name => {
            const isMe = name === user, trader = h("span.trader", { title: isMe ? "You" : `Write to ${name} privately` }, name);
            trader.classList.toggle("me", isMe);
            trader.classList.toggle("to", name === this.#to);
            if (!isMe) {
                // A click writes to them privately, another one to everyone.
                trader.onclick = () => this.#choose(this.#to === name ? "" : name);
            }
            return trader;
        }));
        fill(this.#target, h("option", { value: "" }, "Everyone"),
            this.#traders.filter(name => name !== user).map(name => h("option", { value: name }, `${name} (private)`)));
        this.#target.value = this.#to;
    }

    /** Chooses whom to write to. */
    #choose(name) {
        this.#to = name;
        this.#showTraders();
    }

    /** Says what is in the box to the floor, or whispers it to the chosen trader's app. */
    async #send() {
        const said = this.#say.value.trim();
        if (said === "") {
            return;
        }
        this.#error.hidden = true;
        try {
            await this.#floor.send(this.#to, said);
            this.#say.value = "";
        }
        catch (error) {
            this.#error.textContent = messageOf(error);
            this.#error.hidden = false;
        }
    }
}
