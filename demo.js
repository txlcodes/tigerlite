/**
 * TigerLite Demo Script
 * Quick demonstration of features and performance
 */

import { TigerLite } from './engine.js';

async function demo() {
  console.log('\n🚀 TigerLite Storage Engine Demo\n');
  console.log('=' .repeat(60));
  
  const db = new TigerLite({ dataDir: './data' });
  await db.open();
  
  try {
    // Demo 1: Basic Operations
    console.log('\n📝 Demo 1: Basic Operations');
    console.log('-'.repeat(60));
    
    console.log('\nInserting records...');
    const startInsert = performance.now();
    await db.insert('user:1', JSON.stringify({ name: 'Talha', score: 10 }));
    await db.insert('user:2', JSON.stringify({ name: 'Alice', score: 20 }));
    await db.insert('user:3', JSON.stringify({ name: 'Bob', score: 15 }));
    const insertTime = performance.now() - startInsert;
    console.log(`✅ Inserted 3 records in ${insertTime.toFixed(2)}ms`);
    
    console.log('\nReading records...');
    const startRead = performance.now();
    const value1 = await db.get('user:1');
    const value2 = await db.get('user:2');
    const readTime = performance.now() - startRead;
    console.log(`✅ Read 2 records in ${readTime.toFixed(2)}ms`);
    console.log(`   user:1 => ${JSON.parse(value1).name}`);
    console.log(`   user:2 => ${JSON.parse(value2).name}`);
    
    // Demo 2: Cursor Operations
    console.log('\n\n🖱️  Demo 2: Cursor Operations');
    console.log('-'.repeat(60));
    
    const cursor = db.cursor();
    
    console.log('\nSearching for user:2...');
    const found = await cursor.search('user:2');
    if (found) {
      console.log(`✅ Found: ${cursor.getKey()} => ${JSON.parse(cursor.getValue()).name}`);
    }
    
    console.log('\nNavigating with cursor...');
    await cursor.first();
    console.log(`   First: ${cursor.getKey()} => ${JSON.parse(cursor.getValue()).name}`);
    
    await cursor.next();
    console.log(`   Next: ${cursor.getKey()} => ${JSON.parse(cursor.getValue()).name}`);
    
    await cursor.prev();
    console.log(`   Previous: ${cursor.getKey()} => ${JSON.parse(cursor.getValue()).name}`);
    
    // Demo 3: Scan Operations
    console.log('\n\n🔍 Demo 3: Scan Operations');
    console.log('-'.repeat(60));
    
    console.log('\nScanning all user records...');
    const startScan = performance.now();
    const results = await db.scan('user:');
    const scanTime = performance.now() - startScan;
    console.log(`✅ Scanned ${results.length} records in ${scanTime.toFixed(2)}ms`);
    results.forEach(({ key, value }) => {
      const data = JSON.parse(value);
      console.log(`   ${key} => ${data.name} (score: ${data.score})`);
    });
    
    // Demo 4: Update Operations
    console.log('\n\n🔄 Demo 4: Update Operations');
    console.log('-'.repeat(60));
    
    console.log('\nUpdating user:1...');
    await cursor.update('user:1', JSON.stringify({ name: 'Talha', score: 25 }));
    const updated = await db.get('user:1');
    console.log(`✅ Updated: user:1 => ${JSON.stringify(JSON.parse(updated))}`);
    
    // Demo 5: Delete Operations
    console.log('\n\n🗑️  Demo 5: Delete Operations');
    console.log('-'.repeat(60));
    
    console.log('\nDeleting user:3...');
    const deleted = await db.delete('user:3');
    console.log(`✅ Deleted user:3: ${deleted}`);
    
    const finalScan = await db.scan('user:');
    console.log(`   Remaining records: ${finalScan.length}`);
    
    // Demo 6: Performance Summary
    console.log('\n\n⚡ Performance Summary');
    console.log('-'.repeat(60));
    console.log(`   Insert: ${(insertTime / 3).toFixed(2)}ms per record`);
    console.log(`   Read: ${(readTime / 2).toFixed(2)}ms per record`);
    console.log(`   Scan: ${(scanTime / results.length).toFixed(2)}ms per record`);
    
    console.log('\n' + '='.repeat(60));
    console.log('✅ Demo Complete!');
    console.log('='.repeat(60));
    console.log('\n💡 Try running "npm run benchmark" for comprehensive performance tests\n');
    
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error(error.stack);
  } finally {
    await db.close();
  }
}

demo().catch(console.error);



