---
id: 3
type: story
title: "Quản trị khu vực và sơ đồ 20 bàn theo trạng thái"
parent: epic-01-foundation-menu-tables
covers: [E01-REQ-11, E01-REQ-12]
okrs: [OKR-1]
invariants: [INV-5]
context:
  - _bmad-output/initiative-cafe-pos/arch-spine-cafe-pos/arch-spine-cafe-pos.md
  - _bmad-output/initiative-cafe-pos/prd-cafe-pos/prd-cafe-pos.md
after: [1, 2]
refined: true
hitl: false
risk: medium
---

# Quản trị khu vực và sơ đồ 20 bàn theo trạng thái

## Description

Xây dựng API và giao diện quản trị khu vực cùng sơ đồ **20 bàn** (`Tầng 1`, `Sân vườn`, `Tầng 2`) trên nền tông nâu cà phê & kem, lọc theo khu vực và trạng thái `EMPTY`/`OCCUPIED`, đồng thời khóa thao tác tắt/xóa bàn khi bàn đang có khách (`E01-REQ-12`).

## Requirements

- **E01-REQ-11 (OKR-1) — Quản trị khu vực và sơ đồ 20 bàn (`AD-1`):** WHEN `OWNER` saves an `Area` or `Table`, the floorplan service shall persist 20 tables.
- **E01-REQ-12 — Chặn vô hiệu hóa bàn đang có khách:** IF a `Table` is `OCCUPIED`, THEN the floorplan service shall reject disabling that `Table`.

## Invariants & Boundaries

- Binding invariants: `INV-5` (Cô lập quyền pha chế — `BARISTA` bị chặn API quản trị bàn).
- Must not change: Chưa gắn luồng mở/tách/gộp đơn (`epic-02-pos-payment`) vào nút bấm bàn; giữ nguyên cấu trúc bảng và seed 20 bàn.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-11 | Xem sơ đồ 20 bàn ở `390px`/`1280px`; Quản lý thêm bàn hoặc đổi tên khu vực | Hiển thị đủ 20 bàn đúng khu vực; cập nhật lưu DB thành công | Vitest + Playwright |
| E01-REQ-12 | Thử vô hiệu hóa hoặc xóa một bàn đang ở trạng thái `OCCUPIED` | Server từ chối với HTTP `409`, trạng thái bàn giữ nguyên | Vitest integration |

Verify: Mở trang sơ đồ 20 bàn lọc qua 3 khu vực (`Tầng 1`, `Sân vườn`, `Tầng 2`), chỉnh sửa thông tin 1 bàn trống và xác minh hệ thống chặn tắt bàn đang `OCCUPIED`.

## References

- parent — _bmad-output/initiative-cafe-pos/tickets/epic-01-foundation-menu-tables/epic-01-foundation-menu-tables.md, section Requirements
- architecture — _bmad-output/initiative-cafe-pos/arch-spine-cafe-pos/arch-spine-cafe-pos.md, sections Consistency conventions, Capability map
