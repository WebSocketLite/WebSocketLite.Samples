// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.

import { h } from "../dom.js";
import { PopUp } from "./pop-up.js";

/** The zoom limits, relative to the fitted diagram. */
const MIN_SCALE = 0.5, MAX_SCALE = 8;

/** The architecture diagram (which the gateway serves at /architecture.svg) in a pop-up: the wheel zooms around the pointer, dragging
 * pans, the buttons zoom in steps or fit the window. */
export class ArchitectureView extends PopUp {
    #image;
    #view;
    #percent;
    #scale = 1;
    #x = 0;
    #y = 0;

    constructor() {
        const percent = h("span.muted"), image = h("div.arch-image", { role: "img", ariaLabel: "TradingDesk architecture" }), view = h("div.arch-view", null, image);
        super("", "Architecture", [
            h("span.muted", null, "wheel to zoom, drag to pan"),
            h("button", { onclick: () => this.#zoomCentre(1.25) }, "+"),
            h("button", { onclick: () => this.#zoomCentre(0.8) }, "\u2212"),
            h("button", { onclick: () => this.#fit() }, "Fit"),
            percent,
            h("a", { href: "../architecture.svg", target: "_blank" }, "Open in a tab")], view);
        this.#image = image;
        this.#view = view;
        this.#percent = percent;
        view.addEventListener("wheel", event => {
            event.preventDefault();
            this.#zoom(event.offsetX, event.offsetY, event.deltaY < 0 ? 1.15 : 1 / 1.15);
        }, { passive: false });
        view.addEventListener("pointerdown", event => view.setPointerCapture(event.pointerId));
        view.addEventListener("pointermove", event => {
            if (view.hasPointerCapture(event.pointerId)) {
                this.#x += event.movementX;
                this.#y += event.movementY;
                this.#draw();
            }
        });
        this.#fit();
    }

    /** + and - zoom, 0 fits. */
    key(name) {
        if (name === "+" || name === "=") {
            this.#zoomCentre(1.25);
        }
        else if (name === "-") {
            this.#zoomCentre(0.8);
        }
        else if (name === "0") {
            this.#fit();
        }
        else {
            super.key(name);
        }
    }

    /** The whole diagram in view, centred. */
    #fit() {
        this.#scale = 1;
        this.#x = this.#y = 0;
        this.#draw();
    }

    /** Zooms around the middle of the view. */
    #zoomCentre(factor) {
        this.#zoom(this.#view.clientWidth / 2, this.#view.clientHeight / 2, factor);
    }

    /** Zooms and keeps a point of the view still. */
    #zoom(x, y, factor) {
        const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, this.#scale * factor)), k = scale / this.#scale;
        this.#x = x - (x - this.#x) * k;
        this.#y = y - (y - this.#y) * k;
        this.#scale = scale;
        this.#draw();
    }

    /** Sized rather than scaled with a transform: the browser draws the SVG again at each size, so text stays sharp at any zoom. */
    #draw() {
        const { style } = this.#image, size = `${(this.#scale * 100).toFixed(2)}%`;
        style.left = `${this.#x}px`;
        style.top = `${this.#y}px`;
        style.width = style.height = size;
        this.#percent.textContent = `${Math.round(this.#scale * 100)}%`;
    }
}
