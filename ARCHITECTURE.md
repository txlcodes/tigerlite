# TigerLite Architecture

## Overview

TigerLite is a minimal storage engine inspired by WiredTiger, implementing core database engine concepts in JavaScript/Node.js.

## Components

### 1. Storage Layer

#### Page Manager (`storage/pageManager.js`)
- Manages 4KB disk pages
- Page metadata: `pageId`, `isLeaf`, `freeSpace`, `numKeys`, `parentId`
- Read/write pages to disk as binary files (`page-001.bin`, etc.)
- In-memory page cache
- Dirty page tracking

#### Record Format (`storage/recordFormat.js`)
- Encodes records as: `[keyLength:4][key][valueLength:4][value]`
- Provides encode/decode utilities
- Calculates record sizes

#### Write-Ahead Log (`storage/wal.js`)
- Logs all write operations before applying to pages
- Format: `[timestamp:8][opType:1][keyLength:4][key][valueLength:4][value]`
- Operations: INSERT, UPDATE, DELETE, CHECKPOINT
- Ensures durability with fsync
- Supports crash recovery via replay

#### Checkpoint (`storage/checkpoint.js`)
- Periodically merges WAL entries into pages
- Flushes all dirty pages to disk
- Clears WAL after successful checkpoint
- Configurable checkpoint interval (default: 100 operations)

### 2. Index Layer

#### B+ Tree (`index/btree.js`)
- Leaf nodes: store key-value records
- Internal nodes: store keys + child page pointers
- Node splitting when pages fill up
- Root page management
- Key search and range scans

#### Cursor (`index/cursor.js`)
- WiredTiger-style cursor API
- Operations:
  - `search(key)` - Find exact key
  - `search_near(key)` - Find nearest key
  - `first()` - Move to first record
  - `last()` - Move to last record
  - `next()` - Move to next record
  - `prev()` - Move to previous record
  - `insert(key, value)` - Insert at position
  - `update(key, value)` - Update at position
  - `remove(key)` - Delete at position
  - `reset()` - Reset cursor state

### 3. Cache Layer

#### Page Cache (`cache/pageCache.js`)
- LRU (Least Recently Used) eviction policy
- Tracks access order
- Dirty page detection
- Configurable cache size
- Evicts least recently used pages when full

### 4. Concurrency Layer

#### Lock Manager (`concurrency/locks.js`)
- Read/write locks per page
- Lock wait queues
- Deadlock prevention
- Transaction-based locking

#### Optimistic Concurrency Control (`concurrency/locks.js`)
- Version-based conflict detection
- Retry on conflict
- Page version tracking

### 5. Engine API (`engine.js`)

Main public interface:
- `open()` - Initialize database
- `close()` - Shutdown and flush
- `cursor()` - Create cursor
- `insert(key, value)` - Insert record
- `update(key, value)` - Update record
- `get(key)` - Get record
- `delete(key)` - Delete record
- `scan(prefix)` - Scan records

### 6. CLI Tool (`cli.js`)

Interactive command-line interface:
- `put <key> <value>` - Insert/update
- `get <key>` - Get value
- `scan [prefix]` - Scan keys
- `delete <key>` - Delete key
- `cursor <command>` - Cursor operations
- `help` - Show help
- `exit` - Quit

## Data Flow

### Write Path
1. Operation received (insert/update/delete)
2. Log to WAL (fsync for durability)
3. Apply to B+ Tree
4. Update page cache
5. Mark pages as dirty
6. Periodically checkpoint (merge WAL → pages, flush, clear WAL)

### Read Path
1. Operation received (get/scan)
2. Search B+ Tree
3. Check page cache
4. Read from disk if not cached
5. Return result

### Recovery Path
1. On startup, read WAL entries
2. Replay operations to B+ Tree
3. Flush all pages
4. Clear WAL (after successful recovery)

## Page Layout

```
Page (4096 bytes)
├── Metadata (32 bytes)
│   ├── pageId (8 bytes)
│   ├── isLeaf (1 byte)
│   ├── freeSpace (4 bytes)
│   ├── numKeys (4 bytes)
│   ├── parentId (8 bytes)
│   └── reserved (7 bytes)
└── Data Region (4064 bytes)
    └── Records: [keyLength][key][valueLength][value]...
```

## WAL Entry Layout

```
WAL Entry
├── timestamp (8 bytes)
├── opType (1 byte)
├── keyLength (4 bytes)
├── key (variable)
├── valueLength (4 bytes)
└── value (variable)
```

## Key Features

1. **Durability**: WAL ensures all writes are logged before applying
2. **Crash Recovery**: WAL replay on startup
3. **Efficient Indexing**: B+ Tree for O(log n) operations
4. **Cursor API**: WiredTiger-style navigation
5. **Caching**: LRU page cache for performance
6. **Concurrency**: Read/write locks and optimistic concurrency
7. **Checkpointing**: Periodic WAL merge and page flushing

## Limitations & Future Improvements

- Simplified B+ Tree (internal node navigation could be enhanced)
- Basic concurrency (could add transaction support)
- Single-threaded (Node.js event loop)
- No compression
- No encryption
- Fixed page size (could be configurable)

## Performance Considerations

- Page cache reduces disk I/O
- WAL batching improves write throughput
- Checkpointing reduces WAL size
- B+ Tree provides efficient key lookups
- Cursor API enables efficient range scans

