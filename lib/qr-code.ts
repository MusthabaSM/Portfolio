// Pure ISO/IEC 18004 QR Code Byte-Mode encoder (Versions 1-3, ECC Level M)

interface VersionSpec {
  version: number;
  size: number;
  dataCodewords: number;
  ecCodewords: number;
  alignmentCoords: number[];
}

const VERSIONS_ECC_M: readonly VersionSpec[] = [
  {
    version: 1,
    size: 21,
    dataCodewords: 16,
    ecCodewords: 10,
    alignmentCoords: [],
  },
  {
    version: 2,
    size: 25,
    dataCodewords: 28,
    ecCodewords: 16,
    alignmentCoords: [6, 18],
  },
  {
    version: 3,
    size: 29,
    dataCodewords: 44,
    ecCodewords: 26,
    alignmentCoords: [6, 22],
  },
];

// GF(256) tables with primitive polynomial 0x11D
const GF_EXP = new Uint8Array(256);
const GF_LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  GF_EXP[255] = GF_EXP[0];
}

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[(GF_LOG[a] + GF_LOG[b]) % 255];
}

function computeReedSolomonEc(data: Uint8Array, ecCount: number): Uint8Array {
  let gen = [1];
  for (let i = 0; i < ecCount; i++) {
    const next = new Array<number>(gen.length + 1).fill(0);
    for (let j = 0; j < gen.length; j++) {
      next[j] ^= gen[j];
      next[j + 1] ^= gfMul(gen[j], GF_EXP[i]);
    }
    gen = next;
  }

  const rem = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecCount - 1] = 0;
    for (let j = 0; j < ecCount; j++) {
      rem[j] ^= gfMul(gen[j + 1], factor);
    }
  }
  return rem;
}

function encodeFormatBits(maskId: number): number {
  // ECC Level M format bits = 0b00
  const data = (0 << 3) | maskId;
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) {
      rem ^= 0x537 << (i - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function isMaskBitInverted(maskId: number, r: number, c: number): boolean {
  switch (maskId) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default:
      return false;
  }
}

function evaluatePenalty(modules: boolean[][], size: number): number {
  let penalty = 0;

  // Rule 1: 5+ same-color consecutive modules horizontally & vertically
  for (let r = 0; r < size; r++) {
    let runH = 1;
    let runV = 1;
    for (let c = 1; c < size; c++) {
      if (modules[r][c] === modules[r][c - 1]) {
        runH += 1;
        if (runH === 5) penalty += 3;
        else if (runH > 5) penalty += 1;
      } else {
        runH = 1;
      }

      if (modules[c][r] === modules[c - 1][r]) {
        runV += 1;
        if (runV === 5) penalty += 3;
        else if (runV > 5) penalty += 1;
      } else {
        runV = 1;
      }
    }
  }

  // Rule 2: 2x2 blocks of same color
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const color = modules[r][c];
      if (
        modules[r][c + 1] === color &&
        modules[r + 1][c] === color &&
        modules[r + 1][c + 1] === color
      ) {
        penalty += 3;
      }
    }
  }

  // Rule 3: Finder-like 1:1:3:1:1 patterns
  const matchPattern = (arr: boolean[], start: number): boolean => {
    const a =
      arr[start] &&
      !arr[start + 1] &&
      arr[start + 2] &&
      arr[start + 3] &&
      arr[start + 4] &&
      !arr[start + 5] &&
      arr[start + 6];
    if (!a) return false;
    const whiteBefore =
      start >= 4 &&
      !arr[start - 1] &&
      !arr[start - 2] &&
      !arr[start - 3] &&
      !arr[start - 4];
    const whiteAfter =
      start + 10 < arr.length &&
      !arr[start + 7] &&
      !arr[start + 8] &&
      !arr[start + 9] &&
      !arr[start + 10];
    return whiteBefore || whiteAfter;
  };

  for (let r = 0; r < size; r++) {
    const row = modules[r];
    const col = modules.map((m) => m[r]);
    for (let c = 0; c <= size - 7; c++) {
      if (matchPattern(row, c)) penalty += 40;
      if (matchPattern(col, c)) penalty += 40;
    }
  }

  // Rule 4: Dark/light balance deviation from 50%
  let darkCount = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) darkCount += 1;
    }
  }
  const total = size * size;
  const k = Math.floor(Math.abs(darkCount * 20 - total * 10) / total);
  penalty += k * 10;

  return penalty;
}

export function generateQrMatrix(text: string): {
  size: number;
  modules: boolean[][];
} {
  const bytes = new TextEncoder().encode(text);
  const spec = VERSIONS_ECC_M.find((v) => v.dataCodewords >= bytes.length + 2);
  if (!spec) {
    throw new Error(`QR payload exceeds supported Version 3-M capacity: ${bytes.length} bytes`);
  }

  const { size, dataCodewords, ecCodewords, alignmentCoords } = spec;

  // Build bit stream: Byte Mode (0100) + 8-bit length + UTF-8 bytes + terminator + padding
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) {
    pushBits(b, 8);
  }
  const maxDataBits = dataCodewords * 8;
  const terminatorLen = Math.min(4, maxDataBits - bits.length);
  pushBits(0, terminatorLen);
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const dataBytes = new Uint8Array(dataCodewords);
  for (let i = 0; i < bits.length / 8; i++) {
    let val = 0;
    for (let b = 0; b < 8; b++) {
      val = (val << 1) | bits[i * 8 + b];
    }
    dataBytes[i] = val;
  }

  const padBytes = [0xec, 0x11];
  for (let i = bits.length / 8, p = 0; i < dataCodewords; i++, p++) {
    dataBytes[i] = padBytes[p % 2];
  }

  const ecBytes = computeReedSolomonEc(dataBytes, ecCodewords);
  const allCodewords = new Uint8Array(dataCodewords + ecCodewords);
  allCodewords.set(dataBytes, 0);
  allCodewords.set(ecBytes, dataCodewords);

  // Place function patterns cleanly
  const isFunction = Array.from({ length: size }, () =>
    new Array<boolean>(size).fill(false)
  );
  const baseModules = Array.from({ length: size }, () =>
    new Array<boolean>(size).fill(false)
  );

  const setFn = (r: number, c: number, dark: boolean) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    isFunction[r][c] = true;
    baseModules[r][c] = dark;
  };

  const drawFinder = (topR: number, leftC: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = topR + dr;
        const c = leftC + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
        setFn(r, c, dist !== 2 && dist !== 4);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Alignment patterns
  for (let i = 0; i < alignmentCoords.length; i++) {
    for (let j = 0; j < alignmentCoords.length; j++) {
      if (
        (i === 0 && j === 0) ||
        (i === 0 && j === alignmentCoords.length - 1) ||
        (i === alignmentCoords.length - 1 && j === 0)
      ) {
        continue;
      }
      const cr = alignmentCoords[i];
      const cc = alignmentCoords[j];
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          setFn(cr + dr, cc + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
        }
      }
    }
  }

  // Timing patterns & fixed dark module
  for (let i = 8; i < size - 8; i++) {
    setFn(6, i, i % 2 === 0);
    setFn(i, 6, i % 2 === 0);
  }
  setFn(size - 8, 8, true);

  // Reserve format info cells before placing data
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      isFunction[8][i] = true;
      isFunction[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i++) {
    isFunction[8][size - 1 - i] = true;
    if (i < 7) {
      isFunction[size - 1 - i][8] = true;
    }
  }

  // Place data + EC bits in standard upward/downward zigzag
  let bitIdx = 0;
  const totalPayloadBits = allCodewords.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upward = ((right + 1) & 2) === 0;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        if (!isFunction[r][c] && bitIdx < totalPayloadBits) {
          const byteVal = allCodewords[bitIdx >> 3];
          const bit = ((byteVal >> (7 - (bitIdx & 7))) & 1) === 1;
          baseModules[r][c] = bit;
          bitIdx += 1;
        }
      }
    }
  }

  // Choose lowest-penalty mask among all 8 ISO masks
  let bestMask = 0;
  let bestScore = Infinity;
  let bestMatrix: boolean[][] = baseModules;

  for (let maskId = 0; maskId < 8; maskId++) {
    const trial = baseModules.map((row, r) =>
      row.map((val, c) =>
        isFunction[r][c]
          ? val
          : isMaskBitInverted(maskId, r, c)
          ? !val
          : val
      )
    );

    const fmtBits = encodeFormatBits(maskId);
    for (let i = 0; i <= 5; i++) {
      trial[i][8] = ((fmtBits >> i) & 1) === 1;
    }
    trial[7][8] = ((fmtBits >> 6) & 1) === 1;
    trial[8][8] = ((fmtBits >> 7) & 1) === 1;
    trial[8][7] = ((fmtBits >> 8) & 1) === 1;
    for (let i = 9; i < 15; i++) {
      trial[8][14 - i] = ((fmtBits >> i) & 1) === 1;
    }
    for (let i = 0; i < 8; i++) {
      trial[8][size - 1 - i] = ((fmtBits >> i) & 1) === 1;
    }
    for (let i = 8; i < 15; i++) {
      trial[size - 15 + i][8] = ((fmtBits >> i) & 1) === 1;
    }

    const score = evaluatePenalty(trial, size);
    if (score < bestScore) {
      bestScore = score;
      bestMask = maskId;
      bestMatrix = trial;
    }
  }

  void bestMask;
  return { size, modules: bestMatrix };
}
