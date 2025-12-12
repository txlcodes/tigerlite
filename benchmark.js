/**
 * TigerLite Performance Benchmark
 * Demonstrates performance metrics and capabilities
 */

import { TigerLite } from './engine.js';
import fs from 'fs/promises';
import path from 'path';

// ANSI color codes for output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(message, color = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

function formatNumber(num) {
  return num.toLocaleString();
}

function formatTime(ms) {
  if (ms < 1) return `${(ms * 1000).toFixed(2)}μs`;
  if (ms < 1000) return `${ms.toFixed(2)}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

function formatThroughput(count, timeMs) {
  const opsPerSec = (count / timeMs) * 1000;
  return `${formatNumber(Math.round(opsPerSec))} ops/sec`;
}

async function clearDataDir(dataDir) {
  try {
    const files = await fs.readdir(dataDir);
    for (const file of files) {
      await fs.unlink(path.join(dataDir, file));
    }
  } catch (error) {
    // Directory might not exist, that's ok
  }
}

async function benchmarkInsert(db, count) {
  log(`\n${colors.bright}📝 Insert Benchmark${colors.reset}`, colors.cyan);
  log(`Inserting ${formatNumber(count)} records...`);
  
  const start = performance.now();
  
  for (let i = 0; i < count; i++) {
    const key = `user:${i}`;
    const value = JSON.stringify({
      id: i,
      name: `User${i}`,
      email: `user${i}@example.com`,
      score: Math.floor(Math.random() * 100),
      metadata: {
        created: Date.now(),
        tags: ['test', 'benchmark']
      }
    });
    await db.insert(key, value);
  }
  
  const end = performance.now();
  const duration = end - start;
  const throughput = formatThroughput(count, duration);
  
  log(`✅ Completed: ${formatNumber(count)} inserts in ${formatTime(duration)}`, colors.green);
  log(`   Throughput: ${throughput}`, colors.yellow);
  log(`   Avg latency: ${formatTime(duration / count)} per operation`, colors.yellow);
  
  return { count, duration, throughput };
}

async function benchmarkRead(db, count) {
  log(`\n${colors.bright}📖 Read Benchmark${colors.reset}`, colors.cyan);
  log(`Reading ${formatNumber(count)} records...`);
  
  const start = performance.now();
  let found = 0;
  
  for (let i = 0; i < count; i++) {
    const key = `user:${i}`;
    const value = await db.get(key);
    if (value) found++;
  }
  
  const end = performance.now();
  const duration = end - start;
  const throughput = formatThroughput(count, duration);
  
  log(`✅ Completed: ${formatNumber(count)} reads in ${formatTime(duration)}`, colors.green);
  log(`   Found: ${formatNumber(found)}/${formatNumber(count)} records`, colors.yellow);
  log(`   Throughput: ${throughput}`, colors.yellow);
  log(`   Avg latency: ${formatTime(duration / count)} per operation`, colors.yellow);
  
  return { count, duration, throughput, found };
}

async function benchmarkScan(db, prefix) {
  log(`\n${colors.bright}🔍 Scan Benchmark${colors.reset}`, colors.cyan);
  log(`Scanning with prefix: "${prefix}"...`);
  
  const start = performance.now();
  const results = await db.scan(prefix);
  const end = performance.now();
  const duration = end - start;
  
  log(`✅ Completed: Found ${formatNumber(results.length)} records in ${formatTime(duration)}`, colors.green);
  log(`   Throughput: ${formatThroughput(results.length, duration)}`, colors.yellow);
  
  return { count: results.length, duration };
}

async function benchmarkCursor(db, count) {
  log(`\n${colors.bright}🖱️  Cursor Benchmark${colors.reset}`, colors.cyan);
  log(`Navigating ${formatNumber(count)} records with cursor...`);
  
  const cursor = db.cursor();
  const start = performance.now();
  
  // Navigate forward
  await cursor.first();
  let navigated = 1;
  
  for (let i = 0; i < count - 1; i++) {
    const hasNext = await cursor.next();
    if (!hasNext) break;
    navigated++;
  }
  
  // Navigate backward
  for (let i = 0; i < Math.min(count - 1, navigated - 1); i++) {
    const hasPrev = await cursor.prev();
    if (!hasPrev) break;
  }
  
  const end = performance.now();
  const duration = end - start;
  
  log(`✅ Completed: Navigated ${formatNumber(navigated)} records in ${formatTime(duration)}`, colors.green);
  log(`   Throughput: ${formatThroughput(navigated, duration)}`, colors.yellow);
  
  return { count: navigated, duration };
}

async function benchmarkMixed(db, count) {
  log(`\n${colors.bright}🔄 Mixed Operations Benchmark${colors.reset}`, colors.cyan);
  log(`Performing ${formatNumber(count)} mixed operations (50% read, 30% write, 20% delete)...`);
  
  const start = performance.now();
  let reads = 0, writes = 0, deletes = 0;
  
  for (let i = 0; i < count; i++) {
    const op = Math.random();
    const key = `user:${Math.floor(Math.random() * count)}`;
    
    if (op < 0.5) {
      // Read
      await db.get(key);
      reads++;
    } else if (op < 0.8) {
      // Write
      const value = JSON.stringify({ id: i, updated: Date.now() });
      await db.insert(key, value);
      writes++;
    } else {
      // Delete (only if exists)
      await db.delete(key);
      deletes++;
    }
  }
  
  const end = performance.now();
  const duration = end - start;
  
  log(`✅ Completed: ${formatNumber(count)} operations in ${formatTime(duration)}`, colors.green);
  log(`   Reads: ${formatNumber(reads)}, Writes: ${formatNumber(writes)}, Deletes: ${formatNumber(deletes)}`, colors.yellow);
  log(`   Throughput: ${formatThroughput(count, duration)}`, colors.yellow);
  
  return { count, duration, reads, writes, deletes };
}

async function getStorageStats(dataDir) {
  try {
    const files = await fs.readdir(dataDir);
    let totalSize = 0;
    let pageCount = 0;
    let walSize = 0;
    
    for (const file of files) {
      const filePath = path.join(dataDir, file);
      const stats = await fs.stat(filePath);
      totalSize += stats.size;
      
      if (file.endsWith('.bin')) {
        pageCount++;
      } else if (file.endsWith('.wal')) {
        walSize += stats.size;
      }
    }
    
    return {
      totalSize,
      pageCount,
      walSize,
      avgPageSize: pageCount > 0 ? totalSize / pageCount : 0
    };
  } catch (error) {
    return { totalSize: 0, pageCount: 0, walSize: 0, avgPageSize: 0 };
  }
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function runBenchmarks() {
  log(`\n${colors.bright}${'='.repeat(60)}${colors.reset}`, colors.blue);
  log(`${colors.bright}TigerLite Performance Benchmark${colors.reset}`, colors.bright);
  log(`${'='.repeat(60)}${colors.reset}\n`, colors.blue);
  
  const dataDir = './data';
  const testSizes = [100, 1000, 10000]; // Adjust based on your needs
  
  // Clear data directory for clean benchmark
  log('Clearing data directory...', colors.yellow);
  await clearDataDir(dataDir);
  
  for (const size of testSizes) {
    log(`\n${colors.bright}${'─'.repeat(60)}${colors.reset}`, colors.blue);
    log(`${colors.bright}Test Size: ${formatNumber(size)} records${colors.reset}`, colors.bright);
    log(`${'─'.repeat(60)}${colors.reset}\n`, colors.blue);
    
    // Create fresh database instance
    const db = new TigerLite({ dataDir, cacheSize: 100 });
    await db.open();
    
    try {
      // Insert benchmark
      await benchmarkInsert(db, size);
      
      // Read benchmark
      await benchmarkRead(db, size);
      
      // Scan benchmark
      await benchmarkScan(db, 'user:');
      
      // Cursor benchmark
      await benchmarkCursor(db, Math.min(size, 1000));
      
      // Mixed operations benchmark
      await benchmarkMixed(db, Math.min(size, 1000));
      
      // Storage statistics
      log(`\n${colors.bright}💾 Storage Statistics${colors.reset}`, colors.cyan);
      const stats = await getStorageStats(dataDir);
      log(`   Total size: ${formatBytes(stats.totalSize)}`, colors.yellow);
      log(`   Pages: ${formatNumber(stats.pageCount)}`, colors.yellow);
      log(`   WAL size: ${formatBytes(stats.walSize)}`, colors.yellow);
      log(`   Avg page size: ${formatBytes(stats.avgPageSize)}`, colors.yellow);
      
      // Force checkpoint to see checkpoint performance
      log(`\n${colors.bright}✅ Checkpoint${colors.reset}`, colors.cyan);
      const checkpointStart = performance.now();
      await db.close(); // This triggers checkpoint
      const checkpointEnd = performance.now();
      log(`   Checkpoint completed in ${formatTime(checkpointEnd - checkpointStart)}`, colors.yellow);
      
    } catch (error) {
      log(`❌ Error during benchmark: ${error.message}`, colors.red);
      console.error(error);
      await db.close();
    }
    
    // Small delay between test sizes
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  
  log(`\n${colors.bright}${'='.repeat(60)}${colors.reset}`, colors.blue);
  log(`${colors.bright}Benchmark Complete!${colors.reset}`, colors.green);
  log(`${'='.repeat(60)}${colors.reset}\n`, colors.blue);
}

// Run benchmarks
runBenchmarks().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});



