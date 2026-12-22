// Pure TypeScript ISO/IEC 18004 QR Code encoder (Model 2, Byte mode, Versions 1..15).
// No external dependencies (per DEC-028).

export type QrErrorCorrectionLevel = 'L' | 'M';

export interface QrMatrix {
  version: number;
  size: number;
  mask: number;
  ecLevel: QrErrorCorrectionLevel;
  modules: boolean[][];
}

// Alignment pattern center coordinates for Versions 1..15 (ISO/IEC 18004 Annex E).
const ALIGNMENT_CENTERS: readonly (readonly number[])[] = [
  [], // unused 0
  [], // V1
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
  [6, 30, 54],
  [6, 32, 58],
  [6, 34, 62],
  [6, 26, 46, 66],
  [6, 26, 48, 70],
];

// Total data + ECC codewords for Versions 1..15.
const TOTAL_CODEWORDS: readonly number[] = [
  0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346, 404, 466, 532, 581, 655,
];

// [ecCodewordsPerBlock, numBlocks] per ISO/IEC 18004 Table 9 for Versions 1..15.
const ECC_TABLE: Record<QrErrorCorrectionLevel, readonly (readonly [number, number])[]> = {
  L: [
    [0, 0],
    [7, 1],
    [10, 1],
    [15, 1],
    [20, 1],
    [26, 1],
    [18, 2],
    [20, 2],
    [24, 2],
    [30, 2],
    [18, 4],
    [20, 4],
    [24, 4],
    [26, 4],
    [30, 4],
    [22, 6],
  ],
  M: [
    [0, 0],
    [10, 1],
    [16, 1],
    [26, 1],
    [18, 2],
    [24, 2],
    [16, 4],
    [18, 4],
    [22, 4],
    [22, 5],
    [26, 5],
    [30, 5],
    [22, 8],
    [22, 9],
    [24, 9],
    [24, 10],
  ],
};

const EC_FORMAT_BITS: Record<QrErrorCorrectionLevel, number> = {
  L: 0b01,
  M: 0b00,
};

export const MAX_QR_VERSION = 15;

// GF(256) arithmetic with primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11D).
function gfMultiply(a: number, b: number): number {
  let result = 0;
  let x = a;
  let y = b;
  for (let i = 0; i < 8; i++) {
    if ((y & 1) !== 0) {
      result ^= x;
    }
    const carry = (x & 0x80) !== 0;
    x = (x << 1) & 0xff;
    if (carry) {
      x ^= 0x1d;
    }
    y >>>= 1;
  }
  return result;
}

function reedSolomonGenerator(degree: number): Uint8Array {
  const poly = new Uint8Array(degree);
  poly[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      poly[j] = gfMultiply(poly[j]!, root);
      if (j + 1 < degree) {
        poly[j] = poly[j]! ^ poly[j + 1]!;
      }
    }
    root = gfMultiply(root, 0x02);
  }
  return poly;
}

export function computeReedSolomonRemainder(data: Uint8Array, ecLen: number): Uint8Array {
  const generator = reedSolomonGenerator(ecLen);
  const rem = new Uint8Array(ecLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i]! ^ rem[0]!;
    rem.copyWithin(0, 1);
    rem[ecLen - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecLen; j++) {
        rem[j] = rem[j]! ^ gfMultiply(generator[j]!, factor);
      }
    }
  }
  return rem;
}

function getDataCapacityCodewords(version: number, ecLevel: QrErrorCorrectionLevel): number {
  const [ecPerBlock, numBlocks] = ECC_TABLE[ecLevel][version]!;
  return TOTAL_CODEWORDS[version]! - ecPerBlock * numBlocks;
}

function selectVersion(byteLength: number, ecLevel: QrErrorCorrectionLevel): number {
  for (let v = 1; v <= MAX_QR_VERSION; v++) {
    const countBits = v <= 9 ? 8 : 16;
    const neededBits = 4 + countBits + byteLength * 8;
    const capacityBits = getDataCapacityCodewords(v, ecLevel) * 8;
    if (neededBits <= capacityBits) {
      return v;
    }
  }
  throw new Error('Dữ liệu mã QR vượt quá dung lượng hỗ trợ.');
}

function encodeDataCodewords(
  bytes: Uint8Array,
  version: number,
  ecLevel: QrErrorCorrectionLevel,
): Uint8Array {
  const dataCapacity = getDataCapacityCodewords(version, ecLevel);
  const totalDataBits = dataCapacity * 8;
  const bits: number[] = [];

  const pushBits = (val: number, count: number) => {
    for (let i = count - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1);
    }
  };

  // Byte mode indicator (0100)
  pushBits(0b0100, 4);
  // Character count indicator
  pushBits(bytes.length, version <= 9 ? 8 : 16);
  // Payload bytes
  for (let i = 0; i < bytes.length; i++) {
    pushBits(bytes[i]!, 8);
  }
  // Terminator (up to 4 zero bits)
  const terminatorLen = Math.min(4, totalDataBits - bits.length);
  pushBits(0, terminatorLen);
  // Pad to byte boundary
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const codewords = new Uint8Array(dataCapacity);
  const writtenBytes = bits.length / 8;
  for (let i = 0; i < writtenBytes; i++) {
    let b = 0;
    for (let j = 0; j < 8; j++) {
      b = (b << 1) | bits[i * 8 + j]!;
    }
    codewords[i] = b;
  }

  // Alternating pad bytes 0xEC, 0x11
  let padToggle = true;
  for (let i = writtenBytes; i < dataCapacity; i++) {
    codewords[i] = padToggle ? 0xec : 0x11;
    padToggle = !padToggle;
  }
  return codewords;
}

function addEccAndInterleave(
  data: Uint8Array,
  version: number,
  ecLevel: QrErrorCorrectionLevel,
): Uint8Array {
  const [ecPerBlock, numBlocks] = ECC_TABLE[ecLevel][version]!;
  const totalCodewords = TOTAL_CODEWORDS[version]!;
  const numShortBlocks = numBlocks - (totalCodewords % numBlocks);
  const shortBlockDataLen = Math.floor(data.length / numBlocks);

  const dataBlocks: Uint8Array[] = [];
  const eccBlocks: Uint8Array[] = [];
  let offset = 0;
  for (let b = 0; b < numBlocks; b++) {
    const blockLen = shortBlockDataLen + (b < numShortBlocks ? 0 : 1);
    const block = data.slice(offset, offset + blockLen);
    offset += blockLen;
    dataBlocks.push(block);
    eccBlocks.push(computeReedSolomonRemainder(block, ecPerBlock));
  }

  const result = new Uint8Array(totalCodewords);
  let pos = 0;
  const maxDataLen = shortBlockDataLen + (numShortBlocks < numBlocks ? 1 : 0);
  for (let i = 0; i < maxDataLen; i++) {
    for (let b = 0; b < numBlocks; b++) {
      const block = dataBlocks[b]!;
      if (i < block.length) {
        result[pos++] = block[i]!;
      }
    }
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (let b = 0; b < numBlocks; b++) {
      result[pos++] = eccBlocks[b]![i]!;
    }
  }
  return result;
}

function makeGrid(size: number): boolean[][] {
  return Array.from({ length: size }, () => Array<boolean>(size).fill(false));
}

function setFunctionModule(
  modules: boolean[][],
  isFunction: boolean[][],
  row: number,
  col: number,
  dark: boolean,
): void {
  modules[row]![col] = dark;
  isFunction[row]![col] = true;
}

function drawFinderPattern(
  modules: boolean[][],
  isFunction: boolean[][],
  top: number,
  left: number,
): void {
  const size = modules.length;
  for (let dr = -1; dr <= 7; dr++) {
    for (let dc = -1; dc <= 7; dc++) {
      const r = top + dr;
      const c = left + dc;
      if (r < 0 || r >= size || c < 0 || c >= size) continue;
      const inside = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
      const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
      const dark = inside && (dist === 0 || dist === 1 || dist === 3);
      setFunctionModule(modules, isFunction, r, c, dark);
    }
  }
}

function drawAlignmentPattern(
  modules: boolean[][],
  isFunction: boolean[][],
  centerRow: number,
  centerCol: number,
): void {
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const dist = Math.max(Math.abs(dr), Math.abs(dc));
      setFunctionModule(modules, isFunction, centerRow + dr, centerCol + dc, dist !== 1);
    }
  }
}

function computeFormatBits(ecLevel: QrErrorCorrectionLevel, mask: number): number {
  const data = (EC_FORMAT_BITS[ecLevel] << 3) | mask;
  let rem = data << 10;
  for (let i = 4; i >= 0; i--) {
    if (((rem >>> (i + 10)) & 1) !== 0) {
      rem ^= 0x537 << i;
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function drawFormatBits(
  modules: boolean[][],
  isFunction: boolean[][],
  ecLevel: QrErrorCorrectionLevel,
  mask: number,
): void {
  const size = modules.length;
  const bits = computeFormatBits(ecLevel, mask);
  const bit = (index: number) => ((bits >>> index) & 1) !== 0;

  // Around top-left finder
  for (let i = 0; i <= 5; i++) {
    setFunctionModule(modules, isFunction, 8, i, bit(14 - i));
  }
  setFunctionModule(modules, isFunction, 8, 7, bit(8));
  setFunctionModule(modules, isFunction, 8, 8, bit(7));
  setFunctionModule(modules, isFunction, 7, 8, bit(6));
  for (let i = 0; i <= 5; i++) {
    setFunctionModule(modules, isFunction, 5 - i, 8, bit(5 - i));
  }

  // Bottom-left and top-right
  for (let i = 0; i < 7; i++) {
    setFunctionModule(modules, isFunction, size - 1 - i, 8, bit(14 - i));
  }
  for (let i = 0; i < 8; i++) {
    setFunctionModule(modules, isFunction, 8, size - 8 + i, bit(7 - i));
  }

  // Fixed dark module at (4*version + 9, 8) = (size - 8, 8)
  setFunctionModule(modules, isFunction, size - 8, 8, true);
}

function drawVersionBits(modules: boolean[][], isFunction: boolean[][], version: number): void {
  if (version < 7) return;
  const size = modules.length;
  let rem = version << 12;
  for (let i = 5; i >= 0; i--) {
    if (((rem >>> (i + 12)) & 1) !== 0) {
      rem ^= 0x1f25 << i;
    }
  }
  const bits = (version << 12) | rem;
  for (let i = 0; i < 18; i++) {
    const dark = ((bits >>> i) & 1) !== 0;
    const a = size - 11 + (i % 3);
    const b = Math.floor(i / 3);
    setFunctionModule(modules, isFunction, a, b, dark);
    setFunctionModule(modules, isFunction, b, a, dark);
  }
}

function drawFunctionPatterns(
  modules: boolean[][],
  isFunction: boolean[][],
  version: number,
  ecLevel: QrErrorCorrectionLevel,
): void {
  const size = modules.length;

  // Timing patterns
  for (let i = 0; i < size; i++) {
    setFunctionModule(modules, isFunction, 6, i, i % 2 === 0);
    setFunctionModule(modules, isFunction, i, 6, i % 2 === 0);
  }

  // Finder patterns + separators
  drawFinderPattern(modules, isFunction, 0, 0);
  drawFinderPattern(modules, isFunction, 0, size - 7);
  drawFinderPattern(modules, isFunction, size - 7, 0);

  // Alignment patterns
  const centers = ALIGNMENT_CENTERS[version]!;
  for (let i = 0; i < centers.length; i++) {
    for (let j = 0; j < centers.length; j++) {
      const isTopLeft = i === 0 && j === 0;
      const isTopRight = i === 0 && j === centers.length - 1;
      const isBottomLeft = i === centers.length - 1 && j === 0;
      if (isTopLeft || isTopRight || isBottomLeft) continue;
      drawAlignmentPattern(modules, isFunction, centers[i]!, centers[j]!);
    }
  }

  // Reserve format & version info areas (dummy mask 0 first)
  drawFormatBits(modules, isFunction, ecLevel, 0);
  drawVersionBits(modules, isFunction, version);
}

function drawCodewords(
  modules: boolean[][],
  isFunction: boolean[][],
  codewords: Uint8Array,
): void {
  const size = modules.length;
  let bitIndex = 0;
  const totalBits = codewords.length * 8;

  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upward = ((right + 1) & 2) === 0;
    for (let vert = 0; vert < size; vert++) {
      const r = upward ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        if (isFunction[r]![c]) continue;
        let dark = false;
        if (bitIndex < totalBits) {
          dark = ((codewords[bitIndex >>> 3]! >>> (7 - (bitIndex & 7))) & 1) !== 0;
        }
        modules[r]![c] = dark;
        bitIndex++;
      }
    }
  }
}

export function isMaskBitSet(mask: number, row: number, col: number): boolean {
  switch (mask) {
    case 0:
      return (row + col) % 2 === 0;
    case 1:
      return row % 2 === 0;
    case 2:
      return col % 3 === 0;
    case 3:
      return (row + col) % 3 === 0;
    case 4:
      return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0;
    case 5:
      return ((row * col) % 2) + ((row * col) % 3) === 0;
    case 6:
      return (((row * col) % 2) + ((row * col) % 3)) % 2 === 0;
    case 7:
      return (((row + col) % 2) + ((row * col) % 3)) % 2 === 0;
    default:
      return false;
  }
}

function applyMask(modules: boolean[][], isFunction: boolean[][], mask: number): void {
  const size = modules.length;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!isFunction[r]![c] && isMaskBitSet(mask, r, c)) {
        modules[r]![c] = !modules[r]![c];
      }
    }
  }
}

function finderLikePenalty(line: boolean[]): number {
  // Check for 1:1:3:1:1 dark:light:dark:light:dark preceded or followed by 4 lights (11 modules).
  let penalty = 0;
  for (let i = 0; i <= line.length - 11; i++) {
    const p1 =
      line[i] &&
      !line[i + 1] &&
      line[i + 2] &&
      line[i + 3] &&
      line[i + 4] &&
      !line[i + 5] &&
      line[i + 6] &&
      !line[i + 7] &&
      !line[i + 8] &&
      !line[i + 9] &&
      !line[i + 10];
    const p2 =
      !line[i] &&
      !line[i + 1] &&
      !line[i + 2] &&
      !line[i + 3] &&
      line[i + 4] &&
      !line[i + 5] &&
      line[i + 6] &&
      line[i + 7] &&
      line[i + 8] &&
      !line[i + 9] &&
      line[i + 10];
    if (p1 || p2) {
      penalty += 40;
    }
  }
  return penalty;
}

function evaluatePenalty(modules: boolean[][]): number {
  const size = modules.length;
  let penalty = 0;

  // Rule 1 & Rule 3 on rows
  for (let r = 0; r < size; r++) {
    const row = modules[r]!;
    let runColor = row[0]!;
    let runLen = 1;
    for (let c = 1; c < size; c++) {
      if (row[c] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = row[c]!;
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
    penalty += finderLikePenalty(row);
  }

  // Rule 1 & Rule 3 on columns
  const colBuf = Array.from<boolean>({ length: size }).fill(false);
  for (let c = 0; c < size; c++) {
    for (let r = 0; r < size; r++) {
      colBuf[r] = modules[r]![c]!;
    }
    let runColor = colBuf[0]!;
    let runLen = 1;
    for (let r = 1; r < size; r++) {
      if (colBuf[r] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = colBuf[r]!;
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
    penalty += finderLikePenalty(colBuf);
  }

  // Rule 2: 2x2 blocks of same color
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const color = modules[r]![c]!;
      if (
        modules[r]![c + 1] === color &&
        modules[r + 1]![c] === color &&
        modules[r + 1]![c + 1] === color
      ) {
        penalty += 3;
      }
    }
  }

  // Rule 4: balance of dark modules
  let darkCount = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r]![c]) darkCount++;
    }
  }
  const total = size * size;
  const k = Math.ceil(Math.abs(darkCount * 20 - total * 10) / total) - 1;
  penalty += Math.max(0, k) * 10;

  return penalty;
}

export function encodeQrCode(
  text: string,
  ecLevel: QrErrorCorrectionLevel = 'M',
): QrMatrix {
  const bytes = new TextEncoder().encode(text);
  const version = selectVersion(bytes.length, ecLevel);
  const size = 4 * version + 17;

  const dataCodewords = encodeDataCodewords(bytes, version, ecLevel);
  const allCodewords = addEccAndInterleave(dataCodewords, version, ecLevel);

  const modules = makeGrid(size);
  const isFunction = makeGrid(size);
  drawFunctionPatterns(modules, isFunction, version, ecLevel);
  drawCodewords(modules, isFunction, allCodewords);

  let bestMask = 0;
  let bestPenalty = Number.POSITIVE_INFINITY;
  for (let mask = 0; mask < 8; mask++) {
    applyMask(modules, isFunction, mask);
    drawFormatBits(modules, isFunction, ecLevel, mask);
    const penalty = evaluatePenalty(modules);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestMask = mask;
    }
    applyMask(modules, isFunction, mask);
  }

  applyMask(modules, isFunction, bestMask);
  drawFormatBits(modules, isFunction, ecLevel, bestMask);

  return {
    version,
    size,
    mask: bestMask,
    ecLevel,
    modules,
  };
}

export function qrMatrixToSvgPath(matrix: QrMatrix, quietZone = 4): {
  viewBoxSize: number;
  pathData: string;
} {
  const viewBoxSize = matrix.size + quietZone * 2;
  const parts: string[] = [];
  for (let r = 0; r < matrix.size; r++) {
    const row = matrix.modules[r]!;
    let c = 0;
    while (c < matrix.size) {
      if (!row[c]) {
        c++;
        continue;
      }
      const start = c;
      while (c < matrix.size && row[c]) {
        c++;
      }
      const runLen = c - start;
      parts.push(`M${start + quietZone},${r + quietZone}h${runLen}v1h-${runLen}z`);
    }
  }
  return { viewBoxSize, pathData: parts.join('') };
}
