/**
 * LRU Page Cache
 * Implements Least Recently Used eviction policy
 */

export class PageCache {
  constructor(maxSize = 100) {
    this.maxSize = maxSize;
    this.cache = new Map(); // pageId -> { page, lastAccessed }
    this.accessOrder = []; // Track access order for LRU
  }

  /**
   * Get a page from cache
   */
  get(pageId) {
    if (this.cache.has(pageId)) {
      // Update access order
      this.updateAccessOrder(pageId);
      const entry = this.cache.get(pageId);
      entry.lastAccessed = Date.now();
      return entry.page;
    }
    return null;
  }

  /**
   * Put a page into cache
   */
  put(pageId, page) {
    // If already in cache, update it
    if (this.cache.has(pageId)) {
      this.cache.get(pageId).page = page;
      this.updateAccessOrder(pageId);
      return;
    }

    // If cache is full, evict least recently used
    if (this.cache.size >= this.maxSize) {
      this.evictLRU();
    }

    // Add to cache
    this.cache.set(pageId, {
      page,
      lastAccessed: Date.now()
    });
    this.accessOrder.push(pageId);
  }

  /**
   * Update access order for LRU tracking
   */
  updateAccessOrder(pageId) {
    const index = this.accessOrder.indexOf(pageId);
    if (index > -1) {
      this.accessOrder.splice(index, 1);
    }
    this.accessOrder.push(pageId);
  }

  /**
   * Evict least recently used page
   */
  evictLRU() {
    if (this.accessOrder.length === 0) {
      return null;
    }

    const lruPageId = this.accessOrder.shift();
    const entry = this.cache.get(lruPageId);
    
    // If page is dirty, it should be flushed first
    // This is handled by the page manager's flushAll method
    if (entry && entry.page.dirty) {
      // Move to end to try evicting a clean page first
      this.accessOrder.push(lruPageId);
      // Try next one
      if (this.accessOrder.length > 0) {
        const nextLruPageId = this.accessOrder.shift();
        const nextEntry = this.cache.get(nextLruPageId);
        if (nextEntry && !nextEntry.page.dirty) {
          this.cache.delete(nextLruPageId);
          return nextLruPageId;
        }
        // Put it back if dirty
        this.accessOrder.unshift(nextLruPageId);
      }
      // All pages dirty, evict anyway (caller should flush first)
      this.cache.delete(lruPageId);
      return lruPageId;
    }

    this.cache.delete(lruPageId);
    return lruPageId;
  }

  /**
   * Remove a page from cache
   */
  remove(pageId) {
    this.cache.delete(pageId);
    const index = this.accessOrder.indexOf(pageId);
    if (index > -1) {
      this.accessOrder.splice(index, 1);
    }
  }

  /**
   * Clear all pages from cache
   */
  clear() {
    this.cache.clear();
    this.accessOrder = [];
  }

  /**
   * Get all dirty pages
   */
  getDirtyPages() {
    const dirtyPages = [];
    for (const [pageId, entry] of this.cache.entries()) {
      if (entry.page.dirty) {
        dirtyPages.push({ pageId, page: entry.page });
      }
    }
    return dirtyPages;
  }

  /**
   * Get cache size
   */
  size() {
    return this.cache.size;
  }

  /**
   * Check if cache is full
   */
  isFull() {
    return this.cache.size >= this.maxSize;
  }
}

