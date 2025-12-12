/**
 * Test script to debug cursor issues
 */

import { TigerLite } from './engine.js';

async function test() {
  const db = new TigerLite({ dataDir: './data' });
  
  try {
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
    
    console.log('Inserting test data...');
    await db.insert('user:1', JSON.stringify({name: 'Talha', score: 10}));
    await db.insert('user:2', JSON.stringify({name: 'Keith', score: 20}));
    
    console.log('\nTesting scan...');
    const scanResults = await db.scan();
    console.log(`Found ${scanResults.length} records:`);
    scanResults.forEach(r => console.log(`  ${r.key} => ${r.value}`));
    
    console.log('\nTesting cursor.first()...');
    const cursor = db.cursor();
    const firstResult = await cursor.first();
    console.log(`first() returned: ${firstResult}`);
    console.log(`isPositioned: ${cursor.isPositioned}`);
    console.log(`currentKey: "${cursor.getKey()}"`);
    console.log(`currentValue: "${cursor.getValue()}"`);
    
    if (firstResult && cursor.getKey()) {
      console.log(`\n✅ SUCCESS: ${cursor.getKey()} => ${cursor.getValue()}`);
    } else {
      console.log('\n❌ FAILED: cursor.first() did not work correctly');
    }
    
    console.log('\nTesting cursor.next()...');
    const nextResult = await cursor.next();
    console.log(`next() returned: ${nextResult}`);
    if (nextResult) {
      console.log(`✅ SUCCESS: ${cursor.getKey()} => ${cursor.getValue()}`);
    } else {
      console.log('❌ No next record');
    }
    
    await db.close();
  } catch (error) {
    console.error('Error:', error);
    console.error(error.stack);
  }
}

test();


