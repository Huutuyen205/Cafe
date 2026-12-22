import { describe, expect, it } from 'vitest';
import {
  encodeQrCode,
  isMaskBitSet,
  qrMatrixToSvgPath,
  type QrErrorCorrectionLevel,
  type QrMatrix,
} from '@/modules/store/qr-encoder';
import {
  buildVietQrPayload,
  crc16Ccitt,
  generateVietQr,
  isValidVietQrConfig,
  parseEmvTlv,
  verifyVietQrCrc,
} from '@/modules/store/vietqr';

// Independent QR Matrix Decoder for unit verification (reads format/version,
// unmasks, de-interleaves, verifies RS syndromes in GF(256), and decodes UTF-8 bytes).
const TOTAL_CW = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346, 404, 466, 532, 581, 655];
const ECC_M: [number, number][] = [
  [0, 0], [10, 1], [16, 1], [26, 1], [18, 2], [24, 2], [16, 4], [18, 4],
  [22, 4], [22, 5], [26, 5], [30, 5], [22, 8], [22, 9], [24, 9], [24, 10],
];
const ECC_L: [number, number][] = [
  [0, 0], [7, 1], [10, 1], [15, 1], [20, 1], [26, 1], [18, 2], [20, 2],
  [24, 2], [30, 2], [18, 4], [20, 4], [24, 4], [26, 4], [30, 4], [22, 6],
];
const ALIGN = [
  [], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42],
  [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70],
];

function gfMul(a: number, b: number): number {
  let r = 0;
  let x = a;
  let y = b;
  for (let i = 0; i < 8; i++) {
    if (y & 1) r ^= x;
    const hi = x & 0x80;
    x = (x << 1) & 0xff;
    if (hi) x ^= 0x1d;
    y >>>= 1;
  }
  return r;
}

function gfPow2(exp: number): number {
  let r = 1;
  for (let i = 0; i < exp; i++) r = gfMul(r, 2);
  return r;
}

function verifyRsSyndrome(codewordBlock: Uint8Array, ecLen: number): boolean {
  for (let i = 0; i < ecLen; i++) {
    const root = gfPow2(i);
    let acc = 0;
    for (let j = 0; j < codewordBlock.length; j++) {
      acc = gfMul(acc, root) ^ codewordBlock[j]!;
    }
    if (acc !== 0) return false;
  }
  return true;
}

function buildFunctionMask(version: number, size: number): boolean[][] {
  const fn = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const markRect = (r0: number, c0: number, r1: number, c1: number) => {
    for (let r = Math.max(0, r0); r <= Math.min(size - 1, r1); r++) {
      for (let c = Math.max(0, c0); c <= Math.min(size - 1, c1); c++) {
        fn[r]![c] = true;
      }
    }
  };
  // Finder + separator + format
  markRect(0, 0, 8, 8);
  markRect(0, size - 8, 8, size - 1);
  markRect(size - 8, 0, size - 1, 8);
  // Timing
  for (let i = 0; i < size; i++) {
    fn[6]![i] = true;
    fn[i]![6] = true;
  }
  // Alignment
  const centers = ALIGN[version]!;
  for (let i = 0; i < centers.length; i++) {
    for (let j = 0; j < centers.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === centers.length - 1) || (i === centers.length - 1 && j === 0)) {
        continue;
      }
      const cr = centers[i]!;
      const cc = centers[j]!;
      markRect(cr - 2, cc - 2, cr + 2, cc + 2);
    }
  }
  // Version info
  if (version >= 7) {
    markRect(0, size - 11, 5, size - 9);
    markRect(size - 11, 0, size - 9, 5);
  }
  return fn;
}

function decodeQrMatrix(qr: QrMatrix): { text: string; ecLevel: QrErrorCorrectionLevel; mask: number } {
  const { size, modules } = qr;
  const version = (size - 17) / 4;
  expect(Number.isInteger(version)).toBe(true);
  expect(version).toBe(qr.version);

  // Dark module
  expect(modules[size - 8]![8]).toBe(true);

  // Read copy 1 of format info (MSB bit 14 -> LSB bit 0)
  const copy1Coords: [number, number][] = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8],
    [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  ];
  const copy2Coords: [number, number][] = [
    [size - 1, 8], [size - 2, 8], [size - 3, 8], [size - 4, 8], [size - 5, 8], [size - 6, 8], [size - 7, 8],
    [8, size - 8], [8, size - 7], [8, size - 6], [8, size - 5], [8, size - 4], [8, size - 3], [8, size - 2], [8, size - 1],
  ];

  let fmt1 = 0;
  let fmt2 = 0;
  for (let i = 0; i < 15; i++) {
    const [r1, c1] = copy1Coords[i]!;
    const [r2, c2] = copy2Coords[i]!;
    fmt1 = (fmt1 << 1) | (modules[r1]![c1] ? 1 : 0);
    fmt2 = (fmt2 << 1) | (modules[r2]![c2] ? 1 : 0);
  }
  expect(fmt1).toBe(fmt2);

  const unmaskedFmt = fmt1 ^ 0x5412;
  // Verify BCH(15,5) remainder === 0
  let rem = unmaskedFmt;
  for (let i = 4; i >= 0; i--) {
    if ((rem >>> (i + 10)) & 1) rem ^= 0x537 << i;
  }
  expect(rem).toBe(0);

  const ecBits = (unmaskedFmt >>> 13) & 0b11;
  const mask = (unmaskedFmt >>> 10) & 0b111;
  const ecLevel: QrErrorCorrectionLevel = ecBits === 0b01 ? 'L' : 'M';
  expect(ecBits === 0b01 || ecBits === 0b00).toBe(true);

  if (version >= 7) {
    let ver1 = 0;
    let ver2 = 0;
    for (let i = 17; i >= 0; i--) {
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      ver1 = (ver1 << 1) | (modules[a]![b] ? 1 : 0);
      ver2 = (ver2 << 1) | (modules[b]![a] ? 1 : 0);
    }
    expect(ver1).toBe(ver2);
    expect(ver1 >>> 12).toBe(version);
    let vRem = ver1;
    for (let i = 5; i >= 0; i--) {
      if ((vRem >>> (i + 12)) & 1) vRem ^= 0x1f25 << i;
    }
    expect(vRem).toBe(0);
  }

  // Extract raw bits with unmasking
  const fnMask = buildFunctionMask(version, size);
  const rawBits: number[] = [];
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upward = ((right + 1) & 2) === 0;
    for (let vert = 0; vert < size; vert++) {
      const r = upward ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        if (fnMask[r]![c]) continue;
        const raw = modules[r]![c]!;
        const unmasked = isMaskBitSet(mask, r, c) ? !raw : raw;
        rawBits.push(unmasked ? 1 : 0);
      }
    }
  }

  const totalCw = TOTAL_CW[version]!;
  const allCodewords = new Uint8Array(totalCw);
  for (let i = 0; i < totalCw; i++) {
    let val = 0;
    for (let b = 0; b < 8; b++) {
      val = (val << 1) | rawBits[i * 8 + b]!;
    }
    allCodewords[i] = val;
  }

  // De-interleave blocks and verify RS syndrome for every block
  const [ecPerBlock, numBlocks] = (ecLevel === 'L' ? ECC_L : ECC_M)[version]!;
  const numShort = numBlocks - (totalCw % numBlocks);
  const totalData = totalCw - ecPerBlock * numBlocks;
  const shortLen = Math.floor(totalData / numBlocks);

  const dataBlocks: number[][] = Array.from({ length: numBlocks }, () => []);
  const eccBlocks: number[][] = Array.from({ length: numBlocks }, () => []);

  let pos = 0;
  const maxDataLen = shortLen + (numShort < numBlocks ? 1 : 0);
  for (let i = 0; i < maxDataLen; i++) {
    for (let b = 0; b < numBlocks; b++) {
      const targetLen = shortLen + (b < numShort ? 0 : 1);
      if (i < targetLen) {
        dataBlocks[b]!.push(allCodewords[pos++]!);
      }
    }
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (let b = 0; b < numBlocks; b++) {
      eccBlocks[b]!.push(allCodewords[pos++]!);
    }
  }

  const dataStream: number[] = [];
  for (let b = 0; b < numBlocks; b++) {
    const fullBlock = Uint8Array.from([...dataBlocks[b]!, ...eccBlocks[b]!]);
    expect(verifyRsSyndrome(fullBlock, ecPerBlock)).toBe(true);
    dataStream.push(...dataBlocks[b]!);
  }

  // Decode Byte mode stream
  const dataBits: number[] = [];
  for (const byte of dataStream) {
    for (let b = 7; b >= 0; b--) {
      dataBits.push((byte >>> b) & 1);
    }
  }
  const readBits = (offset: number, count: number) => {
    let v = 0;
    for (let i = 0; i < count; i++) v = (v << 1) | dataBits[offset + i]!;
    return v;
  };
  expect(readBits(0, 4)).toBe(0b0100);
  const countBits = version <= 9 ? 8 : 16;
  const len = readBits(4, countBits);
  const outBytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    outBytes[i] = readBits(4 + countBits + i * 8, 8);
  }
  return { text: new TextDecoder().decode(outBytes), ecLevel, mask };
}

describe('EMVCo VietQR payload & CRC16-CCITT', () => {
  it('tính đúng vector chuẩn CRC16-CCITT-FALSE', () => {
    expect(crc16Ccitt('123456789')).toBe('29B1');
  });

  it('tạo chuỗi VietQR EMVCo chuẩn NAPAS kèm số tiền và mã ORD', () => {
    const payload = buildVietQrPayload({
      bankBin: '970436',
      accountNo: '0123456789',
      accountName: 'QUAN CAFE THU',
      amount: 125000,
      orderCode: 'ORD-20261222-0042',
    });

    expect(verifyVietQrCrc(payload)).toBe(true);

    const top = parseEmvTlv(payload);
    const byTag = new Map(top.map((f) => [f.tag, f.value]));
    expect(byTag.get('00')).toBe('01');
    expect(byTag.get('01')).toBe('12');
    expect(byTag.get('53')).toBe('704');
    expect(byTag.get('54')).toBe('125000');
    expect(byTag.get('58')).toBe('VN');
    expect(byTag.get('63')).toMatch(/^[0-9A-F]{4}$/);

    const tag38 = new Map(parseEmvTlv(byTag.get('38')!).map((f) => [f.tag, f.value]));
    expect(tag38.get('00')).toBe('A000000727');
    expect(tag38.get('02')).toBe('QRIBFTTA');

    const bene = new Map(parseEmvTlv(tag38.get('01')!).map((f) => [f.tag, f.value]));
    expect(bene.get('00')).toBe('970436');
    expect(bene.get('01')).toBe('0123456789');

    const tag62 = new Map(parseEmvTlv(byTag.get('62')!).map((f) => [f.tag, f.value]));
    expect(tag62.get('08')).toBe('ORD-20261222-0042');
  });

  it('phát hiện sai CRC khi chuỗi bị chỉnh sửa', () => {
    const payload = buildVietQrPayload({
      bankBin: '000000',
      accountNo: '0000000000',
      amount: 50000,
      orderCode: 'ORD-20261222-0001',
    });
    const tampered = payload.replace('50000', '50001');
    expect(verifyVietQrCrc(tampered)).toBe(false);
  });

  it('kiểm tra cấu hình VietQR hợp lệ và từ chối cấu hình thiếu', () => {
    expect(isValidVietQrConfig(null)).toBe(false);
    expect(isValidVietQrConfig({ bankBin: '', accountNo: '0000000000', accountName: 'A' })).toBe(false);
    expect(isValidVietQrConfig({ bankBin: '000000', accountNo: '0000000000', accountName: 'TAI KHOAN THU' })).toBe(true);
    expect(() =>
      buildVietQrPayload({ bankBin: 'ABC', accountNo: '0000000000', amount: 10000, orderCode: 'ORD-20261222-0001' }),
    ).toThrow();
    expect(() =>
      buildVietQrPayload({ bankBin: '970436', accountNo: '0123456789', amount: 0, orderCode: 'ORD-20261222-0001' }),
    ).toThrow();
  });
});

describe('Bộ mã hóa QR thuần TypeScript (ISO/IEC 18004)', () => {
  it('mã hóa và giải mã ngược khớp 100% chuỗi VietQR thực tế (V5..V8)', () => {
    const { payload, matrix } = generateVietQr({
      bankBin: '970436',
      accountNo: '0123456789012',
      amount: 345000,
      orderCode: 'ORD-20261222-0099',
    });

    const decoded = decodeQrMatrix(matrix);
    expect(decoded.text).toBe(payload);
    expect(decoded.ecLevel).toBe('M');
    expect(verifyVietQrCrc(decoded.text)).toBe(true);

    const svg = qrMatrixToSvgPath(matrix, 4);
    expect(svg.viewBoxSize).toBe(matrix.size + 8);
    expect(svg.pathData.length).toBeGreaterThan(100);
  });

  it('mã hóa và giải mã ngược đúng qua nhiều kích cỡ từ V1 đến V10 (cả mức L và M)', () => {
    const samples = [
      'ORD-01', // V1
      'CAFE-POS-TEST-VERSION-2', // V2
      '0'.repeat(60), // V4
      'A'.repeat(115), // V7 (has version info bits!)
      'B'.repeat(145), // V8 (mixed short/long RS blocks!)
      'C'.repeat(200), // V10 (16-bit byte count indicator!)
    ];

    for (const sample of samples) {
      for (const ecLevel of ['M', 'L'] as const) {
        const qr = encodeQrCode(sample, ecLevel);
        const decoded = decodeQrMatrix(qr);
        expect(decoded.text).toBe(sample);
        expect(decoded.ecLevel).toBe(ecLevel);
      }
    }
  });
});
