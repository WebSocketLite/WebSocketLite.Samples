// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.desk;

import io.github.websocketlite.RpcDurableQueue;
import io.github.websocketlite.RpcMesh;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import websocketlite.examples.tradingdesk.shared.constants.Limits;
import websocketlite.examples.tradingdesk.shared.contracts.ExecutionsProxy;
import websocketlite.examples.tradingdesk.shared.contracts.MarketDataProxy;
import websocketlite.examples.tradingdesk.shared.contracts.TradeStoreProxy;
import websocketlite.examples.tradingdesk.shared.models.ExecType;
import websocketlite.examples.tradingdesk.shared.models.ExecutionReport;
import websocketlite.examples.tradingdesk.shared.models.Order;
import websocketlite.examples.tradingdesk.shared.models.PriceQuote;
import websocketlite.examples.tradingdesk.shared.models.Side;

/**
 * Takes orders from the queue on the orders node, two at a time, and executes them. An order is acknowledged once all its legs are
 * journaled and stored; when this process dies in between, the queue gives the order to another desk, and the journal and the table
 * recognize the legs that are done.
 */
final class OrderWorker {
    /** Finds the other nodes. */
    private final RpcMesh mesh;
    /** How many fills an order gets. */
    private final int legs;
    /** How long an order takes. */
    private final Duration work;
    /** Firm quotes, opened on first use. */
    private MarketDataProxy market;

    /** A worker of a desk. */
    OrderWorker(RpcMesh mesh, int legs, Duration work) {
        this.mesh = mesh;
        this.legs = legs;
        this.work = work;
    }

    /** Works until the process ends; when a node goes away, again from the start once it is back. */
    void run() {
        String me = mesh.callSign();
        try {
            while (true) {
                try {
                    mesh.waitForAgent("orders").join();
                    mesh.waitForAgent("db").join();
                    // By call sign: over a direct link to the node (dialed when it is no neighbour yet), else through the mesh.
                    try (ExecutionsProxy executions = mesh.proxy("orders", ExecutionsProxy::open);
                         TradeStoreProxy database = mesh.proxy("db", TradeStoreProxy::open);
                         RpcDurableQueue<Order> orders = mesh.durableQueue("orders", "orders", Order.CODEC);
                         RpcDurableQueue<Order>.Consumer consumer = orders.consume(2)) {
                        System.out.println(me + ": taking orders (2 at a time).");
                        while (mesh.get("orders") != null) {
                            RpcDurableQueue<Order>.Delivery delivery = consumer.poll(Duration.ofSeconds(1));
                            if (delivery != null) {
                                Thread.ofVirtual().start(() -> execute(delivery, executions, database));
                            }
                        }
                    }
                    System.out.println(me + ": the orders node is gone.");
                } catch (RuntimeException error) {
                    System.out.println(me + ": " + error.getMessage() + ". Retrying in 2 s.");
                }
                Thread.sleep(2000);
            }
        } catch (InterruptedException stopped) {
            Thread.currentThread().interrupt();
        }
    }

    /** Executes an order and settles it: when it fails, the queue delivers it again after its retry delay, three times at most. */
    private void execute(RpcDurableQueue<Order>.Delivery delivery, ExecutionsProxy executions, TradeStoreProxy database) {
        try {
            fill(delivery, executions, database);
            delivery.ack();
        } catch (Exception error) {
            System.out.println(mesh.callSign() + ": " + delivery.value().clOrdId() + " failed: " + error.getMessage());
            delivery.nack();
        }
    }

    /** Fills an order leg by leg. */
    private void fill(RpcDurableQueue<Order>.Delivery delivery, ExecutionsProxy executions, TradeStoreProxy database) throws InterruptedException {
        Order order = delivery.value();
        String me = mesh.callSign();
        String again = delivery.isRedelivered() ? " (attempt " + delivery.attempt() + ", redelivered)" : "";
        String side = order.side() == Side.BUY ? "Buy" : "Sell";
        if (order.quantity() > Limits.MAX_ORDER_QUANTITY) {
            throw new IllegalStateException(side + " " + order.quantity() + " " + order.symbol() + " is over the risk limit of " + Limits.MAX_ORDER_QUANTITY + again);
        }
        Thread.sleep(work);
        int count = order.quantity() >= legs ? legs : 1;
        long done = 0;
        for (int leg = 1; leg <= count; leg++) {
            long quantity = leg == count ? order.quantity() - done : order.quantity() / count;
            BigDecimal price = price(order);
            done += quantity;
            int type = done == order.quantity() ? ExecType.FILL : ExecType.PARTIAL_FILL;
            Instant now = Instant.now();
            // Journaled on disk when this returns; a retry of the same leg gets the same number back.
            long seq = executions.recordAsync(report(0, order, leg, type, quantity, price, done, now)).join();
            // Stored with the journal's number; a retry finds the row there and adds nothing.
            database.saveAsync(report(seq, order, leg, type, quantity, price, done, now)).join();
            System.out.println(me + ": " + order.account() + " #" + seq + " " + order.clOrdId() + "-" + leg + " " + side + " " + quantity + " " + order.symbol() + " @ "
                + price + again);
        }
    }

    /** A report of a leg. */
    private ExecutionReport report(long seq, Order order, int leg, int type, long quantity, BigDecimal price, long done, Instant at) {
        return new ExecutionReport(seq, order.account(), order.clOrdId(), leg, type, order.symbol(), order.side(), order.quantity(), quantity, price, done,
            mesh.callSign(), null, at);
    }

    /** A firm price from the market data node. */
    private BigDecimal price(Order order) {
        MarketDataProxy quotes = market();
        try {
            PriceQuote quote = quotes.quoteAsync(order.symbol(), order.side(), order.quantity()).join();
            return order.side() == Side.BUY ? quote.ask() : quote.bid();
        } catch (RuntimeException error) {
            drop(quotes);
            throw error;
        }
    }

    /** The channel to the market data node. */
    private synchronized MarketDataProxy market() {
        if (market == null) {
            market = mesh.proxy("marketdata", MarketDataProxy::open);
        }
        return market;
    }

    /** Drops it after a failure, so that the next use opens it again. */
    private synchronized void drop(MarketDataProxy failed) {
        if (market == failed) {
            market = null;
            failed.close();
        }
    }
}
