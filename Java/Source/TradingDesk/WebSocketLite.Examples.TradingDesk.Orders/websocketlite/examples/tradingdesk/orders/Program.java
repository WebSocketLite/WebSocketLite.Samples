// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.orders;

import io.github.websocketlite.RpcDurableQueue;
import io.github.websocketlite.RpcDurableQueue.DeadLetterReason;
import io.github.websocketlite.RpcDurableQueueOptions;
import io.github.websocketlite.RpcServer;
import java.math.BigDecimal;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import websocketlite.examples.tradingdesk.shared.constants.Limits;
import websocketlite.examples.tradingdesk.shared.infrastructure.DeskConfig;
import websocketlite.examples.tradingdesk.shared.infrastructure.FloorCalls;
import websocketlite.examples.tradingdesk.shared.infrastructure.Node;
import websocketlite.examples.tradingdesk.shared.models.ExecType;
import websocketlite.examples.tradingdesk.shared.models.ExecutionReport;
import websocketlite.examples.tradingdesk.shared.models.Order;
import websocketlite.examples.tradingdesk.shared.models.Side;

/**
 * The orders node: the durable queue "orders" between the gateway and the dealing desks, its dead letters, and the execution
 * journal that the traders' reports are read from. Both are on disk before anyone is told, so nothing is lost when it restarts.
 */
public final class Program {
    /** Never made. */
    private Program() {
    }

    /** Runs until Ctrl+C. */
    public static void main(String[] args) throws Exception {
        Path storage = Path.of(DeskConfig.STORAGE).toAbsolutePath().normalize();
        var journal = new ExecutionJournal(storage);
        var floor = new FloorFeed();
        var server = new RpcServer("orders", DeskConfig.options(DeskConfig.agent("orders", "orders", false)).storage(storage),
            () -> new ExecutionService(journal, floor), FloorCalls::new);
        floor.open(server);
        server.queues().declare("orders", new RpcDurableQueueOptions().maxAttempts(3).retryDelay(Duration.ofSeconds(1)).deadLetter("orders.dead"));
        server.queues().declare("orders.dead");
        Node.watch(server.mesh());
        server.start(DeskConfig.at(DeskConfig.ORDERS));
        System.out.println("orders on port " + DeskConfig.ORDERS + ": queues " + String.join(", ", server.queues().names()) + ", journal " + journal.path() + " ("
            + journal.total() + " reports).");
        Thread.ofVirtual().start(() -> reject(server, journal, floor));
        Thread.ofVirtual().start(() -> report(server, journal));
        Node.run(args, server);
    }

    /** Orders that expired or that no worker took become Rejected reports. */
    private static void reject(RpcServer server, ExecutionJournal journal, FloorFeed floor) {
        try (RpcDurableQueue<Order> dead = server.queues().open("orders.dead", Order.CODEC); var letters = dead.consume(16)) {
            RpcDurableQueue<Order>.Delivery letter;
            while ((letter = letters.take()) != null) {
                Order order = letter.value();
                String why = letter.deadLetterReason() == DeadLetterReason.EXPIRED ? "expired in the queue before a worker took it"
                    : String.format("refused by the execution workers on every attempt (risk limit %,d)", Limits.MAX_ORDER_QUANTITY);
                ExecutionJournal.Entry entry = journal.append(new ExecutionReport(0, order.account(), order.clOrdId(), 0, ExecType.REJECTED, order.symbol(),
                    order.side(), order.quantity(), 0, BigDecimal.ZERO, 0, "orders", why, Instant.now()));
                if (entry.isNew()) {
                    System.out.println("journal: " + order.account() + " #" + entry.seq() + " Rejected " + order.clOrdId() + ": " + why);
                    floor.tell(order.account(), String.format("Order %d (%s %,d %s) rejected: %s.", order.clOrdId(), order.side() == Side.BUY ? "Buy" : "Sell",
                        order.quantity(), order.symbol(), why));
                }
                letter.ack();
            }
        } catch (InterruptedException stopped) {
            Thread.currentThread().interrupt();
        }
    }

    /** Prints the queue's counters when they change. */
    private static void report(RpcServer server, ExecutionJournal journal) {
        String last = "";
        try {
            while (true) {
                RpcDurableQueue.Info info = server.queues().info("orders");
                String line = "orders: ready " + info.ready() + ", unacked " + info.unacked() + ", delayed " + info.delayed() + ", consumers " + info.consumers()
                    + ", published " + info.published() + ", acked " + info.acked() + ", dead-lettered " + info.deadLettered() + " | journal " + journal.total();
                if (!line.equals(last)) {
                    System.out.println(line);
                    last = line;
                }
                Thread.sleep(1000);
            }
        } catch (InterruptedException stopped) {
            Thread.currentThread().interrupt();
        }
    }
}
