// Remove a flat chroma-key background from a PNG and write a trimmed RGBA PNG.
// Zero dependencies: uses Node's built-in zlib for PNG decode/encode.
// Usage: node scripts/chroma-key.mjs in.png out.png [--pad 12] [--key green|white|auto]
import { readFileSync, writeFileSync } from 'node:fs';
import zlib from 'node:zlib';

const args = process.argv.slice(2);
const input = args[0];
const output = args[1];
const opt = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};
const pad = Number(opt('pad', '12')) || 0;
const keyMode = opt('key', 'auto');
if (!input || !output) {
  console.error('usage: node scripts/chroma-key.mjs in.png out.png [--pad 12] [--key green|white|auto]');
  process.exit(1);
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) c = CRC_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function decodePng(buffer) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (!buffer.subarray(0, 8).equals(sig)) throw new Error('not a PNG');
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idat = [];
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + length;
  }
  if (bitDepth !== 8 || interlace !== 0 || (colorType !== 2 && colorType !== 6)) {
    throw new Error(`unsupported PNG format: bitDepth=${bitDepth} colorType=${colorType} interlace=${interlace}`);
  }
  const channels = colorType === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const pixels = Buffer.alloc(width * height * 4);
  const prev = Buffer.alloc(stride);
  const cur = Buffer.alloc(stride);
  let pos = 0;
  for (let y = 0; y < height; y += 1) {
    const filter = raw[pos];
    pos += 1;
    raw.copy(cur, 0, pos, pos + stride);
    pos += stride;
    for (let x = 0; x < stride; x += 1) {
      const a = x >= channels ? cur[x - channels] : 0;
      const b = prev[x];
      const c = x >= channels ? prev[x - channels] : 0;
      let value = cur[x];
      if (filter === 1) value += a;
      else if (filter === 2) value += b;
      else if (filter === 3) value += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        value += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      cur[x] = value & 0xff;
    }
    for (let x = 0; x < width; x += 1) {
      const src = x * channels;
      const dst = (y * width + x) * 4;
      pixels[dst] = cur[src];
      pixels[dst + 1] = cur[src + 1];
      pixels[dst + 2] = cur[src + 2];
      pixels[dst + 3] = channels === 4 ? cur[src + 3] : 255;
    }
    cur.copy(prev);
  }
  return { width, height, pixels };
}

function encodePng(width, height, pixels) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const chunks = [];
  const chunk = (type, data) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const typeBuf = Buffer.from(type, 'ascii');
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
    return Buffer.concat([length, typeBuf, data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  chunks.push(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  chunks.push(chunk('IHDR', ihdr));
  chunks.push(chunk('IDAT', zlib.deflateSync(raw, { level: 9 })));
  chunks.push(chunk('IEND', Buffer.alloc(0)));
  return Buffer.concat(chunks);
}

const png = decodePng(readFileSync(input));
const { width, height, pixels } = png;

// Estimate the key colour from the border pixels.
function median(values) {
  values.sort((a, b) => a - b);
  return values[Math.floor(values.length / 2)];
}
const borderR = [];
const borderG = [];
const borderB = [];
for (let x = 0; x < width; x += Math.max(1, Math.floor(width / 64))) {
  for (const y of [0, 1, height - 2, height - 1]) {
    const i = (y * width + x) * 4;
    borderR.push(pixels[i]);
    borderG.push(pixels[i + 1]);
    borderB.push(pixels[i + 2]);
  }
}
for (let y = 0; y < height; y += Math.max(1, Math.floor(height / 64))) {
  for (const x of [0, 1, width - 2, width - 1]) {
    const i = (y * width + x) * 4;
    borderR.push(pixels[i]);
    borderG.push(pixels[i + 1]);
    borderB.push(pixels[i + 2]);
  }
}
const bg = { r: median(borderR), g: median(borderG), b: median(borderB) };
const mode = keyMode === 'auto' ? (bg.g > bg.r + 40 && bg.g > bg.b + 40 ? 'green' : 'white') : keyMode;
console.log(`key=${mode} bg=rgb(${bg.r},${bg.g},${bg.b}) size=${width}x${height}`);

for (let i = 0; i < pixels.length; i += 4) {
  const r = pixels[i];
  const g = pixels[i + 1];
  const b = pixels[i + 2];
  let alpha = 255;
  if (mode === 'green') {
    const greenness = g - Math.max(r, b);
    if (greenness > 90 && g > 130) alpha = 0;
    else if (greenness > 28) alpha = Math.round(255 * (1 - (greenness - 28) / 62));
    if (alpha > 0 && greenness > 6) {
      // Despill: pull the green channel down towards the stronger of red/blue.
      const cap = Math.max(r, b) + 6;
      if (g > cap) pixels[i + 1] = Math.round(cap + (g - cap) * (1 - alpha / 255));
    }
  } else {
    const brightness = (r + g + b) / 3;
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    if (brightness > 232 && chroma < 26) alpha = 0;
    else if (brightness > 205 && chroma < 40) alpha = Math.round(255 * (1 - (brightness - 205) / 27));
  }
  if (alpha < 8) alpha = 0;
  pixels[i + 3] = Math.min(pixels[i + 3], alpha);
}

// Trim to the opaque bounding box.
let minX = width;
let minY = height;
let maxX = -1;
let maxY = -1;
for (let y = 0; y < height; y += 1) {
  for (let x = 0; x < width; x += 1) {
    if (pixels[(y * width + x) * 4 + 3] > 24) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
}
if (maxX < 0) throw new Error('nothing left after chroma key');
minX = Math.max(0, minX - pad);
minY = Math.max(0, minY - pad);
maxX = Math.min(width - 1, maxX + pad);
maxY = Math.min(height - 1, maxY + pad);
const outW = maxX - minX + 1;
const outH = maxY - minY + 1;
const out = Buffer.alloc(outW * outH * 4);
for (let y = 0; y < outH; y += 1) {
  pixels.copy(out, y * outW * 4, ((minY + y) * width + minX) * 4, ((minY + y) * width + maxX + 1) * 4);
}
writeFileSync(output, encodePng(outW, outH, out));
console.log(`wrote ${output} ${outW}x${outH}`);
