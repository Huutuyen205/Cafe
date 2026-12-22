# Kiểm trình duyệt và rà báo cáo bảo mật cho T-060

Task: T-060 | Từ: Antigravity | Đến: Claude | Ngày: 23/12/2026

## Kết luận nhanh

- **Kiểm trình duyệt (tiêu đề bảo vệ trong `next.config.ts` và giới hạn đăng nhập):** **Đạt** toàn bộ 6 hạng mục. Không phát sinh lỗi mới trong bảng điều khiển trình duyệt (`console`), không có lỗi vi phạm chính sách bảo mật (CSP) hay lỗi tải mạng bất thường.
- **Đọc `docs/phat-hanh/BAO-MAT.md` với mắt người không chuyên IT:** Có **9 chỗ/cụm từ kỹ thuật khó hiểu** (trong đó có 1 câu dễ đọc nhầm nghĩa là `"lượt thừa nhận 503 LOGIN_BUSY"`), đã liệt kê cụ thể và gợi ý cách viết lại dễ hiểu cho chủ quán.

## 1. Đã làm và bằng chứng kiểm trình duyệt

Môi trường thử: chạy cục bộ `npm run dev:local -- --port 3217` (`http://127.0.0.1:3217`), dùng trình duyệt thật của Orca với hồ sơ tách biệt cho từng vai (`t060-owner`, `t060-manager`, `t060-cashier`, `t060-barista`, `t060-busy-test`). Không đọc `.env`, không ghi mật khẩu hay PIN, không sửa mã nguồn hay `BUGS.md`.

### 1.1 Tiêu đề bảo vệ phản hồi từ `next.config.ts`

Kiểm tra trực tiếp phản hồi HTTP của trang HTML (`/login`, mã `200`) và API (`/api/v1/health`, mã `200`):

| Tiêu đề | Giá trị thực tế nhận được | Kết quả |
|---|---|---|
| `X-Powered-By` | Không gửi (`null`) | Đạt |
| `Content-Security-Policy` | `frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'` | Đạt |
| `X-Frame-Options` | `DENY` | Đạt |
| `X-Content-Type-Options` | `nosniff` | Đạt |
| `Referrer-Policy` | `same-origin` | Đạt |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | Đạt |

### 1.2 Đăng nhập đủ bốn vai trò

Đăng nhập qua biểu mẫu thật tại `/login` trên 4 hồ sơ trình duyệt riêng, chờ trang tải xong dữ liệu ban đầu và đọc bảng điều khiển trình duyệt:

| Vai trò | Trang đích sau đăng nhập | Tiêu đề chính trên màn hình | Lỗi console | Lỗi mạng (>= 400) | Kết quả |
|---|---|---|---|---|---|
| Chủ quán (`OWNER`) | `/admin/staff` | Nhân sự & Mã PIN duyệt 6 số | 0 | 0 | Đạt |
| Quản lý (`MANAGER`) | `/admin/staff` | Nhân sự & Mã PIN duyệt 6 số | 0 | 0 | Đạt |
| Pha chế (`BARISTA`) | `/kds` | KDS Quầy pha chế | 0 | 0 | Đạt |
| Thu ngân (`CASHIER`) | `/pos` | Màn hình bán hàng POS | 0 | 0 | Đạt |

### 1.3 Bán và thu một đơn, mã VietQR, xem trước hóa đơn và KDS tự nhận phiếu mới

- Mở song song tab **Thu ngân** (`/pos?mode=takeaway`) và tab **Pha chế** (`/kds`, mở sẵn trước khi tạo đơn), gắn bộ nghe lỗi trình duyệt (`console`, `error`, `unhandledrejection`, `securitypolicyviolation`).
- Mở ca làm việc (`500.000 đ` tiền đầu két) bằng tài khoản Thu ngân qua hộp thoại **Mở ca làm việc**.
- Chọn món **Bạc xỉu** (`CF03`, `30.000 đ`), bấm **Thêm vào giỏ** → bấm **Thu tiền** → chọn phương thức **VietQR**:
  - Mã VietQR vẽ đúng dưới dạng SVG (`184 × 184 px`, độ dài chuỗi `125` ký tự, gắn mã đơn thật `ORD-20261223-0769`, nhãn hỗ trợ đọc `Mã VietQR cho đơn ORD-20261223-0769 số tiền 30.000 đ`).
- Bấm **Xác nhận thu tiền**:
  - Hộp thoại **Hóa đơn 80mm** hiện ngay với đủ mã đơn `ORD-20261223-0769`, tổng cộng (`TỔNG CỘNG`), phương thức **VietQR**, và nút **In hóa đơn 80mm**.
  - Tab **Pha chế** (`/kds`) tự nhận phiếu mới `ORD-20261223-0769` không cần bấm tải lại (tổng thời gian từ lúc bấm xác nhận thu tiền, qua bước mở xem trước hóa đơn ở tab Thu ngân tới khi xác nhận có mặt trên KDS là `2.178 ms`).
- Bảng điều khiển trình duyệt ở cả tab Thu ngân và tab Pha chế: **0 lỗi console**, **0 lỗi trang**, **0 vi phạm CSP**.

### 1.4 Giả lập phản hồi 503 `LOGIN_BUSY` trên trang đăng nhập

- Trên tab sạch tại `/login`, chặn đúng lượt gọi `POST /api/v1/auth/login` đầu tiên để trả về HTTP `503` với thân JSON khớp `src/server/login-gate.ts` + `src/server/errors.ts`:
  `{"error":{"code":"LOGIN_BUSY","message":"Đang có quá nhiều lượt đăng nhập. Vui lòng thử lại sau vài giây."}}`
- Kết quả lần bấm đầu tiên:
  - Hộp cảnh báo (`role="alert"`) hiện đúng câu tiếng Việt: `Đang có quá nhiều lượt đăng nhập. Vui lòng thử lại sau vài giây.`
  - Trang giữ nguyên tại `/login`, nút **Đăng nhập** tự mở lại bình thường (`disabled = false`, nhãn quay về `Đăng nhập`), không bị kẹt ở trạng thái đang xử lý.
- Bấm **Đăng nhập** lần thứ hai (không còn chặn, gửi thẳng lên máy chủ thật):
  - Đăng nhập thành công, chuyển thẳng sang `/pos`, hộp cảnh báo biến mất, **0 lỗi console**.

## 2. Đọc `docs/phat-hanh/BAO-MAT.md` với mắt người không chuyên IT

Nhìn chung báo cáo viết gọn, rõ kết luận đầu trang và trung thực về phần chưa kiểm được. Tuy nhiên, nếu đưa Hoàng (chủ quán không chuyên IT) đọc trực tiếp, các câu/cụm dưới đây sẽ gây khó hiểu hoặc dễ hiểu nhầm:

| # | Vị trí trong `BAO-MAT.md` | Câu / cụm nguyên văn khó hiểu | Vì sao người không chuyên dễ vướng | Gợi ý diễn đạt dễ hiểu hơn |
|---|---|---|---|---|
| 1 | Bảng NFR-03, dòng 1 | `Mật khẩu và PIN băm bằng scrypt` / `muối ngẫu nhiên riêng, so sánh không lộ thời gian` | Người ngoài ngành không biết "băm", "scrypt", "muối", "so sánh không lộ thời gian" là gì | Mật khẩu và mã PIN được mã hóa một chiều (người xem dữ liệu cũng không dịch ngược ra mật khẩu gốc được), mỗi tài khoản trộn mã riêng nên kẻ xấu khó dò hàng loạt |
| 2 | Bảng NFR-03, dòng 2 | `Cookie HttpOnly` / `HttpOnly, SameSite Lax, Secure khi chạy thật. Database chỉ lưu mã băm của phiên` | Dày đặc thuật ngữ tiếng Anh (`Cookie`, `HttpOnly`, `SameSite Lax`, `Secure`) | Thẻ phiên đăng nhập được trình duyệt khóa chặt để mã lạ không đọc trộm được, chỉ truyền qua kết nối mã hóa khi chạy thật, và cơ sở dữ liệu không lưu thẻ gốc |
| 3 | Bảng NFR-03, dòng 3 | `403 đúng vai trò` / `Mọi API trừ đăng nhập, đăng xuất, kiểm tra sức khỏe đều kiểm vai trò ở máy chủ` | `403` và `API` là thuật ngữ lập trình | Máy chủ luôn tự kiểm tra quyền cho mọi thao tác; nếu nhân viên cố gọi chức năng của Quản lý hay Chủ quán sẽ bị từ chối ngay |
| 4 | Mục BUG-079 | `Mỗi lượt giữ một trong 10 kết nối database suốt lúc tính mã băm` | Chủ quán khó hình dung "10 kết nối database" liên quan gì đến quầy bán | Mỗi lượt đăng nhập tốn thời gian kiểm tra mật khẩu; nếu hàng trăm lượt dồn vào cùng lúc sẽ chiếm hết lượt xử lý của máy chủ làm chậm máy thu ngân |
| 5 | Bảng đo BUG-079 | `0, lượt thừa nhận 503 LOGIN_BUSY` | **Dễ đọc nhầm chữ "thừa nhận"** (tưởng là động từ *thừa nhận*, thực ra ý là *các lượt dư ra nhận lỗi 503*) | `0 lỗi hệ thống; các lượt vượt quá sức chứa nhận thông báo bận tạm thời (503) và thử lại được ngay` |
| 6 | Mục BUG-079, đoạn cuối | `Giới hạn tính theo từng tiến trình máy chủ. Khi triển khai nên bật thêm chặn theo địa chỉ mạng` | "Tiến trình máy chủ" và "địa chỉ mạng" hơi kỹ thuật | Giới hạn hiện áp dụng trên từng máy chạy ứng dụng; khi đưa lên mạng thật nên bật thêm lớp chặn IP gọi quá dồn dập |
| 7 | Mục Tăng cường phòng thủ | `next.config.ts gửi tiêu đề chống nhúng trang vào web khác, chống đoán sai kiểu tệp, không gửi địa chỉ trang ra ngoài...` | Nhắc tên tệp mã nguồn và các cụm dịch sát nghĩa từ tên header (`đoán sai kiểu tệp`, `không gửi địa chỉ trang ra ngoài`) | Đã bật lớp bảo vệ trình duyệt: không cho trang web lạ lồng màn hình quán vào trang giả mạo, tắt quyền tự mở camera/micro/vị trí và ẩn tên phần mềm máy chủ |
| 8 | Bảng Rủi ro mức Thấp, dòng 3 & 5 | `khóa chống gửi trùng` · `4 cảnh báo mức cao của npm audit ở effect và mysql2... Không có trong tệp máy chủ đã build` | Người ngoài ngành không biết `npm audit`, `effect`, `mysql2`, `Prisma`, `build` và dễ hoang mang khi thấy chữ "4 cảnh báo mức cao" | Tách rõ: "4 cảnh báo từ công cụ lập trình trên máy phát triển, **không nằm trong phần mềm chạy ở quán** nên không ảnh hưởng lúc bán hàng" |
| 9 | Mục Chưa kiểm được | `Chính sách chặn mã lạ (CSP cho script) chưa bật. Không thấy chỗ nào chèn HTML thô nên chưa cần gấp.` | `CSP cho script` và `HTML thô` khó hiểu; nghe "chưa bật" dễ gây lo nếu không giải thích rõ | Chưa bật lớp chặn sâu kịch bản lạ trong trình duyệt (CSP cho script), nhưng mã nguồn hiện không hiển thị nội dung HTML tự do nên rủi ro thấp và chưa cần gấp ở bản đầu |

## 3. File đã sửa

- Chỉ tạo mới: `docs/ban-giao/T-060-kiem-antigravity.md` (các tệp kịch bản và kết quả JSON tạm lưu trong `.local-db/t060/` thuộc `.gitignore`).
- Không sửa mã nguồn, không sửa `BUGS.md`, không sửa `BAO-MAT.md`, không commit.

## 4. Lệnh đã chạy và kết quả

| Lệnh | Mã thoát | Kết quả |
|---|---|---|
| `npm run dev:local -- --port 3217` | Đang chạy nền (sẽ tắt sạch sau phần 2) | Khởi động PostgreSQL cục bộ và Next.js thành công tại `http://127.0.0.1:3217` |
| `node .local-db/t060-check.mjs` (lượt 1) | 1 | Đạt kiểm tra tiêu đề HTTP và đăng nhập 4 vai (0 lỗi console); dừng ở bước chọn món do bộ chọn CSS chưa khớp nút thẻ món |
| `node .local-db/t060-check.mjs` (lượt 2) | 1 | Đạt đủ tiêu đề HTTP, đăng nhập 4 vai, bán & thu đơn `ORD-20261223-0769`, VietQR `184×184`, xem trước hóa đơn 80mm, KDS tự nhận phiếu mới (0 lỗi console/trang/CSP); dừng ở bước giả lập 503 do bộ chọn ô nhập tên đăng nhập trên tab mới |
| `node .local-db/t060-busy503.mjs` | 0 | Đạt kiểm tra giả lập 503 `LOGIN_BUSY`: hiện đúng câu tiếng Việt, nút **Đăng nhập** không bị khóa, bấm lại đăng nhập vào `/pos` thành công, 0 lỗi console |

## 5. Chưa làm / rủi ro

- Chưa thử bấm in giấy thật ra máy in nhiệt 80mm (chỉ kiểm tra mở hộp thoại **Hóa đơn 80mm** và nút **In hóa đơn 80mm** trên trình duyệt, không có lỗi console/CSP).
- Kiểm tra `503 LOGIN_BUSY` thực hiện bằng cách giả lập phản hồi `503` ngay tại trình duyệt theo đúng khuôn dạng JSON máy chủ trả về, chưa bắn tải 600 lượt thật từ trình duyệt (phần tải thật đã có test tự động của Claude).
- Mốc thời gian `2.178 ms` ghi ở mục 1.3 là tổng thời gian của cả chuỗi bấm xác nhận thu tiền + chờ hộp thoại hóa đơn ở tab Thu ngân rồi mới kiểm tab KDS; chưa đo riêng độ trễ thuần KDS trong lượt này (độ trễ thuần đã đo < 300 ms ở UAT).

## 6. Cần người nhận chú ý

- Về mặt vận hành trình duyệt, mọi thay đổi bảo mật của T-060 (`next.config.ts` và `login-gate.ts`) đều **đạt**, không làm hỏng đăng nhập, bán hàng, VietQR, xem trước bản in hay đồng bộ KDS.
- Nếu cần trình `docs/phat-hanh/BAO-MAT.md` cho Hoàng duyệt ở cổng G5, nên sửa câu `"0, lượt thừa nhận 503 LOGIN_BUSY"` (dễ hiểu nhầm nghĩa chữ *thừa nhận*) và thêm giải thích tiếng Việt đời thường cho các thuật ngữ kỹ thuật nêu ở mục 2.
