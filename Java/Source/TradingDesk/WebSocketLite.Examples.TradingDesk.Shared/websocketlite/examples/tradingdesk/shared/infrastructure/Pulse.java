// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.
package websocketlite.examples.tradingdesk.shared.infrastructure;

import java.util.concurrent.locks.Condition;
import java.util.concurrent.locks.ReentrantLock;

/** Wakes everyone who waits for a change: one call for any number of waiting streams, and none is missed. */
public final class Pulse {
    /** Guards the count. */
    private final ReentrantLock lock = new ReentrantLock();
    /** The count changed. */
    private final Condition changed = lock.newCondition();
    /** How many changes there were. */
    private volatile long count;

    /** How many changes there were: read it before the data, then give it to await. */
    public long count() {
        return count;
    }

    /** Tells of a change. */
    public void fire() {
        lock.lock();
        try {
            count++;
            changed.signalAll();
        } finally {
            lock.unlock();
        }
    }

    /** Waits until there was a change after the given count. A stream that is cancelled interrupts it. */
    public void await(long seen) throws InterruptedException {
        lock.lockInterruptibly();
        try {
            while (count == seen) {
                changed.await();
            }
        } finally {
            lock.unlock();
        }
    }
}
