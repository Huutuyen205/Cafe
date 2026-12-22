// Pure TypeScript EMVCo VietQR payload builder & CRC16-CCITT (FALSE).
// Separated from UI so backend/QA can unit-test independently (DEC-028, E02-REQ-10).

import type { StoreDto } from './schemas';
import { encodeQrCode, type QrErrorCorrectionLevel, type QrMatrix } from './qr-encoder';

export type VietQrConfig = NonNullable<StoreDto['vietQr']>;

export interface VietQrPayloadInput {
  bankBin: string;
  accountNo: string;
  accountName?: string;
  amount: number;
  orderCode: string;
}

export interface EmvTlvField {
  tag: string;
  length: number;
  value: string;
}

const MAX_VND = 2147483647;
const NAPAS_AID = 'A000000727';
const VIETQR_SERVICE_ACCOUNT = 'QRIBFTTA';
const VND_CURRENCY_CODE = '704';
const COUNTRY_CODE_VN = 'VN';

const ASCII_PRINTABLE_RE = /^[\x20-\x7e]+$/;
const BANK_BIN_RE = /^\d{6,8}$/;
const ACCOUNT_NO_RE = /^[A-Za-z0-9]{4,32}$/;

function formatTlv(tag: string, value: string): string {
  const byteLen = new TextEncoder().encode(value).length;
  if (byteLen > 99) {
    throw new Error(`Trường EMVCo ${tag} vượt quá 99 byte.`);
  }
  return `${tag}${String(byteLen).padStart(2, '0')}${value}`;
}

/**
 * CRC-16/CCITT-FALSE (ISO/IEC 13239 / EMVCo Merchant Presented Mode).
 * Polynomial: 0x1021, Init: 0xFFFF, RefIn: false, RefOut: false, XorOut: 0x0000.
 */
export function crc16Ccitt(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let crc = 0xffff;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i]! << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function isValidVietQrConfig(vietQr: StoreDto['vietQr'] | null | undefined): vietQr is VietQrConfig {
  if (!vietQr) return false;
  const bankBin = vietQr.bankBin.trim();
  const accountNo = vietQr.accountNo.trim();
  const accountName = vietQr.accountName.trim();
  return (
    BANK_BIN_RE.test(bankBin) &&
    ACCOUNT_NO_RE.test(accountNo) &&
    accountName.length > 0
  );
}

/**
 * Builds an EMVCo VietQR (NAPAS IBFT247) payload string with exact VND amount and ORD code.
 */
export function buildVietQrPayload(input: VietQrPayloadInput): string {
  const bankBin = input.bankBin.trim();
  const accountNo = input.accountNo.trim();
  const orderCode = input.orderCode.trim();

  if (!BANK_BIN_RE.test(bankBin)) {
    throw new Error('Mã BIN ngân hàng VietQR không hợp lệ.');
  }
  if (!ACCOUNT_NO_RE.test(accountNo)) {
    throw new Error('Số tài khoản ngân hàng VietQR không hợp lệ.');
  }
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0 || input.amount > MAX_VND) {
    throw new Error('Số tiền VietQR phải là số nguyên VND lớn hơn 0.');
  }
  if (!orderCode || orderCode.length > 50 || !ASCII_PRINTABLE_RE.test(orderCode)) {
    throw new Error('Mã đơn hàng VietQR không hợp lệ.');
  }

  // Tag 38: Merchant Account Information (NAPAS VietQR)
  //   00: GUID = A000000727
  //   01: Beneficiary Organization (00 = Bank BIN, 01 = Account No)
  //   02: Service Code = QRIBFTTA (Transfer to Account)
  const beneficiary = formatTlv('00', bankBin) + formatTlv('01', accountNo);
  const merchantAccountInfo =
    formatTlv('00', NAPAS_AID) +
    formatTlv('01', beneficiary) +
    formatTlv('02', VIETQR_SERVICE_ACCOUNT);

  // Tag 62: Additional Data Field Template (08 = Purpose of Transaction -> ORD-...)
  const additionalData = formatTlv('08', orderCode);

  const withoutCrc =
    formatTlv('00', '01') + // Payload Format Indicator
    formatTlv('01', '12') + // Point of Initiation Method: Dynamic (with amount & order code)
    formatTlv('38', merchantAccountInfo) +
    formatTlv('53', VND_CURRENCY_CODE) +
    formatTlv('54', String(input.amount)) +
    formatTlv('58', COUNTRY_CODE_VN) +
    formatTlv('62', additionalData) +
    '6304';

  const crc = crc16Ccitt(withoutCrc);
  return withoutCrc + crc;
}

export function parseEmvTlv(payload: string): EmvTlvField[] {
  const fields: EmvTlvField[] = [];
  let cursor = 0;
  while (cursor < payload.length) {
    if (cursor + 4 > payload.length) {
      throw new Error('Chuỗi EMVCo bị cắt ngắn.');
    }
    const tag = payload.slice(cursor, cursor + 2);
    const lenStr = payload.slice(cursor + 2, cursor + 4);
    if (!/^\d{2}$/.test(lenStr)) {
      throw new Error(`Độ dài thẻ EMVCo ${tag} không hợp lệ.`);
    }
    const length = Number(lenStr);
    const valueStart = cursor + 4;
    const valueEnd = valueStart + length;
    if (valueEnd > payload.length) {
      throw new Error(`Giá trị thẻ EMVCo ${tag} vượt quá độ dài chuỗi.`);
    }
    fields.push({ tag, length, value: payload.slice(valueStart, valueEnd) });
    cursor = valueEnd;
  }
  return fields;
}

export function verifyVietQrCrc(payload: string): boolean {
  if (payload.length < 8) return false;
  const prefix = payload.slice(0, -4);
  if (!prefix.endsWith('6304')) return false;
  const embedded = payload.slice(-4);
  return crc16Ccitt(prefix) === embedded;
}

export function generateVietQr(
  input: VietQrPayloadInput,
  ecLevel: QrErrorCorrectionLevel = 'M',
): { payload: string; matrix: QrMatrix } {
  const payload = buildVietQrPayload(input);
  const matrix = encodeQrCode(payload, ecLevel);
  return { payload, matrix };
}
