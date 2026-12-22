import { expect, it } from 'vitest';
import { crc16Ccitt, generateVietQr } from '@/modules/store/vietqr';
import { calculateProvisionalSubtotal, validatePaymentDrafts, type PosDraftItem } from '@/modules/orders/pos-utils';

// Đọc ma trận nguyên vẹn Model 2, mức M, phiên bản 6..10 dùng cho VietQR.
// ISO 18004: số byte dữ liệu từng khối và số byte sửa lỗi mỗi khối.
const layouts: Record<number, [number[], number]> = {
  6: [[27, 27, 27, 27], 16],
  7: [[31, 31, 31, 31], 18],
  8: [[38, 38, 39, 39], 22],
  9: [[36, 36, 36, 37, 37], 22],
  10: [[43, 43, 43, 43, 44], 26],
};

function checkBlock(block: number[], parity: number) {
  // Horner tại alpha^0 ... alpha^(parity-1), nhân alpha bằng phép dịch.
  for (let i = 0; i < parity; i++) {
    let s = 0;
    for (const b of block) {
      for (let j = 0; j < i; j++) s = (s << 1) ^ (s >= 128 ? 0x11d : 0);
      s ^= b;
    }
    if (s) throw new Error('Syndrome khác 0');
  }
}

function decode(grid: boolean[][]) {
  const n = grid.length;
  const v = (n - 17) / 4;
  const [lengths, parity] = layouts[v]!;
  const bit = (x: number, y: number) => Number(grid[y]![x]);
  let a = 0, b = 0;
  for (let i = 0; i < 15; i++) {
    a |= (i < 8 ? bit(8, i + Number(i >= 6)) : bit(i === 8 ? 7 : 14 - i, 8)) << i;
    b |= (i < 8 ? bit(n - 1 - i, 8) : bit(8, n - 15 + i)) << i;
  }
  expect(a).toBe(b);
  const mask = [0x5412, 0x5125, 0x5e7c, 0x5b4b, 0x45f9, 0x40ce, 0x4f97, 0x4aa0].indexOf(a);
  expect(mask).toBeGreaterThanOrEqual(0);
  const centers = v === 6 ? [6, n - 7] : [6, (n - 1) / 2, n - 7];
  function reserved(x: number, y: number) {
    if ((x < 9 && y < 9) || (x < 9 && y >= n - 8) || (x >= n - 8 && y < 9)) return true;
    if (x === 6 || y === 6) return true;
    if (v >= 7 && ((x < 6 && y >= n - 11) || (y < 6 && x >= n - 11))) return true;
    return centers.some(cx => centers.some(cy =>
      !(cx === 6 && (cy === 6 || cy === n - 7)) && !(cy === 6 && cx === n - 7)
      && Math.abs(x - cx) <= 2 && Math.abs(y - cy) <= 2));
  }
  const bits: number[] = [];
  let up = true;
  for (let right = n - 1; right > 0; right -= 2) {
    if (right === 6) right--;
    for (let row = 0; row < n; row++) {
      const y = up ? n - 1 - row : row;
      for (const x of [right, right - 1]) {
        if (reserved(x, y)) continue;
        const p = x * y;
        const residues = [(x+y)%2, y%2, x%3, (x+y)%3, ((y>>1)+Math.floor(x/3))%2,
          p%2+p%3, (p%2+p%3)%2, (p%3+x+y)%2];
        bits.push(bit(x,y) ^ Number(residues[mask] === 0));
      }
    }
    up = !up;
  }
  const blocks = lengths.map((): number[] => []);
  let cursor = 0;
  function nextByte() {
    const start = cursor;
    cursor += 8;
    return parseInt(bits.slice(start, cursor).join(''), 2);
  }
  for (let i = 0; i < Math.max(...lengths); i++) {
    blocks.forEach((block, j) => { if (i < lengths[j]!) block.push(nextByte()); });
  }
  for (let i = 0; i < parity; i++) blocks.forEach(block => block.push(nextByte()));
  expect(bits.slice(cursor)).toEqual(v === 6 ? Array(7).fill(0) : []);
  const stream = blocks.flatMap((block, j) => {
    checkBlock(block, parity);
    return block.slice(0, lengths[j]);
  }).map(byte => byte.toString(2).padStart(8, '0')).join('');
  expect(stream.slice(0, 4)).toBe('0100');
  const start = v < 10 ? 12 : 20;
  const size = parseInt(stream.slice(4, start), 2);
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(
    { length: size }, (_, i) => parseInt(stream.slice(start+i*8, start+i*8+8), 2)));
}

function crc(text: string) {
  let r = 65535;
  for (const c of text) {
    for (let i = 7; i >= 0; i--) {
      const feedback = (r >> 15) ^ ((c.charCodeAt(0) >> i) & 1);
      r = ((r * 2) & 65535) ^ (feedback * 4129);
    }
  }
  return r.toString(16).toUpperCase().padStart(4, '0');
}

it('CRC-16/CCITT-FALSE và phát hiện lật một ô dữ liệu', () => {
  expect(crc16Ccitt('123456789')).toBe('29B1');
  expect(crc('123456789')).toBe('29B1');
  const grid = generateVietQr({bankBin:'970000', accountNo:'0000', orderCode:'ORD-20261222-0001', amount:1}).matrix.modules;
  const last = grid.length - 1;
  grid[last]![last] = !grid[last]![last];
  expect(() => decode(grid)).toThrow('Syndrome');
});

it.each([[4,1,17],[10,35000,17],[20,999999,17],[32,2147483647,17],[32,2147483647,50]] as const)(
  'đọc VietQR với tài khoản %i ký tự, %i đồng, nội dung dài %i', (length, amount, count) => {
    const accountNo = '0'.repeat(length);
    const orderCode = 'ORD-20261222-0001'.padEnd(count,'X');
    const result = generateVietQr({bankBin:'970000', accountNo, orderCode, amount});
    const len = (n: number) => String(n).padStart(2,'0');
    const prefix = '00020101021238'+(44+length)+'0010A00000072701'+(14+length)
      +'000697000001'+len(length)+accountNo+'0208QRIBFTTA530370454'+len(String(amount).length)
      +amount+'5802VN62'+(count+4)+'08'+count+orderCode+'6304';
    expect(result.payload).toBe(prefix+crc(prefix));
    expect(decode(result.matrix.modules)).toBe(result.payload);
  });

it('tổng nhiều dòng, chia tiền lệch một đồng và tiền thối độc lập với phần thẻ', () => {
  const line: PosDraftItem = { draftLineId:'1', menuItemId:'a', name:'A', code:'A', basePrice:17000,
    sizeOptionId:'s', sizeName:'S', sizeExtraPrice:3000, quantity:3, note:'',
    modifiers:[{id:'m',name:'M',price:2000}] };
  expect(calculateProvisionalSubtotal([line,{...line,draftLineId:'2',quantity:2,modifiers:[]}])).toBe(106000);
  for (const delta of [-1,0,1]) {
    const result = validatePaymentDrafts(106000, [
      {method:'CASH',amount:41000,receivedAmount:100000},
      {method:'CARD',amount:65000+delta,reference:'TEST'},
    ], false);
    expect(result.valid).toBe(delta === 0);
    expect(result.cashChange).toBe(59000);
  }
});
