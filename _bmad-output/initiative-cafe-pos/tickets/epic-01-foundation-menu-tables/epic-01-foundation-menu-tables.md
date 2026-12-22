---
type: epic
title: "Nền tảng Next.js + Supabase RLS, 4 vai trò, Thực đơn & 20 bàn"
parent: initiative-cafe-pos
covers: [CAP-1]
okrs: [OKR-1, OKR-4]
invariants: [INV-2, INV-3, INV-4, INV-5]
sources:
  - _bmad-output/initiative-cafe-pos/initiative-cafe-pos.md
  - _bmad-output/initiative-cafe-pos/prd-cafe-pos/prd-cafe-pos.md
companions:
  - _bmad-output/initiative-cafe-pos/arch-spine-cafe-pos/arch-spine-cafe-pos.md
after: []
refined: true
risk: high
---

# Nền tảng Next.js + Supabase RLS, 4 vai trò, Thực đơn & 20 bàn

## Description

Khởi tạo khung ứng dụng 1 khối Next.js 16 App Router kết nối Supabase PostgreSQL (`Prisma 7` + `@prisma/adapter-pg`, khóa RLS deny-all cho `anon`/`authenticated`), xây dựng đăng nhập phiên `HttpOnly` 4 vai trò, quản trị nhân sự + PIN 6 số chống thử sai, quản trị thực đơn VND kèm kích cỡ/topping/bật-tắt hết món và sơ đồ 20 bàn tông nâu cà phê & kem (`CAP-1`).

## Outcome

Cả 4 vai trò đăng nhập an toàn đúng phạm vi quyền trên 1 ứng dụng chạy không cần Docker, Quản lý/Chủ quán thiết lập xong thực đơn và sơ đồ 20 bàn sẵn sàng cho `E02` bán hàng trong `<= 30 giây` (`OKR-1`) và `100%` truy vết duyệt PIN (`OKR-4`).

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | Thời gian trung vị (p50) Thu ngân lên đơn 3 món | Chưa có (mới) | `<= 45 giây` | `<= 30 giây` | `<= 20 giây` | Hỗ trợ bởi tra cứu thực đơn và sơ đồ 20 bàn nhanh | S2, S3 |
| OKR-4 | Tỷ lệ thao tác cần duyệt có đủ định danh người duyệt PIN | Chưa có (mới) | `100%` | `100%` kèm tổng hợp cuối ca | `100%` và hủy `< 1%` | Xác thực PIN 6 số và ghi `AuditLog` khi khóa PIN | S1 |

## Invariants

- **INV-2 — Tiền nguyên VND và ảnh chụp giá:** The ordering service shall compute amounts in integer VND and store immutable unit price snapshots on every `OrderItem`.
- **INV-3 — Chặn món hết hàng:** IF a `MenuItem` or `Modifier` is marked unavailable, THEN the ordering service shall reject adding that item to any new `Order`.
- **INV-4 — Duyệt PIN và lý do hủy giảm:** IF a `Cashier` applies a discount or voids a submitted `Order`, THEN the server shall require `Manager` or `Owner` PIN approval and reason.
- **INV-5 — Cô lập quyền pha chế:** IF a `Barista` session requests payment, user administration, or financial report endpoints, THEN the backend handler shall reject the request with HTTP 403.

## Requirements

- **E01-REQ-01 — Khởi tạo lược đồ Supabase RLS (`AD-1`, `AD-2`):** The migration shall create core tables in Supabase and enable deny-all RLS.
- **E01-REQ-02 — Kiểm tra sức khỏe máy chủ (`AD-1`):** WHEN a caller calls `/api/v1/health`, the server shall return HTTP 200 or HTTP 503.
- **E01-REQ-03 — Đăng nhập phiên HttpOnly 4 vai trò (`AD-3`):** WHEN an `ACTIVE` user submits valid credentials, the auth service shall issue an `HttpOnly` cookie.
- **E01-REQ-04 — Từ chối đăng nhập sai hoặc khóa (`AD-3`):** IF credentials fail or the user is `LOCKED`, THEN the auth service shall reject login.
- **E01-REQ-05 — Quản trị nhân sự phân cấp (`AD-3`):** WHEN `OWNER` updates staff or locks accounts, the user service shall store `scrypt` hashes.
- **E01-REQ-06 — Bảo vệ tuyến và ranh giới vai trò (`INV-5`):** IF `BARISTA` requests admin or report routes, THEN the server shall return HTTP 403.
- **E01-REQ-07 (OKR-4) — Xác thực PIN 6 số (`AD-4`, `INV-4`):** IF PIN fails 5 times, THEN the server shall lock checks and log `AuditLog`.
- **E01-REQ-08 — Quản trị danh mục, món VND và kích cỡ (`INV-2`):** WHEN `OWNER` saves a `Category` or `MenuItem`, the catalog service shall store integer VND prices.
- **E01-REQ-09 — Quản trị Topping và ngừng bán Archived (`INV-2`):** IF `OWNER` retires a `MenuItem`, THEN the catalog service shall set status to `ARCHIVED`.
- **E01-REQ-10 (OKR-1) — Bật tắt hết món tức thì (`INV-3`, `AD-6`):** WHEN stock toggles on `MenuItem` or `Modifier`, the catalog service shall emit an event.
- **E01-REQ-11 (OKR-1) — Quản trị khu vực và sơ đồ 20 bàn (`AD-1`):** WHEN `OWNER` saves an `Area` or `Table`, the floorplan service shall persist 20 tables.
- **E01-REQ-12 — Chặn vô hiệu hóa bàn đang có khách:** IF a `Table` is `OCCUPIED`, THEN the floorplan service shall reject disabling that `Table`.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Khởi tạo Next.js + Supabase Prisma 7 RLS, đăng nhập 4 vai trò, nhân sự và PIN 6 số | E01-REQ-01, E01-REQ-02, E01-REQ-03, E01-REQ-04, E01-REQ-05, E01-REQ-06, E01-REQ-07 | INV-4, INV-5 | OKR-4 |
| **S2** | Quản trị danh mục, món VND, kích cỡ, topping và bật-tắt hết món tức thì | E01-REQ-08, E01-REQ-09, E01-REQ-10 | INV-2, INV-3 | OKR-1 |
| **S3** | Quản trị khu vực và sơ đồ 20 bàn theo trạng thái trên giao diện nâu-kem | E01-REQ-11, E01-REQ-12 | INV-5 | OKR-1 |

## Done when

- Ứng dụng Next.js kết nối Supabase PostgreSQL chạy bằng 1 lệnh (`npm run dev`), migration bật RLS deny-all trên mọi bảng cho `anon`/`authenticated`.
- Đủ 4 tài khoản mẫu (`OWNER`, `MANAGER`, `CASHIER`, `BARISTA`) đăng nhập được, `BARISTA` bị chặn API quản trị/thu tiền (`INV-5`), PIN 6 số khóa sau 5 lần sai.
- Danh mục đồ uống/bánh, size, topping, nút báo hết món (`INV-3`) và sơ đồ 20 bàn hiển thị sạch đẹp trên giao diện tông nâu cà phê & kem ở cả `390px` và `1280px`.

## Boundaries

- Non-goal: Lên đơn giỏ hàng, thanh toán, in bill 80mm (`epic-02-pos-payment`), xử lý hàng đợi KDS (`epic-03-kds-sync`) và chốt ca/báo cáo (`epic-04-shift-reports`).

## References

- parent — _bmad-output/initiative-cafe-pos/initiative-cafe-pos.md, section Capabilities
- companion — _bmad-output/initiative-cafe-pos/arch-spine-cafe-pos/arch-spine-cafe-pos.md, sections Design paradigm and boundaries, Invariants and decisions (`AD-1`..`AD-6`), Stack

## Notes

- Assumption: Cần chuỗi kết nối Supabase (`DATABASE_URL` & `DIRECT_DATABASE_URL`) trong file `.env` cục bộ khi bắt đầu chạy migration ở Story `1.1`.
- Decision (2026-12-15): Giao diện sáng (POS/Admin/Bàn) dùng phong cách ấm áp tối giản tông nâu cà phê & kem; riêng KDS giữ nền tối tương phản cao.
