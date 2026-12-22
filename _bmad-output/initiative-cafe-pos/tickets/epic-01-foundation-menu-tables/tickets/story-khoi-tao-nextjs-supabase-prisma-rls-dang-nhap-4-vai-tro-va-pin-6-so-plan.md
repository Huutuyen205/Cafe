---
story: 1.1
epic: epic-01-foundation-menu-tables
status: built
created: "2026-12-15"
updated: "2026-12-15"
---

# Implementation Plan — Story 1.1

## Scope
Khởi tạo dự án đơn khối Next.js 16 App Router + Prisma 7 (`@prisma/adapter-pg` cho Supabase PostgreSQL với RLS deny-all cho `anon`/`authenticated`), xác thực session `HttpOnly` 4 vai trò (`OWNER`, `MANAGER`, `CASHIER`, `BARISTA`), quản trị nhân sự phân cấp, PIN 6 số chống thử sai 5 lần và giao diện tông nâu cà phê & kem.

## Verification Checklist
- [x] `npm run lint` (0 errors, 0 warnings)
- [x] `npm run typecheck`
- [x] `npm run test` (unit/policy/crypto tests)
- [x] `npm run build`
- [ ] Supabase PostgreSQL migration + seed (đợi cấu hình `.env` với chuỗi kết nối Supabase từ Dashboard)
