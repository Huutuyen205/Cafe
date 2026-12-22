---
id: 2
type: story
title: "Quản trị thực đơn VND, kích cỡ, topping và bật-tắt hết món tức thì"
parent: epic-01-foundation-menu-tables
covers: [E01-REQ-08, E01-REQ-09, E01-REQ-10]
okrs: [OKR-1]
invariants: [INV-2, INV-3]
context:
  - _bmad-output/initiative-cafe-pos/arch-spine-cafe-pos/arch-spine-cafe-pos.md
  - _bmad-output/initiative-cafe-pos/prd-cafe-pos/prd-cafe-pos.md
after: [1]
refined: true
hitl: false
risk: medium
---

# Quản trị thực đơn VND, kích cỡ, topping và bật-tắt hết món tức thì

## Description

Xây dựng bộ API và trang quản trị `/admin/menu` (tông nâu cà phê & kem) cho phép Chủ quán/Quản lý tạo và sửa danh mục đồ uống, món với giá nguyên VND, kích cỡ (`SizeOption`), topping (`Modifier`), ngừng bán dạng `ARCHIVED` và bật-tắt trạng thái còn/hết món tức thì (`INV-3`).

## Requirements

- **E01-REQ-08 — Quản trị danh mục, món VND và kích cỡ (`INV-2`):** WHEN `OWNER` saves a `Category` or `MenuItem`, the catalog service shall store integer VND prices.
- **E01-REQ-09 — Quản trị Topping và ngừng bán Archived (`INV-2`):** IF `OWNER` retires a `MenuItem`, THEN the catalog service shall set status to `ARCHIVED`.
- **E01-REQ-10 (OKR-1) — Bật tắt hết món tức thì (`INV-3`, `AD-6`):** WHEN stock toggles on `MenuItem` or `Modifier`, the catalog service shall emit an event.

## Invariants & Boundaries

- Binding invariants: `INV-2` (Tiền nguyên VND và ảnh chụp giá), `INV-3` (Chặn món hết hàng).
- Must not change: Không sửa dữ liệu `users` / `sessions` ở Story 1.1; không cho phép `CASHIER` thêm/xóa món trong danh mục.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-08 | Lưu danh mục và món giá `35000`, size `L (+8000)`; thử nhập giá âm `-1000` | Giá hợp lệ lưu `201/200`; giá âm bị Zod từ chối `400` | Vitest + Playwright |
| E01-REQ-09 | Ngừng bán một món trên `/admin/menu` và sửa giá một món khác | Món chuyển sang `ARCHIVED`, không bị xóa cứng khỏi DB | Vitest integration |
| E01-REQ-10 | Tắt trạng thái còn hàng của 1 món và 1 topping | Cờ `OUT_OF_STOCK` lưu ngay và phát sự kiện đồng bộ stock | Vitest + Playwright |

Verify: Đăng nhập Chủ quán vào `/admin/menu`, tạo mới 1 món có Size M/L + Topping, bật hết hàng rồi mở lại trên trình duyệt ở `390px` và `1280px`.

## References

- parent — _bmad-output/initiative-cafe-pos/tickets/epic-01-foundation-menu-tables/epic-01-foundation-menu-tables.md, section Requirements
- architecture — _bmad-output/initiative-cafe-pos/arch-spine-cafe-pos/arch-spine-cafe-pos.md, sections Consistency conventions, Invariants and decisions (`AD-5`, `AD-6`)
