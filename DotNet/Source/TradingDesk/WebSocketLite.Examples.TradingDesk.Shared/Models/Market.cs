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

    /// <summary>An instrument as the market data node lists it (reference data: a large, compressible answer).</summary>
    [MemoryPackable]
    [LitePackable]
    public sealed partial class Instrument
    {
        /// <summary>The symbol, such as EURUSD.</summary>
        public string Symbol { get; set; } = string.Empty;

        /// <summary>A long name with the trading hours and conventions.</summary>
        public string Description { get; set; } = string.Empty;

        /// <summary>Decimals the price is shown with.</summary>
        public int Decimals { get; set; }

        /// <summary>The mid price when the list was taken.</summary>
        public decimal Mid { get; set; }

        /// <summary>For logs: symbol, decimals and mid.</summary>
        public override string ToString()
        {
            return string.Create(CultureInfo.InvariantCulture, $"{Symbol} ({Decimals} dp, mid {Mid})");
        }
    }

    /// <summary>A price update on the tick stream.</summary>
    [MemoryPackable]
    [LitePackable]
    public sealed partial class PriceTick
    {
        /// <summary>The symbol.</summary>
        public string Symbol { get; set; } = string.Empty;

        /// <summary>Where the market buys.</summary>
        public decimal Bid { get; set; }

        /// <summary>Where the market sells.</summary>
        public decimal Ask { get; set; }

        /// <summary>The market data node's tick counter (gaps show dropped or coalesced ticks).</summary>
        [RpcTypeMapping(JsType.Number)]
        public long Seq { get; set; }

        /// <summary>For logs: symbol, bid / ask and the market data move number.</summary>
        public override string ToString()
        {
            return string.Create(CultureInfo.InvariantCulture, $"{Symbol} {Bid} / {Ask} #{Seq}");
        }
    }

    /// <summary>A firm two-way price for a size, answered by a call.</summary>
    [MemoryPackable]
    [LitePackable]
    public sealed partial class PriceQuote
    {
        /// <summary>The symbol.</summary>
        public string Symbol { get; set; } = string.Empty;

        /// <summary>Bid for this size.</summary>
        public decimal Bid { get; set; }

        /// <summary>Ask for this size.</summary>
        public decimal Ask { get; set; }

        /// <summary>The call sign of the market data node that answered.</summary>
        public string Source { get; set; } = string.Empty;

        /// <summary>For logs: symbol, bid / ask and who quoted.</summary>
        public override string ToString()
        {
            return string.Create(CultureInfo.InvariantCulture, $"{Symbol} {Bid} / {Ask} by {Source}");
        }
    }
}
