import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve(process.cwd(), 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return ~c >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, makeChunk('IHDR', ihdr), makeChunk('IDAT', idat), makeChunk('IEND', Buffer.alloc(0))]);
}

function hexDist(dx, dy) {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  return Math.max(ax * 0.8660254 + ay * 0.5, ay);
}

function blend(dst, r, g, b, a) {
  const al = Math.max(0, Math.min(1, a));
  dst[0] = dst[0] * (1 - al) + r * al;
  dst[1] = dst[1] * (1 - al) + g * al;
  dst[2] = dst[2] * (1 - al) + b * al;
}

function renderIcon(size, maskable = false) {
  const buf = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const scale = maskable ? 0.72 : 0.88;
  const outerR = size * 0.44 * scale;
  const strokeW = Math.max(2, size * 0.032 * scale);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const ny = y / size;
      // Dark obsidian gradient
      const col = [
        9 + nx * 8 + (1 - ny) * 4,
        13 + ny * 9,
        22 + nx * 16 + (1 - ny) * 6,
      ];

      // Subtle cyan radial glow
      const distC = Math.hypot(x - cx, y - cy) / (size * 0.5);
      if (distC < 1) {
        const glow = Math.pow(1 - distC, 2.2) * 0.24;
        blend(col, 10, 200, 185, glow);
      }

      const dx = x - cx;
      const dy = y - cy;
      // Rotate 90deg for vertical hex
      const hd = hexDist(dy, dx);

      // Rounded hex fill
      if (hd < outerR) {
        blend(col, 15, 23, 42, 0.78);
      }
      // Gold hex ring
      if (Math.abs(hd - outerR) < strokeW * 0.55) {
        const t = (nx + ny) * 0.5;
        blend(col, 240 - t * 90, 206 - t * 88, 126 - t * 70, 0.96);
      }

      // Inner cyan diamond
      const diamond = Math.abs(dx) * 1.45 + Math.abs(dy) * 0.92;
      const dR = outerR * 0.68;
      if (diamond < dR) {
        blend(col, 10, 200, 185, 0.16);
      }
      if (Math.abs(diamond - dR) < strokeW * 0.5) {
        blend(col, 10, 224, 208, 0.98);
      }

      // Center gold shard
      const shard = Math.abs(dx) * 2.1 + Math.abs(dy) * 0.95;
      if (shard < outerR * 0.44) {
        const t = (dx + dy) / size + 0.5;
        blend(col, 238 - t * 48, 198 - t * 50, 100 - t * 35, 1);
      }

      const idx = (y * size + x) * 4;
      buf[idx] = Math.round(Math.max(0, Math.min(255, col[0])));
      buf[idx + 1] = Math.round(Math.max(0, Math.min(255, col[1])));
      buf[idx + 2] = Math.round(Math.max(0, Math.min(255, col[2])));
      buf[idx + 3] = 255;
    }
  }
  return encodePNG(size, size, buf);
}

fs.writeFileSync(path.join(outDir, 'icon-192.png'), renderIcon(192, false));
fs.writeFileSync(path.join(outDir, 'icon-512.png'), renderIcon(512, false));
fs.writeFileSync(path.join(outDir, 'icon-maskable-512.png'), renderIcon(512, true));
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), renderIcon(180, false));
console.log('PWA icons generated in public/icons/');
