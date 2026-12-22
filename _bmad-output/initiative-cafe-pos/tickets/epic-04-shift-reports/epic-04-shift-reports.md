---
type: epic
title: "Quản lý ca, Chốt ca mù & Báo cáo kiểm soát"
parent: initiative-cafe-pos
covers: [CAP-4, CAP-5]
okrs: [OKR-3, OKR-4]
invariants: [INV-1, INV-5, INV-6]
sources:
  - _bmad-output/initiative-cafe-pos/initiative-cafe-pos.md
  - _bmad-output/initiative-cafe-pos/prd-cafe-pos/prd-cafe-pos.md
companions:
  - _bmad-output/initiative-cafe-pos/arch-spine-cafe-pos/arch-spine-cafe-pos.md
after: [epic-01-foundation-menu-tables, epic-02-pos-payment]
refined: false
risk: medium
---

# Quản lý ca, Chốt ca mù & Báo cáo kiểm soát

## Description

Hoàn thiện quy trình Mở ca, **Chốt ca mù** (nhập tiền thực đếm trước khi hiện sổ sách & tính chênh lệch, cho phép đóng ca khi còn bàn trả sau đang mở và bàn giao sang ca sau), cùng bộ báo cáo doanh thu ngày/ca/phương thức, món bán chạy, danh sách đơn đã hủy và nhật ký `AuditLog` (`CAP-4`, `CAP-5`).

## Outcome

Quán đối soát chính xác tiền mặt cuối mỗi ca làm việc (`OKR-3`) và Chủ quán/Quản lý kiểm tra toàn bộ đơn hủy, giảm giá hoặc chênh lệch tiền mặt qua `AuditLog` bất biến (`OKR-4`).

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-3 | Tỷ lệ ca lệch tiền mặt `<= 10.000 đ` | Chưa có (mới) | `>= 90%` ca | `>= 97%` ca | `100%` ca | Biên bản `Shift` (`variance`) | Chờ tách Story |
| OKR-4 | Tỷ lệ đơn hủy/giảm có lý do và người duyệt PIN | Chưa có (mới) | `100%` | `100%` kèm tổng hợp cuối ca | `100%` và hủy `< 1%` | Đối chiếu `AuditLog` và `Order` | Chờ tách Story |

## Invariants

- **INV-1 — Mở ca trước khi bán:** The POS service shall require an active open `Shift` before creating or settling any `Order`.
- **INV-5 — Cô lập quyền pha chế:** IF a `Barista` session requests payment, user administration, or financial report endpoints, THEN the backend handler shall reject the request with HTTP 403.
- **INV-6 — Bảo toàn sổ sách:** The persistence service shall reject hard deletion of any paid `Order`, closed `Shift`, or `AuditLog` record.

## Done when

- Mở ca và chốt ca mù ghi nhận chênh lệch chính xác theo tổng thu tiền mặt (`CASH`); bàn giao được danh sách bàn đang mở sang ca kế tiếp; báo cáo ngày/ca/phương thức thanh toán, món bán chạy và `AuditLog` chỉ mở cho Quản lý/Chủ quán theo múi giờ `Asia/Ho_Chi_Minh`.

## Boundaries

- Non-goal: Báo cáo thuế kế toán chuyên sâu, tính lương chấm công nhân viên và xuất hóa đơn điện tử.

## References

- parent — _bmad-output/initiative-cafe-pos/initiative-cafe-pos.md, section Capabilities
- companion — _bmad-output/initiative-cafe-pos/arch-spine-cafe-pos/arch-spine-cafe-pos.md, sections Invariants and decisions (`AD-7`, `AD-8`)

## Notes

- Decision (2026-12-15): Cho phép đóng ca khi vẫn còn bàn trả sau đang mở và bàn giao danh sách bàn đang mở sang ca kế tiếp.
