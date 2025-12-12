/**
 * Page Manager - Block Storage Simulator
 * Manages 4KB pages stored as files on disk
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const BLOCK_SIZE = 4096; // 4KB pages

// Page metadata structure (stored at the beginning of each page)
const PAGE_METADATA_SIZE = 32;
const PAGE_METADATA_OFFSET = 0;

export class PageManager {
  constructor(dataDir = './data') {
    this.dataDir = dataDir;
    this.pageCache = new Map(); // In-memory cache of loaded pages
  }

  /**
   * Initialize the data directory
   */
  async initialize() {
    try {
      await fs.mkdir(this.dataDir, { recursive: true });
    } catch (error) {
      if (error.code !== 'EEXIST') {
        throw error;
      }
    }
  }

  /**
   * Get page file path
   */
  getPagePath(pageId) {
    return path.join(this.dataDir, `page-${String(pageId).padStart(6, '0')}.bin`);
  }

  /**
   * Create a new empty page
   */
  createPageMetadata(pageId, isLeaf = true) {
    const buffer = Buffer.alloc(BLOCK_SIZE);
    
    // Metadata structure:
    // [pageId: 8 bytes][isLeaf: 1 byte][freeSpace: 4 bytes][numKeys: 4 bytes][parentId: 8 bytes][reserved: 7 bytes]
    let offset = 0;
    buffer.writeBigUInt64BE(BigInt(pageId), offset);
    offset += 8;
    buffer.writeUInt8(isLeaf ? 1 : 0, offset);
    offset += 1;
    buffer.writeUInt32BE(BLOCK_SIZE - PAGE_METADATA_SIZE, offset); // freeSpace
    offset += 4;
    buffer.writeUInt32BE(0, offset); // numKeys
    offset += 4;
    buffer.writeBigUInt64BE(BigInt(0), offset); // parentId
    offset += 8;
    // Reserved bytes remain 0
    
    return buffer;
  }

  /**
   * Read page metadata
   */
  readPageMetadata(buffer) {
    let offset = PAGE_METADATA_OFFSET;
    
    const pageId = Number(buffer.readBigUInt64BE(offset));
    offset += 8;
    const isLeaf = buffer.readUInt8(offset) === 1;
    offset += 1;
    const freeSpace = buffer.readUInt32BE(offset);
    offset += 4;
    const numKeys = buffer.readUInt32BE(offset);
    offset += 4;
    const parentId = Number(buffer.readBigUInt64BE(offset));
    
    return { pageId, isLeaf, freeSpace, numKeys, parentId };
  }

  /**
   * Update page metadata
   */
  updatePageMetadata(buffer, metadata) {
    let offset = PAGE_METADATA_OFFSET;
    
    buffer.writeBigUInt64BE(BigInt(metadata.pageId), offset);
    offset += 8;
    buffer.writeUInt8(metadata.isLeaf ? 1 : 0, offset);
    offset += 1;
    buffer.writeUInt32BE(metadata.freeSpace, offset);
    offset += 4;
    buffer.writeUInt32BE(metadata.numKeys, offset);
    offset += 4;
    buffer.writeBigUInt64BE(BigInt(metadata.parentId || 0), offset);
  }

  /**
   * Read a page from disk
   */
  async readPage(pageId) {
    // Check cache first
    if (this.pageCache.has(pageId)) {
      return this.pageCache.get(pageId);
    }

    const pagePath = this.getPagePath(pageId);
    
    try {
      const buffer = await fs.readFile(pagePath);
      const page = {
        buffer,
        ...this.readPageMetadata(buffer),
        dirty: false
      };
      
      // Cache the page
      this.pageCache.set(pageId, page);
      
      return page;
    } catch (error) {
      if (error.code === 'ENOENT') {
        // Page doesn't exist, create a new one
        const buffer = this.createPageMetadata(pageId);
        const page = {
          buffer,
          ...this.readPageMetadata(buffer),
          dirty: true
        };
        this.pageCache.set(pageId, page);
        return page;
      }
      throw error;
    }
  }

  /**
   * Write a page to disk
   */
  async writePage(pageId, buffer) {
    const pagePath = this.getPagePath(pageId);
    await fs.writeFile(pagePath, buffer);
    
    // Update cache
    if (this.pageCache.has(pageId)) {
      const page = this.pageCache.get(pageId);
      page.buffer = buffer;
      page.dirty = false;
      const metadata = this.readPageMetadata(buffer);
      Object.assign(page, metadata);
    }
  }

  /**
   * Get data region of a page (excluding metadata)
   */
  getDataRegion(page) {
    return page.buffer.slice(PAGE_METADATA_SIZE);
  }

  /**
   * Get available space in a page
   */
  getAvailableSpace(page) {
    return page.freeSpace;
  }

  /**
   * Allocate space in a page
   */
  allocateSpace(page, size) {
    if (page.freeSpace < size) {
      return null; // Not enough space
    }
    
    const dataStart = PAGE_METADATA_SIZE;
    const dataEnd = BLOCK_SIZE - page.freeSpace;
    const offset = dataEnd;
    
    page.freeSpace -= size;
    page.numKeys += 1;
    page.dirty = true;
    
    this.updatePageMetadata(page.buffer, page);
    
    return offset;
  }

  /**
   * Mark page as dirty
   */
  markDirty(pageId) {
    if (this.pageCache.has(pageId)) {
      this.pageCache.get(pageId).dirty = true;
    }
  }

  /**
   * Flush all dirty pages to disk
   */
  async flushAll() {
    const writePromises = [];
    
    for (const [pageId, page] of this.pageCache.entries()) {
      if (page.dirty) {
        writePromises.push(this.writePage(pageId, page.buffer));
      }
    }
    
    await Promise.all(writePromises);
  }

  /**
   * Clear page cache
   */
  clearCache() {
    this.pageCache.clear();
  }

  /**
   * Remove a page from disk
   */
  async deletePage(pageId) {
    const pagePath = this.getPagePath(pageId);
    try {
      await fs.unlink(pagePath);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    }
    this.pageCache.delete(pageId);
  }
}

