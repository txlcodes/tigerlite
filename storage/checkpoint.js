/**
 * Checkpoint System
 * Merges WAL entries into pages and flushes to disk
 */

import { WAL, WAL_OP_INSERT, WAL_OP_UPDATE, WAL_OP_DELETE } from './wal.js';

export class Checkpoint {
  constructor(pageManager, btree, wal) {
    this.pageManager = pageManager;
    this.btree = btree;
    this.wal = wal;
    this.checkpointInterval = 100; // Checkpoint every N operations
    this.operationCount = 0;
  }

  /**
   * Increment operation count and checkpoint if needed
   */
  async maybeCheckpoint() {
    this.operationCount++;
    
    if (this.operationCount >= this.checkpointInterval) {
      await this.performCheckpoint();
      this.operationCount = 0;
    }
  }

  /**
   * Perform a checkpoint: merge WAL into pages and flush
   */
  async performCheckpoint() {
    // Read all WAL entries
    const entries = await this.wal.readAll();
    
    if (entries.length === 0) {
      return; // Nothing to checkpoint
    }

    // Filter out checkpoint markers and process in order
    const operations = entries.filter(e => e.opType !== 4); // Remove checkpoint markers
    
    // Apply all WAL entries to the B+ tree (without logging to WAL)
    for (const entry of operations) {
      switch (entry.opType) {
        case WAL_OP_INSERT:
        case WAL_OP_UPDATE:
          // Insert will handle deduplication (delete existing if present)
          await this.btree.insert(entry.key, entry.value, false); // Skip WAL logging
          break;
        case WAL_OP_DELETE:
          await this.btree.delete(entry.key, false); // Skip WAL logging
          break;
      }
    }

    // Flush all dirty pages to disk
    await this.pageManager.flushAll();

    // Clear WAL
    await this.wal.clear();
  }

  /**
   * Force a checkpoint immediately
   */
  async forceCheckpoint() {
    await this.performCheckpoint();
    this.operationCount = 0;
  }

  /**
   * Set checkpoint interval
   */
  setInterval(count) {
    this.checkpointInterval = count;
  }
}

