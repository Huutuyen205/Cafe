---
type: epic
title: "Quầy pha chế KDS & Đồng bộ thời gian thực"
parent: initiative-cafe-pos
covers: [CAP-3]
okrs: [OKR-2]
invariants: [INV-3, INV-5]
sources:
  - _bmad-output/initiative-cafe-pos/initiative-cafe-pos.md
  - _bmad-output/initiative-cafe-pos/prd-cafe-pos/prd-cafe-pos.md
companions:
  - _bmad-output/initiative-cafe-pos/arch-spine-cafe-pos/arch-spine-cafe-pos.md
after: [epic-01-foundation-menu-tables, epic-02-pos-payment]
refined: false
risk: medium
---

# Quầy pha chế KDS & Đồng bộ thời gian thực

## Description

Xây dựng màn hình quầy pha chế KDS nền tối tương phản cao cho máy tính bảng, nhận phiếu món theo thứ tự FIFO qua SSE nội bộ kèm fallback polling 2 giây, cho phép đổi trạng thái `Chờ → Đang làm → Xong` phản hồi về quầy POS và báo hết món 1 chạm (`CAP-3`).

## Outcome

Pha chế nhìn thấy ngay phiếu mới trong `<= 2 giây` (`OKR-2`) không cần hỏi miệng thu ngân, và thu ngân thấy tiến độ từng món đã xong trên POS.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-2 | Tỷ lệ phiếu món xuất hiện trên KDS trong `<= 2 giây` | Chưa có (mới) | `>= 98%` `<= 3 giây` | `>= 99.5%` `<= 2 giây` | `>= 99.9%` `<= 1 giây` | Log timestamp gửi đơn tới ACK client KDS | Chờ tách Story |

## Invariants

- **INV-3 — Chặn món hết hàng:** IF a `MenuItem` or `Modifier` is marked unavailable, THEN the ordering service shall reject adding that item to any new `Order`.
- **INV-5 — Cô lập quyền pha chế:** IF a `Barista` session requests payment, user administration, or financial report endpoints, THEN the backend handler shall reject the request with HTTP 403.

## Done when

- Đơn gửi từ POS hiện trên màn hình KDS trong `<= 2 giây` qua SSE/polling fallback; thao tác `Đang làm` / `Xong` phản hồi lại POS; nút báo hết món khóa ngay món đó ở POS; tài khoản `BARISTA` không truy cập được POS/Admin/Reports (`INV-5`).

## Boundaries

- Non-goal: Màn hình chia nhiều quầy pha chế tách riêng hoặc điều phối máy in nhãn tem tự động ở V1.

## References

- parent — _bmad-output/initiative-cafe-pos/initiative-cafe-pos.md, section Capabilities
- companion — _bmad-output/initiative-cafe-pos/arch-spine-cafe-pos/arch-spine-cafe-pos.md, section Invariants and decisions (`AD-6`)

## Notes

- Open question: `OQ-3` — Ngưỡng màu SLA thẻ KDS (`5 phút` vàng / `10 phút` đỏ), Owner: Chủ quán + Pha chế; chốt trước khi khởi công `epic-03-kds-sync`.
