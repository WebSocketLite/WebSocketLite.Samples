// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.

import { FloorProxy, TraderProxy } from "contract";
import { PresenceChange } from "models";
import { messageOf, within } from "./errors.js";

/** Lines kept in the chat and prints kept in the tape. */
const MAX_LINES = 100;
/** What the others see when a trader comes or goes. */
const PRESENCE = {
    [PresenceChange.SignedIn]: "signed in",
    [PresenceChange.SignedOut]: "signed out",
    [PresenceChange.Disconnected]: "lost the connection",
    [PresenceChange.Back]: "is back"
};

/**
 * A chat line. kind: "chat" (said to the whole floor), "whisperin", "whisperout" (private, from or to another trader's app),
 * "notice" (from the desk to this trader's tabs), "presence" (someone came or went) or "system" (from this app).
 * @typedef {{ time: Date, kind: string, from: string, text: string }} ChatLine
 */

/**
 * The trader's floor for the whole visit, not for one page: the floor channel (with the token), the chat, the traders on the floor,
 * the tape, and whispers to and from other traders' apps. Kept until sign-out, so the chat dock on every page shows the same lines
 * and nothing is missed while the trader moves between pages.
 * Events: "changed" (chat, traders or status), "print" (a fill, first in tape), "notified" (detail: a line worth a pop-up).
 */
export class TraderFloor extends EventTarget {
    /** The traders on the floor, in name order. */
    traders = /** @type {string[]} */ ([]);
    /** The chat, oldest first. */
    lines = /** @type {ChatLine[]} */ ([]);
    /** The tape, newest first. */
    tape = /** @type {import("models").TapePrint[]} */ ([]);
    /** The link state, for the header. */
    status = "";
    /** Whether the chat dock is open (kept across pages). */
    isChatOpen = true;
    /** Lines that came while the dock was closed. */
    unread = 0;

    #client;
    /** The floor service on the gateway, on a channel that carries the token. */
    #floor;
    /** This trader's account. */
    #user;
    /** The gateway's call sign (the parent of every app's call sign). */
    #parent;
    /** Channels to other traders' apps, by account. */
    #traders = /** @type {Map<string, TraderProxy>} */ (new Map());

    constructor(client, floor, signIn) {
        super();
        this.#client = client;
        this.#floor = floor;
        this.#user = signIn.account;
        const slash = signIn.callSign.indexOf("/");
        this.#parent = slash > 0 ? signIn.callSign.slice(0, slash) : "gateway";
        floor.onPrint(({ print }) => this.#print(print));
        floor.onChat(({ user, text }) => this.#add("chat", user, text));
        floor.onPresence(({ user, change }) => this.#presence(user, change));
        floor.onNotice(({ text }) => this.#add("notice", "desk", text));
    }

    /** Opens the floor channel with the token and joins (the first call that checks the token, so an expired one throws here).
     * isResumed: the tab came back with its saved token rather than a password sign-in. */
    static async open(client, signIn, isResumed) {
        const proxy = await FloorProxy.open(client);
        proxy.channel.token = signIn.token;
        const floor = new TraderFloor(client, proxy, signIn);
        try {
            await proxy.joinAsync(isResumed);
            floor.traders = await proxy.tradersAsync();
        }
        catch (error) {
            floor.close();
            throw error;
        }
        floor.status = `Connected over TLS as ${signIn.account} (${signIn.callSign})`;
        floor.#add("system", "desk", `Signed in. Other traders reach this app at @${signIn.callSign}.`);
        return floor;
    }

    /** Says something to the floor, or whispers it to a trader's app (peer to peer, relayed by the gateway). */
    async send(to, text) {
        if (to === "") {
            // The echo from the floor is the confirmation.
            await this.#floor.sayAsync(text);
            return;
        }
        let trader = this.#traders.get(to);
        if (trader === undefined) {
            trader = await TraderProxy.open(this.#client, { route: `@${this.#parent}/${to}` });
            this.#traders.set(to, trader);
        }
        try {
            await trader.whisperAsync(this.#user, text);
        }
        catch (error) {
            // The app went away: open a new channel next time.
            this.#traders.delete(to);
            trader.close();
            throw error;
        }
        this.#add("whisperout", to, text);
    }

    /** Opens or closes the chat dock; opening clears the unread count. */
    setChatOpen(isOpen) {
        this.isChatOpen = isOpen;
        if (isOpen) {
            this.unread = 0;
        }
        this.#changed();
    }

    /** A whisper from another trader's app (the whisper service). */
    onWhisper(from, text) {
        this.#add("whisperin", from, text);
    }

    /** Shows the link state. */
    setStatus(status) {
        this.status = status;
        this.#changed();
    }

    /** After a reconnect: channels, streams and the floor membership were restored. Joins again, a no-op after a dropped link that puts
     * the app back on the floor (and back as the gateway's child agent) when the gateway restarted. */
    async rejoin() {
        try {
            await this.#floor.joinAsync(true);
            this.traders = await this.#floor.tradersAsync();
            this.setStatus("Reconnected: channels, group memberships and streams restored");
        }
        catch (error) {
            this.setStatus(`Reconnected, but joining the floor failed: ${messageOf(error)}`);
        }
    }

    /** Leaves the floor before signing out, so the others see "signed out" rather than a lost link. */
    leave() {
        return within(this.#floor.leaveAsync(), 2000, "The gateway does not answer.");
    }

    /** Closes the floor channel and the channels to other apps. */
    close() {
        for (const trader of this.#traders.values()) {
            trader.close();
        }
        this.#traders.clear();
        this.#floor.close();
    }

    /** A trader came or went: a line, a pop-up when it is someone else, and the list again. */
    async #presence(user, change) {
        if (user !== this.#user) {
            this.#add("presence", user, PRESENCE[change] ?? "is back");
        }
        try {
            this.traders = await this.#floor.tradersAsync();
            this.#changed();
        }
        catch {
            // The next presence change asks again.
        }
    }

    /** A fill on the tape. */
    #print(print) {
        this.tape.unshift(print);
        if (this.tape.length > MAX_LINES) {
            this.tape.pop();
        }
        this.dispatchEvent(new Event("print"));
    }

    /** Adds a chat line and raises "notified" for the lines worth a pop-up. */
    #add(kind, from, text) {
        const line = { time: new Date(), kind, from, text };
        this.lines.push(line);
        if (this.lines.length > MAX_LINES) {
            this.lines.shift();
        }
        if (!this.isChatOpen && kind !== "system") {
            this.unread++;
        }
        if (kind === "presence" || kind === "whisperin" || kind === "notice" || (kind === "chat" && !this.isChatOpen && from !== this.#user)) {
            this.dispatchEvent(new CustomEvent("notified", { detail: line }));
        }
        this.#changed();
    }

    #changed() {
        this.dispatchEvent(new Event("changed"));
    }
}
