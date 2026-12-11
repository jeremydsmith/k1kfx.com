#!/usr/bin/env node
// One-time generator for the park setup page's icons (bookmark, home screen, installed app):
//   node tools/park-setup/make-icon.js
// A white pine tree with a "+" badge on the K1KFX accent colour. No packages needed.
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib");

const ACCENT = [0xff, 0x4a, 0x1c], WHITE = [0xff, 0xff, 0xff];
// Shapes in a 100x100 box, kept inside the maskable safe zone (the middle 80%). Painted in order.
const tri = (a, b, c) => ({ kind: "poly", pts: [a, b, c] });
const SHAPES = [
  { colour: WHITE, shape: tri([42, 16], [22, 44], [62, 44]) },
  { colour: WHITE, shape: tri([42, 29], [16, 62], [68, 62]) },
  { colour: WHITE, shape: { kind: "poly", pts: [[37, 61], [47, 61], [47, 76], [37, 76]] } },
  { colour: ACCENT, shape: { kind: "circle", c: [70, 70], r: 19 } }, // gap around the badge
  { colour: WHITE, shape: { kind: "circle", c: [70, 70], r: 15 } },
  { colour: ACCENT, shape: { kind: "poly", pts: [[67.5, 61], [72.5, 61], [72.5, 79], [67.5, 79]] } },
  { colour: ACCENT, shape: { kind: "poly", pts: [[61, 67.5], [79, 67.5], [79, 72.5], [61, 72.5]] } }
];

function inside(s, x, y) {
  if (s.kind === "circle") return Math.hypot(x - s.c[0], y - s.c[1]) <= s.r;
  let hit = false;
  for (let i = 0, j = s.pts.length - 1; i < s.pts.length; j = i++) {
    const [xi, yi] = s.pts[i], [xj, yj] = s.pts[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
function colourAt(x, y) {
  let c = ACCENT;
  for (const s of SHAPES) if (inside(s.shape, x, y)) c = s.colour;
  return c;
}

function png(size, rounded) {
  const N = 4, rows = []; // 4x4 samples per pixel for smooth edges
  for (let py = 0; py < size; py++) {
    const row = Buffer.alloc(1 + size * 4);
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < N; sy++) for (let sx = 0; sx < N; sx++) {
        const x = (px + (sx + 0.5) / N) / size * 100, y = (py + (sy + 0.5) / N) / size * 100;
        // Rounded corners for the favicon only; app icons are square (the system shapes them).
        if (rounded) { const k = 18, cx = Math.min(Math.max(x, k), 100 - k), cy = Math.min(Math.max(y, k), 100 - k); if (Math.hypot(x - cx, y - cy) > k) continue; }
        const c = colourAt(x, y); r += c[0]; g += c[1]; b += c[2]; a++;
      }
      const o = 1 + px * 4, n = N * N;
      if (a) { row[o] = Math.round(r / a); row[o + 1] = Math.round(g / a); row[o + 2] = Math.round(b / a); }
      row[o + 3] = Math.round(255 * a / n);
    }
    rows.push(row);
  }
  const chunk = (type, body) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(body.length);
    const td = Buffer.concat([Buffer.from(type), body]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(Buffer.concat(rows), { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}
function crc32(buf) {
  let c = ~0;
  for (const b of buf) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); }
  return ~c >>> 0;
}

const hex = c => "#" + c.map(v => v.toString(16).padStart(2, "0")).join("");
const svgShape = ({ colour, shape }) => shape.kind === "circle"
  ? `<circle cx="${shape.c[0]}" cy="${shape.c[1]}" r="${shape.r}" fill="${hex(colour)}"/>`
  : `<path d="M${shape.pts.map(p => p.join(" ")).join(" L")}Z" fill="${hex(colour)}"/>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="18" fill="${hex(ACCENT)}"/>${SHAPES.map(svgShape).join("")}</svg>\n`;

const out = (f, data) => { fs.writeFileSync(path.join(__dirname, f), data); console.log("wrote", f); };
out("icon.svg", svg);
out("icon-32.png", png(32, true));
out("icon-180.png", png(180, false));
out("icon-192.png", png(192, false));
out("icon-512.png", png(512, false));
