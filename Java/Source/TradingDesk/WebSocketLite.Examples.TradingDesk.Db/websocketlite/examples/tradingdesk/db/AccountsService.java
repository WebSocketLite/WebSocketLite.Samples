// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.db;

import java.util.concurrent.CompletableFuture;
import websocketlite.examples.tradingdesk.shared.contracts.AccountsBase;
import websocketlite.examples.tradingdesk.shared.models.LoginResult;

/** IAccounts over the table. */
final class AccountsService extends AccountsBase {
    /** The accounts. */
    private final AccountStore store;

    /** The service of one channel. */
    AccountsService(AccountStore store) {
        this.store = store;
    }

    /** Checks a password. Each call has a virtual thread, so it may take its time. */
    @Override
    protected CompletableFuture<LoginResult> verifyAsync(String account, String password) {
        LoginResult result = store.verify(account.trim(), password);
        System.out.println(result.ok() ? "login: " + result.account() : "login refused: " + account.trim() + " (" + result.message() + ")");
        return CompletableFuture.completedFuture(result);
    }
}
