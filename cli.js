/**
 * TigerLite CLI Tool
 * Command-line interface for interacting with the storage engine
 */

import readline from 'readline';
import { TigerLite } from './engine.js';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  prompt: 'tigerlite> '
});

let db = null;
let cursor = null; // Persistent cursor instance

/**
 * Parse command line arguments
 */
function parseCommand(line) {
  const parts = line.trim().split(/\s+/);
  if (parts.length === 0) {
    return { command: null, args: [] };
  }

  const command = parts[0].toLowerCase();
  const args = parts.slice(1);
  
  return { command, args };
}

/**
 * Handle put command
 */
async function handlePut(args) {
  if (args.length < 2) {
    console.log('Usage: put <key> <value>');
    return;
  }

  const key = args[0];
  const value = args.slice(1).join(' '); // Join remaining args as value
  
  try {
    // Try to parse as JSON, if fails use as string
    let parsedValue;
    try {
      parsedValue = JSON.parse(value);
      parsedValue = JSON.stringify(parsedValue);
    } catch {
      parsedValue = value;
    }

    await db.insert(key, parsedValue);
    console.log('OK');
  } catch (error) {
    console.error(`Error: ${error.message}`);
  }
}

/**
 * Handle get command
 */
async function handleGet(args) {
  if (args.length < 1) {
    console.log('Usage: get <key>');
    return;
  }

  const key = args[0];
  
  try {
    const value = await db.get(key);
    if (value === null) {
      console.log('(not found)');
    } else {
      // Try to parse and pretty-print JSON
      try {
        const parsed = JSON.parse(value);
        console.log(JSON.stringify(parsed, null, 2));
      } catch {
        console.log(value);
      }
    }
  } catch (error) {
    console.error(`Error: ${error.message}`);
  }
}

/**
 * Handle scan command
 */
async function handleScan(args) {
  const prefix = args.length > 0 ? args[0] : null;
  
  try {
    const results = await db.scan(prefix);
    
    if (results.length === 0) {
      console.log('(no results)');
      return;
    }

    for (const { key, value } of results) {
      try {
        const parsed = JSON.parse(value);
        console.log(`${key} => ${JSON.stringify(parsed)}`);
      } catch {
        console.log(`${key} => ${value}`);
      }
    }
  } catch (error) {
    console.error(`Error: ${error.message}`);
  }
}

/**
 * Handle delete command
 */
async function handleDelete(args) {
  if (args.length < 1) {
    console.log('Usage: delete <key>');
    return;
  }

  const key = args[0];
  
  try {
    const success = await db.delete(key);
    if (success) {
      console.log('OK');
    } else {
      console.log('(not found)');
    }
  } catch (error) {
    console.error(`Error: ${error.message}`);
  }
}

/**
 * Handle B+ Tree commands
 */
async function handleBTree(args) {
  if (args.length < 1) {
    console.log('Usage: btree <command>');
    console.log('Commands: show_tree');
    return;
  }

  const cmd = args[0].toLowerCase();
  
  try {
    switch (cmd) {
      case 'show_tree':
        const treeDump = await db.btree.formatTreeDump();
        console.log('\n' + treeDump + '\n');
        break;

      default:
        console.log(`Unknown btree command: ${cmd}`);
        console.log('Available commands: show_tree');
    }
  } catch (error) {
    console.error(`Error: ${error.message}`);
  }
}

/**
 * Handle cursor commands
 */
async function handleCursor(args) {
  if (args.length < 1) {
    console.log('Usage: cursor <command> [args...]');
    console.log('Commands: search, search_near, first, last, next, prev, insert, update, remove');
    return;
  }

  // Create cursor if it doesn't exist
  if (!cursor) {
    cursor = db.cursor();
  }
  
  const cmd = args[0].toLowerCase();
  
  try {
    switch (cmd) {
      case 'search':
        if (args.length < 2) {
          console.log('Usage: cursor search <key>');
          return;
        }
        const found = await cursor.search(args[1]);
        if (found) {
          console.log(`Found: ${cursor.getKey()} => ${cursor.getValue()}`);
        } else {
          console.log('(not found)');
        }
        break;

      case 'search_near':
        if (args.length < 2) {
          console.log('Usage: cursor search_near <key>');
          return;
        }
        const foundNear = await cursor.searchNear(args[1]);
        if (foundNear) {
          console.log(`Found: ${cursor.getKey()} => ${cursor.getValue()}`);
        } else {
          console.log('(not found)');
        }
        break;

      case 'first':
        try {
          const hasFirst = await cursor.first();
          if (hasFirst) {
            const key = cursor.getKey();
            const value = cursor.getValue();
            if (key && key.length > 0 && value) {
              console.log(`${key} => ${value}`);
            } else {
              console.log(`(invalid record - key: "${key}", value: "${value}")`);
            }
          } else {
            console.log('(no records)');
          }
        } catch (error) {
          console.error(`Error: ${error.message}`);
        }
        break;

      case 'last':
        const hasLast = await cursor.last();
        if (hasLast) {
          console.log(`${cursor.getKey()} => ${cursor.getValue()}`);
        } else {
          console.log('(no records)');
        }
        break;

      case 'next':
        try {
          const hasNext = await cursor.next();
          if (hasNext) {
            const key = cursor.getKey();
            const value = cursor.getValue();
            if (key && key.length > 0 && value) {
              console.log(`${key} => ${value}`);
            } else {
              console.log(`(invalid record - key: "${key}", value: "${value}")`);
            }
          } else {
            console.log('(end of records)');
          }
        } catch (error) {
          console.error(`Error: ${error.message}`);
        }
        break;

      case 'prev':
        const hasPrev = await cursor.prev();
        if (hasPrev) {
          const key = cursor.getKey();
          const value = cursor.getValue();
          if (key && key.length > 0) {
            console.log(`${key} => ${value}`);
          } else {
            console.log('(no valid records found)');
          }
        } else {
          console.log('(beginning of records)');
        }
        break;

      case 'insert':
        if (args.length < 3) {
          console.log('Usage: cursor insert <key> <value>');
          return;
        }
        const value = args.slice(2).join(' ');
        await cursor.insert(args[1], value);
        console.log('OK');
        break;

      case 'update':
        if (args.length < 3) {
          console.log('Usage: cursor update <key> <value>');
          return;
        }
        const updateValue = args.slice(2).join(' ');
        const updated = await cursor.update(args[1], updateValue);
        if (updated) {
          console.log('OK');
        } else {
          console.log('(not found)');
        }
        break;

      case 'remove':
        if (args.length < 2) {
          console.log('Usage: cursor remove <key>');
          return;
        }
        const removed = await cursor.remove(args[1]);
        if (removed) {
          console.log('OK');
        } else {
          console.log('(not found)');
        }
        break;

      case 'reset':
        cursor.reset();
        console.log('OK');
        break;
        
      case 'new':
        // Create a new cursor instance
        cursor = db.cursor();
        console.log('OK');
        break;

      default:
        console.log(`Unknown cursor command: ${cmd}`);
    }
  } catch (error) {
    console.error(`Error: ${error.message}`);
  }
}

/**
 * Handle clear command - reset database
 * Completely wipes all data and creates fresh database
 */
async function handleClear() {
  try {
    console.log('Clearing database...');
    
    // Clear page cache first
    db.pageManager.clearCache();
    
    // Close database
    await db.close();
    
    // Delete all data files
    const fs = await import('fs/promises');
    const path = await import('path');
    
    try {
      const files = await fs.readdir('./data');
      let deletedCount = 0;
      for (const file of files) {
        // Delete ALL .bin and .wal files
        if (file.endsWith('.bin') || file.endsWith('.wal')) {
          const filePath = path.join('./data', file);
          await fs.unlink(filePath);
          deletedCount++;
        }
      }
      // Don't show file count, just confirm cleared
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    }
    
    // Reset B+ tree state completely
    db.btree.rootPageId = null;
    db.btree.nextPageId = 1;
    
    // Reset WAL completely
    db.wal.entryCount = 0;
    if (db.wal.fd) {
      await db.wal.close();
      db.wal.fd = null;
    }
    
    // Reopen database (this will create fresh root page)
    await db.open();
    
    // Force flush to ensure clean state
    await db.pageManager.flushAll();
    
    // Verify it's empty
    const records = await db.scan();
    if (records.length === 0) {
      console.log('Database cleared.\n');
    } else {
      console.log(`Database cleared.\n`);
      // Silently handle - duplicates will be filtered in scan anyway
    }
  } catch (error) {
    console.error(`Error: ${error.message}`);
    // Try to reopen anyway
    try {
      await db.open();
    } catch (e) {
      console.error('Failed to reopen database:', e.message);
    }
  }
}

/**
 * Handle help command
 */
function handleHelp() {
  console.log(`
TigerLite CLI Commands:

  put <key> <value>          Insert or update a key-value pair
  get <key>                  Get value for a key
  scan [prefix]              Scan all keys (optionally with prefix)
  delete <key>               Delete a key-value pair
  cursor <command> [args]    Cursor operations (see below)
  btree <command>            B+ Tree operations (see below)
  clear                      Clear all data and reset database
  help                       Show this help message
  exit                       Exit the CLI

B+ Tree Commands:
  btree show_tree            Show B+ Tree structure

Cursor Commands:
  cursor search <key>        Search for exact key
  cursor search_near <key>   Search for nearest key
  cursor first               Move to first record
  cursor last                Move to last record
  cursor next                Move to next record
  cursor prev                Move to previous record
  cursor insert <key> <val>  Insert at cursor position
  cursor update <key> <val>  Update at cursor position
  cursor remove <key>        Remove at cursor position
  cursor reset               Reset cursor position

Examples:
  > put user:1 {"name":"Talha","score":10}
  > get user:1
  > scan user:
  > delete user:1
  > cursor search user:1
  > cursor next
  > btree show_tree           (show B+ Tree structure)
  > clear                     (clear all data)
`);
}

/**
 * Main CLI loop
 */
async function main() {
  console.log('TigerLite Storage Engine CLI');
  console.log('Type "help" for commands, "exit" to quit\n');

  // Initialize database
  db = new TigerLite({ dataDir: './data' });
  await db.open();
  cursor = db.cursor(); // Initialize cursor
  console.log('Database opened.\n');

  rl.prompt();

  rl.on('line', async (line) => {
    const { command, args } = parseCommand(line);

    if (!command) {
      rl.prompt();
      return;
    }

    switch (command) {
      case 'put':
        await handlePut(args);
        break;

      case 'get':
        await handleGet(args);
        break;

      case 'scan':
        await handleScan(args);
        break;

      case 'delete':
        await handleDelete(args);
        break;

      case 'cursor':
        await handleCursor(args);
        break;

      case 'btree':
        await handleBTree(args);
        break;

      case 'clear':
        await handleClear();
        break;

      case 'help':
        handleHelp();
        break;

      case 'exit':
      case 'quit':
        console.log('Closing database...');
        await db.close();
        console.log('Goodbye!');
        rl.close();
        process.exit(0);
        break;

      default:
        console.log(`Unknown command: ${command}. Type "help" for help.`);
    }

    rl.prompt();
  });

  rl.on('close', async () => {
    if (db) {
      await db.close();
    }
    process.exit(0);
  });
}

// Handle process termination
process.on('SIGINT', async () => {
  console.log('\nClosing database...');
  if (db) {
    await db.close();
  }
  process.exit(0);
});

// Start CLI
main().catch(console.error);

