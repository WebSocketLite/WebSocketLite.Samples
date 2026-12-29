// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.

import { RpcClient, RpcConnectionMode, RpcDateTime, RpcDisconnectReason } from "websocketlite";
import { DeskProxy } from "contract";
import { isUnauthorized, messageOf, within } from "./errors.js";
import { TraderFloor } from "./trader-floor.js";
import { TraderService } from "./trader-service.js";

/** sessionStorage key of the saved sign-in: the same as that of the Blazor app, with the same content, so a tab that switches
 * between the two stays signed in. */
const STORAGE_KEY = "wsl-desk:session";
/** Milliseconds to wait for the gateway. */
const CONNECT_TIME = 15000;

/** Reads the settings the gateway serves to its apps (appsettings.json next to the Blazor app): where to dial. */
async function settings() {
    const at = { host: "localhost", port: 7444, backend: "" };
    try {
        const response = await fetch("../appsettings.json");
        if (response.ok) {
            // The file may have lines of comments, which .NET allows.
            const json = JSON.parse((await response.text()).replace(/^\s*\/\/.*$/gm, ""));
            const dial = json.Rpc?.Endpoints?.gateway?.Dial?.[0];
            at.host = dial?.Host ?? at.host;
            at.port = dial?.Port ?? at.port;
            at.backend = json.TradingDesk?.Backend ?? "";
        }
    }
    catch {
        // Not served by a gateway: the usual address.
    }
    return at;
}

/**
 * The signed-in trader of this tab: the link to the gateway (an RpcClient whose name is the account, so the gateway can list the
 * app as its child agent), the token from SignIn and the floor (chat, presence, tape), which lives as long as the sign-in, so the
 * chat follows the trader to every page. The token is kept in sessionStorage (per tab), so a reload signs in again without the
 * password until the token expires, and three tabs can hold three different traders.
 */
export class TraderSession {
    /** The link to the gateway, or null when signed out. */
    client = /** @type {RpcClient | null} */ (null);
    /** The sign-in: account, token, callSign, displayName, previousLoginUtc; or null when signed out. */
    signIn = null;
    /** Why the last session ended (shown by the login page), or null. */
    endedBecause = /** @type {string | null} */ (null);
    /** The floor once open succeeded, null before and after sign-out. */
    floor = /** @type {TraderFloor | null} */ (null);
    /** Where to dial, and the language of the nodes when it is not .NET. */
    settings = settings();

    /** The open in progress or done (one per sign-in), or null. */
    #opening = /** @type {Promise<boolean> | null} */ (null);
    /** True between a password sign-in and the floor join it leads to (the others see "signed in", not "back"). */
    #isFresh = false;

    /** True with a link and a sign-in. */
    get isSignedIn() {
        return this.client !== null && this.signIn !== null;
    }

    /** Connects as an account and signs in with the password (checked by the db node behind the gateway). Throws with the gateway's
     * message when refused. */
    async signInAs(account, password) {
        await this.signOut(null);
        const client = await this.#connect(account);
        try {
            // On a channel of its own, without a token; every channel after this one carries the token.
            const login = await DeskProxy.open(client);
            const result = await login.signInAsync(account, password);
            await login.close();
            this.client = client;
            this.signIn = result;
            this.#isFresh = true;
            sessionStorage.setItem(STORAGE_KEY, save(result));
        }
        catch (error) {
            await client.close();
            throw error;
        }
    }

    /** Makes the tab ready for a page: resumes the sign-in after a reload, opens the floor and joins it; once per sign-in. False when
     * the tab is not signed in or the token was refused: the login page then shows endedBecause. */
    open() {
        return this.#opening ??= this.#open();
    }

    async #open() {
        if (!this.isSignedIn && !await this.#resume()) {
            this.#opening = null;
            return false;
        }
        const { client, signIn } = this;
        try {
            this.floor = await TraderFloor.open(client, signIn, !this.#isFresh);
        }
        catch (error) {
            await this.signOut(isUnauthorized(error) ? "Your sign-in expired; sign in again." : messageOf(error));
            return false;
        }
        this.#isFresh = false;
        // A lost link is made again by the client on its own.
        client.onDisconnected(reason => this.floor?.setStatus(`Disconnected (${nameOf(reason)}), reconnecting...`));
        client.onReconnected(() => this.floor?.rejoin());
        return true;
    }

    /** After a page reload: connects again with the token this tab saved, without the password. False when there is none or the gateway
     * is not reachable; an expired token shows when the first channel uses it. */
    async #resume() {
        const saved = load(sessionStorage.getItem(STORAGE_KEY));
        if (saved === null) {
            return false;
        }
        try {
            this.client = await this.#connect(saved.account);
        }
        catch (error) {
            this.endedBecause = `Could not reconnect: ${messageOf(error)}`;
            return false;
        }
        this.signIn = saved;
        return true;
    }

    /** Closes the link and forgets the sign-in; the login page shows the reason. */
    async signOut(reason) {
        const { client, floor } = this;
        this.endedBecause = reason;
        this.signIn = this.client = this.floor = this.#opening = null;
        sessionStorage.removeItem(STORAGE_KEY);
        if (floor !== null) {
            try {
                await floor.leave();
            }
            catch {
                // The others see a lost link instead.
            }
            floor.close();
        }
        await client?.close();
    }

    /** Connects to the gateway under the account's name, offering the whisper service. */
    async #connect(account) {
        const { host, port } = await this.settings;
        const client = new RpcClient(`wss://${host}:${port}/ws`, account, {
            services: [() => new TraderService((from, text) => this.floor?.onWhisper(from, text))]
        });
        try {
            await within(client.connect(RpcConnectionMode.Wait), CONNECT_TIME, "The gateway does not answer.");
            return client;
        }
        catch (error) {
            await client.close();
            throw error;
        }
    }
}

/** The name of a reason, such as "Error". */
function nameOf(reason) {
    return Object.keys(RpcDisconnectReason).find(name => RpcDisconnectReason[name] === reason) ?? String(reason);
}

/** The sign-in as this tab keeps it: "account|token|call sign|previous login ticks|display name". */
function save({ account, token, callSign, previousLoginUtc, displayName }) {
    return [account, btoa(String.fromCharCode(...token)), callSign, previousLoginUtc?.toTicks() ?? "", displayName].join("|");
}

/** The sign-in that save wrote, or null when there is none or it does not parse. */
function load(saved) {
    const parts = saved?.split("|") ?? [];
    if (parts.length < 5) {
        return null;
    }
    try {
        const [account, token, callSign, ticks] = parts;
        return {
            account, callSign,
            token: Uint8Array.from(atob(token), character => character.charCodeAt(0)),
            previousLoginUtc: ticks === "" ? null : RpcDateTime.fromTicks(BigInt(ticks)),
            displayName: parts.slice(4).join("|")
        };
    }
    catch {
        return null;
    }
}
