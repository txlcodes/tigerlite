/**
 * Cursor API - WiredTiger-style cursor operations
 * Provides navigation and modification operations on the B+ Tree
 */

export class Cursor {
  constructor(btree, wal, checkpoint) {
    this.btree = btree;
    this.wal = wal;
    this.checkpoint = checkpoint;
    this.currentPageId = null;
    this.currentRecords = [];
    this.currentIndex = -1;
    this.currentKey = null;
    this.currentValue = null;
    this.isPositioned = false;
  }

  /**
   * Reset cursor to initial state
   */
  reset() {
    this.currentPageId = null;
    this.currentRecords = [];
    this.currentIndex = -1;
    this.currentKey = null;
    this.currentValue = null;
    this.isPositioned = false;
  }

  /**
   * Search for a key and position cursor
   */
  async search(key) {
    this.reset();
    
    const value = await this.btree.search(key);
    if (value === null) {
      return false;
    }

    // Find the page containing this key
    const leafPageId = await this.btree.findLeafPage(this.btree.rootPageId, key);
    const page = await this.btree.pageManager.readPage(leafPageId);
    this.currentRecords = this.btree.extractRecordsFromPage(page);
    
    // Sort records for consistent ordering
    this.currentRecords.sort((a, b) => a.key.localeCompare(b.key));
    
    const index = this.currentRecords.findIndex(r => r.key === key);
    if (index === -1) {
      return false;
    }

    this.currentPageId = leafPageId;
    this.currentIndex = index;
    this.currentKey = key;
    this.currentValue = value;
    this.isPositioned = true;
    
    return true;
  }

  /**
   * Search for a key and position cursor at nearest key
   */
  async searchNear(key) {
    this.reset();
    
    const leafPageId = await this.btree.findLeafPage(this.btree.rootPageId, key);
    const page = await this.btree.pageManager.readPage(leafPageId);
    this.currentRecords = this.btree.extractRecordsFromPage(page);
    
    if (this.currentRecords.length === 0) {
      return false;
    }

    // Find the nearest key (exact match or next greater)
    let index = -1;
    for (let i = 0; i < this.currentRecords.length; i++) {
      if (this.currentRecords[i].key >= key) {
        index = i;
        break;
      }
    }

    // If no greater key found, use last record
    if (index === -1) {
      index = this.currentRecords.length - 1;
    }

    this.currentPageId = leafPageId;
    this.currentIndex = index;
    this.currentKey = this.currentRecords[index].key;
    this.currentValue = this.currentRecords[index].value;
    this.isPositioned = true;
    
    return true;
  }

  /**
   * Position cursor at first record
   */
  async first() {
    this.reset();
    
    // Use scan to get all records sorted, then take first
    const allRecords = await this.btree.scan();
    
    // Filter out empty/invalid records
    const validRecords = allRecords.filter(r => r.key && r.key.length > 0);
    
    if (validRecords.length === 0) {
      return false;
    }
    
    // Sort by key to ensure consistent ordering
    validRecords.sort((a, b) => a.key.localeCompare(b.key));
    const firstRecord = validRecords[0];
    
    // Find the page containing this record
    const leafPageId = await this.btree.findLeafPage(this.btree.rootPageId, firstRecord.key);
    const page = await this.btree.pageManager.readPage(leafPageId);
    
    this.currentPageId = leafPageId;
    this.currentRecords = this.btree.extractRecordsFromPage(page);
    // Filter and sort records
    this.currentRecords = this.currentRecords.filter(r => r.key && r.key.length > 0);
    this.currentRecords.sort((a, b) => a.key.localeCompare(b.key));
    
    const index = this.currentRecords.findIndex(r => r.key === firstRecord.key);
    if (index === -1) {
      return false;
    }

    this.currentIndex = index;
    this.currentKey = firstRecord.key;
    this.currentValue = firstRecord.value;
    this.isPositioned = true;
    
    return true;
  }

  /**
   * Position cursor at last record
   */
  async last() {
    this.reset();
    
    // Find rightmost leaf (simplified: scan all pages)
    const allRecords = await this.btree.scan();
    
    if (allRecords.length === 0) {
      return false;
    }

    const lastRecord = allRecords[allRecords.length - 1];
    return await this.search(lastRecord.key);
  }

  /**
   * Move cursor to next record
   */
  async next() {
    if (!this.isPositioned) {
      return await this.first();
    }

    // Reload current page to get fresh records (in case page was modified)
    const page = await this.btree.pageManager.readPage(this.currentPageId);
    this.currentRecords = this.btree.extractRecordsFromPage(page);
    
    // Sort records by key for consistent ordering
    this.currentRecords.sort((a, b) => a.key.localeCompare(b.key));
    
    // Find current position in reloaded records
    const currentPos = this.currentRecords.findIndex(r => r.key === this.currentKey);
    if (currentPos === -1) {
      // Current key not found, try to find next record
      const allRecords = await this.btree.scan();
      const allPos = allRecords.findIndex(r => r.key === this.currentKey);
      if (allPos === -1 || allPos >= allRecords.length - 1) {
        return false;
      }
      const nextRecord = allRecords[allPos + 1];
      return await this.search(nextRecord.key);
    }
    
    // Check if there's a next record on current page
    if (currentPos < this.currentRecords.length - 1) {
      // Move to next record on same page
      this.currentIndex = currentPos + 1;
      this.currentKey = this.currentRecords[this.currentIndex].key;
      this.currentValue = this.currentRecords[this.currentIndex].value;
      return true;
    }
    
    // Need to move to next page - use scan to find next record
    const allRecords = await this.btree.scan();
    const allPos = allRecords.findIndex(r => r.key === this.currentKey);
    
    if (allPos === -1 || allPos >= allRecords.length - 1) {
      return false; // No more records
    }

    const nextRecord = allRecords[allPos + 1];
    return await this.search(nextRecord.key);
  }

  /**
   * Move cursor to previous record
   */
  async prev() {
    if (!this.isPositioned) {
      return await this.last();
    }

    // Check if we're at the beginning of current page
    if (this.currentIndex <= 0) {
      // Move to previous leaf page (simplified: rescan)
      const allRecords = await this.btree.scan();
      const currentPos = allRecords.findIndex(r => r.key === this.currentKey);
      
      if (currentPos <= 0) {
        // Already at beginning, can't go back
        return false;
      }

      const prevRecord = allRecords[currentPos - 1];
      const found = await this.search(prevRecord.key);
      if (found) {
        // Reload current records for this page
        const page = await this.btree.pageManager.readPage(this.currentPageId);
        this.currentRecords = this.btree.extractRecordsFromPage(page);
        this.currentIndex = this.currentRecords.findIndex(r => r.key === prevRecord.key);
      }
      return found;
    }

    // Move within current page
    this.currentIndex--;
    this.currentKey = this.currentRecords[this.currentIndex].key;
    this.currentValue = this.currentRecords[this.currentIndex].value;
    
    return true;
  }

  /**
   * Insert a key-value pair at cursor position
   */
  async insert(key, value) {
    await this.btree.insert(key, value);
    await this.checkpoint.maybeCheckpoint();
    
    // Reposition cursor at inserted key
    return await this.search(key);
  }

  /**
   * Update value at current cursor position
   */
  async update(key, value) {
    if (!this.isPositioned || this.currentKey !== key) {
      const found = await this.search(key);
      if (!found) {
        return false;
      }
    }

    await this.btree.delete(key, true);
    await this.btree.insert(key, value);
    await this.checkpoint.maybeCheckpoint();
    
    // Reposition cursor
    return await this.search(key);
  }

  /**
   * Remove record at current cursor position
   */
  async remove(key) {
    if (!this.isPositioned || this.currentKey !== key) {
      const found = await this.search(key);
      if (!found) {
        return false;
      }
    }

    const success = await this.btree.delete(key);
    await this.checkpoint.maybeCheckpoint();
    
    // Move cursor to next record
    if (success) {
      await this.next();
    }
    
    return success;
  }

  /**
   * Get current key
   */
  getKey() {
    return this.currentKey || null;
  }

  /**
   * Get current value
   */
  getValue() {
    return this.currentValue || null;
  }

  /**
   * Debug: Dump B+ Tree structure
   */
  async debugTree() {
    return await this.btree.formatTreeDump();
  }
}

