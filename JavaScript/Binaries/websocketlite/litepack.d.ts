// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com). All rights reserved.
// Evaluation only. No commercial or production use, including in free or open-source projects,
// without prior written authorization from the copyright holder. See LICENSE.txt.

// The types of litepack.js: the codecs of LitePack and MessagePack values.

/** Writes and reads the values of one type. */
export class Codec<T> {
    protected constructor();
    /** The bytes of a value. */
    encode(value: T, serializer?: RpcSerializerName): Uint8Array;
    /** The value of some bytes; a RangeError when they are damaged. */
    decode(data: Uint8Array | ArrayBuffer | ArrayBufferView, serializer?: RpcSerializerName): T;
    /** The type of the values; there only for the compiler. */
    readonly _type?: T;
}

/** How values are written. */
export type RpcSerializerName = "LitePack" | "MessagePack";

/** A DateTime of .NET: a Date that also has the ticks of 100 ns behind its milliseconds. */
export class RpcDateTime extends Date {
    /** time: milliseconds since 1970 or a Date. ticks: 0 to 9999, behind them. isUtc false: a time without a zone, whose clock the UTC methods
     * (getUTCHours) show. */
    constructor(time: number | Date, ticks?: number, isUtc?: boolean);
    /** 0 to 9999 ticks of 100 ns behind the milliseconds. */
    ticks: number;
    /** false: a time without a zone. */
    isUtc: boolean;
    /** The time of an ISO 8601 text (without a Z or an offset one without a zone, such as the value of an input of the type datetime-local), of milliseconds
     * since 1970 or of a Date. */
    static from(value: string | number | Date): RpcDateTime;
    /** This moment. */
    static utcNow(): RpcDateTime;
    /** The time at which a clock of UTC shows this. month: 1 to 12, as in .NET. ticks: 0 to 9999. A RangeError for a day that does not exist. */
    static fromUtc(year: number, month: number, day: number, hour?: number, minute?: number, second?: number, millisecond?: number, ticks?: number): RpcDateTime;
    /** The time, in UTC, at which a clock in the time zone of the browser shows this. month: 1 to 12, as in .NET. ticks: 0 to 9999. */
    static fromLocal(year: number, month: number, day: number, hour?: number, minute?: number, second?: number, millisecond?: number, ticks?: number): RpcDateTime;
    /** The time of .NET's Ticks. isUtc false: one without a zone. */
    static fromTicks(ticks: bigint, isUtc?: boolean): RpcDateTime;
    /** The time of milliseconds since 1970. */
    static fromUnixMilliseconds(value: number): RpcDateTime;
    /** The time of seconds since 1970. */
    static fromUnixSeconds(value: number): RpcDateTime;
    /** The time of ticks of 100 ns since 1970. */
    static fromUnixTicks(value: bigint): RpcDateTime;
    /** The same moment in UTC. The clock of a time without a zone is taken as one in the time zone of the browser. */
    toUtc(): RpcDateTime;
    /** What a clock in the time zone of the browser shows then, as a time without a zone. One without a zone stays as it is. */
    toLocal(): RpcDateTime;
    /** The same moment as an RpcDateTimeOffset. offset: minutes before UTC; that of the browser's time zone when left out. */
    toOffset(offset?: number): RpcDateTimeOffset;
    /** The moment as a plain Date, which has no ticks. */
    toDate(): Date;
    /** .NET's Ticks: those of 100 ns since year 1. Of a time without a zone it is what the clock shows, here and in the other numbers: call toUtc first for
     * the moment. */
    toTicks(): bigint;
    /** The whole milliseconds since 1970. */
    toUnixMilliseconds(): number;
    /** The whole seconds since 1970. */
    toUnixSeconds(): number;
    /** The ticks of 100 ns since 1970. */
    toUnixTicks(): bigint;
    /** ISO 8601 with every tick: "2026-12-31T23:59:59.1234567Z", without the Z for a time without a zone. */
    toIso(): string;
    /** The time so much later. span: an RpcTimeSpan, milliseconds, or a text such as "1.02:03:04". */
    add(span: RpcTimeSpan | number | string): RpcDateTime;
    /** How long it is after another time; below zero when it is before it. */
    since(other: Date): RpcTimeSpan;
    /** -1, 0 or 1: before, at or after another time, to the tick. */
    compare(other: Date): number;
    /** Whether it is the same time, to the tick. */
    equals(other: Date): boolean;
}

/** A DateTimeOffset of .NET: a point in time and the offset of the clock that showed it. */
export class RpcDateTimeOffset extends RpcDateTime {
    /** offset: minutes that the clock is before UTC. */
    constructor(time: number | Date, offset?: number, ticks?: number);
    /** Minutes that the clock is before UTC. */
    offset: number;
    /** The time of an ISO 8601 text with a zone, of milliseconds since 1970 or of a Date (these with the offset 0). */
    static from(value: string | number | Date): RpcDateTimeOffset;
    /** The same moment with the offset 0. */
    toUtc(): RpcDateTimeOffset;
    /** The same moment with the offset that the browser's time zone has then. */
    toLocal(): RpcDateTimeOffset;
    /** What its own clock shows, as a time without a zone. */
    toClock(): RpcDateTime;
    /** ISO 8601 with every tick and the offset: "2026-12-31T23:59:59.1234567+01:00". */
    toIso(): string;
    /** The time so much later, with the same offset. */
    add(span: RpcTimeSpan | number | string): RpcDateTimeOffset;
}

/** A TimeSpan of .NET: a length of time in ticks of 100 ns, for a member with [RpcTypeMapping(JsType.TimeSpan)]. It never changes. */
export class RpcTimeSpan {
    private constructor();
    /** The span of a text such as "1.02:03:04.5" (a day, 2 hours, 3 minutes, 4.5 seconds) or of a number of milliseconds. */
    static from(value: string | number | RpcTimeSpan): RpcTimeSpan;
    /** The span of ticks of 100 ns. */
    static fromTicks(ticks: bigint): RpcTimeSpan;
    /** The span of milliseconds, to the nearest tick. */
    static fromMilliseconds(value: number): RpcTimeSpan;
    /** The span of seconds. */
    static fromSeconds(value: number): RpcTimeSpan;
    /** The span of minutes. */
    static fromMinutes(value: number): RpcTimeSpan;
    /** The span of hours. */
    static fromHours(value: number): RpcTimeSpan;
    /** The span of days. */
    static fromDays(value: number): RpcTimeSpan;
    /** All of it in ticks of 100 ns. */
    readonly ticks: bigint;
    /** The whole days. This and the other parts are below zero in a span below zero, as in .NET. */
    readonly days: number;
    /** The hours beside the days: up to 23. */
    readonly hours: number;
    /** The minutes beside the hours: up to 59. */
    readonly minutes: number;
    /** The seconds beside the minutes: up to 59. */
    readonly seconds: number;
    /** The milliseconds beside the seconds: up to 999. */
    readonly milliseconds: number;
    /** All of it in days, with a fraction. */
    readonly totalDays: number;
    /** All of it in hours, with a fraction. */
    readonly totalHours: number;
    /** All of it in minutes, with a fraction. */
    readonly totalMinutes: number;
    /** All of it in seconds, with a fraction. */
    readonly totalSeconds: number;
    /** All of it in milliseconds, with a fraction. */
    readonly totalMilliseconds: number;
    /** Both together. */
    add(other: RpcTimeSpan | number | string): RpcTimeSpan;
    /** What is left without another one. */
    subtract(other: RpcTimeSpan | number | string): RpcTimeSpan;
    /** As long, the other way. */
    negate(): RpcTimeSpan;
    /** As long, never below zero. */
    abs(): RpcTimeSpan;
    /** As .NET prints it: "1.02:03:04.5000000". */
    toString(): string;
    /** The same text, for JSON.stringify. */
    toJSON(): string;
    /** The milliseconds, so that < and > work. */
    valueOf(): number;
    /** -1, 0 or 1: shorter than, as long as or longer than another one, to the tick. */
    compare(other: RpcTimeSpan | number | string): number;
    /** Whether it is as long as another one, to the tick. */
    equals(other: RpcTimeSpan | number | string): boolean;
}

/** A decimal of .NET with every digit, for a member with [RpcTypeMapping(JsType.Decimal)]. It converts, it does not calculate, and never changes. */
export class RpcDecimal {
    private constructor();
    /** The decimal of a text such as "12.50", of a number (its shortest text, rounded to 28 places) or of a bigint. A TypeError for anything else, a
     * RangeError for more digits than .NET has. */
    static from(value: string | number | bigint | RpcDecimal): RpcDecimal;
    /** The decimal of a whole number of units: fromUnits(1250, 2) is 12.50. scale: 0 to 28. */
    static fromUnits(units: number | bigint, scale: number): RpcDecimal;
    /** How many digits stand behind the point: 2 for 12.50. */
    readonly scale: number;
    /** The nearest number. places: of the value rounded to so many places, half away from zero. */
    toNumber(places?: number): number;
    /** The part before the point; a RangeError when a number cannot hold it exactly. */
    toInt(): number;
    /** The part before the point. */
    toBigInt(): bigint;
    /** The text with so many places (0 when left out), rounded half away from zero as .NET prints it. */
    toFixed(places?: number): string;
    /** Every digit: "12.50". */
    toString(): string;
    /** The same text, for JSON.stringify: JSON has no exact numbers. */
    toJSON(): string;
    /** The nearest number, so that < and > work. */
    valueOf(): number;
    /** -1, 0 or 1: less than, equal to or more than another one, exactly. */
    compare(other: string | number | bigint | RpcDecimal): number;
    /** Whether it is the same value: 12.5 and 12.50 are. */
    equals(other: string | number | bigint | RpcDecimal): boolean;
}

/** An sbyte. */
export const INT8: Codec<number>;
/** A byte. */
export const UINT8: Codec<number>;
/** A short. */
export const INT16: Codec<number>;
/** A ushort. */
export const UINT16: Codec<number>;
/** An int. */
export const INT32: Codec<number>;
/** A uint. */
export const UINT32: Codec<number>;
/** A long: a bigint. */
export const INT64: Codec<bigint>;
/** A ulong: a bigint. */
export const UINT64: Codec<bigint>;
/** A float. */
export const FLOAT32: Codec<number>;
/** A double. */
export const FLOAT64: Codec<number>;
/** A char: a text of one letter. */
export const CHAR: Codec<string>;
/** An int that takes fewer bytes the closer it is to 0. */
export const COMPACT_INT32: Codec<number>;
/** The same for a long: a bigint. */
export const COMPACT_INT64: Codec<bigint>;
/** A bool. */
export const BOOL: Codec<boolean>;
/** A string. */
export const TEXT: Codec<string>;
/** A byte[]. In queues and streams: raw records. */
export const BYTES: Codec<Uint8Array>;
/** A decimal: the nearest number. */
export const DECIMAL: Codec<number>;
/** A decimal: an RpcDecimal, which keeps every digit. */
export const DECIMAL_EXACT: Codec<RpcDecimal>;
/** A decimal: its text, such as "12.50". */
export const DECIMAL_STRING: Codec<string>;
/** A Guid: its text. */
export const GUID: Codec<string>;
/** A DateTime: a Date; what is read is an RpcDateTime. */
export const DATE_TIME: Codec<Date>;
/** A DateTimeOffset: a Date; what is read is an RpcDateTimeOffset. */
export const DATE_TIME_OFFSET: Codec<Date>;
/** A TimeSpan: milliseconds, with a fraction. */
export const TIME_SPAN: Codec<number>;
/** A DateOnly: a text such as "2026-12-28". */
export const DATE_ONLY: Codec<string>;
/** A TimeOnly: a text such as "17:30:00". */
export const TIME_ONLY: Codec<string>;
/** An int[]: an Int32Array. */
export const INT32_ARRAY: Codec<Int32Array>;
/** A long[]: a BigInt64Array. */
export const INT64_ARRAY: Codec<BigInt64Array>;
/** A float[]: a Float32Array. */
export const FLOAT32_ARRAY: Codec<Float32Array>;
/** A double[]: a Float64Array. */
export const FLOAT64_ARRAY: Codec<Float64Array>;
/** An int[] whose numbers take fewer bytes the closer they are to 0: an Int32Array. */
export const COMPACT_INT32_ARRAY: Codec<Int32Array>;
/** The same for a long[]: a BigInt64Array. */
export const COMPACT_INT64_ARRAY: Codec<BigInt64Array>;
/** A long: a number; one beyond 2^53 is an error, never another value. */
export const INT64_NUMBER: Codec<number>;
/** A long: its digits. */
export const INT64_STRING: Codec<string>;
/** A ulong: a number; one beyond 2^53 is an error, never another value. */
export const UINT64_NUMBER: Codec<number>;
/** A ulong: its digits. */
export const UINT64_STRING: Codec<string>;
/** A [LitePackCompact] long: a number; one beyond 2^53 is an error. */
export const COMPACT_INT64_NUMBER: Codec<number>;
/** A [LitePackCompact] long: its digits. */
export const COMPACT_INT64_STRING: Codec<string>;
/** A DateTime: ISO 8601 with every tick; without a Z when it has no zone. */
export const DATE_TIME_STRING: Codec<string>;
/** A DateTime: the whole milliseconds since 1970, as Date.now() has them. */
export const DATE_TIME_UNIX_MILLISECONDS: Codec<number>;
/** A DateTime: the whole seconds since 1970. */
export const DATE_TIME_UNIX_SECONDS: Codec<number>;
/** A DateTime: the ticks of 100 ns since 1970. */
export const DATE_TIME_UNIX_TICKS: Codec<bigint>;
/** A DateTime: its Ticks in .NET. */
export const DATE_TIME_TICKS: Codec<bigint>;
/** A DateTimeOffset: ISO 8601 with every tick and the offset. */
export const DATE_TIME_OFFSET_STRING: Codec<string>;
/** A DateTime: an RpcDateTime. */
export const DATE_TIME_EXACT: Codec<RpcDateTime>;
/** A DateTimeOffset: an RpcDateTimeOffset. */
export const DATE_TIME_OFFSET_EXACT: Codec<RpcDateTimeOffset>;
/** A TimeSpan: an RpcTimeSpan. */
export const TIME_SPAN_EXACT: Codec<RpcTimeSpan>;
/** A DateTimeOffset: the whole milliseconds since 1970; what is written has the offset 0. */
export const DATE_TIME_OFFSET_UNIX_MILLISECONDS: Codec<number>;
/** A DateTimeOffset: the whole seconds since 1970; what is written has the offset 0. */
export const DATE_TIME_OFFSET_UNIX_SECONDS: Codec<number>;
/** A DateTimeOffset: the ticks of 100 ns since 1970; what is written has the offset 0. */
export const DATE_TIME_OFFSET_UNIX_TICKS: Codec<bigint>;
/** A DateTimeOffset: its UtcTicks in .NET; what is written has the offset 0. */
export const DATE_TIME_OFFSET_TICKS: Codec<bigint>;
/** A TimeSpan: its Ticks in .NET. */
export const TIME_SPAN_TICKS: Codec<bigint>;
/** A TimeSpan: a text as .NET prints it, such as "1.02:03:04.5000000". */
export const TIME_SPAN_STRING: Codec<string>;
/** A DateOnly: a Date at midnight UTC. */
export const DATE_ONLY_DATE: Codec<Date>;
/** A TimeOnly: milliseconds since midnight, with a fraction. */
export const TIME_ONLY_NUMBER: Codec<number>;
/** A TimeOnly: its Ticks in .NET. */
export const TIME_ONLY_TICKS: Codec<bigint>;

/** The codec of a value that may be null: for the fields of records and the items of collections. */
export function nullable<T>(codec: Codec<T>): Codec<T | null>;
/** The codec of a list: an array. */
export function list<T>(item: Codec<T>): Codec<T[]>;
/** The codec of a dictionary: a Map. */
export function map<K, V>(key: Codec<K>, value: Codec<V>): Codec<Map<K, V>>;
/** The codec of a record, for generated code: its name, the names of its fields, a function that gives their codecs, one that puts the fields of a
 * value into an array from an index on, and one that makes a value of such fields. */
export function record<T>(name: string, names: readonly string[], codecs: () => Codec<any>[], take: (value: T, to: any[], at: number) => void,
    make: (from: any[], at: number) => T): Codec<T>;
