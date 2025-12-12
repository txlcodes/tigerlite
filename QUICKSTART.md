# TigerLite Quick Start Guide

## ⚠️ Important: Starting Fresh

If you see old benchmark data when using the CLI, clear the database first:

```bash
# In the CLI, type:
clear

# Or manually delete the data folder:
rm -rf data
mkdir data
```

This ensures you're working with a clean database and your data appears correctly.

## Installation

No dependencies required! TigerLite uses only Node.js built-in modules.

```bash
# Clone or download the project
cd TigerLIte

# That's it! No npm install needed.
```

## Running the CLI

```bash
node cli.js
# or
npm start
```

You'll see:
```
TigerLite Storage Engine CLI
Type "help" for commands, "exit" to quit

Database opened.

tigerlite> 
```

## Running Performance Benchmarks

See how TigerLite performs with different workloads:

```bash
npm run benchmark
# or
node benchmark.js
```

The benchmark tests:
- ✅ **Insert Performance** - Write throughput and latency
- ✅ **Read Performance** - Lookup speed and cache effectiveness  
- ✅ **Scan Performance** - Range query performance
- ✅ **Cursor Operations** - Sequential navigation speed
- ✅ **Mixed Workloads** - Real-world read/write/delete patterns
- ✅ **Storage Statistics** - Disk usage and page efficiency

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

See [PERFORMANCE.md](./PERFORMANCE.md) for detailed performance analysis and optimization tips.

## Basic Commands

### Insert Data
```bash
tigerlite> put user:1 {"name":"Talha","score":10}
OK
```

### Get Data
```bash
tigerlite> get user:1
{
  "name": "Talha",
  "score": 10
}
```

### Scan Data
```bash
tigerlite> scan user:
user:1 => {"name":"Talha","score":10}
```

### Delete Data
```bash
tigerlite> delete user:1
OK
```

### Clear Database
```bash
tigerlite> clear
Clearing database...
✅ Database cleared
Database reopened and ready to use.
```

## Cursor Operations

### Search
```bash
tigerlite> cursor search user:1
Found: user:1 => {"name":"Talha","score":10}
```

### Navigate
```bash
tigerlite> cursor first
user:1 => {"name":"Talha","score":10}

tigerlite> cursor next
user:2 => {"name":"Alice","score":20}

tigerlite> cursor prev
user:1 => {"name":"Talha","score":10}
```

### Insert via Cursor
```bash
tigerlite> cursor insert user:3 {"name":"Bob","score":15}
OK
```

### Update via Cursor
```bash
tigerlite> cursor update user:1 {"name":"Talha","score":25}
OK
```

### Remove via Cursor
```bash
tigerlite> cursor remove user:1
OK
```

## Programmatic Usage

See `example.js` for a complete example:

```bash
node example.js
```

Example code:
```javascript
import { TigerLite } from './engine.js';

const db = new TigerLite({ dataDir: './data' });
await db.open();

// Insert
await db.insert('user:1', JSON.stringify({ name: 'Talha', score: 10 }));

// Get
const value = await db.get('user:1');

// Cursor
const cursor = db.cursor();
await cursor.search('user:1');
await cursor.next();

await db.close();
```

## Data Storage

- Pages are stored in `./data/page-*.bin` files
- WAL is stored in `./data/tigerlite.wal`
- Each page is 4KB (4096 bytes)

## Features Demonstrated

✅ Block/page storage management  
✅ B+ Tree indexing  
✅ Write-Ahead Logging (WAL)  
✅ Checkpointing  
✅ LRU page caching  
✅ Cursor-based API  
✅ Concurrency control (locks)  

## Next Steps

1. Try the CLI commands above
2. Run `node example.js` to see programmatic usage
3. Read `ARCHITECTURE.md` for implementation details
4. Explore the source code to understand internals
5. Run `npm run benchmark` to see performance metrics

## Troubleshooting

**Issue**: Seeing old benchmark data  
**Solution**: Run `clear` command in CLI or delete `data/` folder

**Issue**: "Database is not open"  
**Solution**: Make sure to call `await db.open()` before operations

**Issue**: Permission errors  
**Solution**: Ensure write permissions for the `./data` directory

**Issue**: Import errors  
**Solution**: Make sure you're using Node.js 14+ with ES modules support

**Issue**: Cursor navigation issues  
**Solution**: Use `cursor reset` or `cursor first` to reposition

See [TROUBLESHOOTING.md](./TROUBLESHOOTING.md) for more detailed troubleshooting guide.
