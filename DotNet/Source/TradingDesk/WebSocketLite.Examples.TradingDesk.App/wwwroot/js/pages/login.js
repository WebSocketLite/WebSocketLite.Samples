// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.

import { h, fill } from "../dom.js";
import { messageOf } from "../errors.js";

/** localStorage key of the last account signed in from this browser (filled in next time). */
const LAST_ACCOUNT_KEY = "wsl-desk:last-account";

/** Signs in with an account and its password. */
export class LoginPage {
    /** Shows itself in the page; goes straight to the desk when this tab is signed in. */
    constructor(app, session, go) {
        document.title = "Sign in - WebSocketLite trading desk";
        if (session.isSignedIn) {
            go("");
            return;
        }
        let isBusy = false;
        const account = h("input", { id: "account", type: "text", autocomplete: "username", autocapitalize: "none", spellcheck: false, oninput: refresh,
            value: localStorage.getItem(LAST_ACCOUNT_KEY) ?? "" });
        const password = h("input", { id: "password", type: "password", autocomplete: "current-password", oninput: refresh });
        const button = h("button", { type: "submit" });
        const failure = h("div.error", { role: "alert" });

        /** The state of the form. */
        function refresh() {
            account.disabled = password.disabled = isBusy;
            button.disabled = isBusy || account.value.trim() === "" || password.value === "";
            button.textContent = isBusy ? "Signing in..." : "Sign in";
        }

        /** Shows an error, or none. */
        function fail(message) {
            failure.textContent = message ?? "";
            failure.hidden = message === null;
        }

        /** Signs in and opens the desk; on a refusal stays here with the message and clears the password. */
        async function signIn(event) {
            event.preventDefault();
            // Accounts are lower case: the client's name must be the account exactly (it names the app's child agent).
            const name = account.value.trim().toLowerCase();
            if (isBusy || name === "" || password.value === "") {
                return;
            }
            isBusy = true;
            fail(null);
            refresh();
            try {
                await session.signInAs(name, password.value);
                localStorage.setItem(LAST_ACCOUNT_KEY, name);
                go("");
            }
            catch (error) {
                fail(messageOf(error));
                password.value = "";
            }
            finally {
                isBusy = false;
                refresh();
            }
        }

        const sample = (name, last) => [h("code", null, name), " / ", h("code", null, `${name}-demo`), last];
        fill(app, h("div.login", null, h("form.login-card", { onsubmit: signIn },
            h("h2", null, "Trading desk"),
            h("p.muted", null, "Sign in with your trader account. The gateway checks it with the accounts database."),
            h("label", { htmlFor: "account" }, "Account"), account,
            h("label", { htmlFor: "password" }, "Password"), password,
            button, failure,
            h("div.muted.hint", null, "Sample traders: ", ...sample("alice", ", "), ...sample("bob", ", "), ...sample("carol", ". "),
                "Open up to three windows and sign in as different traders."),
            h("div.muted.hint", null, "This is the JavaScript version. ", h("a.arch-link", { href: "../login" }, "Blazor version")))));
        fail(session.endedBecause);
        refresh();
        (account.value === "" ? account : password).focus();
    }

    /** Nothing to stop. */
    close() {
    }
}
