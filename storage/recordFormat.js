/**
 * Record Format Encoding/Decoding
 * Format: [keyLength (4 bytes)][key][valueLength (4 bytes)][value]
 */

const KEY_LENGTH_SIZE = 4;
const VALUE_LENGTH_SIZE = 4;

/**
 * Encode a key-value pair into a buffer
 * @param {string} key 
 * @param {string} value 
 * @returns {Buffer}
 */
export function encodeRecord(key, value) {
  const keyBuf = Buffer.from(key, 'utf8');
  const valueBuf = Buffer.from(value, 'utf8');
  
  const keyLength = keyBuf.length;
  const valueLength = valueBuf.length;
  
  const totalSize = KEY_LENGTH_SIZE + keyLength + VALUE_LENGTH_SIZE + valueLength;
  const buffer = Buffer.alloc(totalSize);
  
  let offset = 0;
  
  // Write key length
  buffer.writeUInt32BE(keyLength, offset);
  offset += KEY_LENGTH_SIZE;
  
  // Write key
  keyBuf.copy(buffer, offset);
  offset += keyLength;
  
  // Write value length
  buffer.writeUInt32BE(valueLength, offset);
  offset += VALUE_LENGTH_SIZE;
  
  // Write value
  valueBuf.copy(buffer, offset);
  
  return buffer;
}

/**
 * Decode a buffer into a key-value pair
 * @param {Buffer} buffer 
 * @param {number} offset 
 * @returns {{key: string, value: string, size: number}}
 */
export function decodeRecord(buffer, offset = 0) {
  // Read key length
  const keyLength = buffer.readUInt32BE(offset);
  offset += KEY_LENGTH_SIZE;
  
  // Read key
  const key = buffer.slice(offset, offset + keyLength).toString('utf8');
  offset += keyLength;
  
  // Read value length
  const valueLength = buffer.readUInt32BE(offset);
  offset += VALUE_LENGTH_SIZE;
  
  // Read value
  const value = buffer.slice(offset, offset + valueLength).toString('utf8');
  
  const totalSize = KEY_LENGTH_SIZE + keyLength + VALUE_LENGTH_SIZE + valueLength;
  
  return { key, value, size: totalSize };
}

/**
 * Get the size of a record without decoding it
 * @param {Buffer} buffer 
 * @param {number} offset 
 * @returns {number}
 */
export function getRecordSize(buffer, offset = 0) {
  const keyLength = buffer.readUInt32BE(offset);
  const valueLength = buffer.readUInt32BE(offset + KEY_LENGTH_SIZE + keyLength);
  return KEY_LENGTH_SIZE + keyLength + VALUE_LENGTH_SIZE + valueLength;
}

