// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.

using LitePack;
using MemoryPack;
using WebSocketLite.Shared;

namespace WebSocketLite.Examples.TradingDesk.Shared.Models
{
    // ToString of each type is how it reads in logs: the generated ToString of a request or response prints its parameters
    // with it, so with the WebSocketLite category at Debug every request shows up in full (TradingDesk.json, "Logging").
    // Invariant culture, so logs read the same on every machine; secrets (passwords, the token) never appear.

    /// <summary>The db node's answer to a login: the trader's profile when the password matched, else why not.</summary>
    [MemoryPackable]
    [LitePackable]
    public sealed partial class LoginResult
    {
        /// <summary>True when the password matched and the account is not locked.</summary>
        public bool Ok { get; set; }

        /// <summary>The account as stored (its case), when <see cref="Ok"/>.</summary>
        public string Account { get; set; } = string.Empty;

        /// <summary>The trader's display name, when <see cref="Ok"/>.</summary>
        public string DisplayName { get; set; } = string.Empty;

        /// <summary>The login before this one (UTC), or null on the first; when <see cref="Ok"/>.</summary>
        public DateTime? PreviousLoginUtc { get; set; }

        /// <summary>Why the login was refused, for the trader (the same text for an unknown account and a wrong password).</summary>
        public string Message { get; set; } = string.Empty;

        /// <summary>For logs: the account and whether the password was right (and why not).</summary>
        public override string ToString()
        {
            return Ok ? $"Ok: {Account} ({DisplayName})" : $"Refused: {Message}";
        }
    }

    /// <summary>A sign-in answer: a token the other services check, and the trader's own call sign in the mesh.</summary>
    [MemoryPackable]
    [LitePackable]
    public sealed partial class SignInResult
    {
        /// <summary>The account the trader trades for (the user name).</summary>
        public string Account { get; set; } = string.Empty;

        /// <summary>A signed token (<see cref="Tokens"/>): open channels with it, the services check it once per channel.</summary>
        public byte[] Token { get; set; } = [];

        /// <summary>The trader's call sign, such as gateway/alice: other traders reach this app at "@gateway/alice".</summary>
        public string CallSign { get; set; } = string.Empty;

        /// <summary>The trader's display name, from the accounts database.</summary>
        public string DisplayName { get; set; } = string.Empty;

        /// <summary>The trader's previous login (UTC), or null on the first.</summary>
        [RpcTypeMapping(JsType.DateTime)]
        public DateTime? PreviousLoginUtc { get; set; }

        /// <summary>For logs: account, call sign and the token's length (never the token).</summary>
        public override string ToString()
        {
            return $"{Account} as {CallSign} ({DisplayName}), token {Token.Length} bytes";
        }
    }
}
