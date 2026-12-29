// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.

import { h } from "../dom.js";
import { FEATURES } from "./features.js";
import { PopUp } from "./pop-up.js";

/** The WebSocketLite features this example uses, in a pop-up: what each one is, how the library does it, and where the nodes and layers
 * of TradingDesk use it. */
export class FeaturesView extends PopUp {
    constructor(session) {
        const note = h("p.muted", { hidden: true }), rows = [];
        let last = "";
        for (const [area, name, how, where] of FEATURES) {
            if (area !== last) {
                rows.push(h("tr.features-area", null, h("td", { colSpan: 3 }, area)));
                last = area;
            }
            rows.push(h("tr", null, h("td.features-name", null, name), h("td", null, how), h("td", null, where)));
        }
        super(".features", "WebSocketLite features in TradingDesk", [h("span.muted", null, `${FEATURES.length} features, where each one is used`)],
            h("div.features-view", null, note, h("table", null,
                h("thead", null, h("tr", null, h("th", null, "Feature"), h("th", null, "How WebSocketLite does it"), h("th", null, "Where TradingDesk uses it"))),
                h("tbody", null, rows))));
        session.settings.then(({ backend }) => {
            if (backend !== "") {
                note.textContent = `The nodes behind this page are written in ${backend} and are the same as the .NET ones described here, class by class. The links ` +
                    "have the same protection and compression; the settings are in code.";
                note.hidden = false;
            }
        });
    }
}
