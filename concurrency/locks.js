/**
 * Concurrency Control
 * Implements read/write locks and optimistic concurrency control
 */

export class LockManager {
  constructor() {
    this.readLocks = new Map(); // pageId -> Set of transaction IDs
    this.writeLocks = new Map(); // pageId -> transaction ID
    this.lockWaitQueue = new Map(); // pageId -> Array of waiting transactions
  }

  /**
   * Acquire a read lock
   */
  acquireReadLock(pageId, transactionId) {
    // Check if there's a write lock
    if (this.writeLocks.has(pageId)) {
      const writerId = this.writeLocks.get(pageId);
      if (writerId !== transactionId) {
        // Wait for write lock to be released
        this.addToWaitQueue(pageId, transactionId, 'read');
        return false;
      }
    }

    // Acquire read lock
    if (!this.readLocks.has(pageId)) {
      this.readLocks.set(pageId, new Set());
    }
    this.readLocks.get(pageId).add(transactionId);
    return true;
  }

  /**
   * Acquire a write lock
   */
  acquireWriteLock(pageId, transactionId) {
    // Check if there are read locks
    if (this.readLocks.has(pageId) && this.readLocks.get(pageId).size > 0) {
      const readers = this.readLocks.get(pageId);
      if (!readers.has(transactionId) || readers.size > 1) {
        // Wait for read locks to be released
        this.addToWaitQueue(pageId, transactionId, 'write');
        return false;
      }
    }

    // Check if there's a write lock
    if (this.writeLocks.has(pageId)) {
      const writerId = this.writeLocks.get(pageId);
      if (writerId !== transactionId) {
        this.addToWaitQueue(pageId, transactionId, 'write');
        return false;
      }
    }

    // Acquire write lock
    this.writeLocks.set(pageId, transactionId);
    // Upgrade read lock if exists
    if (this.readLocks.has(pageId)) {
      this.readLocks.get(pageId).delete(transactionId);
      if (this.readLocks.get(pageId).size === 0) {
        this.readLocks.delete(pageId);
      }
    }
    return true;
  }

  /**
   * Release a read lock
   */
  releaseReadLock(pageId, transactionId) {
    if (this.readLocks.has(pageId)) {
      this.readLocks.get(pageId).delete(transactionId);
      if (this.readLocks.get(pageId).size === 0) {
        this.readLocks.delete(pageId);
      }
      // Check wait queue
      this.processWaitQueue(pageId);
    }
  }

  /**
   * Release a write lock
   */
  releaseWriteLock(pageId, transactionId) {
    if (this.writeLocks.has(pageId) && this.writeLocks.get(pageId) === transactionId) {
      this.writeLocks.delete(pageId);
      // Check wait queue
      this.processWaitQueue(pageId);
    }
  }

  /**
   * Add transaction to wait queue
   */
  addToWaitQueue(pageId, transactionId, lockType) {
    if (!this.lockWaitQueue.has(pageId)) {
      this.lockWaitQueue.set(pageId, []);
    }
    this.lockWaitQueue.get(pageId).push({ transactionId, lockType });
  }

  /**
   * Process wait queue for a page
   */
  processWaitQueue(pageId) {
    if (!this.lockWaitQueue.has(pageId)) {
      return;
    }

    const queue = this.lockWaitQueue.get(pageId);
    const processed = [];

    for (const { transactionId, lockType } of queue) {
      let acquired = false;
      if (lockType === 'read') {
        acquired = this.acquireReadLock(pageId, transactionId);
      } else if (lockType === 'write') {
        acquired = this.acquireWriteLock(pageId, transactionId);
      }

      if (acquired) {
        processed.push({ transactionId, lockType });
      } else {
        break; // Can't process more, wait for next release
      }
    }

    // Remove processed items
    for (const item of processed) {
      const index = queue.findIndex(
        q => q.transactionId === item.transactionId && q.lockType === item.lockType
      );
      if (index > -1) {
        queue.splice(index, 1);
      }
    }

    if (queue.length === 0) {
      this.lockWaitQueue.delete(pageId);
    }
  }

  /**
   * Release all locks for a transaction
   */
  releaseAllLocks(transactionId) {
    // Release read locks
    for (const [pageId, readers] of this.readLocks.entries()) {
      if (readers.has(transactionId)) {
        this.releaseReadLock(pageId, transactionId);
      }
    }

    // Release write locks
    for (const [pageId, writerId] of this.writeLocks.entries()) {
      if (writerId === transactionId) {
        this.releaseWriteLock(pageId, transactionId);
      }
    }
  }
}

/**
 * Optimistic Concurrency Control
 * Uses version numbers for conflict detection
 */
export class OptimisticConcurrencyControl {
  constructor() {
    this.versions = new Map(); // pageId -> version number
  }

  /**
   * Get current version of a page
   */
  getVersion(pageId) {
    return this.versions.get(pageId) || 0;
  }

  /**
   * Increment version of a page
   */
  incrementVersion(pageId) {
    const current = this.versions.get(pageId) || 0;
    this.versions.set(pageId, current + 1);
  }

  /**
   * Check if version matches (no conflict)
   */
  checkVersion(pageId, expectedVersion) {
    const current = this.getVersion(pageId);
    return current === expectedVersion;
  }

  /**
   * Validate and commit changes
   */
  validateAndCommit(pageId, expectedVersion) {
    if (!this.checkVersion(pageId, expectedVersion)) {
      throw new Error('Version conflict: page was modified by another transaction');
    }
    this.incrementVersion(pageId);
  }
}

