// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.gateway;

import io.github.websocketlite.RpcDurableQueue;
import io.github.websocketlite.RpcMesh;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Supplier;
import websocketlite.examples.tradingdesk.shared.contracts.AccountsProxy;
import websocketlite.examples.tradingdesk.shared.contracts.ExecutionsProxy;
import websocketlite.examples.tradingdesk.shared.models.Order;

/**
 * The gateway's channels to the back end, opened by call sign on first use and shared by every app: the queue "orders" and the
 * execution journal on the orders node, the accounts on the db node. They survive reconnects, and a failure drops them so the next
 * use opens them again.
 */
final class Backend {
    /** A channel that is opened on first use. */
    static final class Shared<T extends AutoCloseable> {
        /** Opens it. */
        private final Supplier<T> open;
        /** The open one, or null. */
        private final AtomicReference<T> current = new AtomicReference<>();

        /** One that is not open yet. */
        private Shared(Supplier<T> open) {
            this.open = open;
        }

        /** The open one. */
        T get() {
            T known = current.get();
            return known != null ? known : make();
        }

        /** Opens it; one caller at a time. */
        private synchronized T make() {
            if (current.get() == null) {
                current.set(open.get());
            }
            return current.get();
        }

        /** Drops it after a failure: the next use opens it again. */
        void reset(T failed) {
            if (current.compareAndSet(failed, null)) {
                try {
                    failed.close();
                } catch (Exception gone) {
                    // It is of no use any more.
                }
            }
        }
    }

    /** The gateway's mesh. */
    private RpcMesh mesh;
    /** The durable queue "orders" on the orders node. */
    final Shared<RpcDurableQueue<Order>> orders = new Shared<>(() -> mesh.durableQueue("orders", "orders", Order.CODEC));
    /** The execution journal on the orders node. */
    final Shared<ExecutionsProxy> executions = new Shared<>(() -> mesh.proxy("orders", ExecutionsProxy::open));
    /** The trader accounts on the db node. */
    final Shared<AccountsProxy> accounts = new Shared<>(() -> mesh.proxy("db", AccountsProxy::open));

    /** Takes the gateway's mesh; before the server starts. */
    void open(RpcMesh value) {
        mesh = value;
    }
}
