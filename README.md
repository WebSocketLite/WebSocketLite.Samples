# WebSocketLite samples

> [!IMPORTANT]
> **Do this once, or the browser pages and the .NET clients cannot connect** (`WebSocket connection to 'wss://localhost:8080/ws' failed`).
> **Start any server of the samples, which makes the certificate, then run this in the folder of this repository:**
>
> **`certutil -user -addstore Root Certificate\localhost.pem`**
>
> **Say yes when Windows asks, and restart the browser.** On macOS and Linux, and how to undo it: [The certificate](#the-certificate).

Runnable samples for [WebSocketLite](https://github.com/WebSocketLite/WebSocketLite), a high-performance RPC framework over WebSockets for .NET, Java and Python, with clients for the browser in Blazor, JavaScript and TypeScript. The guide and the SDK reference are at https://websocketlite.github.io/WebSocketLite/.

The same two samples in three languages. The browser page of each is there twice, as a Blazor app and, in the `wwwroot/js` of that app, in plain JavaScript and CSS without a build; a link in the page changes between the two. The first one is there in TypeScript too, in `JavaScript/Source`. Every library they use is in the repository, so nothing is downloaded when you build or run them.

```
DotNet\      Binaries\  the NuGet packages        Source\  WebSocketLite.Samples.sln
Java\        Binaries\  the jars                  Source\  Build.java
Python\      Binaries\  the wheels                Source\  install.py
JavaScript\  Binaries\  the npm package, unpacked  Source\  serve.js
Certificate\  the certificate of all samples, made on your machine
```

| Sample | Shows |
|---|---|
| GettingStarted | The smallest thing to run: one service `IDemoService` (Authenticate, SendMessage with the server's Message to every client, GetUpperLowerCase, GetPrice, Sum and a Blob Upload), a console server and a console client; the browser page, in Blazor and in JavaScript, is a client for any of the servers |
| TradingDesk | Everything in one app: up to three traders in the browser behind a gateway, a hub, an orders node, a db node (SQLite: trader accounts and every execution), a market data node and three dealing desks (execution workers, one process starts all three) on a mesh. A login page (passwords hashed in the db, checked by the gateway, the token kept per tab), a floor chat docked on every page with pop-ups when traders sign in or out, calls (quotes), a server stream (prices), durable queues (orders: competing workers, retries, dead letters, TTL), FIX-style execution reports journaled per account and replayed from the last one seen after any restart, mesh groups (the tape, presence, chat, notices per user), peer to peer between apps (`@gateway/<name>` child agents), `RequireEncryption` and `RequireCompression` per method |

The projects have the same names in all three: `WebSocketLite.Examples.<Sample>.<Project>`. The contracts are C# interfaces in the .NET `Shared` projects; the `Shared` folders of Java, Python, JavaScript and TypeScript are generated from them (for JavaScript next to the page, in `wwwroot`). So the languages mix: a Java client talks to the .NET GettingStarted server, and any node of one trading desk can be replaced by that of another (start it in place of the other, on the same port). All three use the same certificate, ports, protection and compression, so nothing has to be set for it. For that the .NET desk uses the LitePack serializer (`Serializer` in `TradingDesk.json`), which all three have.

## What you need

| | Installed | Build |
|---|---|---|
| .NET | the .NET 10 or 11 SDK | `dotnet build` in `DotNet/Source`, or Visual Studio. `nuget.config` and `Directory.Build.props` name `DotNet/Binaries` as the only source; `-p:SamplesOnline=true` adds NuGet.org, for instance when your SDK asks for a pack of its own version |
| Java | a JDK, 21 or later | `java Build.java` in `Java/Source`: a jar per program in `out` |
| Python | Python 3.11 to 3.14, on Windows or Linux (x64) or macOS (Apple silicon) | `python install.py` in `Python/Source`: an environment `.venv` with the packages |
| JavaScript | a browser, and any web server: `serve.js` is one for Node 22 or later | Nothing for the JavaScript pages. The TypeScript page: `tsc -p .` in its folder |

The samples are source code to read and change; WebSocketLite itself is in `Binaries` as compiled libraries without its source. The Python package is compiled for each Python version and system above (`websocketlite-22.4.0-cp313-cp313-win_amd64.whl` is the one for Python 3.13 on Windows), and `install.py` takes the right one. The JavaScript package is the same one that npm has: one module, `websocketlite.js`, with its types. It is there unpacked, because a browser loads the file as it is. The generated contracts in the Java and Python `Shared` folders need only the small contracts package (`websocketlite-contracts`); the programs use the full library, which brings it along.

The first .NET build after you change a contract can fail once with WSL001 "Build again": the generator has written the `.g.cs` file next to the contract, and the second build uses it. `dotnet build -p:WriteForeign=true` also writes the contracts for Java, Python, JavaScript and TypeScript, to `obj/foreign` of the `Shared` project.

The keys in the samples (PreSharedKey, TokenKey) are samples: generate your own for anything real (32 random bytes as base64).

## In your own project

The samples take the libraries from `Binaries`. A project of your own takes the same ones from where they are published:

| | |
|---|---|
| .NET, from [NuGet](https://www.nuget.org/profiles/WebSocketLite) | `dotnet add package WebSocketLite` |
| Java, from the Maven repository `https://websocketlite.github.io/WebSocketLite/downloads/maven` | `io.github.websocketlite:websocketlite:22.4.0` |
| Python | `pip install websocketlite==22.4.0 --extra-index-url https://websocketlite.github.io/WebSocketLite/downloads/python/simple/` |
| JavaScript and TypeScript, from [npm](https://www.npmjs.com/package/websocketlite) | `npm install websocketlite@22.4.0` |

The [download page](https://websocketlite.github.io/WebSocketLite/downloads.html) has every file, and the guide says which package is for what: [.NET](https://websocketlite.github.io/WebSocketLite/readme.html#packages-dotnet), [Java](https://websocketlite.github.io/WebSocketLite/readme.html#packages-java), [Python](https://websocketlite.github.io/WebSocketLite/readme.html#packages-python), [JavaScript](https://websocketlite.github.io/WebSocketLite/readme.html#packages-javascript).

## The certificate

Every server takes its clients over wss with one certificate, whatever its language. It is made for `localhost` by the first server you start, into the folder `Certificate`: `localhost.pfx` for .NET and Java, `localhost.pem` and `localhost-key.pem` for Python. It stays on your machine (git ignores it), is good for two years and is replaced when it ends. To use another one, put its three files there (the password of the `.pfx` is `samples`).

Java and Python clients read it from there and trust it. Browsers and .NET clients ask the system, so tell the system once, after the first server has started, in the folder of the repository:

```powershell
certutil -user -addstore Root Certificate/localhost.pem
```

Windows asks whether to install it; restart the browser after that. On macOS: `security add-trusted-cert -p ssl -k ~/Library/Keychains/login.keychain-db Certificate/localhost.pem`. On Linux (Debian, Ubuntu), for .NET: copy it to `/usr/local/share/ca-certificates/websocketlite-samples.crt` and run `sudo update-ca-certificates`; browsers there have a list of their own in their settings. To undo it on Windows: `certutil -user -store Root localhost` lists the certificates for localhost, and `certutil -user -delstore Root <serial number>` removes the one of `O=WebSocketLite samples`.

## GettingStarted

.NET, each in its own console:

```powershell
cd DotNet/Source/GettingStarted/WebSocketLite.Examples.GettingStarted.Server; dotnet run
cd DotNet/Source/GettingStarted/WebSocketLite.Examples.GettingStarted.Client; dotnet run
cd DotNet/Source/GettingStarted/WebSocketLite.Examples.GettingStarted.Blazor; dotnet run
```

Java, in `Java/Source` after `java Build.java`:

```powershell
java -jar out/GettingStarted.Server.jar
java -jar out/GettingStarted.Client.jar
```

Python, in `Python/Source` after `python install.py` (`.venv/bin/python` on Linux and macOS):

```powershell
.venv/Scripts/python GettingStarted/WebSocketLite.Examples.GettingStarted.Server/program.py
.venv/Scripts/python GettingStarted/WebSocketLite.Examples.GettingStarted.Client/program.py
```

JavaScript, in `JavaScript/Source`, once a server runs and [its certificate is trusted](#the-certificate):

```powershell
node serve.js
```

The Blazor app has the page in plain JavaScript too: the links **Blazor** and **JavaScript** at the top change between them (http://localhost:5131/ and http://localhost:5131/js/index.html). Its code is in `DotNet/Source/GettingStarted/WebSocketLite.Examples.GettingStarted.Blazor/wwwroot`: `js/index.html`, `js/program.js` and, next to `js`, the generated contract. It needs no build, and `serve.js` serves it without .NET: open http://localhost:5132/. The same page in TypeScript is in `JavaScript/Source/GettingStarted/WebSocketLite.Examples.GettingStarted.Client.TypeScript`: compile it there with `tsc -p .`, then open http://localhost:5132/Source/GettingStarted/WebSocketLite.Examples.GettingStarted.Client.TypeScript/.

Start one server first (it listens on wss://localhost:8080), then any number of clients in any language and browser tabs (http://localhost:5131 for Blazor). Sign in with any name and the password `demo` (`Authenticate` is `RequireEncryption`, so WebSocketLite encrypts it inside TLS too). A line typed in the console, or sent from the page, goes to the server (`SendMessage`), which passes it to every client with one group send (`Message`). In the console client: `/sum 1 2 3`, `/price MSFT`, `/case Hello`, `/upload <file>`; the page has a button for each and a file picker (uploads up to 100 MB, the server's `MaxMessageSize`).

## TradingDesk

```powershell
cd DotNet/Source/TradingDesk/WebSocketLite.Examples.TradingDesk.Launcher; dotnet run
cd Java/Source; java -jar out/TradingDesk.Launcher.jar
cd Python/Source; .venv/Scripts/python TradingDesk/WebSocketLite.Examples.TradingDesk.Launcher/program.py
```

Any one of the three. The launcher starts every node in this console in order (hub, db, orders, market data, the Desk program with its three desks, the gateway), each once the one before listens, prefixes every line with the node it came from and opens the gateway in the browser (`--no-browser` skips that; .NET: `dotnet run -- --no-browser`). Ctrl+C stops everything, and so does closing the window: every node notices when the launcher ends. Each node can also be started on its own (the hub first), for instance to restart one while the others keep running. The .NET nodes run in their own project folders, those of Java and Python in `Source/out`, where they keep their data.

[Trust the certificate](#the-certificate) once, then open https://localhost:7443 in up to three browser windows and sign in as different traders on the login page: `alice` / `alice-demo`, `bob` / `bob-demo`, `carol` / `carol-demo` (the db node adds them on first start). The full picture, with roles, networks, link types and boundaries, is in [architecture.svg](DotNet/Source/TradingDesk/architecture.svg). The whole topology is in one place: `TradingDesk.json` (.NET), `DeskConfig.java`, `desk_config.py`.

The browser app is there twice, with the same pages and the same style sheet: the Blazor app of the .NET sample, and one in plain JavaScript and CSS in its folder `wwwroot/js` (`DotNet/Source/TradingDesk/WebSocketLite.Examples.TradingDesk.App/wwwroot/js`: no framework, no build, one module per part). Every gateway serves both, Blazor at https://localhost:7443/ and JavaScript at https://localhost:7443/js/index.html. The link **JavaScript version** or **Blazor version** in the header and on the login page changes between them; the trader stays signed in and on the same page. Two windows can use different ones, and nobody on the floor can tell. `Java/Binaries/TradingDesk.App` and `Python/Binaries/TradingDesk.App` have both already built. Every gateway serves it over HTTPS on port 7443 and takes its link over wss on port 7444.

```
browser apps ──TLS──> Gateway (7443, 7444, mesh agent) ──plain──> Hub (9300) <──plain── MarketData (9302), desk1-3
                              ├──────────plain────────> Orders (9301): queues + execution journal on disk
                              └──────────plain────────> Db (9303): accounts + executions (SQLite)
```

- **Login.** `/login` signs in with an account and password. The gateway asks the db node (`IAccounts.Verify`, over its plain link: the method is `RequireEncryption`, so the password is encrypted there too), which checks a salted PBKDF2-SHA256 hash in SQLite, records the login and locks an account for a minute after five wrong passwords. The gateway answers with a signed token valid 8 hours; the app keeps it in sessionStorage, so a reload signs in again without the password and every tab can be another trader. Sign out closes the link.
- **Outside TLS, inside plain.** The apps reach the gateway over HTTPS and wss (the certificate of the samples); behind it every link is a plain WebSocket without TLS or link encryption, and compression is off. Per method: `SignIn`, `PlaceOrder` and the app-to-app `Whisper` are `RequireEncryption` (encrypted on the TLS hop as well), the instrument list and the execution report streams are `RequireCompression` (compressed on the plain hops too). The browser has no Brotli, so `Shared` references WebSocketLite.Zstd.
- **Calls and a server stream.** Prices come from the market data node (a simulated market that ticks four times a second) through the mesh route `@marketdata` (`ClientNetworks: market`): a quote is a call, the price ladder is an `IAsyncEnumerable<PriceTick>` stream.
- **Durable queue.** `PlaceOrder` publishes to the queue `orders` on the orders node (confirmed once on disk, TTL 10 minutes). The three dealing desks `desk1`, `desk2` and `desk3` (processes of their own, started by the `Desk` program) compete for it, two orders at a time each: desk *n* fills in *n* legs, each at a firm quote it asks the market data node for over a direct link, journals each fill on the orders node and then stores it in the db node's `executions` table (`ITradeStore.Save`, idempotent by execution id like the journal; the order is acknowledged after both); the tape and the reports name the desk that filled. An order over 1,000,000 is refused by every desk, three times, then goes to `orders.dead`, which the orders node turns into a Rejected report and a notice.
- **Execution reports that survive restarts.** Each fill is a FIX-style `ExecutionReport` with a per-account sequence number, appended to a journal (`storage/executions`) and fsynced; the execution id (order id and leg) keeps a redelivered order from being journaled twice. The app reads `Reports(afterSeq)` from the last number it showed: stop the orders node, the gateway or the browser and the stream reopens where it stopped. Reopen the app after closing it and the reports that came in meanwhile are marked "new while away" (the last number seen is kept in localStorage).
- **Groups.** The floor is the mesh group `floor`: the orders node puts every fill on the tape with one send from its own copy of the service, the gateway counts each trader's tabs from `Join` / `Leave` and `RpcGroup.Changed` and tells the floor when the first tab comes (signed in, or back after a lost link) and the last one goes (signed out, or lost the connection), chat goes to the group, and notices go to `Groups.User(name)` (every tab of one trader).
- **Chat on every page.** The floor channel belongs to the tab's session (`TraderFloor`, made by `TraderSession` after sign-in), not to a page: the layout docks the chat on the right of the desk and the account page alike, keeps the lines and an unread count while the dock is closed, and pops up sign-ins, sign-outs, private messages and notices wherever the trader is. Signing out calls `Leave` first, so the others see "signed out" at once rather than a lost link.
- **Peer to peer.** A signed-in app is the gateway's child agent `gateway/<name>`: another app sends it a private message through the route `@gateway/<name>`, relayed by the gateway.
- **The network split.** The orders node, the db node and the desks are only in the network `backend`, so no browser can route to them; the apps reach the orders queue, the journal and the accounts only through the gateway's own checks (tokens checked once per channel).
- **Configuration and logs (.NET).** `TradingDesk.json` holds only what differs from the library defaults: listen ports, mesh call signs, roles and networks, the queue declarations, `UseEncryption` on the gateway and Unix sockets off; the app's `wwwroot/appsettings.json` holds only where to dial. Start the launcher with `--debug` (or set `"WebSocketLite": "Debug"` under `Logging:LogLevel`, or the environment variable `TRADINGDESK_Logging__LogLevel__WebSocketLite=Debug` for one node) and every node logs each request and response it sends or receives, and each group message per member, with all its parameters: the service interfaces carry `StringFormatter` attributes (passwords and private messages masked, long texts cut, symbol lists and instrument lists shortened) and the message types (`Shared/Models`) print as one line, e.g. `VerifyRequest; Account: alice; Password: (***)` or `PlaceOrderResponse; Result: 30158044964 queued 01:14:05.003`.

Things to try: a wrong password (five in a row lock the account for a minute); stop the desks, place orders (they wait in the queue), restart the orders node, start the desks again and watch the fills arrive. Restart the gateway: the apps reconnect, join the floor again and their report streams resume. Stop one desk process while it holds orders: the other desks get them.

## License

The sample code is under the MIT License ([LICENSE.txt](LICENSE.txt)): use, copy and change it in your own projects. The WebSocketLite packages in `Binaries` have their own license (evaluation only, `LICENSE.txt` in each package), and so do the libraries of others: [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).
