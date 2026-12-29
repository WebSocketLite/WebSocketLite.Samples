// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.

import { RpcClient, RpcRejectedError } from "websocketlite";
import { DemoServiceProxy } from "../WebSocketLite.Examples.GettingStarted.Shared/websocketlite.examples.gettingstarted.shared.js";

/** An element of the page. */
const element = (id: string): HTMLElement => document.getElementById(id)!;
/** What the user typed. */
const typed = (id: string): string => (element(id) as HTMLInputElement).value;

/** The channel to the server's DemoService, once signed in. */
let demo: DemoServiceProxy | null = null;

/** Runs something when a form is sent, and shows its result or error. */
function on(id: string, run: () => Promise<string>): void {
    element(id).addEventListener("submit", event => {
        event.preventDefault();
        show(run());
    });
}

/** Shows the result of a call, or its error. */
async function show(call: Promise<string>): Promise<void> {
    const result = element("result");
    try {
        result.textContent = await call;
        result.className = "result";
    }
    catch (error) {
        result.textContent = (error as Error).message;
        result.className = "error";
    }
}

// Connects, opens the channel and signs in. Every other setting of the link comes from the server.
on("login", async () => {
    const client = new RpcClient("wss://localhost:8080/ws", typed("name"));
    try {
        await client.connect().catch(error => {
            // The browser does not tell a page why: it only writes it to its console.
            throw error instanceof RpcRejectedError ? error : new Error("There is no connection to wss://localhost:8080. Open https://localhost:8080 in another tab: "
                + "if the browser warns of the certificate, trust it as the README says (The certificate) and restart the browser; if nothing answers there, start a server.");
        });
        const proxy = await DemoServiceProxy.open(client);
        // The server's group send arrives here.
        proxy.onMessage(({ user, text }) => {
            const line = document.createElement("div");
            line.textContent = `[${user}] ${text}`;
            element("messages").append(line);
            line.scrollIntoView({ block: "nearest" });
        });
        const welcome = await proxy.authenticateAsync(typed("name"), typed("password"));
        if (welcome === null) {
            throw new Error("Sign-in refused (the password is demo).");
        }
        demo = proxy;
        element("login").hidden = true;
        element("desk").hidden = false;
        return welcome;
    }
    catch (error) {
        await client.close();
        throw error;
    }
});

// One-way: nothing comes back but the server's Message to every client, this one too.
on("chat", async () => {
    demo!.sendMessageOneWay(typed("text"));
    (element("text") as HTMLInputElement).value = "";
    return "";
});

on("sum", async () => `= ${await demo!.sumAsync(Number(typed("a")), Number(typed("b")), Number(typed("c")))}`);

on("price", async () => {
    const { symbol, price, timestamp } = await demo!.getPriceAsync(typed("symbol"));
    return `${symbol} ${price.toFixed(4)} at ${timestamp.toLocaleTimeString()}`;
});

on("case", async () => {
    const { upperCase, lowerCase } = await demo!.getUpperLowerCaseAsync(typed("both"));
    return `${upperCase} / ${lowerCase}`;
});

// The file goes as a Blob payload: its bytes skip the serializer and stream in pieces.
element("file").addEventListener("change", event => show((async () => {
    const file = (event.target as HTMLInputElement).files![0];
    const received = await demo!.uploadAsync(file.name, new Uint8Array(await file.arrayBuffer()));
    // A long of .NET is a bigint.
    return `Uploaded ${file.name}: ${received.toLocaleString()} bytes`;
})()));
