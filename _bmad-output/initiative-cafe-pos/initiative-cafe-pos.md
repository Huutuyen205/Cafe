---
type: initiative
title: "Hệ thống quản lý bán hàng quán cafe & đồ uống (POS & KDS)"
okrs: [OKR-1, OKR-2, OKR-3, OKR-4]
sources:
  - _bmad-output/initiative-cafe-pos/prd-cafe-pos/prd-cafe-pos.md
companions:
  - _bmad-output/initiative-cafe-pos/prd-cafe-pos/prd-cafe-pos.md
  - _bmad-output/initiative-cafe-pos/arch-spine-cafe-pos/arch-spine-cafe-pos.md
risk: high
---

# Hệ thống quản lý bán hàng quán cafe & đồ uống (POS & KDS)

## Description

Xây dựng mới hệ thống bán hàng tại quầy (POS), sơ đồ 20 bàn, quầy pha chế thời gian thực (KDS), mở/chốt ca mù và báo cáo kiểm soát cho một quán cà phê độc lập với 4 vai trò (`OWNER`, `MANAGER`, `CASHIER`, `BARISTA`) trên **1 ứng dụng Next.js 16 + Supabase PostgreSQL (`Prisma 7`)** không cần Docker theo [prd-cafe-pos.md](prd-cafe-pos/prd-cafe-pos.md) và [arch-spine-cafe-pos.md](arch-spine-cafe-pos/arch-spine-cafe-pos.md).

## Outcome

Chủ quán, Quản lý, Thu ngân và Pha chế vận hành trọn ngày bán hàng giờ cao điểm không cần ghi giấy phụ, giữ tốc độ lên đơn 3 món `<= 30 giây` (`OKR-1`), đồng bộ phiếu KDS `<= 2 giây` đạt `>= 99.5%` (`OKR-2`), đối soát tiền mặt cuối ca lệch `<= 10.000 đ` đạt `>= 97%` (`OKR-3`) và truy vết `100%` giao dịch hủy hoặc giảm giá có PIN duyệt (`OKR-4`).

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | Thời gian trung vị (p50) Thu ngân tạo đơn 3 món tới gửi pha chế hoặc thanh toán | Chưa có (mới) | `<= 45 giây` | `<= 30 giây` | `<= 20 giây` | Độ lệch `submitted_at - draft_started_at` trên bảng `Order`; đọc sau 14 ngày chạy thật | E01, E02 |
| OKR-2 | Tỷ lệ phiếu món xuất hiện trên màn hình KDS trong `<= 2 giây` sau khi gửi | Chưa có (mới) | `>= 98%` phiếu `<= 3 giây` | `>= 99.5%` phiếu `<= 2 giây` | `>= 99.9%` phiếu `<= 1 giây` | Log chênh lệch timestamp gửi đơn tới ACK client KDS; tổng hợp cuối mỗi ngày | E03 |
| OKR-3 | Tỷ lệ ca có chênh lệch tiền mặt thực đếm so với sổ sách `<= 10.000 đ` | Chưa có (mới) | `>= 90%` ca đạt chuẩn | `>= 97%` ca đạt chuẩn | `100%` ca đạt chuẩn | Biên bản chốt ca mù (`variance`) của bảng `Shift`; Chủ quán rà soát hằng tuần | E02, E04 |
| OKR-4 | Tỷ lệ đơn hủy sau gửi pha chế hoặc giảm giá có đủ lý do và người duyệt PIN | Chưa có (mới) | `100%` | `100%` kèm tổng hợp cuối ca | `100%` và tỷ lệ đơn hủy `< 1%` | Đối chiếu `AuditLog` với toàn bộ `Order` giảm giá hoặc hủy; kiểm cuối ngày | E02, E04 |

## Capabilities

| ID | Capability / Workstream | Owning Children | OKRs Moved |
| --- | --- | --- | --- |
| CAP-1 | Khởi tạo nền tảng Next.js + Supabase PostgreSQL (Prisma), xác thực phiên 4 vai trò + PIN 6 số, quản trị thực đơn VND & sơ đồ 20 bàn | E01 (`epic-01-foundation-menu-tables`) | OKR-1, OKR-4 |
| CAP-2 | Lên đơn tại quầy POS (Pay-First/Pay-Later), chuyển/tách/gộp bàn, giảm giá/hủy duyệt PIN và thanh toán đa phương thức + in 80mm | E02 (`epic-02-pos-payment`) | OKR-1, OKR-3, OKR-4 |
| CAP-3 | Màn hình quầy pha chế KDS nền tối đồng bộ thời gian thực trạng thái món và nút báo hết món 1 chạm | E03 (`epic-03-kds-sync`) | OKR-2 |
| CAP-4 | Mở ca, chốt ca mù đối soát tiền mặt và giải trình chênh lệch | E04 (`epic-04-shift-reports`) | OKR-3 |
| CAP-5 | Báo cáo doanh thu theo ngày/ca/phương thức thanh toán, món bán chạy, đơn đã hủy và `AuditLog` | E04 (`epic-04-shift-reports`) | OKR-3, OKR-4 |

## Invariants

- **INV-1 — Mở ca trước khi bán:** The POS service shall require an active open `Shift` before creating or settling any `Order`.
- **INV-2 — Tiền nguyên VND và ảnh chụp giá:** The ordering service shall compute amounts in integer VND and store immutable unit price snapshots on every `OrderItem`.
- **INV-3 — Chặn món hết hàng:** IF a `MenuItem` or `Modifier` is marked unavailable, THEN the ordering service shall reject adding that item to any new `Order`.
- **INV-4 — Duyệt PIN và lý do hủy giảm:** IF a `Cashier` applies a discount or voids a submitted `Order`, THEN the server shall require `Manager` or `Owner` PIN approval and reason.
- **INV-5 — Cô lập quyền pha chế:** IF a `Barista` session requests payment, user administration, or financial report endpoints, THEN the backend handler shall reject the request with HTTP 403.
- **INV-6 — Bảo toàn sổ sách:** The persistence service shall reject hard deletion of any paid `Order`, closed `Shift`, or `AuditLog` record.

## Done when

- Toàn bộ 4 luồng vận hành (`UJ-1` mang đi/trả trước, `UJ-2` ngồi bàn trả sau/tách gộp, `UJ-3` quầy KDS & báo hết món, `UJ-4` mở/chốt ca mù bàn giao bàn mở & báo cáo) chạy thông suốt trên Next.js 16 + Supabase PostgreSQL và tuân thủ `INV-1`..`INV-6`.
- Đạt tối thiểu ngưỡng Passable của `OKR-1` (`<= 45 giây`), `OKR-2` (`>= 98%` phiếu `<= 3 giây`), `OKR-3` (`>= 90%` ca lệch `<= 10.000 đ`) và `OKR-4` (`100%` hủy/giảm có lý do và người duyệt PIN).
- In nhiệt 80mm qua trình duyệt (`@media print`), hiển thị VietQR tĩnh, RLS deny-all trên Supabase cho `anon`/`authenticated`, và sao lưu hằng ngày hoạt động ổn định.

## Boundaries

- Non-goal: Quản lý kho nguyên liệu định lượng công thức, khách hàng thành viên/tích điểm, nhiều chi nhánh (multi-branch), SaaS đa cửa hàng (multi-tenant), kết nối GrabFood/ShopeeFood, hóa đơn điện tử thuế.
- Non-goal: Cổng thanh toán thẻ/ví tích hợp hai chiều tự động qua phần cứng POS ngân hàng ở V1 và chế độ offline IndexedDB kéo dài.
- Touch point: Máy in hóa đơn nhiệt 80mm qua trình duyệt (`@media print`); owner: `epic-02-pos-payment`.
- Touch point: VietQR tĩnh & máy quẹt thẻ ngoài (xác nhận thủ công ở V1); owner: `epic-02-pos-payment`.

## References

- prd — _bmad-output/initiative-cafe-pos/prd-cafe-pos/prd-cafe-pos.md, sections OKRs, Invariants, Shared nouns and seams, Journeys, Capabilities Matrix, Epic map
- companion — _bmad-output/initiative-cafe-pos/arch-spine-cafe-pos/arch-spine-cafe-pos.md, sections Design paradigm and boundaries, Invariants and decisions, Stack, Capability map

## Notes

- Decision (2026-12-15): Quản lý (`MANAGER`) được tự duyệt giảm giá `<= 20%`, mức `> 20%` bắt buộc PIN Chủ quán (`OWNER`).
- Decision (2026-12-15): Cho phép đóng `Shift` khi vẫn còn bàn trả sau `SUBMITTED` đang mở và bàn giao danh sách bàn mở sang ca kế tiếp.
- Decision (2026-12-15): Chốt kiến trúc 1 app Next.js 16 + Supabase PostgreSQL (`Prisma 7` + `@prisma/adapter-pg`), không cần Docker trên máy local và sẵn sàng deploy Vercel.
- Open question: `OQ-3` — Ngưỡng màu SLA thẻ KDS (`5 phút` vàng / `10 phút` đỏ), Owner: Chủ quán + Pha chế; chốt trước khi code `epic-03-kds-sync`.
- Assumption: Cần chuỗi kết nối `DATABASE_URL` và `DIRECT_DATABASE_URL` của Supabase trong `.env` cục bộ trước khi chạy migration tại `epic-01-foundation-menu-tables`.
