# WebSocketLite for JavaScript and TypeScript

A client for the services of a WebSocketLite contract, straight from a web page: no WebAssembly, no other packages, one ES module of 57 KB (compressed) with its types. It talks to WebSocketLite servers in .NET, Java and Python over wire protocol 22, in Chrome and Edge 94, Firefox 93, Safari 16.4 and later, and in Node 22. The proxies, service bases and records are generated from the C# contract project by WebSocketLite.CodeGen (set `WslForeignOutput` there), as TypeScript and as JavaScript, a file for each C# namespace; the JavaScript also in a small version for a release (`javascript-min`).

```
npm install websocketlite
```

Without a bundler, unpack the package next to the page and name it in an import map:

```html
<script type="importmap">
    { "imports": { "websocketlite": "/websocketlite/websocketlite.js" } }
</script>
```

Every public type and member is in the [JavaScript SDK reference](https://websocketlite.github.io/WebSocketLite/sdk-javascript.html).

## Client

```javascript
import { RpcClient } from "websocketlite";
import { QuotesProxy } from "./shop.js";

const client = new RpcClient("wss://api.example.com/ws", "browser-1");
await client.connect();
const quotes = await QuotesProxy.open(client);
const quote = await quotes.getQuoteAsync("MSFT");
for await (const next of quotes.liveAsync("MSFT")) {
    console.log(next.symbol, next.bid);
}
```

- `connect()` makes one attempt. `connect(RpcConnectionMode.Wait)` waits until a server is there, and `Monitor` goes on trying in the background.
- A lost link is dialed again; proxies, subscriptions, queues and streams go on. Calls that were under way fail with an `RpcError` (`LinkLost`).
- With a named session a stream goes on even after the page was loaded again: `quotes.historyAsync("MSFT", "history")`. One tab at a time can use the name.
- A route such as `"@worker"` opens a channel through a gateway to a mesh agent: `QuotesProxy.open(client, { route: "@worker" })`.
- `onXxx(handler)` of a proxy takes the calls that come back. A page can also have services that the server calls: `new RpcClient(uri, name, { services: [MyService] })`.
- `long` is a `bigint`, `decimal` a `number`, `Guid` a text, `DateTime` a `Date`, `TimeSpan` a number of milliseconds. The contract can choose others with `[RpcTypeMapping(JsType.X)]`, such as an exact `RpcDecimal`, an `RpcDateTime` or `RpcTimeSpan` with the conversions of .NET, a `long` as a `number`, or a time as milliseconds since 1970.

## Durable queues and streams

A server in any of the three languages keeps them; the page uses them:

```javascript
import { litepack } from "websocketlite";

const jobs = await client.durableQueue("jobs", litepack.TEXT);
await jobs.publish("build");
for await (const delivery of jobs.consume({ prefetch: 32 })) {
    delivery.ack();
}

const log = await client.durableStream("quotes", Quote.CODEC);
for await (const record of log.read(0, { follow: true })) {
    console.log(record.sequence, record.value);
}
```

## Streams that carry services

The calls of a service can go through a durable stream: they are stored, and every client gets what it missed first, then what comes live.

```javascript
const party = await client.serviceStream("broker");
party.handle(new Reports(), { start: "resume" });
await party.proxy(OrdersProxy).placeAsync("MSFT", 100);     // returns once the server has stored it
```

The browser remembers the last message that was handled, under the client's name. What this client sent, and what became of it, is kept in memory only.

## Files over HTTP

A method of the server returns a ticket (`RpcBlobTicket` in the contract), good for one upload or download of any size:

```javascript
await client.upload(ticket, file, { onProgress: (loaded, total) => { bar.value = loaded / total; } });
link.href = client.blobUri(other);
```

Raw payloads of `Blob` methods go over HTTP by themselves from 1 MB on when the server has a `BlobPort`. The server decides which pages may do that (`BlobOrigins`).

## What is not there

A server, a mesh agent, MemoryPack, serializers of your own, AES-GCM and Brotli. So leave the server's encryption at `auto`, and let it compress with zstd: a .NET server does once it references WebSocketLite.Zstd, a Java or Python server for methods with `RequireCompression` when told so (`requiredCompression("zstd")`, `required_compression="zstd"`). A server that insists on something else is refused with a message that says so.

**License:** Free for personal and educational use. Free licenses for independent open-source projects are available upon request. Commercial evaluation is free for 60 days in development and test environments. Commercial production use and redistribution require a signed license. See LICENSE.txt in the package. Contact Kirill Prokopenko at websocketlite@outlook.com.
