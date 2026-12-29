// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.

import { h } from "../dom.js";

/** A pop-up over the page: Esc, the close button or a click outside closes it. */
export class PopUp {
    /** kind: a further CSS class. title: what its bar begins with. */
    constructor(kind, title, bar, content) {
        this.box = h(`div.arch${kind}`, { tabIndex: 0, onclick: event => event.stopPropagation(), onkeydown: event => this.key(event.key) },
            h("div.arch-bar", null, h("b", null, title), ...bar, h("button.arch-close", { title: "Close (Esc)", onclick: () => this.close() }, "\u2715")),
            content);
        this.backdrop = h("div.arch-backdrop", { onclick: () => this.close() }, this.box);
        document.getElementById("app").append(this.backdrop);
        this.box.focus();
    }

    /** A key was pressed in it. */
    key(name) {
        if (name === "Escape") {
            this.close();
        }
    }

    /** Closes it. */
    close() {
        this.backdrop.remove();
    }
}
