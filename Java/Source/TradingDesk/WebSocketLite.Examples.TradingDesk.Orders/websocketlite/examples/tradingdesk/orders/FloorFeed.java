// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.orders;

import io.github.websocketlite.RpcGroup;
import io.github.websocketlite.RpcGroups;
import io.github.websocketlite.RpcServer;
import websocketlite.examples.tradingdesk.shared.contracts.FloorGroup;
import websocketlite.examples.tradingdesk.shared.contracts.FloorProxy;
import websocketlite.examples.tradingdesk.shared.models.ExecType;
import websocketlite.examples.tradingdesk.shared.models.ExecutionReport;
import websocketlite.examples.tradingdesk.shared.models.TapePrint;

/**
 * Sends to the floor from here: the apps are members at the gateway, but the group spans the mesh, so one send from this node
 * reaches them. The node hosts the service only to have its groups.
 */
final class FloorFeed {
    /** Everyone on the floor, at any gateway. */
    private FloorGroup floor;
    /** The groups of the service. */
    private RpcGroups groups;

    /** Takes the groups of the server; before it starts. */
    void open(RpcServer server) {
        groups = server.groups(FloorProxy.TYPE);
        // The same network as the floor on the gateway, else the groups do not meet.
        groups.network("backend");
        RpcGroup named = groups.named("floor");
        floor = new FloorGroup(named);
    }

    /** Puts a fill on the tape. */
    void tape(ExecutionReport report) {
        if (report.type() != ExecType.REJECTED) {
            floor.printOneWay(new TapePrint(report.symbol(), report.side(), report.lastQty(), report.lastPx(), report.executedBy(), report.transactTimeUtc()));
        }
    }

    /** A note to every tab of an account. */
    void tell(String account, String text) {
        new FloorGroup(groups.user(account)).noticeOneWay(text);
    }
}
