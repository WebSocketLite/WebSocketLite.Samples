// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.

// What the pages are made with, instead of a framework: one function for elements, and the texts of numbers and times.

/** Makes an element. what: its tag, with classes behind points ("div.panel.wide"). properties: of the element, such as onclick;
 * children: elements and texts (never HTML, so that nothing a trader types is taken for it). null and false are left out.
 * @returns {any} */
export function h(what, properties, ...children) {
    const [tag, ...classes] = what.split("."), element = document.createElement(tag);
    if (classes.length !== 0) {
        element.className = classes.join(" ");
    }
    for (const name in properties) {
        element[name] = properties[name];
    }
    fill(element, ...children);
    return element;
}

/** Replaces what is in an element. */
export function fill(element, ...children) {
    element.replaceChildren(...children.flat().filter(child => child !== null && child !== undefined && child !== false));
}

/** Sets a text when it differs: a text that stays the same costs no layout. */
export function text(element, value) {
    if (element.textContent !== value) {
        element.textContent = value;
    }
}

const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const moment = new Intl.DateTimeFormat(undefined, { dateStyle: "short", timeStyle: "short" });
const whole = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });

/** A local time: 14:05:09. */
export const clock = date => time.format(date);
/** A local date and time. */
export const dateAndTime = date => moment.format(date);
/** A whole number with separators. */
export const n0 = number => whole.format(number);
