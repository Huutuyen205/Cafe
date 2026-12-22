# Báo cáo bảo mật V1

Task: T-060 | Người làm: Claude | 23/12/2026 | Bản được xem: commit `5bbd556` và bản sửa kèm báo cáo này
Review độc lập: Codex đã xong, phiếu `docs/ban-giao/T-060-review-codex.md`. Antigravity kiểm trình duyệt đạt, phiếu `docs/ban-giao/T-060-kiem-antigravity.md`

## Kết luận

Chưa thấy đường nào để người không có quyền xem hay sửa dữ liệu của quán. Có một lỗi mức Trung bình đã sửa: người lạ có thể làm chậm quầy bán bằng cách gửi dồn dập yêu cầu đăng nhập. Còn vài rủi ro mức Thấp, ghi ở dưới.

Đây là đọc mã và chạy thử trên máy, không phải kiểm thử xâm nhập trên hệ thống thật. Phần Vercel và Supabase chưa kiểm được vì chưa có môi trường.

## NFR-03: từng yêu cầu

| Yêu cầu | Kết quả | Bằng chứng |
|---|---|---|
| Mật khẩu và PIN băm bằng scrypt | Đạt | Mã hóa một chiều, xem dữ liệu cũng không dịch ngược ra được. `src/server/crypto.ts`: muối ngẫu nhiên riêng, so sánh bằng `timingSafeEqual` |
| Cookie HttpOnly | Đạt | Thẻ đăng nhập được trình duyệt giữ kín, mã trên trang không đọc được. `src/server/session.ts`: HttpOnly, SameSite Lax, Secure khi chạy thật. Database chỉ lưu mã băm của phiên |
| 403 đúng vai trò | Đạt | Máy chủ tự từ chối người không đủ quyền, không dựa vào việc ẩn nút. Mọi API trừ đăng nhập, đăng xuất, kiểm tra sức khỏe đều kiểm phiên ở máy chủ, và giới hạn vai theo bảng dưới. Test có nhiều ca 403 nhưng chưa thử mọi cặp vai và API |
| Không ghi bí mật vào nhật ký | Đạt | Ứng dụng chỉ ghi một câu lỗi chung. Nhật ký đặt lại mật khẩu không chứa mật khẩu, có test. Chưa kiểm nhật ký của nơi triển khai |

## Ai được làm gì, đọc từ mã

| Nhóm API | Chủ quán | Quản lý | Thu ngân | Pha chế |
|---|---|---|---|---|
| Nhân sự | Có | Chỉ Thu ngân, Pha chế | Không | Không |
| Đặt PIN duyệt | Có | Không | Không | Không |
| Sửa thực đơn, khu, bàn | Có | Có | Không | Không |
| Báo hết món | Có | Có | Không | Có |
| Đơn, thu tiền, mở và chốt ca | Có | Có | Có | Không |
| Màn hình pha chế | Có | Có | Không | Có |
| Báo cáo, lịch sử ca, nhật ký | Có | Có | Không | Không |
| Xem thực đơn | Có | Có | Có | Có |
| Xem sơ đồ bàn | Có | Có | Có | Không |

- Thu ngân chỉ xem được đơn chưa thu, và đơn được tạo hoặc thu trong ca đang mở.
- Hủy món, hủy đơn và giảm đến 20%: Thu ngân cần PIN của Quản lý hoặc Chủ quán, Quản lý và Chủ quán tự duyệt.
- Giảm trên 20%: Thu ngân và Quản lý cần PIN của Chủ quán.
- Đơn đã thu, ca đã chốt và nhật ký được khóa ngay trong database. Ngoại lệ có chủ đích: bổ sung giải trình một lần cho ca lệch tiền, và tiến độ pha chế.
- Khóa tài khoản, đổi vai hoặc đổi mật khẩu thì mọi phiên của người đó bị thu hồi. Lệnh đang chạy dở có thể vẫn hoàn tất, lệnh sau đó bị từ chối. Luồng cập nhật tự ngắt trong khoảng 15 giây.

## Lỗi tìm thấy

### BUG-079, Trung bình, đã sửa: đăng nhập dồn dập làm chậm quầy bán

Kiểm tra mật khẩu cố ý chậm để khó dò. Mỗi lượt lại giữ một trong 10 chỗ làm việc với database suốt lúc kiểm tra. Người lạ gửi hàng trăm lượt là chiếm hết chỗ của máy thu ngân.

Đo trên database thử, 600 lượt đăng nhập sai cùng lúc:

| | Đơn chậm nhất | Lỗi 500 ở đăng nhập |
|---|---|---|
| Lúc bình thường | khoảng 0,06 giây | 0 |
| Trước khi sửa | 2,26 giây | 451 |
| Sau khi sửa, Claude và Codex đo riêng | 0,24 và 0,28 giây | 0. Các lượt vượt giới hạn được báo bận, mã 503 `LOGIN_BUSY` |

Cách sửa: `src/server/login-gate.ts` cho 3 lượt chạy cùng lúc, 20 lượt chờ, và chờ trước khi lấy kết nối. Có test tự động.

Còn lại: trong lúc bị tấn công, người mới đăng nhập có thể bị báo bận. Người đang bán không bị thoát. Giới hạn tính theo từng tiến trình máy chủ. Khi triển khai nên bật thêm chặn theo địa chỉ mạng, đưa vào T-061.

### Tăng cường phòng thủ, đã thêm

`next.config.ts` gửi tiêu đề chống nhúng trang vào web khác, chống đoán sai kiểu tệp, không gửi địa chỉ trang ra ngoài, tắt quyền camera, micro, vị trí, và bỏ tiêu đề lộ tên phần mềm.

## Rủi ro mức Thấp, chưa sửa

| Rủi ro | Vì sao chấp nhận tạm | Việc tiếp theo |
|---|---|---|
| Ai biết tên đăng nhập có thể cố tình nhập sai 5 lần để khóa đăng nhập tài khoản đó 5 phút | Là mặt trái của quy tắc khóa. Người đang đăng nhập không bị ảnh hưởng | Dùng tên khó đoán cho Chủ quán, nên có hai tài khoản Chủ quán |
| PIN chỉ có 6 số và cho đặt số dễ đoán như 123456 | Sai 5 lần thì khóa 5 phút và có nhật ký | Nhắc trong hướng dẫn sử dụng, xem nhật ký khóa PIN |
| Phiên hết hạn và tên đăng nhập sai không tự dọn, database lớn dần | Không lộ dữ liệu | Chạy `npm run db:cleanup` định kỳ, xem `TRIEN-KHAI.md`. Khóa chống gửi trùng được giữ lại có chủ đích |
| Nhân viên không tự đổi được mật khẩu, người quản lý đặt giúp nên biết mật khẩu | V1 không có yêu cầu này | Hoàng quyết ở bản sau |
| 4 cảnh báo từ công cụ kiểm thư viện, `effect` và `mysql2` | Không nằm trong phần mềm chạy ở quán. Chỉ đi theo công cụ dòng lệnh Prisma. Không có trong tệp máy chủ đã build và ứng dụng không dùng MySQL | Nâng Prisma khi có bản ổn định đã vá, không dùng `--force` |
| Duyệt PIN trong đơn giữ một kết nối chính lúc chờ kiểm PIN, và chưa giới hạn số màn hình mở cùng lúc | Cần có tài khoản mới làm được. 36 lượt duyệt cùng lúc trên 12 đơn xong trong 1,4 giây, không lỗi hệ thống | Theo dõi khi chạy thật |
| Lượt đăng nhập đang chờ mà người gửi đã đóng trang vẫn được xử lý | Chỗ vẫn được trả lại sau khi xong | Không cần sửa ở V1 |

## Lịch sử Git

- Không có tệp `.env` thật trong lịch sử, chỉ có `.env.example`.
- Tệp mẫu cũ trỏ tới Supabase nhưng mã dự án và mật khẩu là chữ giữ chỗ.
- Có mật khẩu và PIN mặc định cũ để tạo Chủ quán, nằm cả trên GitHub. Nếu từng dùng ở đâu thì phải đổi, xem mục 10 của `VIEC-CAN-HOANG.md`.

## Chưa kiểm được

- Cấu hình thật của Vercel và Supabase: mã hóa kết nối, quyền tài khoản database, chặn theo địa chỉ mạng.
- Tấn công kéo dài nhiều phút hoặc từ nhiều máy.
- Lớp chặn mã lạ sâu hơn trong trình duyệt (CSP cho script) chưa bật. Ứng dụng luôn hiện chữ người dùng nhập dưới dạng chữ thường, nên chưa cần gấp ở bản đầu.

## Cách kiểm

- Đọc `src/server`, `src/app/api`, phần quyền và truy vấn trong `src/modules`, và bốn migration.
- `npm audit`, `npm ls effect mysql2`, tìm hai gói này trong tệp máy chủ đã build: 0 tệp.
- `npx vitest run --config .local-db/do-tai/config.ts login`: đo dồn đăng nhập trước và sau khi sửa.
- `node .local-db/check-nhanh.mjs`: kết quả ghi trong `TIEN-DO.md`.
