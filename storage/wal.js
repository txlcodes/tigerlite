/**
 * Write-Ahead Log (WAL)
 * Logs all write operations before applying them to pages
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// WAL Entry Types
export const WAL_OP_INSERT = 1;
export const WAL_OP_UPDATE = 2;
export const WAL_OP_DELETE = 3;
export const WAL_OP_CHECKPOINT = 4;

export class WAL {
  constructor(dataDir = './data') {
    this.dataDir = dataDir;
    this.walPath = path.join(dataDir, 'tigerlite.wal');
    this.fd = null;
    this.entryCount = 0;
  }

  /**
   * Initialize WAL file
   */
  async initialize() {
    try {
      await fs.mkdir(this.dataDir, { recursive: true });
    } catch (error) {
      if (error.code !== 'EEXIST') {
        throw error;
      }
    }

    // Open WAL file in append mode
    try {
      this.fd = await fs.open(this.walPath, 'a+');
    } catch (error) {
      throw new Error(`Failed to open WAL file: ${error.message}`);
    }
  }

  /**
   * Write a WAL entry
   * Format: [timestamp: 8 bytes][opType: 1 byte][keyLength: 4 bytes][key][valueLength: 4 bytes][value]
   */
  async append(opType, key, value = null) {
    if (!this.fd) {
      await this.initialize();
    }

    const timestamp = BigInt(Date.now());
    const keyBuf = Buffer.from(key, 'utf8');
    const valueBuf = value ? Buffer.from(value, 'utf8') : Buffer.alloc(0);
    
    const entrySize = 8 + 1 + 4 + keyBuf.length + 4 + valueBuf.length;
    const buffer = Buffer.alloc(entrySize);
    
    let offset = 0;
    
    // Write timestamp
    buffer.writeBigUInt64BE(timestamp, offset);
    offset += 8;
    
    // Write operation type
    buffer.writeUInt8(opType, offset);
    offset += 1;
    
    // Write key length and key
    buffer.writeUInt32BE(keyBuf.length, offset);
    offset += 4;
    keyBuf.copy(buffer, offset);
    offset += keyBuf.length;
    
    // Write value length and value
    buffer.writeUInt32BE(valueBuf.length, offset);
    offset += 4;
    if (valueBuf.length > 0) {
      valueBuf.copy(buffer, offset);
    }
    
    // Append to WAL file
    const stats = await this.fd.stat();
    await this.fd.write(buffer, 0, buffer.length, stats.size);
    this.entryCount++;
    
    // Force flush to ensure durability
    await this.fd.datasync();
  }

  /**
   * Log an insert operation
   */
  async logInsert(key, value) {
    await this.append(WAL_OP_INSERT, key, value);
  }

  /**
   * Log an update operation
   */
  async logUpdate(key, value) {
    await this.append(WAL_OP_UPDATE, key, value);
  }

  /**
   * Log a delete operation
   */
  async logDelete(key) {
    await this.append(WAL_OP_DELETE, key);
  }

  /**
   * Log a checkpoint marker
   */
  async logCheckpoint() {
    await this.append(WAL_OP_CHECKPOINT, 'CHECKPOINT', null);
  }

  /**
   * Read all WAL entries
   */
  async readAll() {
    if (!this.fd) {
      await this.initialize();
    }

    try {
      const stats = await fs.stat(this.walPath);
      if (stats.size === 0) {
        return [];
      }

      const buffer = await fs.readFile(this.walPath);
      const entries = [];
      let offset = 0;

      while (offset < buffer.length) {
        // Read timestamp
        const timestamp = Number(buffer.readBigUInt64BE(offset));
        offset += 8;

        // Read operation type
        const opType = buffer.readUInt8(offset);
        offset += 1;

        // Read key
        const keyLength = buffer.readUInt32BE(offset);
        offset += 4;
        const key = buffer.slice(offset, offset + keyLength).toString('utf8');
        offset += keyLength;

        // Read value
        const valueLength = buffer.readUInt32BE(offset);
        offset += 4;
        const value = valueLength > 0 
          ? buffer.slice(offset, offset + valueLength).toString('utf8')
          : null;
        offset += valueLength;

        entries.push({ timestamp, opType, key, value });
      }

      return entries;
    } catch (error) {
      if (error.code === 'ENOENT') {
        return [];
      }
      throw error;
    }
  }

  /**
   * Clear WAL file (after checkpoint)
   */
  async clear() {
    if (this.fd) {
      await this.fd.close();
      this.fd = null;
    }

    try {
      await fs.unlink(this.walPath);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    }

    this.entryCount = 0;
    await this.initialize();
  }

  /**
   * Get WAL entry count
   */
  getEntryCount() {
    return this.entryCount;
  }

  /**
   * Close WAL file
   */
  async close() {
    if (this.fd) {
      await this.fd.close();
      this.fd = null;
    }
  }
}

