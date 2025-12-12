/**
 * TigerLite Storage Engine
 * Main public API for the storage engine
 */

import { PageManager } from './storage/pageManager.js';
import { WAL } from './storage/wal.js';
import { Checkpoint } from './storage/checkpoint.js';
import { BTree } from './index/btree.js';
import { Cursor } from './index/cursor.js';
import { PageCache } from './cache/pageCache.js';
import { LockManager, OptimisticConcurrencyControl } from './concurrency/locks.js';

export class TigerLite {
  constructor(options = {}) {
    this.dataDir = options.dataDir || './data';
    this.cacheSize = options.cacheSize || 100;
    
    // Initialize components
    this.pageManager = new PageManager(this.dataDir);
    this.wal = new WAL(this.dataDir);
    this.btree = new BTree(this.pageManager, this.wal);
    this.checkpoint = new Checkpoint(this.pageManager, this.btree, this.wal);
    this.pageCache = new PageCache(this.cacheSize);
    this.lockManager = new LockManager();
    this.occ = new OptimisticConcurrencyControl();
    
    this.isOpen = false;
    this.transactionId = 1;
  }

  /**
   * Open the database
   */
  async open() {
    if (this.isOpen) {
      return;
    }

    await this.pageManager.initialize();
    await this.wal.initialize();
    await this.btree.initialize();
    
    // Recover from WAL if needed
    await this.recover();
    
    this.isOpen = true;
  }

  /**
   * Recover from WAL on startup
   * Only replays if WAL exists and has entries
   */
  async recover() {
    const entries = await this.wal.readAll();
    
    // Filter out checkpoint markers
    const operations = entries.filter(e => e.opType !== 4);
    
    if (operations.length === 0) {
      return; // No recovery needed
    }

    // Replay WAL entries (insert handles deduplication)
    for (const entry of operations) {
      switch (entry.opType) {
        case 1: // INSERT
        case 2: // UPDATE
          // Insert will delete existing key first to avoid duplicates
          await this.btree.insert(entry.key, entry.value, false);
          break;
        case 3: // DELETE
          await this.btree.delete(entry.key, false);
          break;
      }
    }

    // Flush all pages
    await this.pageManager.flushAll();
  }

  /**
   * Close the database
   */
  async close() {
    if (!this.isOpen) {
      return;
    }

    // Force checkpoint
    await this.checkpoint.forceCheckpoint();
    
    // Flush all pages
    await this.pageManager.flushAll();
    
    // Close WAL
    await this.wal.close();
    
    this.isOpen = false;
  }

  /**
   * Create a cursor
   */
  cursor() {
    if (!this.isOpen) {
      throw new Error('Database is not open');
    }
    return new Cursor(this.btree, this.wal, this.checkpoint);
  }

  /**
   * Insert a key-value pair
   */
  async insert(key, value) {
    if (!this.isOpen) {
      throw new Error('Database is not open');
    }

    const cursor = this.cursor();
    await cursor.insert(key, value);
    return true;
  }

  /**
   * Update a key-value pair
   */
  async update(key, value) {
    if (!this.isOpen) {
      throw new Error('Database is not open');
    }

    const cursor = this.cursor();
    return await cursor.update(key, value);
  }

  /**
   * Get a value by key
   */
  async get(key) {
    if (!this.isOpen) {
      throw new Error('Database is not open');
    }

    return await this.btree.search(key);
  }

  /**
   * Delete a key-value pair
   */
  async delete(key) {
    if (!this.isOpen) {
      throw new Error('Database is not open');
    }

    const cursor = this.cursor();
    return await cursor.remove(key);
  }

  /**
   * Scan keys with optional prefix
   */
  async scan(prefix = null) {
    if (!this.isOpen) {
      throw new Error('Database is not open');
    }

    return await this.btree.scan(prefix);
  }

  /**
   * Get next transaction ID
   */
  getNextTransactionId() {
    return this.transactionId++;
  }

  /**
   * Acquire read lock
   */
  acquireReadLock(pageId, transactionId) {
    return this.lockManager.acquireReadLock(pageId, transactionId);
  }

  /**
   * Acquire write lock
   */
  acquireWriteLock(pageId, transactionId) {
    return this.lockManager.acquireWriteLock(pageId, transactionId);
  }

  /**
   * Release read lock
   */
  releaseReadLock(pageId, transactionId) {
    this.lockManager.releaseReadLock(pageId, transactionId);
  }

  /**
   * Release write lock
   */
  releaseWriteLock(pageId, transactionId) {
    this.lockManager.releaseWriteLock(pageId, transactionId);
  }

  /**
   * Get page version for optimistic concurrency
   */
  getPageVersion(pageId) {
    return this.occ.getVersion(pageId);
  }

  /**
   * Validate and commit with optimistic concurrency
   */
  validateAndCommit(pageId, expectedVersion) {
    this.occ.validateAndCommit(pageId, expectedVersion);
  }
}

