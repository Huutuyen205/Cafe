---
type: epic
title: "Bán hàng POS, Tách/Gộp bàn & Thanh toán 80mm"
parent: initiative-cafe-pos
covers: [CAP-2]
okrs: [OKR-1, OKR-3, OKR-4]
invariants: [INV-1, INV-2, INV-3, INV-4, INV-5, INV-6]
sources:
  - _bmad-output/initiative-cafe-pos/initiative-cafe-pos.md
  - _bmad-output/initiative-cafe-pos/prd-cafe-pos/prd-cafe-pos.md
companions:
  - _bmad-output/initiative-cafe-pos/arch-spine-cafe-pos/arch-spine-cafe-pos.md
after: [epic-01-foundation-menu-tables]
refined: false
risk: high
---

# Bán hàng POS, Tách/Gộp bàn & Thanh toán 80mm

## Description

Cung cấp luồng bán hàng tại quầy POS tốc độ cao (`Pay-First` mang đi/trả trước và `Pay-Later` ngồi bàn), gọi thêm món, chuyển/tách/gộp bàn, duyệt giảm giá/hủy đơn bằng PIN 6 số kèm lý do, thanh toán Tiền mặt/VietQR tĩnh/Thẻ ngoài/Kết hợp và in hóa đơn nhiệt 80mm qua trình duyệt (`CAP-2`).

## Outcome

Thu ngân tạo đơn 3 món có size/topping và gửi pha chế hoặc thu tiền hoàn tất trong `<= 30 giây` (`OKR-1`), lưu ảnh chụp giá bất biến (`INV-2`) và truy vết `100%` thao tác hủy hoặc giảm giá (`OKR-4`).

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | Thời gian trung vị (p50) tạo đơn 3 món tới gửi pha chế hoặc thu tiền | Chưa có (mới) | `<= 45 giây` | `<= 30 giây` | `<= 20 giây` | Độ lệch `submitted_at - draft_started_at` trên bảng `Order` | Chờ tách Story |
| OKR-3 | Tỷ lệ ca lệch tiền mặt `<= 10.000 đ` | Chưa có (mới) | `>= 90%` ca | `>= 97%` ca | `100%` ca | Tổng hợp thanh toán `CASH` so với biên bản ca | Chờ tách Story |
| OKR-4 | Tỷ lệ đơn hủy/giảm có lý do và người duyệt PIN | Chưa có (mới) | `100%` | `100%` kèm tổng hợp cuối ca | `100%` và hủy `< 1%` | Đối chiếu `AuditLog` và `Order` | Chờ tách Story |

## Invariants

- **INV-1 — Mở ca trước khi bán:** The POS service shall require an active open `Shift` before creating or settling any `Order`.
- **INV-2 — Tiền nguyên VND và ảnh chụp giá:** The ordering service shall compute amounts in integer VND and store immutable unit price snapshots on every `OrderItem`.
- **INV-3 — Chặn món hết hàng:** IF a `MenuItem` or `Modifier` is marked unavailable, THEN the ordering service shall reject adding that item to any new `Order`.
- **INV-4 — Duyệt PIN và lý do hủy giảm:** IF a `Cashier` applies a discount or voids a submitted `Order`, THEN the server shall require `Manager` or `Owner` PIN approval and reason.
- **INV-5 — Cô lập quyền pha chế:** IF a `Barista` session requests payment, user administration, or financial report endpoints, THEN the backend handler shall reject the request with HTTP 403.
- **INV-6 — Bảo toàn sổ sách:** The persistence service shall reject hard deletion of any paid `Order`, closed `Shift`, or `AuditLog` record.

## Done when

- Thu ngân lên đơn `Pay-First` và `Pay-Later`, chuyển/tách/gộp bàn, duyệt PIN giảm giá (`MANAGER <= 20%`, trên `20%` cần `OWNER`) hoặc hủy đơn, thu Tiền mặt (tính tiền thối)/VietQR/Thẻ và in bill 80mm ổn định trên desktop và tablet.

## Boundaries

- Non-goal: Cổng thanh toán thẻ hai chiều tự động và chế độ offline IndexedDB.
- Touch point: Máy in nhiệt 80mm (`@media print`), VietQR tĩnh, máy quẹt thẻ ngoài.

## References

- parent — _bmad-output/initiative-cafe-pos/initiative-cafe-pos.md, section Capabilities
- companion — _bmad-output/initiative-cafe-pos/arch-spine-cafe-pos/arch-spine-cafe-pos.md, sections Invariants and decisions (`AD-4`, `AD-5`, `AD-6`)

## Notes

- Decision (2026-12-15): Quản lý duyệt giảm giá tối đa `<= 20%`, trên `20%` bắt buộc PIN Chủ quán.
- Assumption: Trong lúc chưa làm `epic-04-shift-reports`, `epic-02-pos-payment` sử dụng cổng kiểm tra ca mở tối thiểu (`Shift` seed hoặc nút mở ca nhanh) để thỏa `INV-1`.
