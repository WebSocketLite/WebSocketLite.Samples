// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.

import { DeskProxy, MarketDataProxy } from "contract";
import { ExecType, NewOrder, Side } from "models";
import { clock, fill, h, n0, text } from "../dom.js";
import { messageOf } from "../errors.js";

/** The risk limit of the desks (Limits.MaxOrderQuantity). */
const MAX_ORDER_QUANTITY = 1_000_000;
/** Milliseconds before a stream is opened again. */
const RETRY = 2000;
/** Order ids count the milliseconds since 2026-01-01: unique per account. */
const ORDER_EPOCH = Date.UTC(2026, 0, 1);

/** The name of a value of a generated enum. */
const nameOf = (values, value) => Object.keys(values).find(name => values[name] === value) ?? String(value);

/**
 * The trading page. Everything goes over the session's WebSocket to the gateway (TLS):
 * - DeskProxy: placeOrder (an encrypted method), reports (the FIX-style report stream, compressed);
 * - the session's floor: the tape here, the chat in the layout's dock;
 * - MarketDataProxy at "@marketdata": instruments (compressed), quotes (calls), ticks (a stream), relayed through the mesh.
 * Only what changed is drawn: a tick writes two cells, a report or a fill adds one row.
 */
export class TradingPage {
    /** The page's title. */
    title;
    /** Stops the stream loops and the listening to the floor. */
    #stop = new AbortController();
    /** The streams that are read now, closed with the page. */
    #streams = new Set();
    #session;
    #floor;
    /** The trading API, on a channel that carries the token. */
    #desk = /** @type {DeskProxy | null} */ (null);
    /** The market data node through the mesh, or null while it is unreachable. */
    #market = /** @type {MarketDataProxy | null} */ (null);
    /** The instruments. */
    #instruments = /** @type {import("models").Instrument[]} */ ([]);
    /** By symbol: its row, the cells of bid and ask, the last bid, the decimals. */
    #prices = new Map();
    /** The symbol of the order ticket. */
    #symbol = "EURUSD";
    /** The last sequence number applied (FIX MsgSeqNum); the stream is (re)opened after it. */
    #lastSeq = 0;
    /** The last one this browser had shown for the account before this visit. */
    #seenBefore;
    /** Reports replayed on (re)opening, and how many of those this browser had not seen. */
    #replayed = 0;
    #missed = 0;

    // What changes on the page.
    #marketStatus = h("span.muted", null, "Connecting to @marketdata...");
    #reportsStatus = h("span.muted");
    #error = h("span.error");
    #priceRows = h("tbody");
    #ticket = h("b", null, "EURUSD");
    #quantity = h("input", { type: "number", min: "1", step: "1000", value: "100000" });
    #quote = h("div.muted", { hidden: true });
    #counts = h("span.muted");
    #blotter = h("tbody");
    #tape = h("tbody");

    constructor(session) {
        this.#session = session;
        const { signIn, floor } = session;
        this.#floor = floor;
        this.title = signIn.displayName === "" ? "Trading desk" : `${signIn.displayName} - trading desk`;
        this.#seenBefore = Number(localStorage.getItem(this.#seenKey) ?? 0);
        const heads = (...names) => h("thead", null, h("tr", null, names.map(name => h("th", null, name))));
        this.element = [
            h("div.strip", null, this.#marketStatus, this.#reportsStatus, this.#error),
            h("div.shell", null,
                h("div.panel", null,
                    h("h3", null, "Prices"),
                    h("table.prices", null, heads("Symbol", "Bid", "Ask"), this.#priceRows),
                    h("h3", null, "Order ticket"),
                    h("div.ticket", null,
                        h("div", null, this.#ticket), this.#quantity,
                        h("button.quote", { onclick: () => this.#run(() => this.#askQuote()) }, "Quote"), this.#quote,
                        h("div.sides", null,
                            h("button.buy", { onclick: () => this.#run(() => this.#place(Side.Buy)) }, "Buy"),
                            h("button.sell", { onclick: () => this.#run(() => this.#place(Side.Sell)) }, "Sell")),
                        h("div.muted", null, `Over ${n0(MAX_ORDER_QUANTITY)} the workers refuse it: three attempts, then a Rejected report from the dead-letter queue.`))),
                h("div.panel.wide", null,
                    h("h3", null, "Execution reports ", this.#counts),
                    h("table.blotter", null, heads("#", "Exec id", "Type", "Side", "Symbol", "Qty", "Price", "Cum", "By", "Time", ""), this.#blotter)),
                h("div.panel.tape-panel", null,
                    h("h3", null, "Tape ", h("span.muted", null, "(every fill on the floor, newest first)")),
                    h("table.tape", null, heads("Time", "Side", "Symbol", "Qty", "Price", "By"), this.#tape)))];
        this.#showCounts();
        this.#showTape();
        floor.addEventListener("print", () => this.#print(), { signal: this.#stop.signal });
        this.#runReports();
        this.#runTicks();
    }

    /** Stops the loops; the link stays with the session (signing out closes it). */
    close() {
        this.#stop.abort();
        for (const stream of this.#streams) {
            stream.close();
        }
        this.#desk?.close();
        this.#market?.close();
    }

    /** Whether the page is gone. */
    get #isClosed() {
        return this.#stop.signal.aborted;
    }

    /** The localStorage key of the account's last seen sequence number. */
    get #seenKey() {
        return `wsl-desk:${this.#session.signIn.account}:seen`;
    }

    /** The items of a stream, which ends with the page. */
    async *#read(stream) {
        this.#streams.add(stream);
        try {
            yield* stream;
        }
        finally {
            this.#streams.delete(stream);
        }
    }

    /** Runs something again and again while the page is there, with a pause after each end or failure. */
    async #keep(run, failed) {
        while (!this.#isClosed) {
            try {
                await run();
            }
            catch (error) {
                if (!this.#isClosed) {
                    failed(messageOf(error));
                }
            }
            if (!this.#isClosed) {
                await new Promise(resolve => setTimeout(resolve, RETRY));
            }
        }
    }

    /**
     * The FIX-style report stream: asks for everything after the last sequence number applied, keeps reading live reports, and after
     * any break (gateway or orders node restarted, link lost for longer than stream resume) opens it again from the same number. A
     * report at or below that number is a duplicate and skipped; nothing can be missed.
     */
    #runReports() {
        return this.#keep(async () => {
            if (this.#desk === null) {
                const desk = await DeskProxy.open(this.#session.client);
                desk.channel.token = this.#session.signIn.token;
                if (this.#isClosed) {
                    desk.close();
                    return;
                }
                this.#desk = desk;
            }
            const openedAt = Date.now();
            text(this.#reportsStatus, `Reports: open after #${this.#lastSeq}`);
            for await (const report of this.#read(this.#desk.reportsAsync(this.#lastSeq))) {
                if (report.seq <= this.#lastSeq) {
                    continue;
                }
                const isReplayed = report.transactTimeUtc.getTime() < openedAt, isMissed = isReplayed && report.seq > this.#seenBefore;
                this.#replayed += Number(isReplayed);
                this.#missed += Number(isMissed);
                this.#lastSeq = report.seq;
                this.#blotter.prepend(this.#reportRow(report, isReplayed, isMissed));
                localStorage.setItem(this.#seenKey, String(report.seq));
                text(this.#reportsStatus, `Reports: live, last #${report.seq}`);
                this.#showCounts();
            }
        }, message => text(this.#reportsStatus, `Reports: ${message}; reopening after #${this.#lastSeq} in 2 s`));
    }

    /** The market data node through the mesh: the instrument list once, then ticks; reopened when it comes back. */
    #runTicks() {
        return this.#keep(async () => {
            if (this.#market === null) {
                const market = await MarketDataProxy.open(this.#session.client, { route: "@marketdata" });
                if (this.#isClosed) {
                    market.close();
                    return;
                }
                this.#market = market;
            }
            if (this.#instruments.length === 0) {
                this.#instruments = await this.#market.instrumentsAsync();
                this.#showInstruments();
            }
            text(this.#marketStatus, "Prices: live from @marketdata (relayed by the mesh)");
            for await (const { symbol, bid, ask } of this.#read(this.#market.ticksAsync(this.#instruments.map(instrument => instrument.symbol)))) {
                const price = this.#prices.get(symbol);
                if (price === undefined) {
                    continue;
                }
                if (price.last !== null && bid !== price.last) {
                    price.bid.className = price.ask.className = bid > price.last ? "up" : "down";
                }
                price.last = bid;
                text(price.bid, bid.toFixed(price.decimals));
                text(price.ask, ask.toFixed(price.decimals));
            }
        }, message => {
            text(this.#marketStatus, `Prices: ${message}; retrying in 2 s`);
            this.#market?.close();
            this.#market = null;
        });
    }

    /** A firm quote for the ticket (a call to the market data node, through the gateway and the mesh). */
    async #askQuote() {
        if (this.#market === null) {
            throw new Error("The market data node is not reachable.");
        }
        const quantity = this.#quantity.valueAsNumber, { source, symbol, bid, ask } = await this.#market.quoteAsync(this.#symbol, Side.Buy, quantity);
        this.#quote.textContent = `${source}: ${this.#format(symbol, bid)} / ${this.#format(symbol, ask)} for ${n0(quantity)}`;
        this.#quote.hidden = false;
    }

    /** Places the ticket's order; the gateway answers when the order is on disk in the durable queue. */
    async #place(side) {
        if (this.#desk === null) {
            throw new Error("The desk is not reachable.");
        }
        await this.#desk.placeOrderAsync(new NewOrder(Date.now() - ORDER_EPOCH, this.#symbol, side, this.#quantity.valueAsNumber));
        this.#quote.hidden = true;
    }

    /** Runs what a button does, showing its error. */
    async #run(action) {
        this.#error.textContent = "";
        try {
            await action();
        }
        catch (error) {
            this.#error.textContent = messageOf(error);
        }
    }

    /** Selects the symbol of the ticket. */
    #select(symbol) {
        this.#prices.get(this.#symbol)?.row.classList.remove("selected");
        this.#prices.get(symbol)?.row.classList.add("selected");
        this.#symbol = this.#ticket.textContent = symbol;
        this.#quote.hidden = true;
    }

    /** The price ladder, once the instruments are known. */
    #showInstruments() {
        fill(this.#priceRows, this.#instruments.map(({ symbol, description, decimals }) => {
            const bid = h("td"), ask = h("td"), row = h("tr", { title: description, onclick: () => this.#select(symbol) }, h("td", null, symbol), bid, ask);
            this.#prices.set(symbol, { row, bid, ask, decimals, last: null });
            return row;
        }));
        this.#select(this.#symbol);
        // Its rows may have been made before the decimals were known.
        this.#showTape();
        for (const cell of this.#blotter.querySelectorAll("[data-price]")) {
            cell.textContent = this.#format(cell.dataset.symbol, Number(cell.dataset.price));
        }
    }

    /** What stands behind the head of the blotter. */
    #showCounts() {
        text(this.#counts, `(last #${this.#lastSeq}; replayed ${this.#replayed}, ${this.#missed} new since your last visit)`);
    }

    /** A row of the blotter. */
    #reportRow(report, isReplayed, isMissed) {
        const isRejected = report.type === ExecType.Rejected, price = h("td", null, isRejected ? "" : this.#format(report.symbol, report.lastPx));
        if (!isRejected) {
            price.dataset.symbol = report.symbol;
            price.dataset.price = report.lastPx;
        }
        const row = h("tr", null,
            h("td", null, String(report.seq)), h("td", null, `${report.clOrdId}-${report.leg}`), h("td", null, nameOf(ExecType, report.type)),
            h("td", null, nameOf(Side, report.side)), h("td", null, report.symbol), h("td", null, n0(isRejected ? report.quantity : report.lastQty)), price,
            h("td", null, n0(report.cumQty)), h("td", null, report.executedBy), h("td", null, clock(report.transactTimeUtc)),
            h("td.muted", { title: report.text ?? "" }, isMissed ? "new while away" : isReplayed ? "replayed" : report.text));
        row.classList.toggle("rejected", isRejected);
        row.classList.toggle("missed", isMissed);
        return row;
    }

    /** The tape as the floor has it. */
    #showTape() {
        fill(this.#tape, this.#floor.tape.map(print => this.#tapeRow(print)));
    }

    /** The newest fill. */
    #print() {
        this.#tape.prepend(this.#tapeRow(this.#floor.tape[0]));
        if (this.#tape.rows.length > this.#floor.tape.length) {
            this.#tape.lastChild.remove();
        }
    }

    /** A row of the tape. */
    #tapeRow({ timeUtc, side, symbol, quantity, price, executedBy }) {
        return h(side === Side.Buy ? "tr.up" : "tr.down", null, h("td", null, clock(timeUtc)), h("td", null, nameOf(Side, side)), h("td", null, symbol),
            h("td", null, n0(quantity)), h("td", null, this.#format(symbol, price)), h("td", null, executedBy));
    }

    /** A price with the instrument's decimals. */
    #format(symbol, price) {
        const decimals = this.#prices.get(symbol)?.decimals;
        return decimals === undefined ? String(price) : price.toFixed(decimals);
    }
}
