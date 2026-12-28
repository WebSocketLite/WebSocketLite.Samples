// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.gateway;

import io.github.websocketlite.RpcDurableQueue;
import io.github.websocketlite.RpcStream;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.CompletableFuture;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import websocketlite.examples.tradingdesk.shared.contracts.AccountsProxy;
import websocketlite.examples.tradingdesk.shared.contracts.DeskBase;
import websocketlite.examples.tradingdesk.shared.contracts.ExecutionsProxy;
import websocketlite.examples.tradingdesk.shared.infrastructure.Tokens;
import websocketlite.examples.tradingdesk.shared.infrastructure.UnauthorizedAccessException;
import websocketlite.examples.tradingdesk.shared.models.ExecutionReport;
import websocketlite.examples.tradingdesk.shared.models.LoginResult;
import websocketlite.examples.tradingdesk.shared.models.NewOrder;
import websocketlite.examples.tradingdesk.shared.models.Order;
import websocketlite.examples.tradingdesk.shared.models.OrderAck;
import websocketlite.examples.tradingdesk.shared.models.Side;
import websocketlite.examples.tradingdesk.shared.models.SignInResult;

/**
 * The apps' trading API. SignIn and PlaceOrder arrive encrypted and end here: the gateway stamps the account from the signed-in
 * channel and puts the order on the durable queue over its plain link to the orders node. Reports is the account's execution report
 * stream, read from the journal on the orders node and passed on.
 */
final class DeskService extends DeskBase {
    /** 1 to 20 letters, digits, '-' or '_'. */
    private static final Pattern NAME = Pattern.compile("[A-Za-z0-9_-]{1,20}");

    /** Signs and verifies tokens. */
    private final byte[] key;
    /** Channels to the back end. */
    private final Backend backend;
    /** Notices to a trader's tabs. */
    private final Floor floor;

    /** The service of one channel. */
    DeskService(byte[] key, Backend backend, Floor floor) {
        this.key = key;
        this.backend = backend;
        this.floor = floor;
    }

    /**
     * Checks the password with the db node (the accounts database) and issues a token. An app whose endpoint name is the account
     * becomes the gateway's child agent "gateway/&lt;account&gt;": other apps reach it peer to peer through the gateway.
     */
    @Override
    protected CompletableFuture<SignInResult> signInAsync(String user, String password) {
        String name = user.trim();
        if (!NAME.matcher(name).matches() || password.isEmpty() || password.length() > 200) {
            throw new UnauthorizedAccessException("Wrong account or password.");
        }
        AccountsProxy accounts = null;
        LoginResult login;
        try {
            accounts = backend.accounts.get();
            login = accounts.verifyAsync(name, password).join();
        } catch (RuntimeException error) {
            if (accounts != null) {
                backend.accounts.reset(accounts);
            }
            throw new IllegalStateException("The accounts database is not reachable; try again in a moment.");
        }
        if (!login.ok()) {
            throw new UnauthorizedAccessException(login.message());
        }
        String callSign = Auth.vouch(channel(), login.account());
        System.out.println("signed in: " + login.account() + (callSign.isEmpty() ? "" : " as " + callSign));
        return CompletableFuture.completedFuture(new SignInResult(login.account(), Tokens.issue(key, login.account(), Duration.ofHours(8)), callSign,
            login.displayName(), login.previousLoginUtc()));
    }

    /** Publishes the order to the durable queue and answers when it is stored (on disk) on the orders node. */
    @Override
    protected CompletableFuture<OrderAck> placeOrderAsync(NewOrder entry) {
        String user = Auth.authorize(channel(), key);
        if (entry.quantity() <= 0 || entry.symbol() == null || entry.symbol().isEmpty() || entry.side() != Side.BUY && entry.side() != Side.SELL) {
            throw new IllegalArgumentException("An order needs a symbol, a side and a positive quantity.");
        }
        var order = new Order(user, entry.clOrdId(), entry.symbol(), entry.side(), entry.quantity(), Instant.now());
        RpcDurableQueue<Order> queue = backend.orders.get();
        try {
            // Confirmed once the orders node has it on disk. An order no worker takes within 10 minutes expires and is reported
            // Rejected (the queue dead-letters it as expired).
            queue.publish(order, Duration.ofMinutes(10), null).join();
        } catch (RuntimeException error) {
            backend.orders.reset(queue);
            throw error;
        }
        String side = order.side() == Side.BUY ? "Buy" : "Sell";
        System.out.println("queued: " + user + " " + order.clOrdId() + " " + side + " " + order.quantity() + " " + order.symbol());
        floor.tell(user, String.format("Order %d (%s %,d %s) is queued.", order.clOrdId(), side, order.quantity(), order.symbol()));
        return CompletableFuture.completedFuture(new OrderAck(order.clOrdId(), Instant.now()));
    }

    /** The signed-in account's reports after a number, then live: the journal's stream, passed on item by item. */
    @Override
    protected Stream<ExecutionReport> reportsAsync(long afterSeq) {
        String user = Auth.authorize(channel(), key);
        ExecutionsProxy journal = backend.executions.get();
        RpcStream<ExecutionReport> replay = journal.replayAsync(user, afterSeq);
        return Stream.iterate(read(journal, replay), report -> report != null, report -> read(journal, replay)).onClose(replay::close);
    }

    /** The next report. When the orders node went away, so did its stream: the app opens it again from its last number. */
    private ExecutionReport read(ExecutionsProxy journal, RpcStream<ExecutionReport> replay) {
        try {
            return replay.read();
        } catch (RuntimeException error) {
            if (!Thread.currentThread().isInterrupted()) {
                backend.executions.reset(journal);
            }
            throw error;
        }
    }
}
