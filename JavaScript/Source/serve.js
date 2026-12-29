// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.

// Serves the pages of GettingStarted without .NET: node serve.js [port]. Any other web server does as well.
//   /GettingStarted/js/    the page in plain JavaScript, from the wwwroot of the Blazor app
//   /Source/, /Binaries/   this folder JavaScript, with the page in TypeScript

import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const root = path.resolve(import.meta.dirname, ".."), page = path.resolve(root, "../DotNet/Source/GettingStarted/WebSocketLite.Examples.GettingStarted.Blazor/wwwroot");
const port = Number(process.argv[2] ?? 5132);
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".ts": "text/plain; charset=utf-8" };

http.createServer((request, response) => {
    const name = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    // The page finds the package in Binaries next to it, where only a build of the Blazor app puts it: it is always in JavaScript/Binaries.
    const [folder, inside] = name.startsWith("/GettingStarted/") && !name.startsWith("/GettingStarted/Binaries/") ? [page, name.slice(15)] : [root, name.replace(/^\/GettingStarted(?=\/)/, "")];
    const file = path.join(folder, inside.endsWith("/") ? `${inside}index.html` : inside);
    if (name === "/") {
        response.writeHead(302, { location: "/GettingStarted/js/" }).end();
        return;
    }
    // Only what is in the two folders.
    if (!file.startsWith(folder + path.sep) || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
        response.writeHead(404).end("Not found");
        return;
    }
    response.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream" });
    fs.createReadStream(file).pipe(response);
}).listen(port, "localhost", () => console.log(`Open http://localhost:${port}/ (Ctrl+C stops)`));
