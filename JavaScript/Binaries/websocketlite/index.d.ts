// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com). All rights reserved.
// Evaluation only. No commercial or production use, including in free or open-source projects,
// without prior written authorization from the copyright holder. See LICENSE.txt.

// The types of index.js.

import * as litepack from "./litepack.js";
import type { Codec, RpcSerializerName } from "./litepack.js";

export { litepack };
export { RpcDateTime, RpcDateTimeOffset, RpcDecimal, RpcTimeSpan } from "./litepack.js";
export type { RpcSerializerName } from "./litepack.js";

declare global {
    // For compilers whose libraries do not have it yet.
    interface SymbolConstructor {
        readonly asyncDispose: unique symbol;
    }
}

/** Bytes. */
export type RpcBytes = Uint8Array | ArrayBuffer | ArrayBufferView;
/** What gives the items of a stream. */
export type RpcItems<T> = AsyncIterable<T> | Iterable<T>;

// Contracts

/** An assembly with contracts. Both ends compare its hash when a channel is opened. */
export class RpcContracts {
    /** Describes one: its name, the ids it takes, and the hash of its contracts. */
    constructor(assembly: string, size: number, hash: bigint);
    /** The name of the assembly. */
    readonly assembly: string;
    /** How many ids it takes. */
    readonly size: number;
    /** The hash of its contracts. */
    readonly hash: bigint;
}

/** A method of a service, for generated code. */
export class RpcMethod<Q = any, R = any> {
    /** Describes one: what the properties below say. */
    constructor(name: string, id: number, flags: number, hash: number, kind: number, request: Codec<Q>, response: Codec<R>, level?: number);
    /** Its name in the contract. */
    readonly name: string;
    /** The id of its request in the assembly; the response has the next one. */
    readonly id: number;
    /** RpcMethodFlags of .NET. */
    readonly flags: number;
    /** Names its request in a durable stream. */
    readonly hash: number;
    /** What a call is in a durable stream. */
    readonly kind: number;
    /** Writes and reads its request. */
    readonly request: Codec<Q>;
    /** Writes and reads its response. */
    readonly response: Codec<R>;
    /** The level its messages are logged at. */
    readonly level: number;
}

/** A generated proxy class. */
export interface RpcProxyClass<T extends RpcProxy> {
    /** Makes a proxy over an open channel. */
    new(channel: RpcChannel): T;
    /** The type of the service, as the server knows it. */
    readonly TYPE: string;
    /** The assembly of the service. */
    readonly CONTRACTS: RpcContracts;
}

/** Base of the generated proxies. */
export class RpcProxy {
    /** Over a channel that is open already; open and shared make one. */
    constructor(channel: RpcChannel);
    /** The type of the service, as the server knows it. */
    static readonly TYPE: string;
    /** The assembly of the service. */
    static readonly CONTRACTS: RpcContracts;
    /** The channel its calls go over. */
    readonly channel: RpcChannel;
    /** Opens a channel to the service: with a service of this side for the calls that come back, and by a route such as "@worker". */
    static open<T extends RpcProxy>(this: RpcProxyClass<T>, client: RpcClient, options?: { service?: RpcService | null; route?: string | null }): Promise<T>;
    /** The one proxy that all callers with this client share. Once it is closed, the next call opens another. */
    static shared<T extends RpcProxy>(this: RpcProxyClass<T>, client: RpcClient): Promise<T>;
    /** Closes the channel. */
    close(): Promise<void>;
}

/** Base of the generated service bases: what this side offers to the other one. */
export abstract class RpcService {
    /** The type of the service, as the server knows it. */
    static readonly TYPE: string;
    /** The assembly of the service. */
    static readonly CONTRACTS: RpcContracts;
    /** The methods that a durable stream can carry. */
    static readonly STREAM_METHODS: readonly RpcMethod[];
    /** The caller's channel: a proxy of it calls the caller back. */
    channel: RpcChannel;
    /** Decodes a call and returns what answers it, or null for a method the service does not have. */
    abstract accept(call: RpcCall): (() => Promise<unknown>) | null;
}

/** A call that arrived, for generated code. */
export class RpcCall {
    private constructor();
    /** The channel it came on. */
    readonly channel: RpcChannel;
    /** The id of its request in the assembly. */
    readonly method: number;
    /** The raw payload that came with it; empty for none. */
    readonly blob: Uint8Array;
    /** The raw payload that goes with the response. */
    answer: RpcBytes | null;
    /** Reads the request. */
    request<Q>(method: RpcMethod<Q, any>): Q;
    /** Takes the named sessions of its streams. */
    begin(sessions: Uint8Array | null, inputs: number): void;
    /** The stream of a parameter. */
    input<T>(stream: number, codec: Codec<T>): RpcStream<T>;
    /** Starts the stream that the method returns. */
    result<T>(stream: number, codec: Codec<T>, make: () => RpcItems<T>): void;
}

// Errors

/** Why a call or stream failed. */
export const RpcErrorCode: {
    readonly None: 0; readonly AuthenticationFailed: 1; readonly Unknown: 2; readonly Timeout: 3; readonly NotReady: 4; readonly LinkLost: 5;
    readonly Cancelled: 6; readonly SessionBusy: 7; readonly QueueFull: 8; readonly QueueNotFound: 9;
};
export type RpcErrorCode = (typeof RpcErrorCode)[keyof typeof RpcErrorCode];

/** A call or stream failed: on the other side, by a timeout or with the link. */
export class RpcError extends Error {
    /** An error with a code; one that a service throws reaches the caller with its message. */
    constructor(code: RpcErrorCode, message: string, typeName?: string | null, options?: ErrorOptions);
    /** Why. */
    readonly code: RpcErrorCode;
    /** The type of the exception on the other side, when it was sent. */
    readonly typeName: string | null;
}

/** The host refused the link, or its settings or contracts do not fit this side. */
export class RpcRejectedError extends RpcError {
    /** With what the host said. */
    constructor(message: string);
}

/** The server refused a transfer over HTTP: 404 for a ticket that is unknown, used or too old, 413 for more bytes than it allows, 500 when the
 * server's part failed. */
export class RpcBlobError extends Error {
    /** With the status of the answer. */
    constructor(status: number, message: string);
    /** The HTTP status of the answer; 0 when there was none. */
    readonly status: number;
}

/** A durable stream refused an operation. */
export class RpcDurableStreamError extends RpcError {
    /** Another process takes part in the stream under the client's name. */
    static readonly CLIENT_REPLACED: 13;
    /** With the number of the error. */
    constructor(error: number, message: string);
    /** The number of the RpcDurableStreamError of .NET. */
    readonly error: number;
}

/** What became of a message that a client sent into a durable stream. */
export const RpcDelivery: { readonly NotDelivered: 0; readonly Delivered: 1; readonly Unknown: 2 };
export type RpcDelivery = (typeof RpcDelivery)[keyof typeof RpcDelivery];

/** A message that a client sent into a durable stream was not delivered, as far as is known. */
export class RpcNotDeliveredError extends RpcError {
    /** With the stream's name and what is known. */
    constructor(stream: string, delivery: RpcDelivery);
    /** NotDelivered, or Unknown when the answer did not come. */
    readonly delivery: RpcDelivery;
}

/** Permission for one transfer over HTTP, made by the server: random, good once, for a short time, and only while the link it was made for is there. */
export class RpcBlobTicket {
    /** Writes and reads it. */
    static readonly CODEC: Codec<RpcBlobTicket>;
    /** A ticket of these values; they come from a server. */
    constructor(id: string, path: string, port: number, isUpload: boolean, length: number, expiresUtc: Date);
    /** Its random name. */
    id: string;
    /** The path of the transfer on the server. */
    path: string;
    /** The port, 0: that of the link. */
    port: number;
    /** An upload (POST or PUT), else a download (GET). */
    isUpload: boolean;
    /** Upload: the most bytes the server takes; download: the bytes, -1 when that is not known. */
    length: number;
    /** When it ends unless it was used. */
    expiresUtc: Date;
}

// The log

/** Levels of the log. */
export const RpcLogLevel: {
    readonly Trace: 0; readonly Debug: 1; readonly Information: 2; readonly Warning: 3; readonly Error: 4; readonly Critical: 5; readonly None: 6;
};
export type RpcLogLevel = (typeof RpcLogLevel)[keyof typeof RpcLogLevel];

/** The log. */
export const rpcLog: {
    /** From which level on it writes what happens to links and handlers; Warning unless set. */
    level: RpcLogLevel;
    /** The same for the messages of services, each of which has the level of its method. */
    messageLevel: RpcLogLevel;
    /** Gets what is written; by default the console does. */
    write(level: RpcLogLevel, text: string, ...details: unknown[]): void;
};

// Links

/** Why a link ended. */
export const RpcDisconnectReason: { readonly None: 0; readonly Graceful: 1; readonly Error: 2; readonly RemoteClosed: 3; readonly Timeout: 4 };
export type RpcDisconnectReason = (typeof RpcDisconnectReason)[keyof typeof RpcDisconnectReason];

/** What connect does when there is no link at once: Connect makes one attempt, which may fail; Monitor one attempt, then further ones in the
 * background until there is a link; Wait attempts until there is a link. */
export const RpcConnectionMode: { readonly Connect: 0; readonly Monitor: 1; readonly Wait: 2 };
export type RpcConnectionMode = (typeof RpcConnectionMode)[keyof typeof RpcConnectionMode];

/** Settings of a client. */
export interface RpcClientOptions {
    /** A host whose settings name one decides. LitePack unless set. */
    serializer?: RpcSerializerName;
    /** The host's PreSharedKey, as bytes or .NET's base64 text. */
    preSharedKey?: RpcBytes | string | null;
    /** Milliseconds for a call; the host's RequestTimeout when null. */
    timeout?: number | null;
    /** Milliseconds for a connection and its handshake; null: 5000, and what the host says once it is known. */
    connectTimeout?: number | null;
    /** Whether a lost link is made again; true unless set. */
    reconnect?: boolean;
    /** The sockets that share the link's calls, as far as the host grants them; 1 unless set. */
    callLinks?: number;
    /** Further sockets for streams, so that they do not hold calls up; 0 for none, 1 unless set. */
    streamLinks?: number;
    /** Raw payloads from 1 MB on go over HTTP when the host serves them and the link does not encrypt them; true unless set. */
    httpBlobs?: boolean;
    /** What makes the services of this client, for the server to call: classes, or functions. Each channel gets a service of its own. */
    services?: ((new () => RpcService) | (() => RpcService))[];
}

/** A link to a server. After a loss it reconnects and opens its channels again; proxies stay usable. */
export class RpcClient {
    /** uri: the address of the server, or several: after an attempt that failed the next one is tried, and the one that answered is kept. A path
     * such as "/ws" means the server the page came from. name: tells the server who this is. */
    constructor(uri: string | URL | (string | URL)[], name?: string, options?: RpcClientOptions);
    /** The address of the link, or of the next attempt. */
    readonly uri: string;
    /** The name of this end. */
    readonly name: string;
    /** Milliseconds that a call waits for its answer; null: what the host says. */
    timeout: number | null;
    /** The name of the server; null before the first link. */
    readonly remoteName: string | null;
    /** The serializer of the link. */
    readonly serializer: RpcSerializerName;
    /** The types of the services the server has, and those of its queues and streams. */
    readonly services: readonly string[];
    /** Whether there is a usable link. */
    readonly isConnected: boolean;
    /** When the host answered a ping last; null without a link. */
    readonly lastPing: Date | null;
    /** How many milliseconds that took. */
    readonly lastPingLatency: number | null;
    /** Whether large raw payloads of this link go over HTTP. */
    readonly hasHttpChannel: boolean;
    /** How many sockets carry the link's calls. */
    readonly callLinks: number;
    /** How many further sockets carry its streams; 0: the others do. */
    readonly streamLinks: number;

    /** Connects; resolves with whether there is a link now. Between attempts it waits 100 ms, then twice as long each time, up to the host's
     * reconnect interval. */
    connect(mode?: RpcConnectionMode): Promise<boolean>;
    /** Ends the link, once what is queued was sent. */
    close(): Promise<void>;
    /** The same: await using closes the client. */
    [Symbol.asyncDispose](): Promise<void>;
    /** Calls the handler once there is the first link, before connect resolves. Returns a function that removes it. */
    onConnected(handler: () => unknown): () => void;
    /** Calls the handler for each later link. The channels are open again then. */
    onReconnected(handler: () => unknown): () => void;
    /** Calls the handler when a link ended: Graceful after close, Timeout when the host did not answer a ping. */
    onDisconnected(handler: (reason: RpcDisconnectReason) => unknown): () => void;

    /** Opens a channel; the generated proxies do it with their open function. */
    open(type: string, contracts: RpcContracts, service?: RpcService | null, route?: string | null): Promise<RpcChannel>;
    /** The one proxy of a type that all callers with this client share, see RpcProxy.shared. */
    shared<T extends RpcProxy>(proxy: RpcProxyClass<T>): Promise<T>;
    /** The routes the server offers to a service, by its proxy class, or to any. */
    routes(proxy?: { readonly TYPE: string } | null): Promise<string[]>;

    /** Opens a durable queue of the server. codec: of its messages, such as OrderRequest.CODEC or litepack.INT32. */
    durableQueue<T>(name: string, codec: Codec<T>, options?: { route?: string | null }): Promise<RpcDurableQueue<T>>;
    /** Opens a durable stream of the server. codec: of its records; litepack.BYTES: raw records, as byte[] in .NET. */
    durableStream<T>(name: string, codec: Codec<T>, options?: { route?: string | null }): Promise<RpcDurableStream<T>>;
    /** Takes part in a durable stream that carries services: calls of its proxies are stored in the stream, and everybody's come back in one order,
     * also what was sent while this client was away. */
    serviceStream(name: string, options?: RpcDurableStreamPartyOptions): Promise<RpcDurableStreamParty>;

    /** The address of a transfer on the server: for a link, an image or a form of the page. */
    blobUri(ticket: RpcBlobTicket): string;
    /** Uploads with a ticket of the server: a File or Blob, which is not read into memory, bytes, or a ReadableStream where the browser can send one.
     * Settled once the server has all of it. */
    upload(ticket: RpcBlobTicket, content: Blob | ReadableStream<Uint8Array> | RpcBytes, options?: {
        /** Hears how far it is; in browsers only, which can tell. */
        onProgress?: ((loaded: number, total: number) => void) | null;
        signal?: AbortSignal | null;
    }): Promise<void>;
    /** Downloads with a ticket of the server: a Response, whose blob(), arrayBuffer() or body gives the bytes. */
    download(ticket: RpcBlobTicket, options?: { signal?: AbortSignal | null }): Promise<Response>;
}

/** A channel between a proxy and a service. */
export class RpcChannel {
    private constructor();
    /** The client it belongs to. */
    readonly peer: RpcClient;
    /** Its number on the link. */
    readonly id: number;
    /** The type of the service it was opened for, such as ChatProxy.TYPE. */
    readonly type: string;
    /** The route it was opened by, or null. */
    readonly route: string | null;
    /** The service of this side that takes the calls that come in, or null. */
    readonly service: RpcService | null;
    /** Whether it is open on the current link. */
    readonly isOpen: boolean;
    /** Whether the target of the channel's route is gone: calls fail at once until the route leads to it again. */
    readonly isTargetLost: boolean;
    /** Hears when the target of the channel's route is gone (false) and when it is back (true). */
    onTarget: ((isThere: boolean) => void) | null;
    /** What every request on the channel carries for the authorization of the service; a text goes as UTF-8. On a channel that the other side
     * opened: that of its latest request. */
    get token(): Uint8Array | null;
    set token(value: RpcBytes | string | null);
    /** Remembers for some milliseconds what a service decided about a token of this channel. */
    setTrust(token: Uint8Array | null, level: unknown, validFor: number): void;
    /** The level last given to setTrust; null when the service has to check the token (again). */
    readonly trust: any;
    /** Closes the channel on both sides. */
    close(): Promise<void>;

    // For generated code.
    /** Calls a method and gives its result. */
    call<Q, R>(method: RpcMethod<Q, R>, request: Q, blob?: RpcBytes | null): Promise<R>;
    /** Calls a method that returns raw bytes. */
    callRaw<Q>(method: RpcMethod<Q, any>, request: Q, blob?: RpcBytes | null): Promise<Uint8Array>;
    /** Calls a method with stream parameters. */
    callWith<Q, R>(method: RpcMethod<Q, R>, inputs: [Codec<any>, RpcItems<any>][], make: (ids: number[], sessions: Uint8Array | null) => Q,
        session?: RpcStreamSession | string | null): Promise<R>;
    /** Calls a method with stream parameters that returns raw bytes. */
    callRawWith<Q>(method: RpcMethod<Q, any>, inputs: [Codec<any>, RpcItems<any>][], make: (ids: number[], sessions: Uint8Array | null) => Q,
        session?: RpcStreamSession | string | null): Promise<Uint8Array>;
    /** Calls a method that returns a stream. */
    stream<Q, T>(method: RpcMethod<Q, any>, inputs: [Codec<any>, RpcItems<any>][], make: (ids: number[], sessions: Uint8Array | null) => Q, codec: Codec<T>,
        session?: RpcStreamSession | string | null): RpcStream<T>;
    /** Calls a method without waiting for anything. */
    send<Q>(method: RpcMethod<Q, any>, request: Q, blob?: RpcBytes | null): void;
    /** Sets the handler of a method's calls that come back; null ends it. */
    subscribe<Q>(method: RpcMethod<Q, any>, handler: ((request: Q, blob: Uint8Array) => unknown) | null): void;
}

// Streams

/** The items of a stream, read with for await. Leaving the loop, or close, stops it. */
export class RpcStream<T> implements AsyncIterableIterator<T> {
    private constructor();
    [Symbol.asyncIterator](): this;
    next(): Promise<IteratorResult<T, undefined>>;
    return(value?: any): Promise<IteratorResult<T, any>>;
    /** Whether the stream waits for the next link. */
    readonly isInterrupted: boolean;
    /** The index of the last item that was read, in a session counted over all its calls; -1 before the first. */
    readonly sequence: number;
    /** Items of the session that are done. */
    readonly committed: number;
    /** The items up to an index, by default the last one that was read, are done: a later call of the session starts behind them. */
    commit(sequence?: number): void;
    /** Stops the stream; the producer is told. */
    close(): void;
    /** The items as an array. */
    toArray(): Promise<T[]>;
}

/** What a service method needs to know of the named session it is called with: where to go on. */
export class RpcStreamResume {
    private constructor();
    /** The id of the result's stream, or of the first stream parameter's. */
    readonly sessionId: string;
    /** The index of the first item the method is to return. */
    readonly position: number;
    /** The index of the first item that a stream parameter gives. */
    inputPosition(index?: number): number;
    /** The session of the call that is handled now; null without one. To be asked for before the first await of a method, or anywhere in a generator. */
    static current(): RpcStreamResume | null;
}

/** A named stream session, given to a streaming call. The same name in a later call, also after the page was loaded again, goes on where this one ended. */
export class RpcStreamSession {
    /** autoCommit: an item counts as done when the next one is asked for; else RpcStream.commit says so. store: where the position is kept. */
    constructor(name: string, options?: { autoCommit?: boolean; store?: RpcStreamSessionStore | null });
    /** Its name. */
    readonly name: string;
    /** Whether an item counts as done when the next one is asked for. */
    readonly autoCommit: boolean;
    /** Where the position is kept. */
    readonly store: RpcStreamSessionStore;
    /** Items of a stream parameter that are kept or done: what the parameter's source is to start with. */
    position(index?: number): Promise<number>;
}

/** Where named stream sessions are kept. */
export interface RpcStreamSessionStore {
    /** Settled once open and openJournal can be called. */
    ready(): Promise<void>;
    /** The record of a name, made when there is none; one at a time. */
    open(name: string): RpcStreamSessionRecord;
    /** Forgets a name and its journal. */
    delete(name: string): void;
    /** The journal of a stream's items that the other side did not commit yet; one at a time. */
    openJournal(streamId: Uint8Array): RpcStreamJournal;
}

/** The position of a session. */
export interface RpcStreamSessionRecord {
    /** The 16 bytes of the stream's id. */
    readonly sessionId: Uint8Array;
    /** Items that are done. */
    readonly committed: number;
    /** The items below a count are done. */
    commit(count: number): void;
    /** Lets go of it. */
    close(): void;
}

/** The items of a session that the other side did not commit yet. */
export interface RpcStreamJournal {
    /** The index of the first item it has. */
    readonly base: number;
    /** The one behind the last. */
    readonly end: number;
    /** Adds an item. */
    append(item: Uint8Array): void;
    /** Forgets the items below an index. */
    trim(committed: number): void;
    /** The items from an index on. */
    readFrom(index: number): Uint8Array[];
    /** Starts over, empty, at an index. */
    reset(position: number): void;
    /** Forgets everything. */
    discard(): void;
    /** Lets go of it; the items stay. */
    close(): void;
}

/** Keeps sessions as long as the page is open, or the process runs. */
export class RpcMemorySessionStore implements RpcStreamSessionStore {
    /** An empty store. */
    constructor();
    /** Settled at once. */
    ready(): Promise<void>;
    /** The record of a name, made when there is none; one at a time. */
    open(name: string): RpcStreamSessionRecord;
    /** Forgets a name and its journal. */
    delete(name: string): void;
    /** The journal of a stream's items that the other side did not commit yet; one at a time. */
    openJournal(streamId: Uint8Array): RpcStreamJournal;
}

/** Keeps sessions in the browser: positions in localStorage, items that were not confirmed in IndexedDB. */
export class RpcBrowserSessionStore implements RpcStreamSessionStore {
    /** Sessions not used for timeout milliseconds (three days unless set) are removed when the store is opened. */
    constructor(options?: { timeout?: number });
    /** Settled once the browser gave what it kept. */
    ready(): Promise<void>;
    /** The record of a name, made when there is none; one at a time. */
    open(name: string): RpcStreamSessionRecord;
    /** Forgets a name and its journal. */
    delete(name: string): void;
    /** The journal of a stream's items that the other side did not commit yet; one at a time. */
    openJournal(streamId: Uint8Array): RpcStreamJournal;
}

/** The store of sessions that name none: in a browser one that keeps them there, elsewhere in memory, unless setDefaultSessionStore gave another. */
export function defaultSessionStore(): RpcStreamSessionStore;
/** Sets the store of sessions that name none. */
export function setDefaultSessionStore(store: RpcStreamSessionStore): void;

// Durable queues

/** The counters of a queue. */
export class RpcDurableQueueInfo {
    private constructor();
    /** The queue's name. */
    readonly name: string;
    /** Messages that wait for a consumer. */
    readonly ready: number;
    /** Messages that consumers hold. */
    readonly unacked: number;
    /** Messages that wait for their time. */
    readonly delayed: number;
    /** How many consumers it has. */
    readonly consumers: number;
    /** Messages that were ever published. */
    readonly published: number;
    /** Messages that were acknowledged. */
    readonly acked: number;
    /** Messages that were moved to the dead letters. */
    readonly deadLettered: number;
}

/** Why a message is in a queue of dead letters. */
export const RpcDeadLetterReason: { readonly None: 0; readonly Rejected: 1; readonly Expired: 2; readonly Overflow: 3 };
export type RpcDeadLetterReason = (typeof RpcDeadLetterReason)[keyof typeof RpcDeadLetterReason];

/** A message that was handed out. Settle it with ack, nack, reject or release; else the queue delivers it again once the link ends. */
export class RpcDurableQueueDelivery<T> {
    private constructor();
    /** The message. */
    readonly value: T;
    /** Its number in the queue. */
    readonly sequence: number;
    /** When it was published. */
    readonly enqueued: Date;
    /** How often it was delivered, this time included; 1 for the first. */
    readonly attempt: number;
    /** Whether it was delivered before. */
    readonly isRedelivered: boolean;
    /** In a queue of dead letters: why it is there. */
    readonly deadLetterReason: RpcDeadLetterReason;
    /** Done: the queue removes the message. */
    ack(): void;
    /** Not done: the queue delivers it again, after some milliseconds. */
    nack(delay?: number): void;
    /** Never: the queue moves it to the dead letters. */
    reject(): void;
    /** Not looked at: back to the head of the queue, not counted as an attempt. */
    release(): void;
}

/** The messages of a queue, read with for await; leaving the loop gives the messages that were not handed out back. */
export class RpcDurableQueueConsumer<T> implements AsyncIterableIterator<RpcDurableQueueDelivery<T>> {
    private constructor();
    [Symbol.asyncIterator](): this;
    next(): Promise<IteratorResult<RpcDurableQueueDelivery<T>, undefined>>;
    return(value?: any): Promise<IteratorResult<RpcDurableQueueDelivery<T>, any>>;
    /** Ends it. */
    close(): Promise<void>;
}

/** A durable queue of the host. */
export class RpcDurableQueue<T> {
    private constructor();
    /** The queue's name. */
    readonly name: string;
    /** Publishes a message; resolves once the queue stored it. ttl and delay: milliseconds. */
    publish(value: T, options?: { ttl?: number; delay?: number }): Promise<void>;
    /** Publishes messages in one batch; resolves once the queue stored them. */
    publishMany(values: Iterable<T>, options?: { ttl?: number; delay?: number }): Promise<void>;
    /** Consumes the queue, with for await. prefetch: messages that may be here without being settled, 64 unless set. A handle has one consumer at a
     * time. */
    consume(options?: { prefetch?: number }): RpcDurableQueueConsumer<T>;
    /** Gives the queue's messages to a handler until signal ends it or the queue is closed. A message is acknowledged when the handler succeeds and goes
     * back with nack when it fails, unless the handler settled it. concurrency: handlers that may run at the same time. */
    consumeAsync(handler: (delivery: RpcDurableQueueDelivery<T>) => unknown, options?: {
        prefetch?: number;
        concurrency?: number;
        signal?: AbortSignal | null;
    }): Promise<void>;
    /** The queue's counters. */
    info(): Promise<RpcDurableQueueInfo>;
    /** Closes the handle; the queue stays. */
    close(): Promise<void>;
}

// Durable streams

/** What a stream holds. */
export class RpcDurableStreamInfo {
    private constructor();
    /** The stream's name. */
    readonly name: string;
    /** Tells it from one of the same name that was deleted: a Guid without dashes. */
    readonly id: string;
    /** The number of the oldest record that is there. */
    readonly first: number;
    /** The number of the last record; 0 for none. */
    readonly last: number;
    /** Its files. */
    readonly segments: number;
    /** Its bytes. */
    readonly size: number;
    /** Whether clients may append. */
    readonly allowsAppend: boolean;
}

/** A record. */
export class RpcDurableStreamRecord<T> {
    private constructor();
    /** Its number; the first record of a stream has 1. */
    readonly sequence: number;
    /** When it was stored. */
    readonly time: Date;
    /** What kind it is, 0 to 255: the number given to append. */
    readonly kind: number;
    /** What was appended. */
    readonly value: T;
}

/** A file of a stream. */
export class RpcDurableStreamSegment {
    private constructor();
    /** The date its day began on, such as "2026-12-28"; null without days. */
    readonly label: string | null;
    /** The number of its first record. */
    readonly first: number;
    /** That of its last one. */
    readonly last: number;
    /** When it was begun. */
    readonly started: Date;
    /** When its last record was stored. */
    readonly lastAppended: Date;
    /** Its bytes. */
    readonly size: number;
    /** Whether records are still appended to it. */
    readonly isCurrent: boolean;
}

/** A page of the records of a time range. */
export class RpcDurableStreamPage<T> {
    private constructor();
    /** The records of the page. */
    readonly items: RpcDurableStreamRecord<T>[];
    /** How many records the range has. */
    readonly total: number;
}

/** The records of a stream, read once with for await. It goes on behind the last one after a lost link. Leaving the loop, or close, stops it. */
export class RpcDurableStreamReader<T> implements AsyncIterable<RpcDurableStreamRecord<T>> {
    private constructor();
    /** The stream's last number when the reader was opened. */
    readonly head: number;
    [Symbol.asyncIterator](): AsyncIterator<RpcDurableStreamRecord<T>>;
    /** Stops the reader. */
    close(): void;
}

/** A durable stream of the host. */
export class RpcDurableStream<T> {
    private constructor();
    /** The stream's name. */
    readonly name: string;
    /** Appends a record; gives its number once it is stored. The host's stream must allow it (AllowRemoteAppend). */
    append(value: T, kind?: number): Promise<number>;
    /** Appends records behind each other, stored together; gives the first one's number. */
    appendMany(values: Iterable<T>, kind?: number): Promise<number>;
    /** Reads the records behind a number (0: from the first), from a time on, or only new ones (null). follow: go on with new records as they are
     * stored; else the reader ends at the last one. kinds: only records of these. */
    read(after?: number | Date | null, options?: { follow?: boolean; kinds?: Iterable<number> | null }): RpcDurableStreamReader<T>;
    /** What the stream holds. */
    info(): Promise<RpcDurableStreamInfo>;
    /** The stream's files, oldest first. */
    segments(): Promise<RpcDurableStreamSegment[]>;
    /** How many records, of some kinds, were stored from a time on and before another one. */
    count(from: Date, to: Date, kinds?: Iterable<number> | null): Promise<number>;
    /** A page of the records that were stored from a time on and before another one; the first page is 0. */
    page(from: Date, to: Date, index: number, size: number, options?: { kinds?: Iterable<number> | null; newestFirst?: boolean }): Promise<RpcDurableStreamPage<T>>;
    /** Closes the handle and its readers; the stream stays. */
    close(): Promise<void>;
}

// Durable streams that carry services

/** What a record of a stream that carries services is. */
export const RpcDurableStreamKind: {
    /** A message for all. */
    readonly Notification: 0;
    /** One that one client, or the server, does. */
    readonly Action: 1;
    /** One that is stored, and not handled by clients. */
    readonly Stored: 2;
    /** A client has an action. */
    readonly Claimed: 3;
    /** An action is free again. */
    readonly Released: 4;
    /** An action is done. */
    readonly Done: 5;
};
export type RpcDurableStreamKind = (typeof RpcDurableStreamKind)[keyof typeof RpcDurableStreamKind];

/** The value of a record of a stream that carries services: a message, or what became of an action. */
export class RpcStreamContent {
    private constructor();
    /** What the record is. */
    readonly kind: RpcDurableStreamKind;
    /** The client that sent the message, or has the action; empty for the server. */
    readonly client: string;
    /** The number the client gave its message; 0 for the server's. */
    readonly clientNumber: number;
    /** The action the record is about: its own number for an action, 0 for a message that is none. */
    readonly action: number;
    /** The message, when it has a type, such as "Shop.OrderRequest" (its full name in .NET) with OrderRequest.CODEC; else null. */
    message<T>(typeName: string, codec: Codec<T>): T | null;
}

/** What a service method needs to know of the durable stream its call came from. */
export class RpcDurableStreamMessage {
    private constructor();
    /** The stream's name. */
    readonly stream: string;
    /** The client that sent the message; empty for the server. */
    readonly client: string;
    /** Its number in the stream. */
    readonly number: number;
    /** What it is. An action's result is a notification. */
    readonly kind: RpcDurableStreamKind;
    /** The number of the action it is, or is the result of; else 0. */
    readonly action: number;
    /** The number the client gave it; 0 for the server's. */
    readonly clientNumber: number;
    /** When it was stored. */
    readonly storedAt: Date;
    /** It was stored before the client began to read. */
    readonly isReplay: boolean;
    /** Whether this side has the action. */
    readonly isClaimed: boolean;
    /** The message whose method runs now; null for an ordinary call. To be asked for before the first await of the method. */
    static current(): RpcDurableStreamMessage | null;
    /** A proxy whose calls go into the same stream. */
    proxy<T extends RpcProxy>(proxy: RpcProxyClass<T>): T;
    /** Wants the action, where clients claim them; gives whether this client has it now. */
    claim(): Promise<boolean>;
    /** The action is done; false when it went to another client meanwhile. */
    complete(): Promise<boolean>;
    /** The same with a result for all: the call that makes it, as in complete(OrdersProxy, orders => orders.shippedOneWay(7)). */
    complete<T extends RpcProxy>(proxy: RpcProxyClass<T>, result: (proxy: T) => unknown): Promise<boolean>;
    /** Gives the action back, for others. */
    release(): Promise<boolean>;
}

/** A message that this client sent. */
export class RpcSentMessage {
    private constructor();
    /** Its number, which others see as clientNumber. */
    readonly number: number;
    /** When it was sent. */
    readonly time: Date;
    /** What became of it. */
    readonly delivery: RpcDelivery;
    /** The message itself. */
    readonly content: RpcStreamContent;
}

/** How a client takes part in a durable stream that carries services. */
export interface RpcDurableStreamPartyOptions {
    /** The client's name in the stream; the RpcClient's unless set. One takes part under a name at a time: the newest one. */
    client?: string;
    /** How many actions the client does at a time, 1 unless set; 0 for none that it does not claim itself. */
    take?: number;
    /** A message is confirmed once it was handled, so that the next start goes on behind it; else confirm does it. true unless set. */
    autoConfirm?: boolean;
    /** An action is done when its method succeeds, and for others when it fails; else the message's complete says so. true unless set. */
    autoComplete?: boolean;
    /** Where the number of the last confirmed message is kept: localStorage unless set; null: nowhere. */
    storage?: { getItem(key: string): string | null; setItem(key: string, value: string): void } | null;
    /** The route to the server that has the stream. */
    route?: string | null;
}

/** A client's part in a durable stream that carries services. */
export class RpcDurableStreamParty {
    private constructor();
    /** The stream's name. */
    readonly name: string;
    /** The client's name. */
    readonly client: string;
    /** All records of the stream, to be read. */
    readonly records: RpcDurableStream<RpcStreamContent>;
    /** Whether messages can be sent now: the host is there, and what it stored so far was handled. */
    readonly isReady: boolean;
    /** The last message that was confirmed. */
    readonly confirmed: number;
    /** A proxy whose calls are stored in the stream. An async call resolves once the server stored the message, else it fails with an
     * RpcNotDeliveredError; a OneWay call does not say so. Methods that return something cannot be called. */
    proxy<T extends RpcProxy>(proxy: RpcProxyClass<T>): T;
    /** Hands the stream's messages to services, one after another; actions next to them. Can be called once. The promise resolves when the stream is
     * closed, and fails when it cannot be read any more. start: "resume": behind the last message that was confirmed, the first time with new ones;
     * "new": with new messages; "replay": with the first message of the day; a number: behind that message, 0 for all; a Date: from then on. */
    handle(services: RpcService | RpcService[], options?: { start?: "resume" | "new" | "replay" | number | Date }): Promise<void>;
    /** Settled once handle has handed over everything that was stored before. */
    caughtUp(): Promise<void>;
    /** Everything up to a message was handled: the next start with "resume" goes on behind it. Only needed without autoConfirm. */
    confirm(number: number): void;
    /** The messages this handle sent behind a number, 0 for all, with what became of each. The last 10000 are kept, in memory. */
    sent(after?: number): RpcSentMessage[];
    /** Ends this client's part. The next start goes on where this one ended. */
    close(): Promise<void>;
}
