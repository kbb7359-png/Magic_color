import { writeFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';
import { contains, flatten } from './geometry.mjs';

const crcTable = Uint32Array.from({ length: 256 }, (_, i) => {
  let c = i;
  for (let b = 0; b < 8; b++) c = c & 1 ? 0xedb88320 ^ c >>> 1 : c >>> 1;
  return c >>> 0;
});

function chunk(type, data) {
  const buffer = Buffer.alloc(data.length + 12);
  buffer.writeUInt32BE(data.length);
  buffer.write(type, 4);
  data.copy(buffer, 8);
  let crc = 0xffffffff;
  for (const value of buffer.subarray(4, buffer.length - 4)) crc = crcTable[(crc ^ value) & 255] ^ crc >>> 8;
  buffer.writeUInt32BE((crc ^ 0xffffffff) >>> 0, buffer.length - 4);
  return buffer;
}

const shapes = [
  ['ef9cbb', 'M256 97C246 193 216 234 119 256C216 278 246 319 256 415C274 319 303 275 395 256C303 235 276 193 256 97Z'],
  ['fbe3bf', 'M256 97C276 193 303 235 395 256C323 256 280 269 256 303C270 243 268 191 256 97Z'],
  ['bdaaf5', 'M256 415C246 319 216 278 119 256C184 253 231 233 256 195C236 256 243 333 256 415Z'],
  ['fbe3bf', 'M356 128Q394 120 400 85Q408 122 443 128Q409 135 400 170Q393 135 356 128Z'],
  ['fbe3bf', 'M81 373Q111 369 117 343Q124 370 153 373Q124 379 117 408Q111 381 81 373Z'],
].map(([color, d]) => [Buffer.from(color, 'hex'), flatten(d)]).reverse();

export async function icons() {
  for (const [file, size, scale] of [['app-192', 192, 1], ['app-512', 512, 1], ['apple-180', 180, 1], ['mask-512', 512, .85]]) {
    const header = Buffer.alloc(13);
    header.writeUInt32BE(size, 0);
    header.writeUInt32BE(size, 4);
    header[8] = 8;
    header[9] = 2;
    const pitch = size * 3 + 1;
    const image = Buffer.alloc(size * pitch);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const colors = [0, 0, 0];
      for (const [sx, sy] of [[.25, .25], [.75, .25], [.25, .75], [.75, .75]]) {
        const px = ((x + sx) / size * 512 - 256) / scale + 256;
        const py = ((y + sy) / size * 512 - 256) / scale + 256;
        const value = (x + y) / (size * 2);
        const rgb = shapes.find(([, points]) => contains(points, px, py))?.[0] ?? [81 - value * 47, 54 - value * 32, 111 - value * 58];
        colors.forEach((channel, i) => { colors[i] = channel + rgb[i]; });
      }
      colors.forEach((channel, i) => { image[y * pitch + 1 + x * 3 + i] = Math.round(channel / 4); });
    }
    const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    await writeFile(`public/icons/${file}.png`, Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', deflateSync(image)), chunk('IEND', Buffer.alloc(0))]));
  }
}
