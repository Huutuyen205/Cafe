import { describe, expect, it } from 'vitest';
import {
  addIsoDays,
  detectActiveDatePreset,
  formatAverageOrderValue,
  formatIsoDateVn,
  formatPaymentShare,
  formatReportVnd,
  formatVoidItemDisplay,
  formatVoidKindLabel,
  formatVoidTableDisplay,
  getAuditActionLabel,
  getVnDatePresetRange,
  getVnTodayIso,
  parseAuditDetail,
  validateReportDateRange,
} from '@/modules/reports/report-client-rules';

describe('report-client-rules: Vietnam timezone date presets & validation', () => {
  it('computes VN date across UTC midnight boundary (17:00 UTC = 00:00 next day VN)', () => {
    // 2026-12-22T16:59:59Z -> 2026-12-22 23:59:59 VN
    const beforeMidnightVn = new Date('2026-12-22T16:59:59.000Z');
    expect(getVnTodayIso(beforeMidnightVn)).toBe('2026-12-22');

    // 2026-12-22T17:00:00Z -> 2026-12-23 00:00:00 VN
    const atMidnightVn = new Date('2026-12-22T17:00:00.000Z');
    expect(getVnTodayIso(atMidnightVn)).toBe('2026-12-23');
  });

  it('computes today, yesterday, last 7 days, and this month presets accurately across month/year boundaries', () => {
    // 2026-01-03 01:00 VN = 2026-01-02T18:00:00Z
    const jan3Vn = new Date('2026-01-02T18:00:00.000Z');
    expect(getVnDatePresetRange('today', jan3Vn)).toEqual({
      from: '2026-01-03',
      to: '2026-01-03',
    });
    expect(getVnDatePresetRange('yesterday', jan3Vn)).toEqual({
      from: '2026-01-02',
      to: '2026-01-02',
    });
    expect(getVnDatePresetRange('last7days', jan3Vn)).toEqual({
      from: '2025-12-28',
      to: '2026-01-03',
    });
    expect(getVnDatePresetRange('thisMonth', jan3Vn)).toEqual({
      from: '2026-01-01',
      to: '2026-01-03',
    });

    expect(detectActiveDatePreset('2025-12-28', '2026-01-03', jan3Vn)).toBe('last7days');
    expect(detectActiveDatePreset('2025-12-01', '2026-01-03', jan3Vn)).toBeNull();
    expect(addIsoDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(formatIsoDateVn('2026-12-23')).toBe('23/12/2026');
  });

  it('blocks from > to and malformed dates in form validation', () => {
    expect(validateReportDateRange('2026-12-23', '2026-12-23')).toEqual({ valid: true });
    expect(validateReportDateRange('2026-12-20', '2026-12-23')).toEqual({ valid: true });

    const reversed = validateReportDateRange('2026-12-24', '2026-12-23');
    expect(reversed.valid).toBe(false);

    expect(validateReportDateRange('', '2026-12-23').valid).toBe(false);
    expect(validateReportDateRange('1999-12-31', '2026-12-23').valid).toBe(false);
    expect(validateReportDateRange('2026-02-30', '2026-03-01').valid).toBe(false);
  });
});

describe('report-client-rules: large money formatting & zero-division guards', () => {
  it('formats large amounts exceeding int32 max (2.147.483.647) with vi-VN', () => {
    expect(formatReportVnd(0)).toBe('0 đ');
    expect(formatReportVnd(35000)).toBe('35.000 đ');
    expect(formatReportVnd(2147483647)).toBe('2.147.483.647 đ');
    expect(formatReportVnd(3500000000)).toBe('3.500.000.000 đ');
    expect(formatReportVnd(-15000)).toBe('-15.000 đ');
  });

  it('returns "—" instead of dividing by zero for average order value and payment share', () => {
    expect(formatAverageOrderValue(0, 0)).toBe('—');
    expect(formatAverageOrderValue(100000, 0)).toBe('—');
    expect(formatAverageOrderValue(150000, 3)).toBe('50.000 đ');

    expect(formatPaymentShare(0, 0)).toBe('—');
    expect(formatPaymentShare(50000, 0)).toBe('—');
    expect(formatPaymentShare(50000, 200000)).toBe('25,0%');
    expect(formatPaymentShare(100000, 300000)).toBe('33,3%');
  });
});

describe('report-client-rules: voids & audit log labels and detail parsing', () => {
  it('formats ORDER vs ITEM voids and null tableName as "Mang đi"', () => {
    expect(formatVoidKindLabel('ORDER')).toBe('Hủy cả đơn');
    expect(formatVoidKindLabel('ITEM')).toBe('Hủy món lẻ');
    expect(formatVoidItemDisplay({ kind: 'ORDER', itemName: null, quantity: null })).toBe('Cả đơn');
    expect(formatVoidItemDisplay({ kind: 'ITEM', itemName: 'Bánh ngọt', quantity: 2 })).toBe(
      'Bánh ngọt × 2',
    );
    expect(formatVoidTableDisplay(null)).toBe('Mang đi');
    expect(formatVoidTableDisplay('  ')).toBe('Mang đi');
    expect(formatVoidTableDisplay('B03')).toBe('B03');
  });

  it('maps known audit actions to Vietnamese and preserves unknown action codes verbatim', () => {
    expect(getAuditActionLabel('SHIFT_CLOSE')).toBe('Chốt ca mù');
    expect(getAuditActionLabel('PRICE_UPDATE')).toBe('Cập nhật giá bán');
    expect(getAuditActionLabel('PIN_LOCKOUT')).toBe('Khóa tạm mã PIN');
    expect(getAuditActionLabel('FUTURE_CUSTOM_ACTION')).toBe('FUTURE_CUSTOM_ACTION');
  });

  it('parses JSON detail into Vietnamese label/value pairs and falls back to plain text safely', () => {
    const shiftClose = parseAuditDetail(
      JSON.stringify({
        openingCash: 200000,
        expectedCash: 410000,
        countedCash: 420001,
        variance: 10001,
        handoverCount: 2,
      }),
    );
    expect(shiftClose.kind).toBe('entries');
    if (shiftClose.kind === 'entries') {
      expect(shiftClose.entries).toEqual([
        { label: 'Tiền đầu két', value: '200.000 đ' },
        { label: 'Tiền sổ sách', value: '410.000 đ' },
        { label: 'Tiền thực đếm', value: '420.001 đ' },
        { label: 'Chênh lệch', value: 'Thừa (+10.001 đ)' },
        { label: 'Số bàn bàn giao', value: '2' },
      ]);
    }

    const priceUpdate = parseAuditDetail(
      JSON.stringify({
        name: 'Cà phê sữa',
        before: {
          basePrice: 25000,
          sizes: [
            { name: 'M', extraPrice: 0, status: 'ACTIVE' },
            { name: 'L', extraPrice: 5000, status: 'ACTIVE' },
          ],
        },
        after: {
          basePrice: 27000,
          sizes: [
            { name: 'M', extraPrice: 0, status: 'ACTIVE' },
            { name: 'L', extraPrice: 6000, status: 'ACTIVE' },
          ],
        },
      }),
    );
    expect(priceUpdate.kind).toBe('entries');
    if (priceUpdate.kind === 'entries') {
      expect(priceUpdate.entries[0]).toEqual({ label: 'Tên', value: 'Cà phê sữa' });
      expect(priceUpdate.entries[1]?.label).toBe('Trước khi sửa');
      expect(priceUpdate.entries[1]?.value).toContain('25.000 đ');
      expect(priceUpdate.entries[2]?.value).toContain('27.000 đ');
    }

    // Plain text remains plain text
    const voided = parseAuditDetail(JSON.stringify({ orderId: 'cmx1', code: 'ORD-1', itemId: 'cmx2', targetOrderId: 'cmx3' }));
    expect(voided).toEqual({ kind: 'entries', entries: [{ label: 'Mã đơn', value: 'ORD-1' }] });
    expect(parseAuditDetail('Tiền đầu ca 500000 đ')).toEqual({
      kind: 'text',
      text: 'Tiền đầu ca 500000 đ',
    });

    // Malformed JSON or HTML payload falls back to literal text, never executed/converted to HTML
    const htmlAttack = '{"reason":"<img src=x onerror=alert(1)>"}';
    const parsedHtml = parseAuditDetail(htmlAttack);
    expect(parsedHtml.kind).toBe('entries');
    if (parsedHtml.kind === 'entries') {
      expect(parsedHtml.entries[0]).toEqual({
        label: 'Lý do',
        value: '<img src=x onerror=alert(1)>',
      });
    }

    const brokenJson = '{not valid json <script>alert(1)</script>';
    expect(parseAuditDetail(brokenJson)).toEqual({
      kind: 'text',
      text: brokenJson,
    });
  });
});
