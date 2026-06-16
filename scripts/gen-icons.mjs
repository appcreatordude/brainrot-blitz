// Generiert Platzhalter-Icons + Store-Screenshots (PNG) ohne externe Abhängigkeiten.
//   node scripts/gen-icons.mjs
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ICONS_OUT = join(ROOT, "public", "icons");
const SHOTS_OUT = join(ROOT, "public", "screenshots");
mkdirSync(ICONS_OUT, { recursive: true });
mkdirSync(SHOTS_OUT, { recursive: true });

// --- minimaler PNG-Encoder (Truecolor + Alpha) ---
const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const body = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}
function encodePng(w, h, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // color type RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

function lerp(a, b, t) { return a + (b - a) * t; }
function px(buf, w, x, y, r, g, b, a) {
  const i = (y * w + x) * 4;
  const ia = a / 255, na = 1 - ia;
  buf[i]     = Math.round(r * ia + buf[i]     * na);
  buf[i + 1] = Math.round(g * ia + buf[i + 1] * na);
  buf[i + 2] = Math.round(b * ia + buf[i + 2] * na);
  buf[i + 3] = 255;
}

function makeIcon(size, emblem = 0.40) {
  const buf = Buffer.alloc(size * size * 4);
  const cx = 0.5, cy = 0.48;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = x / size, ny = y / size;
      const i = (y * size + x) * 4;
      buf[i]     = Math.round(lerp(26, 10, ny));
      buf[i + 1] = 10;
      buf[i + 2] = Math.round(lerp(46, 16, ny));
      buf[i + 3] = 255;

      const d = Math.hypot(nx - cx, ny - cy);
      if (d < emblem + 0.06) {
        const glow = Math.max(0, 1 - Math.abs(d - emblem) / 0.06);
        px(buf, size, x, y, 255, 45, 149, Math.round(70 * glow));
      }
      if (d < emblem) px(buf, size, x, y, 255, 45, 149, 255);
    }
  }
  const stamp = (ex, ey, er, R, G, B) => {
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const nx = x / size, ny = y / size;
        if (Math.hypot(nx - ex, ny - ey) < er) px(buf, size, x, y, R, G, B, 255);
      }
  };
  stamp(cx - 0.135, cy - 0.04, 0.075, 95, 234, 255);
  stamp(cx + 0.135, cy - 0.04, 0.075, 95, 234, 255);
  stamp(cx, cy + 0.14, 0.045, 10, 10, 16);
  return encodePng(size, size, buf);
}

// Screenshot-Platzhalter: 720x1280 Portrait, neon-Schädel auf dunklem BG + Grid.
// Wird durch echte App-Screenshots ersetzt sobald die App läuft.
function makeScreenshot(w, h) {
  const buf = Buffer.alloc(w * h * 4);
  const cx = w * 0.5, cy = h * 0.40;
  const skullR = w * 0.30;
  const eyeR   = skullR * 0.27;
  const eyeOX  = skullR * 0.48;
  const eyeOY  = skullR * 0.14;
  const nosR   = eyeR   * 0.60;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const ny = y / h;

      // Hintergrund: dunkles Lila → Schwarz
      buf[i]   = Math.round(lerp(18, 6, ny));
      buf[i+1] = 6;
      buf[i+2] = Math.round(lerp(38, 10, ny));
      buf[i+3] = 255;

      // Neon-Grid (subtle)
      if (x % 80 < 2 || y % 80 < 2) {
        buf[i]   = Math.min(255, buf[i]   + 12);
        buf[i+1] = Math.min(255, buf[i+1] + 30);
        buf[i+2] = Math.min(255, buf[i+2] + 40);
      }

      const dx = x - cx, dy = y - cy;
      const d  = Math.hypot(dx, dy);

      // Äußerer Glow-Ring
      const glowR = skullR * 1.22;
      const gdist = Math.abs(d - glowR);
      if (gdist < 18) {
        const g = ((1 - gdist / 18) * 100) | 0;
        buf[i]   = Math.min(255, buf[i]   + g);
        buf[i+2] = Math.min(255, buf[i+2] + (g * 0.6) | 0);
      }

      // Schädel-Fill (neon-pink)
      if (d < skullR) { buf[i] = 255; buf[i+1] = 45; buf[i+2] = 149; }
      // Linkes Auge (cyan)
      if (Math.hypot(x-(cx-eyeOX), y-(cy-eyeOY)) < eyeR) { buf[i] = 95; buf[i+1] = 234; buf[i+2] = 255; }
      // Rechtes Auge (cyan)
      if (Math.hypot(x-(cx+eyeOX), y-(cy-eyeOY)) < eyeR) { buf[i] = 95; buf[i+1] = 234; buf[i+2] = 255; }
      // Mund/Nase (dunkel)
      if (Math.hypot(x-cx, y-(cy+skullR*0.35)) < nosR) { buf[i] = 10; buf[i+1] = 10; buf[i+2] = 16; }
    }
  }
  return encodePng(w, h, buf);
}

writeFileSync(join(ICONS_OUT, "icon-192.png"),          makeIcon(192, 0.42));
writeFileSync(join(ICONS_OUT, "icon-512.png"),          makeIcon(512, 0.42));
writeFileSync(join(ICONS_OUT, "icon-192-maskable.png"), makeIcon(192, 0.34));
writeFileSync(join(ICONS_OUT, "icon-512-maskable.png"), makeIcon(512, 0.34));
writeFileSync(join(SHOTS_OUT, "screenshot-1.png"),      makeScreenshot(720, 1280));
writeFileSync(join(SHOTS_OUT, "screenshot-2.png"),      makeScreenshot(720, 1280));
console.log("✓ Icons generiert in public/icons/");
console.log("✓ Screenshots generiert in public/screenshots/");
