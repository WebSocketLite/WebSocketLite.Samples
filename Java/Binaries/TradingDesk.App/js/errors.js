// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.

// Errors as the pages show them.

import { RpcError } from "websocketlite";

/** The message of an error: for a failed call, the message the remote handler threw. */
export function messageOf(error) {
    return error instanceof Error ? error.message : String(error);
}

/** Whether a call failed because the gateway refused the channel's token (expired, or signed with another key). */
export function isUnauthorized(error) {
    return error instanceof RpcError && (error.typeName ?? "").includes("UnauthorizedAccessException");
}

/** Settles like a promise, or fails after some milliseconds. */
export async function within(promise, milliseconds, message) {
    let timer;
    try {
        return await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), milliseconds); })]);
    }
    finally {
        clearTimeout(timer);
    }
}
