---
id: 1
type: story
title: "Khởi tạo Next.js 16 + Supabase Prisma 7 RLS, đăng nhập 4 vai trò và PIN 6 số"
parent: epic-01-foundation-menu-tables
covers: [E01-REQ-01, E01-REQ-02, E01-REQ-03, E01-REQ-04, E01-REQ-05, E01-REQ-06, E01-REQ-07]
okrs: [OKR-4]
invariants: [INV-4, INV-5]
context:
  - _bmad-output/initiative-cafe-pos/arch-spine-cafe-pos/arch-spine-cafe-pos.md
  - _bmad-output/initiative-cafe-pos/prd-cafe-pos/prd-cafe-pos.md
after: []
refined: true
hitl: false
risk: high
---

# Khởi tạo Next.js 16 + Supabase Prisma 7 RLS, đăng nhập 4 vai trò và PIN 6 số

## Description

Khởi tạo dự án đơn khối Next.js 16 App Router kết nối Supabase PostgreSQL (`Prisma 7` + `@prisma/adapter-pg`, khóa RLS deny-all), xác thực phiên `HttpOnly` 4 vai trò (`OWNER`, `MANAGER`, `CASHIER`, `BARISTA`), trang quản trị nhân sự phân cấp và API xác thực PIN 6 số chống thử sai.

## Requirements

- **E01-REQ-01 — Khởi tạo lược đồ Supabase RLS (`AD-1`, `AD-2`):** The migration shall create core tables in Supabase and enable deny-all RLS.
- **E01-REQ-02 — Kiểm tra sức khỏe máy chủ (`AD-1`):** WHEN a caller calls `/api/v1/health`, the server shall return HTTP 200 or HTTP 503.
- **E01-REQ-03 — Đăng nhập phiên HttpOnly 4 vai trò (`AD-3`):** WHEN an `ACTIVE` user submits valid credentials, the auth service shall issue an `HttpOnly` cookie.
- **E01-REQ-04 — Từ chối đăng nhập sai hoặc khóa (`AD-3`):** IF credentials fail or the user is `LOCKED`, THEN the auth service shall reject login.
- **E01-REQ-05 — Quản trị nhân sự phân cấp (`AD-3`):** WHEN `OWNER` updates staff or locks accounts, the user service shall store `scrypt` hashes.
- **E01-REQ-06 — Bảo vệ tuyến và ranh giới vai trò (`INV-5`):** IF `BARISTA` requests admin or report routes, THEN the server shall return HTTP 403.
- **E01-REQ-07 (OKR-4) — Xác thực PIN 6 số (`AD-4`, `INV-4`):** IF PIN fails 5 times, THEN the server shall lock checks and log `AuditLog`.

## Invariants & Boundaries

- Binding invariants: `INV-4` (Duyệt PIN và lý do hủy giảm), `INV-5` (Cô lập quyền pha chế).
- Must not change: Không mở API tự đăng ký tài khoản công khai; không sinh code bán hàng POS (`epic-02-pos-payment`) hay KDS (`epic-03-kds-sync`) ở Story này.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-01 | Truy vấn trực tiếp mọi bảng bằng vai trò Supabase `anon` / `authenticated` | 100% truy vấn bị từ chối bởi RLS deny-all | Vitest integration (Supabase PG) |
| E01-REQ-02 | Gọi `GET /api/v1/health` khi DB sẵn sàng và khi sai URL | Trả HTTP `200` / HTTP `503` | Vitest integration |
| E01-REQ-03 / E01-REQ-04 | Seed Owner, login đúng, login sai mật khẩu, login tài khoản `LOCKED` | Nhận cookie `HttpOnly` 12h; sai trả `401`; khóa trả `403`; logout xóa cookie và thu hồi phiên | Vitest + Playwright |
| E01-REQ-05 / E01-REQ-06 | `OWNER` tạo 4 vai trò; `MANAGER` thử sửa `OWNER`; `BARISTA` gọi `/api/v1/users` | Tạo đủ 4 vai trò hash `scrypt`; vượt quyền trả HTTP `403` | Vitest + Playwright |
| E01-REQ-07 | Nhập sai PIN 6 số 5 lần liên tiếp rồi thử tiếp bằng PIN đúng trong 5 phút | Lần 1–4 trả `401`; lần 5 khóa trả `429` và ghi `AuditLog`; hết 5 lần vẫn chặn PIN đúng | Vitest integration |

Verify: Chạy migration lên Supabase, seed 4 vai trò, đăng nhập kiểm tra chuyển hướng đúng vai trò trên `/login` → `/admin/staff`, khóa tài khoản cắt phiên tức thì và thử sai PIN 5 lần bị khóa 5 phút.

## References

- parent — _bmad-output/initiative-cafe-pos/tickets/epic-01-foundation-menu-tables/epic-01-foundation-menu-tables.md, section Requirements
- architecture — _bmad-output/initiative-cafe-pos/arch-spine-cafe-pos/arch-spine-cafe-pos.md, sections Design paradigm and boundaries, Invariants and decisions (`AD-1`..`AD-4`), Stack

## Notes

- Assumption: Cần chuỗi kết nối Supabase (`DATABASE_URL` và `DIRECT_DATABASE_URL`) trong `.env` cục bộ khi bắt đầu triển khai Story `1.1`.
