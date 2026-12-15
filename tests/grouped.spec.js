import {decode, encode} from '../lib/index.js';
import {expect} from 'chai';

describe('Base58 group boundaries', () => {
  it('preserves leading zeros and carries across groups', async () => {
    const vectors = [
      [[], ''],
      [[0, 0, 0, 0], '1111'],
      [[0, 0, 1, 0], '115R'],
      [[255, 255], 'LUv'],
      [[1, 0, 0], 'LUw'],
      // 58^4 - 1, 58^4 and 58^4 + 1
      [[172, 173, 15], 'zzzz'],
      [[172, 173, 16], '21111'],
      [[172, 173, 17], '21112'],
      // 256^3 - 1, 256^3 and 256^3 + 1
      [[255, 255, 255], '2UzHL'],
      [[1, 0, 0, 0], '2UzHM'],
      [[1, 0, 0, 1], '2UzHN'],
      // Four significant bytes, leading zeros and the next group.
      [[255, 255, 255, 255], '7YXq9G'],
      [[0, 0, 255, 255, 255, 255], '117YXq9G'],
      [[255, 255, 255, 255, 255], 'VtB5VXc'],
      [[116, 121, 2, 126, 161, 0], '211111111'],
      [[255, 255, 255, 255, 255, 255], '3CUsUpv9t']
    ];
    for(const [bytes, text] of vectors) {
      const data = new Uint8Array(bytes);
      expect(encode(data)).to.equal(text);
      expect(decode(text)).to.deep.equal(data);
    }
  });

  it('round trips partial groups and wrapped lines', async () => {
    for(let size = 1; size <= 128; ++size) {
      const data = Uint8Array.from({length: size}, (_, i) => (i * 73) % 256);
      const text = encode(data);
      const wrapped = encode(data, 7);
      expect(wrapped).to.equal(text.match(/.{1,7}/g).join('\r\n'));
      expect(decode(wrapped)).to.deep.equal(data);
    }
  });

  it('keeps whitespace and invalid character behavior', async () => {
    expect(decode(' \t\n')).to.deep.equal(new Uint8Array(1));
    expect(decode('1 1\t5R')).to.deep.equal(new Uint8Array([0, 0, 1, 0]));
    for(const text of ['0', '111O', 'abcdI', 'lz', 'z\u0080', 'ab\u2603']) {
      expect(decode(text)).to.equal(undefined);
    }
  });
});
