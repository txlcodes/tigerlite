/**
 * Example usage of TigerLite Storage Engine
 */

import { TigerLite } from './engine.js';

async function example() {
  // Create database instance
  const db = new TigerLite({ dataDir: './data' });
  
  try {
    // Open database
    await db.open();
    console.log('Database opened successfully');

    // Insert some data
    console.log('\n--- Inserting data ---');
    await db.insert('user:1', JSON.stringify({ name: 'Talha', score: 10 }));
    await db.insert('user:2', JSON.stringify({ name: 'Alice', score: 20 }));
    await db.insert('user:3', JSON.stringify({ name: 'Bob', score: 15 }));
    console.log('Inserted 3 records');

    // Get a value
    console.log('\n--- Getting data ---');
    const value1 = await db.get('user:1');
    console.log('user:1 =>', value1 ? JSON.parse(value1) : 'not found');

    // Scan with prefix
    console.log('\n--- Scanning data ---');
    const results = await db.scan('user:');
    console.log(`Found ${results.length} records:`);
    results.forEach(({ key, value }) => {
      console.log(`  ${key} => ${JSON.parse(value).name}`);
    });

    // Cursor operations
    console.log('\n--- Cursor operations ---');
    const cursor = db.cursor();
    
    // Search for a key
    const found = await cursor.search('user:2');
    if (found) {
      console.log(`Found: ${cursor.getKey()} => ${JSON.parse(cursor.getValue()).name}`);
    }

    // Navigate with cursor
    console.log('\n--- Navigating with cursor ---');
    await cursor.first();
    console.log(`First: ${cursor.getKey()} => ${JSON.parse(cursor.getValue()).name}`);
    
    await cursor.next();
    console.log(`Next: ${cursor.getKey()} => ${JSON.parse(cursor.getValue()).name}`);
    
    await cursor.prev();
    console.log(`Previous: ${cursor.getKey()} => ${JSON.parse(cursor.getValue()).name}`);

    // Update using cursor
    console.log('\n--- Updating with cursor ---');
    await cursor.update('user:1', JSON.stringify({ name: 'Talha', score: 25 }));
    const updated = await db.get('user:1');
    console.log('Updated user:1 =>', JSON.parse(updated));

    // Delete
    console.log('\n--- Deleting data ---');
    const deleted = await db.delete('user:3');
    console.log(`Deleted user:3: ${deleted}`);

    // Final scan
    console.log('\n--- Final scan ---');
    const finalResults = await db.scan('user:');
    console.log(`Remaining records: ${finalResults.length}`);

    // Close database
    await db.close();
    console.log('\nDatabase closed successfully');
  } catch (error) {
    console.error('Error:', error);
    await db.close();
  }
}

// Run example
example().catch(console.error);

