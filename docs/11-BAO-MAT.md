# Bảo mật
> Vị trí viết: Security · Cập nhật: 2026-12-12 · Phụ thuộc: 01, 02, 03, 06, 07

## 1. Ma trận phân quyền

Tên vai trò lấy nguyên từ `01-TAM-NHIN.md`. Mọi endpoint đều kiểm tra phiên và vai trò ở phía máy chủ trước khi xử lý dữ liệu.

| Chức năng / API | Chủ quán (`owner`) | Quản lý (`manager`) | Thu ngân (`cashier`) | Pha chế (`barista`) | Ghi chú (giới hạn dữ liệu) |
|---|---|---|---|---|---|
| API-01 Kiểm tra sức khỏe (`GET /api/v1/health`) | ✔ | ✔ | ✔ | ✔ | Công khai (cả chưa đăng nhập) phục vụ giám sát |
| API-02 Đăng nhập (`POST /api/v1/auth/login`) | ✔ | ✔ | ✔ | ✔ | Công khai; giới hạn 5 lần sai trong 15 phút |
| API-03 Đăng xuất (`POST /api/v1/auth/logout`) | ✔ | ✔ | ✔ | ✔ | Thu hồi phiên hiện tại |
| API-04 Thông tin tài khoản đang đăng nhập (`GET /api/v1/auth/me`) | ✔ | ✔ | ✔ | ✔ | Chỉ trả thông tin của chính mình, không trả hash mật khẩu/PIN |
| API-05 Mở ca làm việc (`POST /api/v1/shifts/open`) | ✔ | ✔ | ✔ | ✘ | Chỉ mở khi chưa có ca `open` |
| API-06 Chốt ca và đối soát (`POST /api/v1/shifts/current/close`) | ✔ | ✔ | ✔ | ✘ | Chỉ chốt khi hết đơn `open` |
| API-07 Xem ca hiện tại (`GET /api/v1/shifts/current`) | ✔ | ✔ | ✔ | ✘ | Phục vụ quầy thu ngân |
| API-08 Xem sơ đồ bàn (`GET /api/v1/tables`) | ✔ | ✔ | ✔ | ✘ | Kèm tổng tiền tạm tính và số món đã xong |
| API-09 Tạo đơn mới & gửi pha chế (`POST /api/v1/orders`) | ✔ | ✔ | ✔ | ✘ | Bắt buộc có ca `open` và `Idempotency-Key` |
| API-10 Xem chi tiết đơn (`GET /api/v1/orders/[id]`) | ✔ | ✔ | ✔ | ✘ | Trả đầy đủ món, giảm giá và trạng thái pha chế |
| API-11 Thêm món vào đơn mở (`POST /api/v1/orders/[id]/items`) | ✔ | ✔ | ✔ | ✘ | Chỉ thao tác trên đơn `open` |
| API-12 Áp dụng giảm giá (`POST /api/v1/orders/[id]/discount`) | ✔ | ✔ | ✔ (cần `approver_id` + PIN Quản lý/Chủ quán) | ✘ | Bắt buộc lý do + ghi `audit_logs` |
| API-13 Thanh toán đơn hàng (`POST /api/v1/orders/[id]/pay`) | ✔ | ✔ | ✔ | ✘ | Bắt buộc `Idempotency-Key` và khóa dòng |
| API-14 Tách bàn (`POST /api/v1/orders/[id]/split`) | ✔ | ✔ | ✔ | ✘ | Bàn đích phải `available` |
| API-15 Gộp bàn (`POST /api/v1/orders/[id]/merge`) | ✔ | ✔ | ✔ | ✘ | Bàn đích phải `occupied` |
| API-16 Hủy toàn bộ đơn (`POST /api/v1/orders/[id]/cancel`) | ✔ | ✔ | ✔ (cần `approver_id` + PIN Quản lý/Chủ quán) | ✘ | Bắt buộc lý do + ghi `audit_logs` |
| API-17 Hủy một món trong đơn (`POST /api/v1/orders/[id]/items/[itemId]/cancel`) | ✔ | ✔ | ✔ (cần `approver_id` + PIN nếu `making`/`done` hoặc món cuối) | ✘ | Bắt buộc lý do + ghi `audit_logs` |
| API-18 Xem danh sách món chờ pha chế (`GET /api/v1/kitchen/queue`) | ✔ | ✔ | ✘ | ✔ | Lấy món chờ/đang làm của đơn `open` và `paid` |
| API-19 Cập nhật trạng thái món pha chế (`PATCH /api/v1/kitchen/items/[itemId]/status`) | ✔ | ✔ | ✘ | ✔ | Chỉ tiến `waiting` -> `making` -> `done` |
| API-20 Bật/tắt món hết hàng (`PATCH /api/v1/menu/items/[id]/availability`) | ✔ | ✔ | ✘ | ✔ | Phát SSE cập nhật ngay cho quầy thu ngân |
| API-21 Kênh sự kiện thời gian thực (`GET /api/v1/events/stream`) | ✔ | ✔ | ✔ | ✔ | Chỉ gửi dữ liệu theo phạm vi vai trò |
| API-22 Xem toàn bộ menu và topping (`GET /api/v1/menu`) | ✔ | ✔ | ✔ | ✔ | Đầy đủ danh mục, món, size, topping |
| API-23 Tạo danh mục (`POST /api/v1/menu/categories`) | ✔ | ✔ | ✘ | ✘ | — |
| API-24 Sửa/xóa mềm danh mục (`PATCH /api/v1/menu/categories/[id]`) | ✔ | ✔ | ✘ | ✘ | — |
| API-25 Tạo món và size (`POST /api/v1/menu/items`) | ✔ | ✔ | ✘ | ✘ | — |
| API-26 Sửa món và size (`PATCH /api/v1/menu/items/[id]`) | ✔ | ✔ | ✘ | ✘ | Không sửa giá đơn hàng cũ |
| API-27 Xóa mềm món (`DELETE /api/v1/menu/items/[id]`) | ✔ | ✔ | ✘ | ✘ | Gán `deleted_at` |
| API-28 Tạo topping (`POST /api/v1/menu/toppings`) | ✔ | ✔ | ✘ | ✘ | — |
| API-29 Sửa/xóa mềm topping (`PATCH /api/v1/menu/toppings/[id]`) | ✔ | ✔ | ✘ | ✘ | — |
| API-30 Tạo bàn mới (`POST /api/v1/tables`) | ✔ | ✔ | ✘ | ✘ | — |
| API-31 Sửa thông tin bàn (`PATCH /api/v1/tables/[id]`) | ✔ | ✔ | ✘ | ✘ | Không sửa tên thành trùng lặp |
| API-32 Xóa bàn (`DELETE /api/v1/tables/[id]`) | ✔ | ✔ | ✘ | ✘ | Từ chối `ERR-609` nếu đã phát sinh đơn |
| API-33 Xem danh sách nhân viên (`GET /api/v1/users`) | ✔ | ✔ | ✘ | ✘ | Không trả `password_hash` và `pin_hash` |
| API-34 Tạo nhân viên (`POST /api/v1/users`) | ✔ | ✔ (chỉ `cashier`/`barista`) | ✘ | ✘ | Quản lý không được tạo `owner`/`manager` |
| API-35 Sửa/khóa nhân viên (`PATCH /api/v1/users/[id]`) | ✔ | ✔ (chỉ `cashier`/`barista`) | ✘ | ✘ | Không được khóa `owner` cuối cùng |
| API-36 Báo cáo doanh thu (`GET /api/v1/reports/revenue`) | ✔ | ✔ | ✘ | ✘ | Lọc theo ngày và ca |
| API-37 Báo cáo món bán chạy (`GET /api/v1/reports/top-items`) | ✔ | ✔ | ✘ | ✘ | Chỉ tính đơn `paid` |
| API-38 Báo cáo đơn/món đã hủy (`GET /api/v1/reports/cancellations`) | ✔ | ✔ | ✘ | ✘ | Kèm lý do và người thực hiện/duyệt |
| API-39 Xem lịch sử ca làm việc (`GET /api/v1/shifts`) | ✔ | ✔ | ✔ (chỉ ca của mình) | ✘ | Chủ quán/Quản lý xem mọi ca |

## 2. Xác thực và phiên
- **Mật khẩu & mã PIN:** Băm bằng `bcryptjs` (`cost = 12` cho mật khẩu tối thiểu 6 ký tự; `cost = 10` cho mã PIN duyệt đúng 6 chữ số). Tuyệt đối không lưu dạng văn bản thuần hay trả về qua bất kỳ API nào.
- **Phiên đăng nhập:** Cookie tên `cafe_session` đặt cờ `HttpOnly; SameSite=Lax; Path=/` (tự động thêm cờ `Secure` khi `APP_URL` dùng `https://`, tắt trên `http://` ở local để tương thích trình duyệt). Giá trị cookie là token ngẫu nhiên 32 byte (`crypto.randomBytes(32).toString('hex')`); trong bảng `sessions` chỉ lưu bản băm SHA-256 của token. Thời hạn phiên là `12 giờ`, tự động hết hạn nếu không có thao tác chủ động quá `4 giờ` (chỉ cập nhật `last_activity_at` khi có tương tác người dùng, không gia hạn bởi polling nền 15 giây hay heartbeat SSE) và bị vô hiệu hóa ngay khi nhân viên bị khóa (`is_active = false`).
- **Chống tấn công dò mật khẩu & PIN (`CLV-20`, `OD-05`):** Nếu đăng nhập sai mật khẩu tại lần thứ `5` trong `15 phút` theo khóa kết hợp `(username, client_ip)` trong bảng `login_rate_limits` (đọc đúng IP nguồn khi bật `TRUSTED_PROXY`), khóa khóa đó trong `15 phút` và trả `ERR-429` (không khóa oan toàn bộ máy khác dùng chung Wi-Fi quán và không bị lợi dụng khóa tài khoản người khác từ xa). Với mã PIN duyệt 6 số khi Thu ngân chọn `approver_id`: nếu nhập sai lần thứ `5` trong `15 phút`, lưu vào `first_failed_pin_at`, `failed_pin_attempts`, `pin_locked_until` của đúng tài khoản `approver_id` (kèm giới hạn phụ `5` lần sai trên phiên của thu ngân đó) và khóa duyệt trong `15 phút` trả `ERR-429`. Đăng nhập đúng hoặc nhập đúng PIN sẽ đặt lại bộ đếm sai về `0`.
- **Đổi mật khẩu / đăng xuất:** Chủ quán hoặc Quản lý có thể đặt lại mật khẩu và thu hồi toàn bộ phiên cũ (`DELETE FROM sessions WHERE user_id = $1`) khi nhân viên đổi mật khẩu hoặc nghỉ việc.

## 3. Yêu cầu bảo mật
| ID | Yêu cầu | Áp dụng | Cách kiểm tra |
|---|---|---|---|
| SEC-01 | Mọi API đều kiểm tra phiên hợp lệ và vai trò tại máy chủ; các endpoint đọc/ghi theo ID (`API-10..17`, `API-19..20`, `API-24..35`) kiểm tra tính hợp lệ và giới hạn dữ liệu theo vai trò (chống IDOR) | Toàn bộ API `API-03..39` | TC-031, TC-032, TC-033 |
| SEC-02 | Mọi truy vấn cơ sở dữ liệu chỉ dùng câu lệnh tham số hóa qua `pg` (`$1, $2`), cấm tuyệt đối ghép chuỗi SQL | Toàn bộ tầng DB | Review mã nguồn + kiểm thử tiêm SQL TC-034 |
| SEC-03 | Chống XSS: toàn bộ dữ liệu nhập (tên món, ghi chú món, lý do hủy) hiển thị qua cơ chế escape mặc định của React, cấm `dangerouslySetInnerHTML` và đặt header `Content-Security-Policy` | Toàn bộ Frontend | TC-036 + review mã nguồn |
| SEC-04 | Chống CSRF cho mọi API ghi (`POST`/`PATCH`/`DELETE`): sử dụng cookie `SameSite=Lax`, đồng thời máy chủ kiểm tra header `Origin` (hoặc `Referer` khi thiếu `Origin`) phải có và khớp chính xác với `new URL(APP_URL).origin`; thiếu cả hai hoặc lệch tên miền đều trả `ERR-403` | Toàn bộ API ghi | TC-037 |
| SEC-05 | Giới hạn tần suất gọi (`rate limit`): đăng nhập `API-02` và duyệt PIN tối đa `5` lần sai trong `15 phút`; API đọc công khai `API-01` tối đa `60` yêu cầu/phút/IP (OD-05) | `API-01`, `API-02`, `API-12`, `API-16`, `API-17` | TC-005, TC-038 |
| SEC-06 | Thiết lập các HTTP header bảo mật (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security` khi chạy HTTPS) và CORS chỉ cho phép chính tên miền của hệ thống | `src/proxy.ts` và reverse proxy | TC-037 |
| SEC-07 | Khóa bí mật (`SESSION_SECRET`, `DATABASE_URL`) chỉ nằm trong biến môi trường, không nằm trong mã nguồn, không lộ trong git, không xuất ra log JSON (`CLV-19`) | Toàn hệ thống | Kiểm tra git diff + TC-047 |
| SEC-08 | Ghi nhật ký không thể sửa (`audit_logs`) cho mọi thao tác nhạy cảm: áp dụng giảm giá, hủy món, hủy đơn, thay đổi giá menu, đổi vai trò/khóa nhân viên (lưu rõ `actor_id`, `approved_by`, giá trị cũ/mới, lý do, thời gian) | `API-12`, `API-16`, `API-17`, `API-26`, `API-34`, `API-35` | TC-020, TC-026, TC-035 |
| SEC-09 | Kiểm soát tải tệp (`CLV-15`): bản phát hành đầu không mở endpoint tải tệp lên máy chủ để loại bỏ nguy cơ tải mã độc; nếu bổ sung ảnh món ở giai đoạn sau bắt buộc kiểm tra magic bytes JPG/PNG/WebP, giới hạn tối đa 2 MB và đổi tên ngẫu nhiên UUID | Ngoài phạm vi bản 1 | Đối chiếu không có route upload trong `07-API.md` |
| SEC-10 | Dữ liệu cá nhân tối thiểu: chỉ lưu tên đăng nhập, họ tên và vai trò nhân viên (không thu thập số CMND/CCCD, địa chỉ nhà hay dữ liệu thanh toán thẻ của khách hàng tại quán), tuân thủ nguyên tắc tối thiểu hóa dữ liệu theo quy định bảo vệ dữ liệu cá nhân của Việt Nam | `users`, toàn hệ thống | Review `05-DATABASE.md` và `07-API.md` |

## 4. Mối đe dọa chính
| Mối đe dọa | Ai | Hậu quả | Biện pháp |
|---|---|---|---|
| Thu ngân tự ý hủy món hoặc áp dụng giảm giá giả sau khi thu tiền mặt của khách để chiếm dụng tiền | Nhân viên nội bộ (`cashier`) | Thất thoát doanh thu tiền mặt, chênh lệch két cuối ca | SEC-08, BR-05, BR-07 (bắt buộc PIN Quản lý/Chủ quán khi giảm giá hoặc hủy đơn/hủy món đã pha, ghi `audit_logs` và báo cáo `SCR-12`) |
| Thu ngân gửi đơn từ trình duyệt với giá tự sửa bằng công cụ DevTools | Nhân viên nội bộ hoặc kẻ tấn công có phiên thu ngân | Hóa đơn tính sai tiền về 0 đồng | Máy chủ hoàn toàn không nhận đơn giá từ client; tự đọc giá trực tiếp từ `menu_item_sizes` và `toppings` trong DB (BR-01, BR-08) |
| Nhân viên Pha chế hoặc người lạ gọi trực tiếp API thanh toán hoặc sửa giá menu | Nhân viên sai vai trò (`barista`) | Sửa đổi dữ liệu trái thẩm quyền | SEC-01 (kiểm tra vai trò trên mọi Route Handler và trả `ERR-403`) |
| Kẻ tấn công thử dò mật khẩu đăng nhập hoặc dò mã PIN 6 số của Quản lý | Người ngoài hoặc nhân viên | Chiếm quyền điều hành quán | SEC-05, BR-14 (khóa 15 phút sau 5 lần sai liên tiếp; băm bcrypt) |
| Đánh cắp phiên làm việc qua lỗ hổng XSS hoặc CSRF | Kẻ tấn công | Mạo danh Chủ quán thực hiện thao tác trái phép | SEC-03, SEC-04 (cookie `HttpOnly`, kiểm tra `Origin`, không dùng `dangerouslySetInnerHTML`) |
