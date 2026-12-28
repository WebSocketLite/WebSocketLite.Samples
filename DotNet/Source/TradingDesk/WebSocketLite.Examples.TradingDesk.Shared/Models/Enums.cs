// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.

namespace WebSocketLite.Examples.TradingDesk.Shared.Models
{
    /// <summary>Buy or sell.</summary>
    public enum Side : byte
    {
        /// <summary>Buy at the ask.</summary>
        Buy = 1,

        /// <summary>Sell at the bid.</summary>
        Sell = 2
    }

    /// <summary>What an execution report says happened (FIX tag 150, ExecType, reduced to what the example needs).</summary>
    public enum ExecType : byte
    {
        /// <summary>Part of the order was filled; more legs follow.</summary>
        PartialFill = 1,

        /// <summary>The order is completely filled.</summary>
        Fill = 2,

        /// <summary>The order was refused (risk check failed on every attempt, or it expired in the queue).</summary>
        Rejected = 3
    }

    /// <summary>How a trader came onto the floor or left it (counted per trader: a second tab changes nothing).</summary>
    public enum PresenceChange : byte
    {
        /// <summary>Signed in with a password (the first tab of the trader).</summary>
        SignedIn = 1,

        /// <summary>Signed out (the last tab of the trader).</summary>
        SignedOut = 2,

        /// <summary>The last tab's link was lost; the trader may come back without signing in.</summary>
        Disconnected = 3,

        /// <summary>Back after a lost link, a page reload or a gateway restart, with the token the tab kept.</summary>
        Back = 4
    }
}
