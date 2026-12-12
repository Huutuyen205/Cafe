# Ma trận truy vết
> Vị trí viết: QA · Cập nhật: 2026-12-12 · Phụ thuộc: 01, 02, 03, 04, 05, 06, 07, 08, 09, 10, 11, 12, 13

## 1. Ma trận

| MT | US | AC | BR | SCR | API | Bảng DB | TC | Milestone |
|---|---|---|---|---|---|---|---|---|
| (Hệ thống) | — | — | — | — | API-01 | — | TC-001, TC-038 | M1 |
| MT-03 | US-01 | AC-01.1, AC-01.2, AC-01.3 | BR-14 | SCR-01 | API-02, API-03, API-04 | `users`, `sessions` | TC-002, TC-003, TC-004, TC-005, TC-031, TC-047 | M1 |
| MT-03 | US-02 | AC-02.1, AC-02.2 | BR-03, BR-10 | SCR-06 | API-05, API-07 | `shifts`, `idempotency_keys` | TC-006, TC-007 | M1 |
| MT-01 | US-03 | AC-03.1, AC-03.2 | BR-01 | SCR-02 | API-08, API-07 | `cafe_tables`, `orders`, `order_items`, `shifts` | TC-008, TC-009, TC-045 | M2 |
| MT-01, MT-02, MT-04 | US-04 | AC-04.1, AC-04.2, AC-04.3 | BR-01, BR-03, BR-08, BR-10, BR-15 | SCR-03 | API-09, API-22 | `orders`, `order_items`, `order_item_toppings`, `menu_items`, `menu_item_sizes`, `toppings`, `categories`, `shifts`, `idempotency_keys` | TC-010, TC-011, TC-012, TC-013, TC-014, TC-034, TC-043 | M2 |
| MT-01, MT-03 | US-05 | AC-05.1, AC-05.2, AC-05.3 | BR-04, BR-10 | SCR-02, SCR-03 | API-10, API-11, API-14, API-15 | `orders`, `order_items`, `order_item_toppings`, `cafe_tables`, `audit_logs`, `idempotency_keys` | TC-016, TC-017, TC-040 | M3 |
| MT-03 | US-06 | AC-06.1, AC-06.2 | BR-01, BR-05, BR-14 | SCR-03 | API-12 | `orders`, `users`, `audit_logs`, `idempotency_keys` | TC-018, TC-019, TC-035 | M3 |
| MT-01, MT-03, MT-04 | US-07 | AC-07.1, AC-07.2, AC-07.3 | BR-01, BR-06, BR-10 | SCR-03, SCR-04 | API-10, API-13 | `orders`, `order_items`, `cafe_tables`, `idempotency_keys` | TC-015, TC-021, TC-039, TC-041 | M3 |
| MT-03 | US-08 | AC-08.1, AC-08.2 | BR-07 | SCR-03 | API-16, API-17 | `orders`, `order_items`, `users`, `audit_logs`, `idempotency_keys` | TC-020, TC-033, TC-035 | M3 |
| MT-02 | US-09 | AC-09.1, AC-09.2 | BR-11 | SCR-05 | API-18, API-19, API-21 | `orders`, `order_items`, `order_item_toppings` | TC-022, TC-023, TC-032, TC-036, TC-042, TC-046 | M4 |
| MT-02 | US-10 | AC-10.1 | BR-11 | SCR-02, SCR-03, SCR-05 | API-08, API-10, API-19, API-21 | `orders`, `order_items` | TC-022, TC-023 | M4 |
| MT-03 | US-11 | AC-11.1, AC-11.2, AC-11.3 | BR-08, BR-09 | SCR-07, SCR-08 | API-22, API-23, API-24, API-25, API-26, API-27, API-28, API-29 | `categories`, `menu_items`, `menu_item_sizes`, `toppings`, `audit_logs` | TC-025, TC-026, TC-035 | M5 |
| MT-01 | US-12 | AC-12.1, AC-12.2 | BR-09 | SCR-05, SCR-07, SCR-09 | API-20, API-21, API-30, API-31, API-32 | `menu_items`, `cafe_tables`, `orders` | TC-024, TC-027 | M4, M5 |
| MT-03 | US-13 | AC-13.1, AC-13.2 | BR-13 | SCR-10 | API-33, API-34, API-35 | `users`, `sessions`, `audit_logs` | TC-028, TC-035 | M5 |
| MT-03 | US-14 | AC-14.1, AC-14.2 | BR-12 | SCR-06 | API-06, API-07, API-39 | `shifts`, `orders`, `audit_logs`, `idempotency_keys` | TC-029 | M5 |
| MT-03 | US-15 | AC-15.1, AC-15.2 | BR-01, BR-02 | SCR-11 | API-36 | `orders`, `shifts` | TC-030, TC-042 | M6 |
| MT-03 | US-16 | AC-16.1, AC-16.2 | BR-02, BR-07 | SCR-11, SCR-12 | API-37, API-38 | `orders`, `order_items`, `audit_logs`, `users`, `cafe_tables` | TC-030, TC-037, TC-044, TC-045 | M6 |

## 2. Kiểm tra ngược
- SCR không thuộc US nào: Không có (tất cả `SCR-01..SCR-12` đều thuộc ít nhất một US).
- API không màn hình nào gọi (ngoài API hệ thống): Không có (`API-01` là health check hệ thống; `API-02..API-39` đều được gọi trong phần "Dữ liệu màn hình" của `04-UI-UX.md`).
- Bảng không API nào dùng: Không có (cả 13 bảng trong `05-DATABASE.md` gồm `users`, `sessions`, `categories`, `menu_items`, `menu_item_sizes`, `toppings`, `cafe_tables`, `shifts`, `orders`, `order_items`, `order_item_toppings`, `audit_logs`, `idempotency_keys` đều được API sử dụng).
- US chưa có milestone: Không có (cả `US-01..US-16` đã xếp vào `M1..M6`).
