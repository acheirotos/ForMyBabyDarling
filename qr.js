/* ============================================================================
   qr.js — a tiny, dependency-free QR Code encoder (byte mode, ECC level L).
   Versions 1–9, which is 20×20 up to 53×53 modules: plenty for any URL, small
   enough to keep the source readable.

   FMDQR.svg(text, opts)  → an <svg> string (crisp at any size, no canvas needed)
   FMDQR.rects(text)      → [{x, y, w}] module runs, if you want to draw it yourself

   No network, no library, no build step. Just enough QR to be honest about it.
   ========================================================================== */
(function (global) {
  "use strict";

  /* ── tables (ECC level L) ───────────────────────────────────────────────── */
  const EC_LEN  = { 1: 7,  2: 10, 3: 15, 4: 20, 5: 26, 6: 18, 7: 20, 8: 24, 9: 30 };
  const BLOCKS  = { 1: 1,  2: 1,  3: 1,  4: 1,  5: 1,  6: 2,  7: 2,  8: 2,  9: 2 };
  const DATA_CW = { 1: 19, 2: 34, 3: 55, 4: 80, 5: 108, 6: 136, 7: 156, 8: 194, 9: 232 };
  const REMAIN  = { 1: 0,  2: 7,  3: 7,  4: 7,  5: 7,  6: 7,  7: 0,  8: 0,  9: 0 };
  const ALIGN   = {
    1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30],
    6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46]
  };

  /* ── GF(256) ────────────────────────────────────────────────────────────── */
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  (function () {
    let x = 1;
    for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();
  const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

  function genPoly(deg) {
    let p = [1];
    for (let i = 0; i < deg; i++) {
      const np = p.concat([0]);                       // p · x
      for (let j = 0; j < p.length; j++) np[j + 1] ^= mul(p[j], EXP[i]);
      p = np;
    }
    return p;                                          // length deg+1, p[0] === 1
  }

  function rsRemainder(data, ecLen) {
    const g = genPoly(ecLen);
    const res = new Uint8Array(ecLen);
    for (let k = 0; k < data.length; k++) {
      const factor = data[k] ^ res[0];
      res.copyWithin(0, 1);
      res[ecLen - 1] = 0;
      if (factor) for (let i = 0; i < ecLen; i++) res[i] ^= mul(g[i + 1], factor);
    }
    return Array.from(res);
  }

  /* ── BCH for the format / version blocks ────────────────────────────────── */
  const bitLen = n => { let i = 0; while (n) { i++; n >>>= 1; } return i; };
  function bchFormat(data) {                            // data: 5 bits
    let d = data << 10;
    while (bitLen(d) >= 11) d ^= 0x537 << (bitLen(d) - 11);
    return ((data << 10) | d) ^ 0x5412;
  }
  function bchVersion(ver) {                            // ver: 6 bits
    let d = ver << 12;
    while (bitLen(d) >= 13) d ^= 0x1f25 << (bitLen(d) - 13);
    return (ver << 12) | d;
  }

  /* ── bit stream ─────────────────────────────────────────────────────────── */
  function buildCodewords(bytes) {
    const len = bytes.length;
    let version = 0;
    for (let v = 1; v <= 9; v++) {
      const capacityBits = DATA_CW[v] * 8;
      if (4 + 8 + len * 8 <= capacityBits) { version = v; break; }
    }
    if (!version) throw new Error("qr: text too long (" + len + " bytes)");

    const bits = [];
    const push = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    push(0b0100, 4);                       // byte mode
    push(len, 8);                          // count (8 bits for versions 1–9)
    for (const b of bytes) push(b, 8);

    const capacity = DATA_CW[version] * 8;
    for (let i = 0; i < 4 && bits.length < capacity; i++) bits.push(0);   // terminator
    while (bits.length % 8) bits.push(0);
    const dataCw = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
      dataCw.push(byte);
    }
    for (let pad = 0xec; dataCw.length < DATA_CW[version]; pad ^= 0xec ^ 0x11) dataCw.push(pad);

    /* split into blocks, add ECC, interleave */
    const nb = BLOCKS[version], ecLen = EC_LEN[version], per = DATA_CW[version] / nb;
    const dataBlocks = [], ecBlocks = [];
    for (let b = 0; b < nb; b++) {
      const chunk = dataCw.slice(b * per, (b + 1) * per);
      dataBlocks.push(chunk);
      ecBlocks.push(rsRemainder(chunk, ecLen));
    }
    const out = [];
    for (let i = 0; i < per; i++) for (const blk of dataBlocks) out.push(blk[i]);
    for (let i = 0; i < ecLen; i++) for (const blk of ecBlocks) out.push(blk[i]);
    for (let i = 0; i < REMAIN[version]; i++) out.push(0);

    return { version, codewords: out };
  }

  /* ── the module grid ────────────────────────────────────────────────────── */
  function newGrid(size) {
    return {
      size,
      m: Array.from({ length: size }, () => new Array(size).fill(null)),
      fn: Array.from({ length: size }, () => new Array(size).fill(false))
    };
  }
  function set(g, x, y, dark) { g.m[y][x] = dark ? 1 : 0; g.fn[y][x] = true; }

  function placeFinder(g, cx, cy) {
    for (let dy = -1; dy <= 7; dy++) {
      for (let dx = -1; dx <= 7; dx++) {
        const x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= g.size || y >= g.size) continue;
        const ring = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
        set(g, x, y, ring !== 2 && ring <= 3);          // 7×7 with a light separator ring
      }
    }
  }
  function placeAlignment(g, cx, cy) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const ring = Math.max(Math.abs(dx), Math.abs(dy));
        set(g, cx + dx, cy + dy, ring !== 1);
      }
    }
  }
  function placeTiming(g) {
    for (let i = 8; i < g.size - 8; i++) {
      set(g, i, 6, i % 2 === 0);
      set(g, 6, i, i % 2 === 0);
    }
  }
  function reserveFormat(g) {
    for (let i = 0; i < 9; i++) {
      if (!g.fn[8][i]) { g.m[8][i] = 0; g.fn[8][i] = true; }
      if (!g.fn[i][8]) { g.m[i][8] = 0; g.fn[i][8] = true; }
    }
    for (let i = 0; i < 8; i++) {
      if (!g.fn[8][g.size - 1 - i]) { g.m[8][g.size - 1 - i] = 0; g.fn[8][g.size - 1 - i] = true; }
      if (!g.fn[g.size - 1 - i][8]) { g.m[g.size - 1 - i][8] = 0; g.fn[g.size - 1 - i][8] = true; }
    }
    set(g, 8, g.size - 8, true);                        // the dark module
  }
  function placeVersion(g, version) {
    if (version < 7) return;
    const bits = bchVersion(version);
    for (let i = 0; i < 18; i++) {
      const bit = (bits >>> i) & 1;
      const a = Math.floor(i / 3), b = i % 3;
      set(g, g.size - 11 + b, a, bit);
      set(g, a, g.size - 11 + b, bit);
    }
  }
  function placeData(g, codewords) {
    let bitIdx = 0;
    const total = codewords.length * 8;
    const nextBit = () => {
      if (bitIdx >= total) return 0;                    // remainder bits stay light
      const byte = codewords[bitIdx >> 3];
      const bit = (byte >>> (7 - (bitIdx & 7))) & 1;
      bitIdx++;
      return bit;
    };
    let up = true;
    for (let right = g.size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;                       // skip the timing column
      for (let vert = 0; vert < g.size; vert++) {
        const y = up ? g.size - 1 - vert : vert;
        for (let k = 0; k < 2; k++) {
          const x = right - k;
          if (g.fn[y][x]) continue;
          g.m[y][x] = nextBit();
        }
      }
      up = !up;
    }
  }

  /* ── masks + penalty ────────────────────────────────────────────────────── */
  const MASKS = [
    (x, y) => (x + y) % 2 === 0,
    (x, y) => y % 2 === 0,
    (x, y) => x % 3 === 0,
    (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
    (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
    (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0
  ];
  function penalty(g) {
    const n = g.size;
    let score = 0;
    // rule 1 — runs of five or more
    for (let y = 0; y < n; y++) {
      let run = 1;
      for (let x = 1; x <= n; x++) {
        if (x < n && g.m[y][x] === g.m[y][x - 1]) run++;
        else { if (run >= 5) score += 3 + (run - 5); run = 1; }
      }
    }
    for (let x = 0; x < n; x++) {
      let run = 1;
      for (let y = 1; y <= n; y++) {
        if (y < n && g.m[y][x] === g.m[y - 1][x]) run++;
        else { if (run >= 5) score += 3 + (run - 5); run = 1; }
      }
    }
    // rule 2 — 2×2 blocks
    for (let y = 0; y < n - 1; y++) {
      for (let x = 0; x < n - 1; x++) {
        const v = g.m[y][x];
        if (v === g.m[y][x + 1] && v === g.m[y + 1][x] && v === g.m[y + 1][x + 1]) score += 3;
      }
    }
    // rule 3 — finder-like patterns
    const pat = [1, 0, 1, 1, 1, 0, 1];
    const scan = getter => {
      for (let a = 0; a < n; a++) {
        for (let b = 0; b + 7 <= n; b++) {
          let hit = true;
          for (let k = 0; k < 7; k++) if (getter(a, b + k) !== pat[k]) { hit = false; break; }
          if (!hit) continue;
          const before = [1, 2, 3, 4].every(d => b - d < 0 || getter(a, b - d) === 0);
          const after = [3, 4, 5, 6].every(d => b + d >= n || getter(a, b + d) === 0);
          if (before || after) score += 40;
        }
      }
    };
    scan((a, b) => g.m[a][b]);
    scan((a, b) => g.m[b][a]);
    // rule 4 — dark/light balance
    let dark = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) dark += g.m[y][x] ? 1 : 0;
    const pct = (dark * 100) / (n * n);
    score += Math.floor(Math.abs(pct - 50) / 5) * 10;
    return score;
  }
  function applyFormat(g, mask) {
    const bits = bchFormat((0b01 << 3) | mask);         // 0b01 = ECC level L
    const bit = i => (bits >>> i) & 1;
    for (let i = 0; i < 6; i++) set(g, 8, i, bit(i));
    set(g, 8, 7, bit(6));
    set(g, 8, 8, bit(7));
    set(g, 7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(g, 14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(g, g.size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(g, 8, g.size - 15 + i, bit(i));
  }

  /* ── public: build the matrix ───────────────────────────────────────────── */
  function matrix(text) {
    const bytes = new TextEncoder().encode(String(text));
    const { version, codewords } = buildCodewords(bytes);
    const size = version * 4 + 17;

    let best = null;
    for (let mask = 0; mask < 8; mask++) {
      const g = newGrid(size);
      placeFinder(g, 0, 0); placeFinder(g, size - 7, 0); placeFinder(g, 0, size - 7);
      placeAlignment: {
        const pts = ALIGN[version];
        for (const cy of pts) for (const cx of pts) {
          const nearFinder = (cx === 6 && cy === 6) ||
                             (cx === 6 && cy === size - 7) ||
                             (cx === size - 7 && cy === 6);
          if (nearFinder) continue;
          placeAlignment(g, cx, cy);
        }
      }
      placeTiming(g);
      placeVersion(g, version);
      reserveFormat(g);
      placeData(g, codewords);
      // mask
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (!g.fn[y][x] && MASKS[mask](x, y)) g.m[y][x] ^= 1;
        }
      }
      applyFormat(g, mask);
      const score = penalty(g);
      if (!best || score < best.score) best = { score, g, mask };
    }
    return { size, modules: best.g.m, version, mask: best.mask };
  }

  /* ── public: draw ───────────────────────────────────────────────────────── */
  function rects(text) {
    const { size, modules } = matrix(text);
    const out = [];
    for (let y = 0; y < size; y++) {
      let run = 0;
      for (let x = 0; x <= size; x++) {
        const dark = x < size && modules[y][x] === 1;
        if (dark) run++;
        else if (run) { out.push({ x: x - run, y, w: run }); run = 0; }
      }
    }
    return out;
  }

  function svg(text, opts = {}) {
    const margin = opts.margin == null ? 3 : opts.margin;
    const dark = opts.dark || "#2A0C1B";
    const light = opts.light || "#FFF7F2";
    const { size, modules } = matrix(text);
    const total = size + margin * 2;
    const runs = rects(text);
    const body = runs.map(r => `<rect x="${r.x + margin}" y="${r.y + margin}" width="${r.w}" height="1"/>`).join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges" role="img" aria-label="QR code">` +
           `<rect width="${total}" height="${total}" rx="1.4" fill="${light}"/>` +
           `<g fill="${dark}">${body}</g></svg>`;
  }

  global.FMDQR = { svg, rects, matrix, version: t => matrix(t).version };
})(typeof window !== "undefined" ? window : globalThis);
