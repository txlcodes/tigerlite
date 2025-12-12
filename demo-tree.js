/**
 * Demo script showing B+ Tree structure dump
 * Perfect for video demonstrations!
 */

import { TigerLite } from './engine.js';

async function demo() {
  const db = new TigerLite({ dataDir: './data' });
  
  try {
    await db.open();
    
    // Clear database
    await db.pageManager.clearCache();
    await db.close();
    const fs = await import('fs/promises');
    try {
      const files = await fs.readdir('./data');
      for (const file of files) {
        if (file.endsWith('.bin') || file.endsWith('.wal')) {
          await fs.unlink('./data/' + file);
        }
      }
    } catch (e) {}
    
    await db.open();
    
    console.log('📝 Inserting sample data...\n');
    
    // Insert various records
    const records = [
      ['user:1', {name: 'Talha', score: 10}],
      ['user:2', {name: 'Keith', score: 20}],
      ['user:5', {name: 'Alice', score: 15}],
      ['user:7', {name: 'Bob', score: 25}],
      ['user:9', {name: 'Charlie', score: 30}],
      ['user:12', {name: 'Diana', score: 18}],
      ['user:15', {name: 'Eve', score: 22}],
    ];
    
    for (const [key, value] of records) {
      await db.insert(key, JSON.stringify(value));
      console.log(`  ✓ Inserted ${key}`);
    }
    
    console.log('\n' + '='.repeat(60));
    console.log('🌳 B+ Tree Structure:\n');
    
    const cursor = db.cursor();
    const treeDump = await cursor.debugTree();
    console.log(treeDump);
    
    console.log('\n💡 This demonstrates:');
    console.log('   • B+ Tree indexing structure');
    console.log('   • Page-based storage (4KB pages)');
    console.log('   • Leaf nodes containing actual data');
    console.log('   • Efficient O(log n) lookup performance');
    
    await db.close();
  } catch (error) {
    console.error('Error:', error);
  }
}

demo();


