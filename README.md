# TigerLite

A Minimal Storage Engine Inspired by WiredTiger

## Overview

TigerLite is an educational storage engine implementation that demonstrates core database engine concepts including:

- Block/page storage management
- B+ Tree indexing
- Write-Ahead Logging (WAL)
- Checkpointing
- LRU page caching
- Cursor-based API
- Concurrency control

## Architecture

```
TigerLite/
 ├── storage/
 │    ├── pageManager.js       (read/write pages)
 │    ├── wal.js               (write-ahead log)
 │    ├── checkpoint.js        (combine WAL + pages)
 │
 ├── index/
 │    ├── btree.js             (B+Tree)
 │    ├── cursor.js            (cursor operations)
 │
 ├── cache/
 │    ├── pageCache.js         (LRU cache)
 │
 ├── concurrency/
 │    ├── locks.js             (read/write locks)
 │
 ├── engine.js                 (public API)
 ├── cli.js                    (command-line interface)
```

## Quick Start

### Run the CLI

```bash
npm start
# or
node cli.js
```

### Run Performance Benchmarks

```bash
npm run benchmark
# or
node benchmark.js
```

The benchmark will test:
- **Insert Performance**: Throughput and latency for writes
- **Read Performance**: Lookup speed and cache effectiveness
- **Scan Performance**: Range query performance
- **Cursor Operations**: Navigation speed
- **Mixed Workloads**: Real-world read/write/delete patterns
- **Storage Statistics**: Disk usage and page efficiency

### Run Demo

```bash
npm run demo
# or
node demo.js
```

Quick demonstration of all features with performance metrics.

### Show B+ Tree Structure

In the CLI:
```bash
tigerlite> cursor debug_tree
```

Or run the tree demo:
```bash
node demo-tree.js
```

Shows the internal B+ Tree structure with leaf pages and keys - perfect for demonstrating the indexing system!

### Run Example Code

```bash
npm run example
# or
node example.js
```

Complete programmatic usage example.

## Usage

### CLI Commands

```bash
# Insert/Update
> put user:1 {"name":"Talha","score":10}

# Get
> get user:1

# Scan
> scan user:

# Delete
> delete user:1
```

### Programmatic API

```javascript
import { TigerLite } from './engine.js';

const db = new TigerLite({ dataDir: './data' });
await db.open();

const cursor = db.cursor();
cursor.search("user:100");
cursor.insert("user:100", JSON.stringify({ name: "Talha" }));
cursor.next();
cursor.update("user:100", JSON.stringify({ name: "Talha", score: 10 }));
cursor.remove("user:100");
cursor.reset();

await db.close();
```

## Features

- **4KB Page Storage**: Simulates disk pages with metadata tracking
- **B+ Tree Index**: Efficient key-value storage with node splitting
- **Write-Ahead Log**: Durability and crash recovery
- **Checkpointing**: Periodic WAL merge and page flushing
- **LRU Cache**: In-memory page caching with eviction
- **Cursor API**: WiredTiger-style cursor operations
- **Concurrency**: Read/write locks and optimistic concurrency control

## Performance

Run `npm run benchmark` to see performance metrics including:

- **Insert Throughput**: Operations per second for writes
- **Read Latency**: Average time per lookup
- **Scan Performance**: Range query speed
- **Cursor Navigation**: Sequential access performance
- **Storage Efficiency**: Disk usage and page utilization

Example output:
```
📝 Insert Benchmark
Inserting 1,000 records...
✅ Completed: 1,000 inserts in 245.32ms
   Throughput: 4,076 ops/sec
   Avg latency: 0.25ms per operation

📖 Read Benchmark
Reading 1,000 records...
✅ Completed: 1,000 reads in 89.45ms
   Found: 1,000/1,000 records
   Throughput: 11,179 ops/sec
   Avg latency: 0.09ms per operation
```

## Documentation

- **[QUICKSTART.md](./QUICKSTART.md)** - Quick start guide with examples
- **[ARCHITECTURE.md](./ARCHITECTURE.md)** - Detailed architecture documentation
- **[PERFORMANCE.md](./PERFORMANCE.md)** - Performance analysis and optimization guide
- **[HOW_TO_SHOW_PERFORMANCE.md](./HOW_TO_SHOW_PERFORMANCE.md)** - Guide for showcasing performance metrics
- **[TROUBLESHOOTING.md](./TROUBLESHOOTING.md)** - Common issues and solutions

## License

MIT

