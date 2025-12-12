# TigerLite Performance Guide

## Running Benchmarks

### Quick Benchmark

```bash
npm run benchmark
```

This runs comprehensive performance tests with multiple dataset sizes (100, 1,000, 10,000 records).

### Custom Benchmark

You can modify `benchmark.js` to test different scenarios:

```javascript
// Test with custom size
await benchmarkInsert(db, 5000);

// Test specific operations
await benchmarkRead(db, 10000);
await benchmarkScan(db, 'user:');
```

## Performance Metrics Explained

### Insert Performance

Measures write throughput and latency:
- **Throughput**: Operations per second (higher is better)
- **Latency**: Average time per operation (lower is better)
- **Factors**: WAL logging, page allocation, B+ tree updates

### Read Performance

Measures lookup speed:
- **Throughput**: Reads per second
- **Hit Rate**: Percentage of successful lookups
- **Factors**: B+ tree depth, page cache effectiveness, disk I/O

### Scan Performance

Measures range query performance:
- **Throughput**: Records scanned per second
- **Factors**: Page layout, sequential access patterns

### Cursor Performance

Measures navigation speed:
- **Forward/Backward**: Sequential access performance
- **Factors**: Page organization, cache locality

### Mixed Workload

Simulates real-world usage:
- **Read/Write Ratio**: 50% reads, 30% writes, 20% deletes
- **Random Access**: Tests cache effectiveness
- **Factors**: Cache hit rate, WAL batching, checkpoint frequency

## Performance Optimization Tips

### 1. Cache Size

Increase cache size for better read performance:

```javascript
const db = new TigerLite({ 
  dataDir: './data',
  cacheSize: 500  // Default: 100
});
```

### 2. Checkpoint Interval

Adjust checkpoint frequency based on workload:

```javascript
// In checkpoint.js, modify:
this.checkpointInterval = 200; // Default: 100
```

More frequent checkpoints = smaller WAL, slower writes
Less frequent checkpoints = larger WAL, faster writes

### 3. Key Design

- **Short Keys**: Reduce page overhead
- **Sequential Keys**: Better cache locality
- **Prefix Patterns**: Efficient range scans

### 4. Value Size

- **Small Values**: More records per page
- **Large Values**: Fewer records, more page splits

## Expected Performance

### Small Dataset (< 1,000 records)

- **Inserts**: 3,000-5,000 ops/sec
- **Reads**: 8,000-12,000 ops/sec
- **Scans**: 5,000-8,000 records/sec

### Medium Dataset (1,000-10,000 records)

- **Inserts**: 2,000-4,000 ops/sec
- **Reads**: 6,000-10,000 ops/sec
- **Scans**: 4,000-7,000 records/sec

### Large Dataset (> 10,000 records)

- **Inserts**: 1,000-3,000 ops/sec
- **Reads**: 4,000-8,000 ops/sec
- **Scans**: 3,000-6,000 records/sec

*Note: Performance varies based on hardware, Node.js version, and system load*

## Benchmarking Best Practices

1. **Clean State**: Clear data directory between runs
2. **Warm-up**: Run a small test first to initialize structures
3. **Multiple Runs**: Average results over several runs
4. **System Load**: Run on idle system for consistent results
5. **Monitor Resources**: Watch CPU, memory, and disk I/O

## Performance Comparison

### TigerLite vs. Simple Key-Value Stores

**Advantages:**
- ✅ B+ Tree indexing for efficient lookups
- ✅ Cursor API for sequential access
- ✅ WAL for durability
- ✅ Page-based storage for scalability

**Trade-offs:**
- ⚠️ Higher overhead than in-memory stores
- ⚠️ Slower than specialized databases
- ⚠️ Educational focus over production optimization

## Profiling

### Node.js Built-in Profiler

```bash
node --prof benchmark.js
node --prof-process isolate-*.log > profile.txt
```

### Memory Profiling

```bash
node --inspect benchmark.js
# Open chrome://inspect in Chrome
```

### CPU Profiling

```bash
node --cpu-prof benchmark.js
# Analyze with Chrome DevTools
```

## Performance Monitoring

### Key Metrics to Track

1. **Throughput**: Operations per second
2. **Latency**: P50, P95, P99 percentiles
3. **Cache Hit Rate**: Percentage of cache hits
4. **Page Splits**: Frequency of B+ tree node splits
5. **WAL Size**: Growth rate and checkpoint frequency
6. **Disk I/O**: Read/write operations

### Logging Performance

Add timing to your code:

```javascript
const start = performance.now();
await db.insert(key, value);
const duration = performance.now() - start;
console.log(`Insert took ${duration}ms`);
```

## Real-World Scenarios

### High Write Workload

- Increase checkpoint interval
- Batch operations when possible
- Monitor WAL growth

### High Read Workload

- Increase cache size
- Use cursor for sequential access
- Optimize key design

### Mixed Workload

- Balance checkpoint frequency
- Monitor cache hit rate
- Adjust cache size dynamically

## Troubleshooting Performance Issues

### Slow Writes

- Check WAL sync frequency
- Reduce checkpoint interval
- Monitor disk I/O

### Slow Reads

- Increase cache size
- Check B+ tree depth
- Optimize key patterns

### High Memory Usage

- Reduce cache size
- More frequent checkpoints
- Monitor page cache growth

## Contributing Performance Improvements

If you optimize TigerLite, consider:

1. **Benchmark Before/After**: Show measurable improvement
2. **Document Changes**: Explain optimization strategy
3. **Maintain Compatibility**: Don't break existing APIs
4. **Add Tests**: Ensure correctness

## References

- [WiredTiger Performance Tuning](https://source.wiredtiger.com/develop/performance.html)
- [Node.js Performance Best Practices](https://nodejs.org/en/docs/guides/simple-profiling/)
- [Database Engine Design](https://www.sqlite.org/arch.html)



