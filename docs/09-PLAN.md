# Kế hoạch thi công
> Vị trí viết: PM · Cập nhật: 2026-12-12 · Phụ thuộc: 02, 04, 05, 06, 07, 08

## 1. Định nghĩa hoàn thành chung (áp dụng mọi milestone)
- Lệnh `npm run check` (`06-KIEN-TRUC.md` mục 8) chạy thành công 0 lỗi lint, typecheck, test, build (`CLV-14`).
- Mọi TC của milestone đạt và ghi kết quả thật vào bảng trạng thái bên dưới.
- Migration chạy được từ cơ sở dữ liệu trống; seed chạy lặp lại được an toàn.
- Không có lỗi trong console trình duyệt ở mọi màn hình thuộc milestone.
- Không còn ghi chú công việc bỏ dở hoặc mã tạm trong mã nguồn của milestone.
- Nếu phát sinh thay đổi tài liệu thì đã cập nhật file sở hữu và ghi `CR-xx` vào `00-INDEX.md` trước khi sửa code.

## 2. Milestone

### M1: Khung dự án, Cơ sở dữ liệu, Đăng nhập & Quản lý ca cơ bản
- **Mục tiêu:** Dựng khung Next.js 16 + PostgreSQL 17, lệnh CHECK, health check, đăng nhập 4 vai trò và mở ca làm việc đầu tiên.
- **Phạm vi:** US-01, US-02 · SCR-01, SCR-06 (phần Mở ca) · API-01, API-02, API-03, API-04, API-05, API-07 · bảng: `users`, `sessions`, `login_rate_limits`, `shifts`, `idempotency_keys`, toàn bộ schema nền 14 bảng `0001_init.sql`
- **Phụ thuộc:** —
- **TC phải đạt:** TC-001, TC-002, TC-003, TC-004, TC-005, TC-006, TC-007, TC-031, TC-032
- **Hoàn thành riêng:** `npm run check` xanh; `npm run db:migrate && npm run db:seed` chạy từ DB trống thành công; mở được SCR-01 và đăng nhập đủ 4 vai trò.

### M2: Sơ đồ bàn & Lên đơn tại quầy (POS cơ bản)
- **Mục tiêu:** Hiển thị sơ đồ 20 bàn trạng thái Trống/Có khách và cho phép Thu ngân tạo đơn mới (bàn hoặc mang đi) kèm size, topping, ghi chú gửi pha chế an toàn chống bấm đúp.
- **Phạm vi:** US-03, US-04 · SCR-02, SCR-03 (tạo đơn mới) · API-08, API-09, API-22 · bảng: `cafe_tables`, `categories`, `menu_items`, `menu_item_sizes`, `toppings`, `orders`, `order_items`, `order_item_toppings`, `shifts`, `idempotency_keys`
- **Phụ thuộc:** M1
- **TC phải đạt:** TC-008, TC-009, TC-010, TC-011, TC-012, TC-013, TC-014, TC-034
- **Hoàn thành riêng:** Unit test `money.ts` đạt 100%; gửi trùng `Idempotency-Key` không tạo đơn thứ 2.

### M3: Nghiệp vụ tại quầy nâng cao, Thanh toán & In hóa đơn 80mm
- **Mục tiêu:** Hoàn thiện thêm món vào đơn mở, tách/gộp bàn, giảm giá có PIN Quản lý, hủy món/đơn có lý do, thanh toán 3 hình thức (Tiền mặt tính tiền thối, QR, Thẻ) và giao diện in nhiệt 80mm.
- **Phạm vi:** US-05, US-06, US-07, US-08 · SCR-03, SCR-04 · API-10, API-11, API-12, API-13, API-14, API-15, API-16, API-17 · bảng: `orders`, `order_items`, `order_item_toppings`, `cafe_tables`, `users`, `audit_logs`, `idempotency_keys`
- **Phụ thuộc:** M2
- **TC phải đạt:** TC-015, TC-016, TC-017, TC-018, TC-019, TC-020, TC-021, TC-033, TC-039, TC-040, TC-043, TC-048, TC-049, TC-050
- **Hoàn thành riêng:** Đo luồng E2E 3 món + thanh toán đạt ≤ 30 giây (`TC-015`); kiểm tra đồng thời 2 thu ngân thanh toán cùng bàn trả `ERR-409`.

### M4: Màn hình quầy pha chế (KDS) & Đồng bộ thời gian thực
- **Mục tiêu:** Xây dựng kênh SSE thời gian thực giữa quầy thu ngân và quầy pha chế, cập nhật tiến độ Chờ/Đang làm/Xong và bật/tắt nhanh món hết hàng.
- **Phạm vi:** US-09, US-10, US-12 (bật/tắt món hết hàng) · SCR-05 · API-18, API-19, API-20, API-21 · bảng: `orders`, `order_items`, `order_item_toppings`, `menu_items`
- **Phụ thuộc:** M2, M3
- **TC phải đạt:** TC-022, TC-023, TC-024, TC-036
- **Hoàn thành riêng:** Đơn mới hiện ở SCR-05 và trạng thái `Xong` đồng bộ về SCR-02/SCR-03 trong ≤ 2 giây.

### M5: Quản lý thực đơn, Bàn, Nhân viên & Chốt ca đối soát
- **Mục tiêu:** Hoàn chỉnh toàn bộ trang quản trị danh mục, món, size, topping, bàn, nhân viên/PIN và chức năng chốt ca đối soát tiền mặt cuối ca.
- **Phạm vi:** US-11, US-12 (quản lý bàn), US-13, US-14 · SCR-06 (chốt ca & lịch sử), SCR-07, SCR-08, SCR-09, SCR-10 · API-06, API-23, API-24, API-25, API-26, API-27, API-28, API-29, API-30, API-31, API-32, API-33, API-34, API-35, API-39 · bảng: `categories`, `menu_items`, `menu_item_sizes`, `toppings`, `cafe_tables`, `users`, `sessions`, `login_rate_limits`, `shifts`, `orders`, `audit_logs`
- **Phụ thuộc:** M1, M3, M4
- **TC phải đạt:** TC-025, TC-026, TC-027, TC-028, TC-029, TC-035, TC-051
- **Hoàn thành riêng:** Đổi giá món không ảnh hưởng đơn cũ; khóa `owner` cuối cùng bị chặn; chốt ca chặn khi còn đơn mở.

### M6: Báo cáo, Kiểm thử phi chức năng, Sao lưu & Chuẩn bị deploy
- **Mục tiêu:** Hoàn thiện báo cáo doanh thu, món bán chạy, danh sách đơn hủy; nghiệm thu toàn bộ NFR, bảo mật, diễn tập sao lưu/khôi phục và viết `HANDOFF.md`.
- **Phạm vi:** US-15, US-16 · SCR-11, SCR-12 · API-36, API-37, API-38 · bảng: `orders`, `order_items`, `shifts`, `audit_logs`, `users`, `cafe_tables`
- **Phụ thuộc:** M5
- **TC phải đạt:** TC-030, TC-037, TC-038, TC-041, TC-042, TC-044, TC-045, TC-046, TC-047 (cùng toàn bộ hồi quy TC-001..TC-051)
- **Hoàn thành riêng:** Hoàn thành toàn bộ smoke test (`08-TEST-CASES.md` mục 3), xác nhận sao lưu/khôi phục thành công, hoàn thiện hướng dẫn tự deploy trong `13-DEPLOYMENT.md` và `HANDOFF.md`.

## 3. Trạng thái
| Milestone | Trạng thái | TC đạt / tổng | Người làm | Ghi chú |
|---|---|---|---|---|
| M1 | CHƯA BẮT ĐẦU | 0 / 9 | — | Khung dự án, DB, đăng nhập & mở ca |
| M2 | CHƯA BẮT ĐẦU | 0 / 8 | — | Sơ đồ bàn & lên đơn POS |
| M3 | CHƯA BẮT ĐẦU | 0 / 14 | — | Tách/gộp bàn, giảm giá PIN, hủy, thanh toán 3 hình thức & in 80mm |
| M4 | CHƯA BẮT ĐẦU | 0 / 4 | — | Quầy pha chế KDS & đồng bộ SSE |
| M5 | CHƯA BẮT ĐẦU | 0 / 7 | — | Quản lý menu, bàn, nhân viên & chốt ca |
| M6 | CHƯA BẮT ĐẦU | 0 / 9 | — | Báo cáo, NFR, sao lưu & chuẩn bị deploy (tổng 51 TC) |
*(Trạng thái: `CHƯA BẮT ĐẦU` · `ĐANG LÀM` · `XONG` · `CLAUDE TIẾP QUẢN`)*
