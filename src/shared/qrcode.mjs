// src/shared/qrcode.mjs — Zero-dependency ISO/IEC 18004 Standard QR Code Encoder (Byte Mode, Level L, Versions 1–10)

const QR_VERSIONS_L = [
  null,
  { total: 26, ec: 7, groups: [[1, 19]], align: [] },
  { total: 44, ec: 10, groups: [[1, 34]], align: [6, 18] },
  { total: 70, ec: 15, groups: [[1, 55]], align: [6, 22] },
  { total: 100, ec: 20, groups: [[1, 80]], align: [6, 26] },
  { total: 134, ec: 26, groups: [[1, 108]], align: [6, 30] },
  { total: 172, ec: 18, groups: [[2, 68]], align: [6, 34] },
  { total: 196, ec: 20, groups: [[2, 78]], align: [6, 22, 38] },
  { total: 242, ec: 24, groups: [[2, 97]], align: [6, 24, 42] },
  { total: 292, ec: 30, groups: [[2, 116]], align: [6, 26, 46] },
  { total: 346, ec: 18, groups: [[2, 68], [2, 69]], align: [6, 28, 50] }
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11D;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEc(dataBytes, ecLen) {
  const gen = rsGeneratorPoly(ecLen);
  const rem = new Uint8Array(ecLen);
  for (let i = 0; i < dataBytes.length; i++) {
    const factor = dataBytes[i] ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecLen - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecLen; j++) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return rem;
}

function utf8Bytes(str) {
  if (typeof TextEncoder !== 'undefined') {
    return Array.from(new TextEncoder().encode(str));
  }
  const out = [];
  const encoded = unescape(encodeURIComponent(str));
  for (let i = 0; i < encoded.length; i++) out.push(encoded.charCodeAt(i));
  return out;
}

export function encodeQrMatrix(text) {
  const bytes = utf8Bytes(String(text || ''));
  let ver = 1;
  while (ver <= 10) {
    const spec = QR_VERSIONS_L[ver];
    const dataCap = spec.groups.reduce((s, [cnt, len]) => s + cnt * len, 0);
    const headerBits = 4 + (ver <= 9 ? 8 : 16);
    if (Math.ceil((headerBits + bytes.length * 8) / 8) <= dataCap) break;
    ver++;
  }
  if (ver > 10) throw new Error('QR text exceeds Version 10 capacity');

  const spec = QR_VERSIONS_L[ver];
  const dataCap = spec.groups.reduce((s, [cnt, len]) => s + cnt * len, 0);
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };

  // Mode 0100 (Byte), Character Count, Payload
  pushBits(0b0100, 4);
  pushBits(bytes.length, ver <= 9 ? 8 : 16);
  for (const b of bytes) pushBits(b, 8);

  const maxBits = dataCap * 8;
  const termLen = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < termLen; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataWords = new Uint8Array(dataCap);
  for (let i = 0; i < bits.length / 8; i++) {
    let w = 0;
    for (let j = 0; j < 8; j++) w = (w << 1) | bits[i * 8 + j];
    dataWords[i] = w;
  }
  let padIdx = 0;
  for (let i = bits.length / 8; i < dataCap; i++) {
    dataWords[i] = (padIdx++ % 2 === 0) ? 0xEC : 0x11;
  }

  // Split into blocks & compute Reed-Solomon EC
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (const [cnt, len] of spec.groups) {
    for (let b = 0; b < cnt; b++) {
      const blk = dataWords.slice(offset, offset + len);
      offset += len;
      dataBlocks.push(blk);
      ecBlocks.push(rsComputeEc(blk, spec.ec));
    }
  }

  const finalBytes = [];
  const maxDataLen = Math.max(...dataBlocks.map(b => b.length));
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) if (i < blk.length) finalBytes.push(blk[i]);
  }
  for (let i = 0; i < spec.ec; i++) {
    for (const ecBlk of ecBlocks) finalBytes.push(ecBlk[i]);
  }

  // Matrix construction
  const size = 17 + 4 * ver;
  const mat = Array.from({ length: size }, () => new Uint8Array(size));
  const reserved = Array.from({ length: size }, () => new Uint8Array(size));

  const setMod = (r, c, dark) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    mat[r][c] = dark ? 1 : 0;
    reserved[r][c] = 1;
  };

  const placeFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr, c = c0 + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setMod(r, c, inOuter && (onBorder || inCore));
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Alignment patterns
  const ac = spec.align;
  for (let i = 0; i < ac.length; i++) {
    for (let j = 0; j < ac.length; j++) {
      const r0 = ac[i], c0 = ac[j];
      if ((r0 <= 8 && c0 <= 8) || (r0 <= 8 && c0 >= size - 8) || (r0 >= size - 8 && c0 <= 8)) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setMod(r0 + dr, c0 + dc, dark);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    if (!reserved[6][i]) setMod(6, i, i % 2 === 0);
    if (!reserved[i][6]) setMod(i, 6, i % 2 === 0);
  }

  // Dark module & reserve format areas
  setMod(4 * ver + 9, 8, true);
  for (let i = 0; i < 9; i++) {
    if (!reserved[8][i]) reserved[8][i] = 1;
    if (!reserved[i][8]) reserved[i][8] = 1;
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][size - 1 - i] = 1;
    reserved[size - 1 - i][8] = 1;
  }

  // Version info for ver >= 7
  if (ver >= 7) {
    let rem = ver << 12;
    for (let i = 17; i >= 12; i--) {
      if ((rem >>> i) & 1) rem ^= (0x1F25 << (i - 12));
    }
    const vInfo = (ver << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const dark = ((vInfo >>> i) & 1) === 1;
      const r = Math.floor(i / 3), c = size - 11 + (i % 3);
      setMod(r, c, dark);
      setMod(c, r, dark);
    }
  }

  // Place data & EC bits
  const allBits = [];
  for (const b of finalBytes) {
    for (let i = 7; i >= 0; i--) allBits.push((b >>> i) & 1);
  }

  let bitIdx = 0;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < size; v++) {
      const r = upward ? (size - 1 - v) : v;
      for (let dc = 0; dc < 2; dc++) {
        const c = right - dc;
        if (!reserved[r][c]) {
          const rawBit = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
          // Mask 0: (r + c) % 2 === 0
          const masked = ((r + c) % 2 === 0) ? (rawBit ^ 1) : rawBit;
          mat[r][c] = masked;
        }
      }
    }
    upward = !upward;
  }

  // Format Info for Level L (01) + Mask 0 (000) -> 0x77C4
  const fmt = 0x77C4;
  const tlCoords = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
  ];
  for (let i = 0; i < 15; i++) {
    const bit = (fmt >>> (14 - i)) & 1;
    const [r, c] = tlCoords[i];
    mat[r][c] = bit;
  }
  for (let i = 0; i < 7; i++) {
    mat[size - 1 - i][8] = (fmt >>> (14 - i)) & 1;
  }
  for (let i = 0; i < 8; i++) {
    mat[8][size - 8 + i] = (fmt >>> (7 - i)) & 1;
  }

  return { size, modules: mat, version: ver };
}
