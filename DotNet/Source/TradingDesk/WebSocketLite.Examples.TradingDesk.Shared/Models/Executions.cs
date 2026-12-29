// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.

using System.Globalization;
using LitePack;
using MemoryPack;
using WebSocketLite.Shared;

namespace WebSocketLite.Examples.TradingDesk.Shared.Models
{
    // ToString of each type is how it reads in logs: the generated ToString of a request or response prints its parameters
    // with it, so with the WebSocketLite category at Debug every request shows up in full (TradingDesk.json, "Logging").
    // Invariant culture, so logs read the same on every machine; secrets (passwords, the token) never appear.

    /// <summary>
    /// An execution report (FIX 35=8). <see cref="Seq"/> is the account's message sequence number (FIX MsgSeqNum): the orders
    /// node gives each report of an account the next number and journals it before anyone sees it, so a client that remembers
    /// the last number it applied asks for everything after it and gets every report once, in order, after any restart.
    /// </summary>
    [MemoryPackable]
    [LitePackable]
    public sealed partial class ExecutionReport
    {
        /// <summary>The account's sequence number, 1, 2, 3, ... without gaps (0 until the journal assigns it).</summary>
        [RpcTypeMapping(JsType.Number)]
        public long Seq { get; set; }

        /// <summary>The account.</summary>
        public string Account { get; set; } = string.Empty;

        /// <summary>The client's order id.</summary>
        [RpcTypeMapping(JsType.Number)]
        public long ClOrdId { get; set; }

        /// <summary>The fill leg (1, 2, ...): with <see cref="ClOrdId"/> the execution id, so a report sent twice is journaled once.</summary>
        public int Leg { get; set; }

        /// <summary>What happened.</summary>
        public ExecType Type { get; set; }

        /// <summary>The symbol.</summary>
        public string Symbol { get; set; } = string.Empty;

        /// <summary>Buy or sell.</summary>
        public Side Side { get; set; }

        /// <summary>The order's quantity.</summary>
        [RpcTypeMapping(JsType.Number)]
        public long Quantity { get; set; }

        /// <summary>Filled by this report.</summary>
        [RpcTypeMapping(JsType.Number)]
        public long LastQty { get; set; }

        /// <summary>The price of this fill.</summary>
        public decimal LastPx { get; set; }

        /// <summary>Filled so far, this report included.</summary>
        [RpcTypeMapping(JsType.Number)]
        public long CumQty { get; set; }

        /// <summary>The call sign of the worker that executed it (or "orders" for a rejection).</summary>
        public string ExecutedBy { get; set; } = string.Empty;

        /// <summary>Why, for a rejection.</summary>
        public string? Text { get; set; }

        /// <summary>When it happened.</summary>
        public DateTime TransactTimeUtc { get; set; }

        /// <summary>The execution id as FIX shows it (tag 17).</summary>
        [MemoryPackIgnore]
        [LitePackIgnore]
        public string ExecId => $"{ClOrdId}-{Leg}";

        /// <summary>For logs: account, sequence number, type, the fill and who executed it.</summary>
        public override string ToString()
        {
            return Type == ExecType.Rejected
                ? string.Create(CultureInfo.InvariantCulture, $"{Account} #{Seq} Rejected {ClOrdId} {Side} {Quantity:N0} {Symbol}: {Text}")
                : string.Create(CultureInfo.InvariantCulture, $"{Account} #{Seq} {Type} {ClOrdId}-{Leg} {Side} {LastQty:N0} {Symbol} @ {LastPx} (cum {CumQty:N0}) by {ExecutedBy}");
        }
    }

    /// <summary>A fill on the floor tape: what traded, without the account.</summary>
    [MemoryPackable]
    [LitePackable]
    public sealed partial class TapePrint
    {
        /// <summary>The symbol.</summary>
        public string Symbol { get; set; } = string.Empty;

        /// <summary>Buy or sell.</summary>
        public Side Side { get; set; }

        /// <summary>How many.</summary>
        [RpcTypeMapping(JsType.Number)]
        public long Quantity { get; set; }

        /// <summary>At what price.</summary>
        public decimal Price { get; set; }

        /// <summary>The worker that executed it.</summary>
        public string ExecutedBy { get; set; } = string.Empty;

        /// <summary>When.</summary>
        public DateTime TimeUtc { get; set; }

        /// <summary>For logs: side, quantity, symbol, price and who executed it.</summary>
        public override string ToString()
        {
            return string.Create(CultureInfo.InvariantCulture, $"{Side} {Quantity:N0} {Symbol} @ {Price} by {ExecutedBy}");
        }
    }
}
