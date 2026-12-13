/*!
 * Copyright (c) 2019-2022 Digital Bazaar, Inc. All rights reserved.
 */
// See LICENSE for the original base-x attribution.

// Process three bytes and four Base58 digits per limb. Every intermediate
// is below 256^3 * 58^4 < 2^48 and is exact as a JavaScript Number.
const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const values = new Int16Array(128).fill(-1);
for(let i = 0; i < alphabet.length; ++i) {
  values[alphabet.charCodeAt(i)] = i;
}
const BYTE_BASE = 256 ** 3;
const DIGIT_BASE = 58 ** 4;

/**
 * Encodes bytes using the Bitcoin Base58 alphabet.
 *
 * @param {Uint8Array} input - The bytes to encode.
 * @param {number} [maxline] - Maximum characters per line.
 *
 * @returns {string} The encoded string.
 */
export function encode(input, maxline) {
  if(!(input instanceof Uint8Array)) {
    throw new TypeError('"input" must be a Uint8Array.');
  }
  if(maxline !== undefined && typeof maxline !== 'number') {
    throw new TypeError('"maxline" must be a number.');
  }
  if(!input.length) {
    return '';
  }
  let i = 0;
  while(input[i] === 0) {
    ++i;
  }
  let output = '1'.repeat(i);
  // Store the least significant group first.
  const limbs = [];
  while(i < input.length) {
    // The first group may be short. Remaining groups are full width.
    const end = i + ((input.length - i) % 3 || 3);
    let carry = 0;
    while(i < end) {
      carry = carry * 256 + input[i++];
    }
    for(let j = 0; j < limbs.length; ++j) {
      const n = limbs[j] * BYTE_BASE + carry;
      carry = Math.floor(n / DIGIT_BASE);
      limbs[j] = n - carry * DIGIT_BASE;
    }
    while(carry) {
      limbs.push(carry % DIGIT_BASE);
      carry = Math.floor(carry / DIGIT_BASE);
    }
  }
  for(let j = limbs.length - 1; j >= 0; --j) {
    let n = limbs[j];
    let group = '';
    do {
      group = alphabet[n % 58] + group;
      n = Math.floor(n / 58);
    } while(n);
    output += j === limbs.length - 1 ? group : group.padStart(4, '1');
  }
  if(maxline) {
    const regex = new RegExp('.{1,' + maxline + '}', 'g');
    output = output.match(regex).join('\r\n');
  }
  return output;
}

/**
 * Decodes a Base58 string, ignoring whitespace.
 *
 * @param {string} input - The string to decode.
 *
 * @returns {Uint8Array|undefined} The bytes, or undefined for invalid digits.
 */
export function decode(input) {
  if(typeof input !== 'string') {
    throw new TypeError('"input" must be a string.');
  }
  if(!input.length) {
    return new Uint8Array();
  }
  input = input.replace(/\s/g, '');
  if(!input.length) {
    // Preserve the existing result for nonempty whitespace-only input.
    return new Uint8Array(1);
  }
  let zeros = 0;
  while(input[zeros] === '1') {
    ++zeros;
  }
  // Store the least significant group first.
  const limbs = [];
  let i = zeros;
  while(i < input.length) {
    const end = i + ((input.length - i) % 4 || 4);
    let carry = 0;
    while(i < end) {
      const digit = values[input.charCodeAt(i++)];
      // Non-ASCII characters fall outside the lookup table.
      if(digit === undefined || digit < 0) {
        return;
      }
      carry = carry * 58 + digit;
    }
    for(let j = 0; j < limbs.length; ++j) {
      const n = limbs[j] * DIGIT_BASE + carry;
      carry = Math.floor(n / BYTE_BASE);
      limbs[j] = n & 0xffffff;
    }
    if(carry) {
      limbs.push(carry);
    }
  }
  // Only the most significant group can use fewer than three bytes.
  const top = limbs[limbs.length - 1];
  let size = zeros;
  if(top) {
    size += 3 * (limbs.length - 1) + 1;
    if(top >= 256) {
      size += top < 65536 ? 1 : 2;
    }
  }
  const output = new Uint8Array(size);
  for(const limb of limbs) {
    output[--size] = limb;
    if(size > zeros) {
      output[--size] = limb >>> 8;
    }
    if(size > zeros) {
      output[--size] = limb >>> 16;
    }
  }
  return output;
}
