# TigerLite Troubleshooting Guide

## Issue: Seeing Old Benchmark Data in CLI

### Problem

When you insert new data:
```bash
tigerlite> put user:1 {"name":"Talha","score":0}
OK
tigerlite> put user:2 {"name":"Alice","score":20}
OK
```

But cursor operations show old data:
```bash
tigerlite> cursor first
user:2 => {"id":2,"name":"User2","email":"user2@example.com",...}
```

### Why This Happens

The `data/` folder contains old benchmark/demo data from previous runs:
- `data/page-*.bin` - Old page files
- `data/tigerlite.wal` - Old write-ahead log

When TigerLite starts, it loads ALL existing pages, so you see:
- ✅ Your newly inserted data (`user:1`, `user:2`)
- ⚠️ Old benchmark data (`User2`, `User3`, etc.)

### Solution: Clear the Database

**Option 1: Use the CLI `clear` command** (Recommended)

```bash
tigerlite> clear
Clearing database...
✅ Database cleared
Database reopened and ready to use.
```

Then insert your data again:
```bash
tigerlite> put user:1 {"name":"Talha","score":0}
OK
tigerlite> put user:2 {"name":"Alice","score":20}
OK
tigerlite> cursor first
user:1 => {"name":"Talha","score":0}
tigerlite> cursor next
user:2 => {"name":"Alice","score":20}
```

**Option 2: Manually delete data folder**

1. Exit the CLI (`exit` or `Ctrl+C`)
2. Delete the data folder:
   ```bash
   rm -rf data
   mkdir data
   ```
3. Restart CLI:
   ```bash
   node cli.js
   ```

### Verification

After clearing, verify with scan:
```bash
tigerlite> scan
user:1 => {"name":"Talha","score":0}
user:2 => {"name":"Alice","score":20}
```

You should only see YOUR data, not old benchmark records.

## Issue: Cursor Navigation Not Working

### Problem

`cursor prev` shows help text or doesn't navigate properly.

### Solution

1. **Make sure cursor is positioned first:**
   ```bash
   tigerlite> cursor first
   user:1 => ...
   tigerlite> cursor next
   user:2 => ...
   tigerlite> cursor prev  # Now this works
   user:1 => ...
   ```

2. **If at beginning/end:**
   - `cursor prev` at first record returns `(beginning of records)`
   - `cursor next` at last record returns `(end of records)`
   - This is expected behavior

3. **Reset cursor if needed:**
   ```bash
   tigerlite> cursor reset
   OK
   ```

## Issue: Data Not Persisting

### Problem

Data disappears after closing CLI.

### Check

1. **WAL file exists:**
   ```bash
   ls -la data/tigerlite.wal
   ```

2. **Pages are written:**
   ```bash
   ls -la data/page-*.bin
   ```

### Solution

- Data should persist automatically
- If not, check file permissions:
  ```bash
  chmod -R 755 data
  ```

## Issue: Performance Issues

### Problem

Slow operations or high memory usage.

### Solutions

1. **Clear old data** - Large datasets slow down operations
2. **Reduce cache size** in `engine.js`:
   ```javascript
   const db = new TigerLite({ 
     dataDir: './data',
     cacheSize: 50  // Reduce from default 100
   });
   ```
3. **More frequent checkpoints** - Reduces WAL size

## Best Practices

1. **Start fresh for demos:**
   ```bash
   clear  # In CLI
   ```

2. **Use consistent key patterns:**
   ```bash
   put user:1 {...}
   put user:2 {...}
   # Not: put user1 {...}, put user-2 {...}
   ```

3. **Check data before operations:**
   ```bash
   scan  # See all data
   ```

4. **Reset cursor when confused:**
   ```bash
   cursor reset
   ```

## Getting Help

If issues persist:

1. Check `data/` folder contents
2. Review error messages carefully
3. Try clearing and starting fresh
4. Check Node.js version (requires 14+)

## Common Commands Reference

```bash
# Clear database
clear

# Check what's in database
scan

# Reset cursor
cursor reset

# Start from beginning
cursor first

# Navigate
cursor next
cursor prev

# Search
cursor search user:1
```


