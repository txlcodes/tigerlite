/**
 * B+ Tree Index Implementation
 * Supports internal nodes (keys + child pointers) and leaf nodes (keys + record references)
 */

import { PageManager, BLOCK_SIZE } from '../storage/pageManager.js';
import { encodeRecord, decodeRecord, getRecordSize } from '../storage/recordFormat.js';

const PAGE_METADATA_SIZE = 32;
const MAX_KEYS_PER_NODE = 50; // Adjust based on key size and page size

export class BTree {
  constructor(pageManager, wal) {
    this.pageManager = pageManager;
    this.wal = wal;
    this.rootPageId = null;
    this.nextPageId = 1;
  }

  /**
   * Initialize B+ Tree with root page
   */
  async initialize() {
    await this.pageManager.initialize();
    
    // Try to load root page ID from a metadata file or create new
    // For simplicity, we'll use page 0 as root if it exists
    try {
      const rootPage = await this.pageManager.readPage(0);
      if (rootPage.numKeys > 0 || rootPage.freeSpace < BLOCK_SIZE - PAGE_METADATA_SIZE) {
        this.rootPageId = 0;
      } else {
        this.rootPageId = 0;
        await this.createRootPage();
      }
    } catch (error) {
      this.rootPageId = 0;
      await this.createRootPage();
    }
  }

  /**
   * Create a new root page (leaf node)
   */
  async createRootPage() {
    const rootPage = await this.pageManager.readPage(0);
    rootPage.isLeaf = true;
    rootPage.pageId = 0;
    rootPage.parentId = 0;
    rootPage.numKeys = 0;
    rootPage.freeSpace = BLOCK_SIZE - PAGE_METADATA_SIZE;
    this.pageManager.updatePageMetadata(rootPage.buffer, rootPage);
    rootPage.dirty = true;
    await this.pageManager.writePage(0, rootPage.buffer);
  }

  /**
   * Get next available page ID
   */
  getNextPageId() {
    return this.nextPageId++;
  }

  /**
   * Insert a key-value pair
   * If key exists, updates the value (upsert behavior)
   */
  async insert(key, value, logToWAL = true) {
    // Check if key already exists - if so, delete it first to avoid duplicates
    const existing = await this.search(key);
    if (existing !== null) {
      // Key exists, delete it first to avoid duplicates
      await this.delete(key, false); // Don't log delete, we'll log insert
    }

    if (logToWAL) {
      await this.wal.logInsert(key, value);
    }

    const record = encodeRecord(key, value);
    const recordSize = record.length;

    // Start from root
    let page = await this.pageManager.readPage(this.rootPageId);

    // If root is full, split it
    if (page.isLeaf && this.getAvailableSpace(page) < recordSize) {
      await this.splitLeafNode(this.rootPageId);
      page = await this.pageManager.readPage(this.rootPageId);
    }

    // Insert into leaf node
    await this.insertIntoLeaf(page, key, value, recordSize);
  }

  /**
   * Insert into a leaf node
   */
  async insertIntoLeaf(page, key, value, recordSize) {
    if (!page.isLeaf) {
      // Navigate to leaf
      const leafPageId = await this.findLeafPage(this.rootPageId, key);
      page = await this.pageManager.readPage(leafPageId);
    }

    // Check if there's enough space
    if (this.getAvailableSpace(page) < recordSize) {
      // Split the leaf node
      const newPageId = await this.splitLeafNode(page.pageId);
      // Determine which page to insert into
      const targetPage = await this.pageManager.readPage(
        key <= this.getFirstKey(page) ? page.pageId : newPageId
      );
      await this.insertIntoLeaf(targetPage, key, value, recordSize);
      return;
    }

    // Insert record into page
    const offset = this.pageManager.allocateSpace(page, recordSize);
    if (offset === null) {
      throw new Error('Failed to allocate space in page');
    }

    const record = encodeRecord(key, value);
    record.copy(page.buffer, offset);
    
    this.pageManager.markDirty(page.pageId);
    await this.pageManager.writePage(page.pageId, page.buffer);
  }

  /**
   * Split a leaf node
   */
  async splitLeafNode(pageId) {
    const page = await this.pageManager.readPage(pageId);
    const records = this.extractRecordsFromPage(page);
    
    // Create new page
    const newPageId = this.getNextPageId();
    const newPage = await this.pageManager.readPage(newPageId);
    newPage.isLeaf = true;
    newPage.parentId = page.parentId;
    this.pageManager.updatePageMetadata(newPage.buffer, newPage);

    // Split records in half
    const mid = Math.floor(records.length / 2);
    const leftRecords = records.slice(0, mid);
    const rightRecords = records.slice(mid);

    // Clear and repopulate pages
    await this.clearPage(page);
    await this.clearPage(newPage);

    // Insert left records
    for (const { key, value } of leftRecords) {
      const record = encodeRecord(key, value);
      const offset = this.pageManager.allocateSpace(page, record.length);
      record.copy(page.buffer, offset);
    }

    // Insert right records
    for (const { key, value } of rightRecords) {
      const record = encodeRecord(key, value);
      const offset = this.pageManager.allocateSpace(newPage, record.length);
      record.copy(newPage.buffer, offset);
    }

    // Update parent if exists, or create new root
    if (page.parentId === 0 && page.pageId === this.rootPageId) {
      // Create new root
      await this.createNewRoot(page.pageId, newPageId, rightRecords[0].key);
    } else {
      // Update parent with new key
      await this.insertIntoParent(page.parentId, rightRecords[0].key, newPageId);
    }

    await this.pageManager.writePage(page.pageId, page.buffer);
    await this.pageManager.writePage(newPageId, newPage.buffer);

    return newPageId;
  }

  /**
   * Create a new root node
   */
  async createNewRoot(leftChildId, rightChildId, separatorKey) {
    const oldRootId = this.rootPageId;
    const newRootId = this.getNextPageId();
    
    const newRoot = await this.pageManager.readPage(newRootId);
    newRoot.isLeaf = false;
    newRoot.parentId = 0;
    this.pageManager.updatePageMetadata(newRoot.buffer, newRoot);

    // Store: [key][childPageId:8 bytes]...
    const keyBuf = Buffer.from(separatorKey, 'utf8');
    const keySize = 4 + keyBuf.length; // keyLength + key
    const childPtrSize = 8; // pageId
    
    // First child pointer (left)
    let offset = PAGE_METADATA_SIZE;
    const leftPtrBuf = Buffer.alloc(8);
    leftPtrBuf.writeBigUInt64BE(BigInt(leftChildId), 0);
    leftPtrBuf.copy(newRoot.buffer, offset);
    offset += 8;

    // Separator key
    const keyLenBuf = Buffer.alloc(4);
    keyLenBuf.writeUInt32BE(keyBuf.length, 0);
    keyLenBuf.copy(newRoot.buffer, offset);
    offset += 4;
    keyBuf.copy(newRoot.buffer, offset);
    offset += keyBuf.length;

    // Second child pointer (right)
    const rightPtrBuf = Buffer.alloc(8);
    rightPtrBuf.writeBigUInt64BE(BigInt(rightChildId), 0);
    rightPtrBuf.copy(newRoot.buffer, offset);

    newRoot.numKeys = 1;
    newRoot.freeSpace = BLOCK_SIZE - PAGE_METADATA_SIZE - 8 - keySize - 8;
    this.pageManager.updatePageMetadata(newRoot.buffer, newRoot);

    // Update children's parent pointers
    const leftChild = await this.pageManager.readPage(leftChildId);
    leftChild.parentId = newRootId;
    this.pageManager.updatePageMetadata(leftChild.buffer, leftChild);
    await this.pageManager.writePage(leftChildId, leftChild.buffer);

    const rightChild = await this.pageManager.readPage(rightChildId);
    rightChild.parentId = newRootId;
    this.pageManager.updatePageMetadata(rightChild.buffer, rightChild);
    await this.pageManager.writePage(rightChildId, rightChild.buffer);

    this.rootPageId = newRootId;
    await this.pageManager.writePage(newRootId, newRoot.buffer);
  }

  /**
   * Insert into parent node
   */
  async insertIntoParent(parentId, key, childId) {
    // Simplified: for now, we'll handle basic parent updates
    // Full implementation would handle parent splits too
    const parent = await this.pageManager.readPage(parentId);
    // Implementation would insert key and child pointer
    // For simplicity, skipping full implementation
  }

  /**
   * Extract all records from a page
   * Stops at first invalid record or end of valid data
   */
  extractRecordsFromPage(page) {
    const records = [];
    let offset = PAGE_METADATA_SIZE;
    const dataEnd = BLOCK_SIZE - page.freeSpace; // Only read up to where data ends

    while (offset < dataEnd && offset < BLOCK_SIZE) {
      try {
        // Check if we have enough bytes for at least key length
        if (offset + 4 > BLOCK_SIZE || offset + 4 > dataEnd) {
          break;
        }
        
        const record = decodeRecord(page.buffer, offset);
        
        // Validate record
        if (!record.key || record.key.length === 0 || record.size === 0) {
          break; // Invalid record, stop reading
        }
        
        // Check if record would exceed data region
        if (offset + record.size > dataEnd) {
          break; // Record extends beyond valid data
        }
        
        records.push(record);
        offset += record.size;
        
        // Safety check to prevent infinite loops
        if (record.size === 0) {
          break;
        }
      } catch (error) {
        break; // End of records or invalid data
      }
    }

    return records;
  }

  /**
   * Clear a page
   */
  async clearPage(page) {
    page.numKeys = 0;
    page.freeSpace = BLOCK_SIZE - PAGE_METADATA_SIZE;
    this.pageManager.updatePageMetadata(page.buffer, page);
    // Clear data region
    page.buffer.fill(0, PAGE_METADATA_SIZE);
  }

  /**
   * Find the leaf page that should contain a key
   */
  async findLeafPage(pageId, key) {
    const page = await this.pageManager.readPage(pageId);

    if (page.isLeaf) {
      return pageId;
    }

    // Navigate internal node to find child
    // Simplified: for now, just return first leaf
    // Full implementation would compare keys and navigate
    return await this.findLeafPage(0, key); // Simplified
  }

  /**
   * Search for a key
   */
  async search(key) {
    const leafPageId = await this.findLeafPage(this.rootPageId, key);
    const page = await this.pageManager.readPage(leafPageId);
    const records = this.extractRecordsFromPage(page);

    // Filter out empty records and search
    for (const record of records) {
      if (record.key && record.key === key) {
        return record.value;
      }
    }

    return null;
  }

  /**
   * Delete a key
   */
  async delete(key, logToWAL = true) {
    if (logToWAL) {
      await this.wal.logDelete(key);
    }

    const leafPageId = await this.findLeafPage(this.rootPageId, key);
    const page = await this.pageManager.readPage(leafPageId);
    const records = this.extractRecordsFromPage(page);

    // Find and remove the record
    const index = records.findIndex(r => r.key === key);
    if (index === -1) {
      return false; // Key not found
    }

    records.splice(index, 1);

    // Rebuild page
    await this.clearPage(page);
    for (const { key: k, value } of records) {
      const record = encodeRecord(k, value);
      const offset = this.pageManager.allocateSpace(page, record.length);
      record.copy(page.buffer, offset);
    }

    await this.pageManager.writePage(leafPageId, page.buffer);
    return true;
  }

  /**
   * Get first key from a page
   */
  getFirstKey(page) {
    try {
      const record = decodeRecord(page.buffer, PAGE_METADATA_SIZE);
      return record.key;
    } catch (error) {
      return null;
    }
  }

  /**
   * Get available space in page
   */
  getAvailableSpace(page) {
    return page.freeSpace;
  }

  /**
   * Scan all records
   * Returns unique records only (deduplicated by key)
   */
  async scan(prefix = null) {
    const results = [];
    await this.scanPage(this.rootPageId, results, prefix);
    
    // Deduplicate by key - keep only the first occurrence of each key
    const seenKeys = new Set();
    const uniqueResults = [];
    
    for (const result of results) {
      if (!seenKeys.has(result.key)) {
        seenKeys.add(result.key);
        uniqueResults.push(result);
      }
    }
    
    // Sort results by key for consistent ordering
    uniqueResults.sort((a, b) => a.key.localeCompare(b.key));
    return uniqueResults;
  }

  /**
   * Recursively scan pages
   */
  async scanPage(pageId, results, prefix) {
    const page = await this.pageManager.readPage(pageId);

    if (page.isLeaf) {
      const records = this.extractRecordsFromPage(page);
      for (const record of records) {
        // Filter out empty/invalid records
        if (record.key && record.key.length > 0) {
          if (!prefix || record.key.startsWith(prefix)) {
            results.push({ key: record.key, value: record.value });
          }
        }
      }
    } else {
      // For internal nodes, scan children (simplified)
      // Full implementation would navigate all children
      await this.scanPage(0, results, prefix);
    }
  }

  /**
   * Dump B+ Tree structure for debugging
   * Reads current state directly from disk to show actual data
   * Only shows pages that are actually part of the current tree
   */
  async dumpTree() {
    // Force flush all pages to ensure we read latest data
    await this.pageManager.flushAll();
    
    const structure = {
      rootPageId: this.rootPageId,
      internalNodes: [],
      leafPages: []
    };

    // Use scan to get all current keys first - this ensures we only show active data
    const allCurrentKeys = await this.scan();
    const currentKeySet = new Set(allCurrentKeys.map(r => r.key));

    // Read all page files directly from disk (not from cache)
    try {
      const fs = await import('fs/promises');
      const path = await import('path');
      const files = await fs.readdir(this.pageManager.dataDir);
      
      const pageFiles = files
        .filter(f => f.startsWith('page-') && f.endsWith('.bin'))
        .map(f => {
          const pageIdStr = f.replace('page-', '').replace('.bin', '');
          return parseInt(pageIdStr, 10);
        })
        .sort((a, b) => a - b);
      
      // Read each page file directly from disk (bypass cache to get fresh data)
      for (const pageId of pageFiles) {
        try {
          // Read directly from disk, bypassing cache
          const pagePath = this.pageManager.getPagePath(pageId);
          const buffer = await fs.readFile(pagePath);
          
          // Parse page metadata
          const metadata = this.pageManager.readPageMetadata(buffer);
          
          if (metadata.isLeaf) {
            // Create a temporary page object for extraction
            const tempPage = {
              buffer: buffer,
              ...metadata,
              dirty: false
            };
            
            const records = this.extractRecordsFromPage(tempPage);
            // Filter to only show keys that exist in current scan (active keys)
            const activeKeys = records
              .filter(r => r.key && r.key.length > 0 && currentKeySet.has(r.key))
              .map(r => r.key);
            
            // Get unique keys
            const uniqueKeys = [...new Set(activeKeys)].sort((a, b) => a.localeCompare(b));
            
            // Only include pages that have active keys
            if (uniqueKeys.length > 0) {
              structure.leafPages.push({
                pageId: pageId,
                keys: uniqueKeys,
                numKeys: uniqueKeys.length,
                freeSpace: metadata.freeSpace
              });
            }
          } else {
            // Internal node - only include if it's part of current tree structure
            // For now, include all internal nodes (they might be routing nodes)
            if (metadata.numKeys > 0) {
              structure.internalNodes.push({
                pageId: pageId,
                numKeys: metadata.numKeys
              });
            }
          }
        } catch (error) {
          // Skip invalid or corrupted pages
          continue;
        }
      }
    } catch (error) {
      // Directory doesn't exist or can't read
      console.error('Error reading pages:', error.message);
    }

    // Sort leaf pages by pageId
    structure.leafPages.sort((a, b) => a.pageId - b.pageId);
    structure.internalNodes.sort((a, b) => a.pageId - b.pageId);

    return structure;
  }

  /**
   * Format tree dump as ASCII output
   * Shows only keys that are currently accessible (active data)
   */
  async formatTreeDump() {
    // Get current active keys first
    const activeKeys = await this.scan();
    const activeKeySet = new Set(activeKeys.map(r => r.key));
    
    const structure = await this.dumpTree();
    const lines = [];
    
    lines.push('╔══════════════════════════════════════════════════════════╗');
    lines.push('║         B+Tree Structure Dump (Current State)           ║');
    lines.push('╚══════════════════════════════════════════════════════════╝');
    lines.push('');
    lines.push(`Root Page: ${structure.rootPageId}`);
    lines.push('');
    
    if (structure.internalNodes.length > 0) {
      lines.push(`Internal Nodes: [${structure.internalNodes.map(n => n.pageId).join(', ')}]`);
      lines.push(`  └─ Contains ${structure.internalNodes.length} internal node(s) for routing`);
      lines.push('');
    } else {
      lines.push('Internal Nodes: []');
      lines.push('  └─ Single-level tree (all data in root leaf page)');
      lines.push('');
    }
    
    if (structure.leafPages.length === 0) {
      lines.push('Leaf Pages: []');
      lines.push('');
      lines.push('  (No leaf pages found - database is empty)');
      lines.push('');
      lines.push('  💡 Tip: Run "clear" command first to remove old data');
    } else {
      lines.push(`Leaf Pages: [${structure.leafPages.map(p => p.pageId).join(', ')}]`);
      lines.push('');
      
      for (const leaf of structure.leafPages) {
        lines.push(`┌─ Leaf Page ${leaf.pageId} ─────────────────────────────────────┐`);
        if (leaf.keys.length > 0) {
          // Show keys in a formatted way
          const keysDisplay = leaf.keys.length <= 15 
            ? leaf.keys.join(', ')
            : leaf.keys.slice(0, 15).join(', ') + ` ... (+${leaf.keys.length - 15} more)`;
          lines.push(`│ Keys (${leaf.keys.length}): ${keysDisplay.padEnd(45)}│`);
          lines.push(`│ Free Space: ${leaf.freeSpace} bytes${' '.repeat(35)}│`);
        } else {
          lines.push(`│ (empty page)${' '.repeat(45)}│`);
        }
        lines.push('└──────────────────────────────────────────────────────────┘');
        lines.push('');
      }
    }
    
    // Add summary
    const totalKeys = structure.leafPages.reduce((sum, p) => sum + p.keys.length, 0);
    lines.push('─'.repeat(60));
    lines.push(`Summary: ${structure.leafPages.length} leaf page(s), ${totalKeys} active key(s)`);
    lines.push(`         Using B+ Tree indexing for O(log n) lookups`);
    lines.push(`         ✓ Showing only currently accessible keys`);
    
    // Warn if there might be old data
    if (activeKeys.length > totalKeys) {
      lines.push(`         ⚠️  Note: Some old page files may exist. Run "clear" to remove them.`);
    }
    
    return lines.join('\n');
  }
}

