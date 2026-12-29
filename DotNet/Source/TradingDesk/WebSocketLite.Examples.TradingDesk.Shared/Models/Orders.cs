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

    /// <summary>A new order as the trader enters it (FIX NewOrderSingle, market orders only).</summary>
    [MemoryPackable]
    [LitePackable]
    public sealed partial class NewOrder
    {
        /// <summary>The client's order id, unique per account (FIX ClOrdID). Its executions are journaled once each (by order id and leg), even when a worker crashes after a fill and the order is delivered again.</summary>
        [RpcTypeMapping(JsType.Number)]
        public long ClOrdId { get; set; }

        /// <summary>The symbol.</summary>
        public string Symbol { get; set; } = string.Empty;

        /// <summary>Buy or sell.</summary>
        public Side Side { get; set; }

        /// <summary>How many.</summary>
        [RpcTypeMapping(JsType.Number)]
        public long Quantity { get; set; }

        /// <summary>For logs: order id, side, quantity and symbol.</summary>
        public override string ToString()
        {
            return string.Create(CultureInfo.InvariantCulture, $"{ClOrdId} {Side} {Quantity:N0} {Symbol}");
        }
    }

    /// <summary>The gateway's answer to an order: it is stored in the durable queue (on disk) when this arrives.</summary>
    [MemoryPackable]
    [LitePackable]
    public sealed partial class OrderAck
    {
        /// <summary>The order's client id.</summary>
        [RpcTypeMapping(JsType.Number)]
        public long ClOrdId { get; set; }

        /// <summary>When the queue confirmed it.</summary>
        public DateTime QueuedUtc { get; set; }

        /// <summary>For logs: order id and when it was queued.</summary>
        public override string ToString()
        {
            return string.Create(CultureInfo.InvariantCulture, $"{ClOrdId} queued {QueuedUtc:HH:mm:ss.fff}");
        }
    }

    /// <summary>An order on the durable queue "orders": the gateway publishes it, an execution worker takes it.</summary>
    [MemoryPackable]
    [LitePackable]
    public sealed partial class Order
    {
        /// <summary>The account, stamped by the gateway from the signed-in channel (never taken from the browser).</summary>
        public string Account { get; set; } = string.Empty;

        /// <summary>The client's order id.</summary>
        [RpcTypeMapping(JsType.Number)]
        public long ClOrdId { get; set; }

        /// <summary>The symbol.</summary>
        public string Symbol { get; set; } = string.Empty;

        /// <summary>Buy or sell.</summary>
        public Side Side { get; set; }

        /// <summary>How many.</summary>
        [RpcTypeMapping(JsType.Number)]
        public long Quantity { get; set; }

        /// <summary>When the gateway took it.</summary>
        public DateTime PlacedUtc { get; set; }

        /// <summary>For logs: account, order id, side, quantity and symbol.</summary>
        public override string ToString()
        {
            return string.Create(CultureInfo.InvariantCulture, $"{Account} {ClOrdId} {Side} {Quantity:N0} {Symbol}");
        }
    }
}
