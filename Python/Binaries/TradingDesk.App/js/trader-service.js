// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.

import { TraderBase } from "contract";

/**
 * Hosted by this page: other traders' apps call it at "@gateway/<this trader>", relayed by the gateway. The handler runs in the
 * browser.
 */
export class TraderService extends TraderBase {
    /** Shows a whisper on the page. */
    #onWhisper;

    /** @param {(from: string, text: string) => void} onWhisper */
    constructor(onWhisper) {
        super();
        this.#onWhisper = onWhisper;
    }

    /** A whisper from another trader's app. */
    whisperAsync(from, text) {
        this.#onWhisper(from, text);
    }
}
