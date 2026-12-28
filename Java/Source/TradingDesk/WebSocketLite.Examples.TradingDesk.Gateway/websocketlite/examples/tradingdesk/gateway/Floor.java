// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.gateway;

import io.github.websocketlite.RpcChannel;
import io.github.websocketlite.RpcGroup;
import io.github.websocketlite.RpcGroups;
import io.github.websocketlite.RpcServer;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.concurrent.locks.ReentrantLock;
import websocketlite.examples.tradingdesk.shared.contracts.FloorGroup;
import websocketlite.examples.tradingdesk.shared.contracts.FloorProxy;
import websocketlite.examples.tradingdesk.shared.models.PresenceChange;

/**
 * The floor on the gateway, where the apps are members. "floor" is a mesh group (this endpoint is a mesh agent): the orders node
 * sends fills to it from its own copy of the service. Presence comes from the group's onChanged, chat goes to the group, notices to
 * user(account), which is every tab of one trader. A member whose link drops stays a member for the grace period and is restored
 * when it reconnects, without joining again.
 */
final class Floor {
    /** Verifies the tokens. */
    private final byte[] key;
    /** The groups of the service. */
    private RpcGroups groups;
    /** Everyone on the floor. */
    private RpcGroup floor;
    /** Guards the fields below: sign-ins and sign-outs only. */
    private final ReentrantLock lock = new ReentrantLock();
    /** The members counted as tabs, with their account. */
    private final Map<RpcChannel, String> counted = new HashMap<>();
    /** Tabs per account, in name order: presence is announced when the first joins and when the last leaves. */
    private final Map<String, Integer> tabs = new TreeMap<>();
    /** Members that called leave: their leaving is a sign-out, not a lost link. */
    private final Set<RpcChannel> leaving = new HashSet<>();

    /** A floor that takes tokens signed with a key. */
    Floor(byte[] key) {
        this.key = key;
    }

    /** Takes the groups of the server; before it starts. */
    void open(RpcServer server) {
        groups = server.groups(FloorProxy.TYPE);
        // The network the floor lives in: "backend", the one the orders node shares (the gateway is in two).
        groups.network("backend");
        floor = groups.named("floor");
        floor.onChanged(this::changed);
    }

    /**
     * Joins a channel. Apps call it again after a reconnect: a membership survives a dropped link (with the channel's user), and after
     * a gateway restart the app's reconnect names the floor again (the membership comes back), but the channel's user and the app's
     * child agent are gone. The first tab of a trader makes the others see "signed in" (or "back").
     */
    void join(RpcChannel channel, boolean resumed) {
        String user = Auth.authorize(channel, key);
        // Counted before it is added, so that changed finds it counted and the others see "signed in", not "back". Also counts a
        // member the reconnect put back before its user was known.
        count(channel, user, resumed ? PresenceChange.BACK : PresenceChange.SIGNED_IN);
        floor.add(channel);
        Auth.vouch(channel, user);
    }

    /** Leaves the floor: when it was the trader's last tab, the others see "signed out". */
    void leave(RpcChannel channel) {
        Auth.authorize(channel, key);
        lock.lock();
        try {
            leaving.add(channel);
        } finally {
            lock.unlock();
        }
        if (!floor.remove(channel)) {
            // Not a member (left already): nothing will tell of a change.
            lock.lock();
            try {
                leaving.remove(channel);
            } finally {
                lock.unlock();
            }
        }
    }

    /** The traders with an app on the floor (on this gateway), in name order. */
    List<String> traders(RpcChannel channel) {
        Auth.authorize(channel, key);
        lock.lock();
        try {
            return List.copyOf(tabs.keySet());
        } finally {
            lock.unlock();
        }
    }

    /** A chat line to everyone on the floor. */
    void say(RpcChannel channel, String text) {
        String user = Auth.authorize(channel, key);
        new FloorGroup(floor).chatOneWay(user, text.length() > 500 ? text.substring(0, 500) : text);
    }

    /** A note to every tab of an account. */
    void tell(String account, String text) {
        new FloorGroup(groups.user(account)).noticeOneWay(text);
    }

    /** A member joined or left (a lost link removes it; the reconnect puts it back): presence for the others. */
    private void changed(RpcChannel channel, boolean joined) {
        if (joined) {
            // Its user is known when the reconnect brought it back (else join counts it).
            String user = channel.user();
            if (user != null) {
                count(channel, user, PresenceChange.BACK);
            }
            return;
        }
        String left = null;
        int change = PresenceChange.DISCONNECTED;
        lock.lock();
        try {
            if (leaving.remove(channel)) {
                change = PresenceChange.SIGNED_OUT;
            }
            String account = counted.remove(channel);
            if (account != null && tabs.merge(account, -1, Integer::sum) == 0) {
                tabs.remove(account);
                left = account;
            }
        } finally {
            lock.unlock();
        }
        if (left != null) {
            new FloorGroup(floor).presenceOneWay(left, change);
        }
    }

    /** Counts a channel as a tab of a user once; the first tab of the trader tells the floor (its own app ignores its own presence). */
    private void count(RpcChannel channel, String user, int change) {
        lock.lock();
        try {
            if (counted.putIfAbsent(channel, user) != null || tabs.merge(user, 1, Integer::sum) != 1) {
                return;
            }
        } finally {
            lock.unlock();
        }
        new FloorGroup(floor).presenceOneWay(user, change);
    }
}
