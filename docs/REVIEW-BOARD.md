# REVIEW BOARD
KẾT LUẬN: ĐẠT
Giai đoạn: TÀI LIỆU · Vòng: 4 (Hội đồng 4 model xác nhận sau sửa) · Cập nhật: 2026-12-12

## Thành viên Hội đồng Đa Model trong Antigravity
- **Pro Reviewer** (`Tech Lead & Backend`) — `05`, `06`, `07`, `10`, `13`, `00`
- **Flash Reviewer** (`Security & QA`) — `02`, `03`, `04`, `08`, `09`, `11`, `14`
- **Flash-Lite Reviewer** (`PO, BA & UX`) — `01`, `02`, `03`, `04`, `09`, `12`
- **Inherit Reviewer** (`Người thi công & Phản biện đối lập`) — đối chiếu chéo toàn bộ `00..14` & `DANH-GIA-NOI-BO.md`

## Điểm theo file (Sau kiểm tra xác nhận Vòng 4)
| File | Đúng ý sếp | Đầy đủ | Nhất quán | Cụ thể | Khả thi | Nhận xét ngắn |
|---|---|---|---|---|---|---|
| `00-INDEX.md` | 5 | 5 | 5 | 5 | 5 | Cập nhật đủ CR-01..CR-03 và điểm hội đồng sau kiểm tra |
| `01-TAM-NHIN.md` | 5 | 5 | 5 | 5 | 5 | Bám sát `YEU-CAU-GOC.md`, mục tiêu đo được đầy đủ |
| `02-SPEC.md` | 5 | 5 | 5 | 5 | 5 | Đầy đủ AC, biểu mẫu khớp DB/API và quy định PIN/mang đi |
| `03-NGHIEP-VU.md` | 5 | 5 | 5 | 5 | 5 | `BR-01..15` chặt chẽ, đã sửa chữ `open hoặc paid` ở mục 5 |
| `04-UI-UX.md` | 5 | 5 | 5 | 5 | 5 | Đủ `SCR-01..12`, đơn mang đi mở, nút xóa `SCR-08`, `PinApprovalModal` |
| `05-DATABASE.md` | 5 | 5 | 5 | 5 | 5 | DDL PostgreSQL 17 14 bảng và seed `pgcrypto` chạy hợp lệ từ DB trống |
| `06-KIEN-TRUC.md` | 5 | 5 | 5 | 5 | 5 | Đầy đủ chuẩn EMVCo VietQR, `create-owner.ts`, `env.ts` và SSE `globalThis` |
| `07-API.md` | 5 | 5 | 5 | 5 | 5 | 39 API nhất quán response/lỗi, bảo toàn KDS/tách gộp bàn/báo cáo |
| `08-TEST-CASES.md` | 5 | 5 | 5 | 5 | 5 | Phủ kín `TC-001..TC-051` cho AC, BR, SEC, NFR và ERR |
| `09-PLAN.md` | 5 | 5 | 5 | 5 | 5 | Khớp chính xác 51 TC và 14 bảng DB qua `M1..M6` |
| `10-PHI-CHUC-NANG.md` | 5 | 4 | 5 | 5 | 5 | Số liệu đo rõ ràng và đồng bộ giữ log `≥ 30 ngày` với `13` |
| `11-BAO-MAT.md` | 5 | 5 | 5 | 5 | 5 | Đóng hết lỗ hổng PIN, CSRF, cookie `Secure`, rate limit và SSE |
| `12-RUI-RO.md` | 4 | 4 | 4 | 4 | 4 | Đủ giả định, `Q-01..06` và rủi ro thực tế |
| `13-DEPLOYMENT.md` | 5 | 5 | 5 | 5 | 5 | Đủ 13 biến môi trường, `create-owner`, Docker `@db` và restore sạch |
| `14-TRUY-VET.md` | 5 | 5 | 5 | 5 | 5 | Truy vết đầy đủ US/AC/BR/SCR/API/14 bảng DB + bảng NFR và SEC |

*(Điểm thấp nhất trên toàn bộ Hội đồng sau Vòng 4: **4 / 5**.)*

## Biên bản tranh luận giữa các model (Vòng 2)
1. **Tranh luận `RV-07` (Thêm/hủy món trên đơn đã có giảm giá — `Flash` vs `Pro` vs `Flash-Lite`):**
   - *Vòng 1:* `Pro` đề xuất tự tính lại `discount_vnd` theo `%` hiện có; `Flash` phản bác vì Thu ngân có thể xin duyệt giảm 50% cho 1 món nhỏ rồi tự thêm 10 món qua `API-11` mà Quản lý không hay biết.
   - *Vòng 2:* `Pro`, `Inherit` và `Flash-Lite` đều đồng thuận với bằng chứng bảo mật của `Flash` (`11-BAO-MAT.md` mục 4 và `BR-04`). **Phán quyết:** Đặt lại đủ 5 cột `discount_*` về `0`/`NULL` và ghi `audit_logs` (`reset_discount_on_modify`) bất cứ khi nào `API-11` hoặc `API-17` thay đổi món trên đơn đang giảm giá.
2. **Tranh luận `RV-14` (Bắt buộc PIN với Quản lý/Chủ quán khi giảm giá — `Inherit/Pro` vs `Flash-Lite`):**
   - `Flash-Lite` đề xuất bắt PIN mọi vai trò; `Pro`, `Flash` và `Inherit` dẫn chứng `03-NGHIEP-VU.md` `BR-05` và `API-16`/`API-17` đều đã cho `manager`/`owner` xác nhận theo phiên để giữ tốc độ ≤ 30 giây (`MT-01`), chỉ bắt `approver_id` + `approver_pin` khi người thao tác là `cashier`. **Phán quyết:** Thống nhất `02-SPEC.md`, `API-12` và `11-BAO-MAT.md` theo `BR-05`.
3. **Tranh luận `RV-23`, `RV-24`, `RV-25`, `RV-26` (Đề xuất của `Flash-Lite` bị 3 model còn lại bác bỏ 3-1):**
   - `RV-23` (đổi `F2` chọn bàn, `Enter` thanh toán): `Pro`, `Flash`, `Inherit` bác bỏ vì `F2` đã gán tìm món ở `SCR-03` (`04-UI-UX.md` mục 1) và `Enter` thanh toán gây bấm nhầm sai tiền.
   - `RV-24` (thêm màn hình lịch sử toàn bộ hóa đơn `paid` để in lại): `Pro`, `Flash`, `Inherit` bác bỏ vì `YEU-CAU-GOC.md` không yêu cầu tra cứu hóa đơn `paid` và `SCR-04` đã có nút `"In hóa đơn"` in lại ngay.
   - `RV-25` (chia ngưỡng `< 20%` cho Quản lý, `>= 20%` cho Chủ quán): `Pro`, `Flash`, `Inherit` bác bỏ vì `YEU-CAU-GOC.md` ghi rõ *"chỉ Quản lý trở lên được duyệt"*, không chia ngưỡng.
   - `RV-26` (`L-04`, `L-05`): `Pro`, `Flash`, `Inherit` bác bỏ vì `SCR-03` & `MoneyInput` (`04-UI-UX.md` mục 5) đã có đủ 4 nút mệnh giá `50.000/100.000/200.000/500.000`, đồng thời `L-05` dẫn nhầm `Q-03`/`Q-04` và đòi thêm trạng thái trung gian trái quy trình không webhook (`BR-06`).

## File do Hội đồng tiếp quản
Chưa có (Đội viết đã tự xử lý toàn bộ mục sửa và được `Pro` + `Flash` kiểm tra lại đạt 100%).

## Cần sếp xem
- `Q-01`: Giá menu đã gồm VAT (`0%` cộng thêm) — phương án mặc định đang áp dụng trong `03-NGHIEP-VU.md` (`BR-01`).
- `Q-02`: Giảm giá `%` làm tròn nửa lên đến `1.000 đ` — đang áp dụng trong `BR-01`.
- `Q-03`: Quản lý/Chủ quán duyệt giảm giá và hủy đơn tại máy thu ngân bằng cách chọn `approver_id` + nhập PIN 6 số — đang áp dụng trong `BR-05`, `BR-07`.
- `Q-04`: Cấu hình tài khoản ngân hàng VietQR qua biến môi trường (`ENV-06..08`) — đang áp dụng trong `06-KIEN-TRUC.md`, `13-DEPLOYMENT.md`.
- `Q-05`: Không cho chốt ca khi còn bàn hoặc đơn `Mang đi` trạng thái `open` — đang áp dụng trong `BR-12`.
- `Q-06`: In nhiệt 80mm qua trình duyệt (`@media print` tại `SCR-04`) — đang áp dụng trong `04-UI-UX.md`.

## Các mục
| ID | Mức | File / vị trí trong file | Góc nhìn | Vấn đề | Đề xuất sửa | Người xử lý | Trạng thái | Ghi chú |
|---|---|---|---|---|---|---|---|---|
| RV-01 | Nghiêm trọng | 05-DATABASE / Mục 6 | Pro | Chuỗi bcrypt hash trong `0001_seed.sql` là giả/sai plaintext (`"B4c0/\/"`), chạy seed không đăng nhập và duyệt PIN được | Dùng `crypt(..., gen_salt('bf', ...))` của `pgcrypto` trong `0001_seed.sql` và đặt PIN khác nhau cho `chuquan` (`123456`) và `quanly01` (`654321`) | Gemini | ĐÓNG | `Pro` đã kiểm tra lại `05-DATABASE` mục 6: ĐẠT |
| RV-02 | Nghiêm trọng | 07-API / API-18,19; 03-NGHIEP-VU / BR-11 | Pro | KDS chỉ lấy đơn `open`; đơn `Mang đi` trả tiền trước (`paid`) biến mất khỏi màn hình pha chế | Cho KDS đọc và chuyển tiến `waiting->making->done` với cả đơn `open` và `paid` (chỉ chặn `merged`, `cancelled`) | Gemini | ĐÓNG | `Pro` đã kiểm tra `API-18/19`, `BR-11`, `SCR-05`: ĐẠT |
| RV-03 | Nghiêm trọng | 05-DATABASE; 07-API / API-12,16,17; 11-BAO-MAT | Flash, Inherit, Pro | Thiếu `approver_id` khi duyệt PIN và thiếu mốc thời gian cửa sổ 15 phút trên `users` | Thêm `approver_id` vào biểu mẫu/API/modal duyệt PIN, trả `approvers[]` ở `API-07`, thêm `first_failed_login_at`, `first_failed_pin_at` vào `users` | Gemini | ĐÓNG | `Pro` & `Flash` kiểm tra lại: ĐẠT |
| RV-04 | Nghiêm trọng | 07-API / API-17; 03-NGHIEP-VU / BR-07 | Flash, Inherit | `API-17` thiếu kiểm tra PIN khi Thu ngân hủy món `waiting` cuối cùng làm tự hủy cả đơn | Bắt buộc `approver_id` + `approver_pin` khi `cashier` hủy món cuối cùng khác `cancelled` của đơn dù ở `waiting` | Gemini | ĐÓNG | `Flash` đã kiểm tra `BR-07`, `API-17`, `TC-050`: ĐẠT |
| RV-05 | Nghiêm trọng | 07-API / API-08; 04-UI-UX / SCR-02 | Inherit | Không có API và UI hiển thị đơn `Mang đi` đang `open` (`table_id IS NULL`) sau khi Thu ngân rời `SCR-03` | Trả kèm `takeaway_orders[]` ở `API-08` và thêm dải `"Đơn mang đi đang mở"` trên `SCR-02` | Gemini | ĐÓNG | `Flash` đã kiểm tra `API-08`, `SCR-02`, `TC-008`: ĐẠT |
| RV-06 | Nghiêm trọng | 07-API / API-14,15; 03-NGHIEP-VU / BR-04 | Flash, Inherit, Pro | Tách/gộp bàn thiếu xóa 5 cột `discount_*` + `audit_logs`; `API-14` thiếu `pg_advisory_xact_lock` và copy topping | Đặt lại đủ 5 cột `discount_*`, ghi `audit_logs`, thêm lock sinh `order_number` và nhân bản `order_item_toppings` ở `API-14` | Gemini | ĐÓNG | `Pro` & `Flash` kiểm tra `API-14/15`, `BR-04`: ĐẠT |
| RV-07 | Nghiêm trọng | 07-API / API-11,17; 03-NGHIEP-VU / BR-05 | Flash (Pro, Inherit đồng thuận) | Giữ nguyên giảm giá khi thêm/hủy món tạo lỗ hổng xin giảm 50% trên 1 món nhỏ rồi thêm nhiều món | Khi `API-11` hoặc `API-17` sửa đơn đang có `discount_vnd > 0`, tự đặt lại 5 cột `discount_*` về `0`/`NULL` và ghi `audit_logs` (`reset_discount_on_modify`) | Gemini | ĐÓNG | `Pro` & `Flash` kiểm tra `API-11/17`, `BR-05`, `TC-050`: ĐẠT |
| RV-08 | Nghiêm trọng | 07-API / API-09 | Pro | Write skew giữa `API-06` (chốt ca `FOR UPDATE`) và `API-09` (đọc ca không khóa) | Khóa dòng ca mở trong `API-09` bằng `SELECT id FROM shifts WHERE status = 'open' FOR SHARE` | Gemini | ĐÓNG | `Pro` đã kiểm tra `05` và `API-09`: ĐẠT |
| RV-09 | Nghiêm trọng | 13-DEPLOYMENT; 06-KIEN-TRUC | Pro | Thiếu script tạo Chủ quán production, `ENV-01` dùng `@localhost` lệch Docker `@db`, lệnh restore `psql` lỗi khi DB có bảng cũ | Thêm `scripts/create-owner.ts`, tách `@db:5432` cho Docker, sửa lệnh restore dùng `DROP SCHEMA public CASCADE; CREATE SCHEMA public;` + `-v ON_ERROR_STOP=1` | Gemini | ĐÓNG | `Pro` đã kiểm tra `06` và `13`: ĐẠT |
| RV-10 | Nghiêm trọng | 07-API / API-09; 04-UI-UX / SCR-03 | Inherit | `API-09` thiếu `qr_config`, `shop_info` và cấu trúc `order` đầy đủ khiến đơn mới tạo không dựng được VietQR ngay | Trả `{ order: <giống API-10>, qr_config, shop_info }` ở `API-09` | Gemini | ĐÓNG | `Flash` đã kiểm tra `API-09` và `SCR-03`: ĐẠT |
| RV-11 | Trung bình | 05-DATABASE; 11-BAO-MAT; 07-API / API-02 | Flash, Inherit | Lệch cơ chế khóa 5 lần sai giữa `(username, IP)` trong `11` và cột trên `users` trong `05` | Bổ sung bảng `login_rate_limits (rate_key, ...)` theo `username:client_ip` + cờ `TRUSTED_PROXY`, thống nhất lần sai thứ 5 trả `ERR-429` | Gemini | ĐÓNG | `Flash` đã kiểm tra `05`, `11`, `API-02`: ĐẠT |
| RV-12 | Trung bình | 11-BAO-MAT; 07-API; 06-KIEN-TRUC | Flash, Pro | Ép cứng cờ `Secure` trên `cafe_session` làm hỏng chạy local HTTP và WebKit/Safari LAN | Bật cờ `Secure` có điều kiện khi `APP_URL.startsWith('https://')` | Gemini | ĐÓNG | `Pro` & `Flash` kiểm tra `06`, `07`, `11`: ĐẠT |
| RV-13 | Trung bình | 11-BAO-MAT / SEC-04; 02-SPEC; 04-UI-UX | Flash, Inherit | `SEC-04` chưa nêu chặn khi thiếu cả `Origin` và `Referer`; `02-SPEC` chặn `discount_value = 0` trái với `API-12` | Bắt buộc có `Origin` hoặc `Referer` khớp `APP_URL` (`ERR-403`); đồng bộ `discount_value = 0` để gỡ giảm giá kèm nút `"Gỡ giảm giá"` ở `SCR-03` | Gemini | ĐÓNG | `Flash` đã kiểm tra `02`, `04`, `11`: ĐẠT |
| RV-14 | Trung bình | 02-SPEC; 07-API / API-12; 11-BAO-MAT | Inherit, Pro | `BR-05` cho `manager`/`owner` xác nhận theo phiên nhưng `02-SPEC` & `API-12` lại bắt PIN mọi vai trò | Đặt `approver_id` + `approver_pin` bắt buộc khi vai trò là `cashier` (khớp `BR-05` và `API-16/17`) | Gemini | ĐÓNG | `Flash` đã kiểm tra `02`, `04`, `07`, `11`: ĐẠT |
| RV-15 | Trung bình | 05-DATABASE / idempotency_keys; 07-API | Flash, Pro | Thiếu `request_hash`, thiếu lock chống `23505` khi gửi song song, chưa chốt chỉ lưu `2xx` | Thêm `request_hash`, dùng `pg_advisory_xact_lock`, dọn key hết hạn và chỉ lưu kết quả `2xx` | Gemini | ĐÓNG | `Pro` đã kiểm tra `05` và `07`: ĐẠT |
| RV-16 | Trung bình | 05-DATABASE; 07-API / API-15,38; 04-UI-UX / SCR-12 | Flash, Inherit, Pro | Đơn gộp bàn đặt `'cancelled'` lẫn vào báo cáo hủy `API-38`; hủy cả đơn dễ đếm trùng món; `SCR-12` thiếu gọi `API-33` | Thêm trạng thái `'merged'` + `merged_into_order_id` ở `orders`, `API-38` truy xuất từ `audit_logs`, `SCR-12` gọi thêm `API-33` | Gemini | ĐÓNG | `Pro` & `Flash` kiểm tra: ĐẠT |
| RV-17 | Trung bình | 07-API / API-21; 06-KIEN-TRUC; 11-BAO-MAT | Flash, Pro | `API-21` thiếu schema 4 sự kiện SSE, chưa lọc tiền khỏi payload `barista`, polling 15s làm hỏng idle timeout 4h | Định nghĩa schema SSE tách dữ liệu cho `barista`, dùng `globalThis` (1 instance), không gia hạn `last_activity_at` trên polling/heartbeat | Gemini | ĐÓNG | `Pro` & `Flash` kiểm tra: ĐẠT |
| RV-18 | Trung bình | 06-KIEN-TRUC; 13-DEPLOYMENT | Pro | Thiếu đặc tả tag TLV VietQR EMVCo + `src/lib/vietqr.ts`; `env.ts` kiểm cứng cả 10 biến gây crash | Bổ sung bảng tag EMVCo + `vietqr.ts`, tách kiểm `env.ts` theo ngữ cảnh chạy (`NODE_ENV`) | Gemini | ĐÓNG | `Pro` đã kiểm tra `06-KIEN-TRUC`: ĐẠT |
| RV-19 | Trung bình | 04-UI-UX / SCR-08; 07-API / API-24,29 | Inherit | `SCR-08` thiếu nút Xóa và xác nhận xóa dù `API-24/29` có `delete?` | Thêm nút Xóa, hộp xác nhận, toast xóa ở `SCR-08` và `deleted_at` ở `API-24/29` | Gemini | ĐÓNG | `Flash` đã kiểm tra `SCR-08` và `API-24/29`: ĐẠT |
| RV-20 | Trung bình | 04-UI-UX / SCR-04; 07-API / API-10; 13-DEPLOYMENT | Inherit | Hóa đơn 80mm in Tên quán và Địa chỉ quán nhưng chưa có nguồn biến môi trường/API | Bổ sung `ENV-11` (`SHOP_NAME`), `ENV-12` (`SHOP_ADDRESS`) và trả `shop_info` trong `API-09/10` | Gemini | ĐÓNG | `Pro` đã kiểm tra `04`, `06`, `07`, `13`: ĐẠT |
| RV-21 | Trung bình | 07-API / API-19,26,35,36; 10-PHI-CHUC-NANG; 13-DEPLOYMENT | Pro, Inherit | Câu nháp ở `API-19`, chặn hạ `owner` cuối ở `API-35`, thứ tự soft-delete size ở `API-26`, lọc `paid_at` ở `API-36`, log `"tối thiểu 30 ngày"` | Dọn sạch nháp `API-19`, khóa & kiểm đủ điều kiện `API-26/35/36`, đồng bộ Docker log rotation `≥ 30 ngày` | Gemini | ĐÓNG | `Pro` đã kiểm tra `07`, `10`, `13`: ĐẠT |
| RV-22 | Trung bình | 08-TEST-CASES; 14-TRUY-VET; 09-PLAN | Flash | Thiếu TC cho QR/Thẻ, khóa PIN 5 lần, reset giảm giá, thu hồi session; `14` gắn nhầm TC và thiếu bảng `SEC`/`NFR`; `09` đếm lệch TC | Bổ sung `TC-048..051`, sửa `14-TRUY-VET.md` (14 bảng + bảng NFR/SEC), đồng bộ tổng 51 TC ở `09-PLAN.md` | Gemini | ĐÓNG | `Flash` đã kiểm tra `08`, `09`, `14`: ĐẠT |
| RV-23 | Trung bình | 02-SPEC; 04-UI-UX / SCR-02,03 | Flash-Lite | Đề xuất thêm phím tắt `F2` chọn bàn, `Enter` thanh toán, `Esc` đóng popup | Không thay đổi (`F2` đã gán tìm món, `Enter` thanh toán dễ bấm nhầm) | Hội đồng | BÁC BỎ | 3/4 model bác bỏ vì xung đột `F2` và rủi ro UX |
| RV-24 | Trung bình | 02-SPEC / US-07; 04-UI-UX | Flash-Lite | Đề xuất thêm màn hình lịch sử đơn đã thanh toán để in lại hóa đơn khi hết giấy | Không mở màn hình ngoài `YEU-CAU-GOC.md`; `SCR-04` đã hỗ trợ bấm in lại | Hội đồng | BÁC BỎ | 3/4 model bác bỏ vì ngoài phạm vi `YEU-CAU-GOC.md` |
| RV-25 | Trung bình | 03-NGHIEP-VU / BR-05 | Flash-Lite | Đề xuất giới hạn mức giảm giá `< 20%` cho Quản lý, `>= 20%` cho Chủ quán | Không thêm ngưỡng ngoài `YEU-CAU-GOC.md` | Hội đồng | BÁC BỎ | 3/4 model bác bỏ vì trái nguyên văn `YEU-CAU-GOC.md` |
| RV-26 | Nhỏ | 04-UI-UX / SCR-03; 12-RUI-RO | Flash-Lite | Phàn nàn thiếu nút gợi ý mệnh giá và nhầm `Q-03/Q-04` sang trạng thái chờ QR | Không sửa (`MoneyInput` đã có đủ 4 nút 50k/100k/200k/500k) | Hội đồng | BÁC BỎ | 3/4 model bác bỏ do sai dẫn chứng |

## Nhật ký
- **2026-12-12 · Vòng 1:** 4 model (`Pro`, `Flash`, `Flash-Lite`, `Inherit`) review độc lập bộ tài liệu, phát hiện 26 vấn đề (`RV-01..RV-26`).
- **2026-12-12 · Vòng 2:** 4 model tranh luận chéo: bác bỏ `RV-23..RV-26` (tỉ lệ 3-1), thống nhất phương án bảo mật của `Flash` cho `RV-07` và `BR-05` cho `RV-14`, thông qua sửa toàn diện 22 mục `RV-01..RV-22`.
- **2026-12-12 · Vòng 3:** Đội viết đã sửa toàn bộ `RV-01..RV-22` trên các file `02`, `03`, `04`, `05`, `06`, `07`, `08`, `09`, `11`, `13`, `14` và chạy `kiem-tra-docs.mjs` đạt **0 LỖI**.
- **2026-12-12 · Vòng 4:** `Pro` và `Flash` mở file kiểm tra lại toàn bộ 22/22 mục sửa đều ĐẠT; đã sửa thêm 4 ghi chú Nhỏ (`03-NGHIEP-VU` mục 5, `06-KIEN-TRUC` sơ đồ & `TRUSTED_PROXY`, `09-PLAN` phạm vi M6). Toàn bộ 15 file đạt điểm `≥ 4/5` ở mọi tiêu chí → **KẾT LUẬN: ĐẠT**.
