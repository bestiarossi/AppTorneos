import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const OUTPUT_DIR = path.resolve(process.cwd(), 'public', 'icons');

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([length, typeBuf, data, crcBuf]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function pointInPolygon(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i += 1) {
    const xi = pts[i][0];
    const yi = pts[i][1];
    const xj = pts[j][0];
    const yj = pts[j][1];
    const intersect =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function cubicBezier(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return (
    u * u * u * p0 +
    3 * u * u * t * p1 +
    3 * u * t * t * p2 +
    t * t * t * p3
  );
}

// Polígono denso del escudo oficial (coordenadas 512x512 de icon.svg)
const SHIELD_POLY = (() => {
  const pts = [
    [256, 56],
    [418, 118],
    [418, 250],
  ];
  const steps = 20;
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    pts.push([
      cubicBezier(418, 418, 348, 256, t),
      cubicBezier(250, 352, 430, 460, t),
    ]);
  }
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    pts.push([
      cubicBezier(256, 164, 94, 94, t),
      cubicBezier(460, 430, 352, 250, t),
    ]);
  }
  pts.push([94, 118]);
  return pts;
})();

const STAR_POLY = [
  [256, 90],
  [270, 119],
  [302, 123],
  [278, 144],
  [284, 175],
  [256, 159],
  [228, 175],
  [234, 144],
  [210, 123],
  [242, 119],
];

const BRACKET_SEGS = [
  // Izquierda: M140 184 H176 V270 H140
  [140, 184, 176, 184],
  [176, 184, 176, 270],
  [176, 270, 140, 270],
  // Derecha: M372 184 H336 V270 H372
  [372, 184, 336, 184],
  [336, 184, 336, 270],
  [336, 270, 372, 270],
];

function distToPolygonEdge(px, py, pts) {
  let minD = Infinity;
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const d = distToSegment(px, py, a[0], a[1], b[0], b[1]);
    if (d < minD) minD = d;
  }
  return minD;
}

function roundedRectSDF(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - (hw - r);
  const qy = Math.abs(py - cy) - (hh - r);
  return (
    Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
    Math.min(Math.max(qx, qy), 0) -
    r
  );
}

function blendOver(base, fg, alpha) {
  return [
    base[0] * (1 - alpha) + fg[0] * alpha,
    base[1] * (1 - alpha) + fg[1] * alpha,
    base[2] * (1 - alpha) + fg[2] * alpha,
  ];
}

const CREAM = [251, 245, 232]; // #FBF5E8
const GOLD = [217, 164, 65]; // #D9A441

function getBgColor(t) {
  if (t <= 0.55) {
    const k = t / 0.55;
    return [
      212 + (200 - 212) * k,
      111 + (96 - 111) * k,
      77 + (62 - 77) * k,
    ];
  }
  const k = (t - 0.55) / 0.45;
  return [
    200 + (169 - 200) * k,
    96 + (75 - 96) * k,
    62 + (45 - 62) * k,
  ];
}

function sampleIconColor(px512, py512, { maskable }) {
  const gradT = Math.max(0, Math.min(1, (px512 + py512) / 1024));
  let col = getBgColor(gradT);

  // Borde crema redondeado solo en íconos normales (no maskable)
  if (!maskable) {
    const borderD = Math.abs(roundedRectSDF(px512, py512, 256, 256, 242, 242, 102));
    if (borderD <= 7) {
      col = CREAM;
    }
  }

  // Transformación a zona segura para maskable
  const scale = maskable ? 0.74 : 1.0;
  const sx = (px512 - 256) / scale + 256;
  const sy = (py512 - 256) / scale + 256;

  // 1. Relleno translúcido del escudo
  if (pointInPolygon(sx, sy, SHIELD_POLY)) {
    const shieldGrad = Math.max(0, Math.min(1, (sy - 60) / 380));
    const fillAlpha = 0.22 + (0.08 - 0.22) * shieldGrad;
    col = blendOver(col, CREAM, fillAlpha);
  }

  // 2. Contorno del escudo (stroke-width 28)
  if (distToPolygonEdge(sx, sy, SHIELD_POLY) <= 14) {
    col = CREAM;
  }

  // 3. Llaves laterales (Brackets, stroke-width 22)
  for (const [x1, y1, x2, y2] of BRACKET_SEGS) {
    if (distToSegment(sx, sy, x1, y1, x2, y2) <= 11) {
      col = blendOver(col, CREAM, 0.85);
      break;
    }
  }

  // 4. Copa central (rect 188..324 x 152..218 + semicírculo radio 68 en (256,218))
  const inCupRect = sx >= 188 && sx <= 324 && sy >= 152 && sy <= 218;
  const inCupArc = sy >= 218 && Math.hypot(sx - 256, sy - 218) <= 68;
  if (inCupRect || inCupArc) {
    col = CREAM;
  }

  // 5. Pedestal y base de la copa (stroke-width 30)
  if (
    distToSegment(sx, sy, 256, 286, 256, 344) <= 15 ||
    distToSegment(sx, sy, 204, 346, 308, 346) <= 15
  ) {
    col = CREAM;
  }

  // 6. Estrella superior de campeón Ocre Dorado
  if (pointInPolygon(sx, sy, STAR_POLY)) {
    col = GOLD;
  }

  return col;
}

function renderIconPng(size, { maskable = false } = {}) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const samples = [0.25, 0.75];

  for (let y = 0; y < size; y += 1) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0;

    for (let x = 0; x < size; x += 1) {
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;

      for (const sy of samples) {
        for (const sx of samples) {
          const px512 = ((x + sx) / size) * 512;
          const py512 = ((y + sy) / size) * 512;
          const [r, g, b] = sampleIconColor(px512, py512, { maskable });
          rSum += r;
          gSum += g;
          bSum += b;
        }
      }

      const px = rowStart + 1 + x * 4;
      raw[px] = Math.round(rSum / 4);
      raw[px + 1] = Math.round(gSum / 4);
      raw[px + 2] = Math.round(bSum / 4);
      raw[px + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 9 });
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

fs.mkdirSync(OUTPUT_DIR, { recursive: true });

const targets = [
  { file: 'apple-touch-icon.png', size: 180, maskable: false },
  { file: 'icon-192.png', size: 192, maskable: false },
  { file: 'icon-512.png', size: 512, maskable: false },
  { file: 'icon-maskable-512.png', size: 512, maskable: true },
];

for (const target of targets) {
  const fullPath = path.join(OUTPUT_DIR, target.file);
  const pngBuffer = renderIconPng(target.size, { maskable: target.maskable });
  fs.writeFileSync(fullPath, pngBuffer);
}

console.log('Iconos PWA oficiales (Terracota) generados en public/icons/');