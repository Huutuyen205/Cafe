# Giao diện và trải nghiệm
> Vị trí viết: UX (+ Frontend: mục "Dữ liệu màn hình") · Cập nhật: 2026-12-12 · Phụ thuộc: 01, 02, 03, 07, 11

## 1. Nguyên tắc chung
- **Thiết bị và kích thước mục tiêu:** Quầy thu ngân dùng máy tính bảng hoặc laptop màn hình ngang (`1024×768` đến `1440×900`); quầy pha chế dùng máy tính bảng ngang hoặc dọc (`768×1024` trở lên). Mọi nút tương tác chính (chọn món, chọn size, Gửi pha chế, Thanh toán, Chờ/Đang làm/Xong) có kích thước vùng chạm tối thiểu `44×44 px`; cỡ chữ thân văn bản tối thiểu `14 px` (giá tiền và tên món tối thiểu `16 px`).
- **Bảng màu & phong cách (kế thừa từ `docs-cu/04-UI-SPEC.md`):** Nền chính kem ấm (`#FAF6F0`), bề mặt thẻ trắng (`#FFFFFF`), viền nhạt (`#DDD2C4`), chữ chính nâu espresso (`#231914`), nút hành động chính nâu rang (`#4E2F1E`, chữ kem `#FAF6F0`), điểm nhấn phụ đất nung (`#9E4725`). Mọi cặp chữ đạt độ tương phản WCAG AA (≥ 4.5:1).
- **Định dạng hiển thị:** Tiền tệ hiển thị dạng `45.000 đ`, ngày giờ định dạng `dd/MM/yyyy HH:mm` theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`), số lượng là số nguyên.
- **Màu theo trạng thái:** Thành công / Trống / Xong dùng xanh lá `#1E5B3A` trên nền `#EAF6EE`; Đang làm / Chờ xác nhận dùng hổ phách `#7A4B00` trên nền `#FEF4E0`; Đang phục vụ / Có khách dùng xanh dương `#1E4E79` trên nền `#EBF4FB`; Lỗi / Hết hàng / Đã hủy dùng đỏ `#9B1C1C` trên nền `#FDECEC`; Vô hiệu dùng xám `#6B584B` trên nền `#F2EAE0`.
- **Phím tắt tại quầy thu ngân:** `F2` đưa con trỏ vào ô tìm kiếm món tại SCR-03; `F9` mở hộp thoại Thanh toán khi đơn đang có món hợp lệ.

## 2. Sitemap
```mermaid
flowchart TD
    SCR01["SCR-01: Đăng nhập (/dang-nhap)"]
    SCR02["SCR-02: Sơ đồ bàn (/ban)"]
    SCR03["SCR-03: Quầy bán hàng (/pos)"]
    SCR04["SCR-04: In hóa đơn 80mm (/hoa-don/[id])"]
    SCR05["SCR-05: Quầy pha chế KDS (/pha-che)"]
    SCR06["SCR-06: Quản lý ca (/ca-lam-viec)"]
    SCR07["SCR-07: Quản lý menu (/quan-ly/menu)"]
    SCR08["SCR-08: Danh mục & Topping (/quan-ly/danh-muc)"]
    SCR09["SCR-09: Quản lý bàn (/quan-ly/ban)"]
    SCR10["SCR-10: Nhân viên (/quan-ly/nhan-vien)"]
    SCR11["SCR-11: Báo cáo doanh thu & món (/bao-cao)"]
    SCR12["SCR-12: Báo cáo đơn hủy (/bao-cao/don-huy)"]

    SCR01 -->|"Chủ quán / Quản lý / Thu ngân"| SCR02
    SCR01 -->|"Pha chế"| SCR05
    SCR02 -->|"Chọn bàn hoặc Mang đi"| SCR03
    SCR02 --> SCR06
    SCR03 -->|"Thanh toán & In"| SCR04
    SCR02 -->|"Chủ quán / Quản lý"| SCR07
    SCR07 --> SCR08
    SCR07 --> SCR09
    SCR07 --> SCR10
    SCR02 -->|"Chủ quán / Quản lý"| SCR11
    SCR11 --> SCR12
```

## 3. Luồng người dùng chính
1. **Luồng lên đơn 3 món và thanh toán ≤ 30 giây (`US-03`, `US-04`, `US-07`):**
   - Thu ngân đang ở `SCR-02` (đã mở ca tại `SCR-06`) chạm vào thẻ `Bàn 05` (hoặc nút `Mang đi`) → chuyển sang `SCR-03` → chạm nhanh 3 món (mặc định size đầu tiên, chạm tiếp để chọn size/topping/ghi chú nếu cần) → chạm `"Gửi pha chế"` → đơn xuất hiện ngay trên `SCR-05` → khi khách thanh toán, chạm `"Thanh toán"`, chọn Tiền mặt/QR/Thẻ → chạm `"Hoàn tất & In"` → mở `SCR-04` in hóa đơn 80mm và bàn tự về `Trống`.
   - *Nhánh lỗi:* Nếu chưa mở ca, hệ thống hiện banner nhắc mở ca kèm nút đi tới `SCR-06`; nếu mất mạng, dữ liệu giỏ nháp được giữ trong `localStorage` để bấm gửi lại khi có mạng.
2. **Luồng pha chế xử lý đơn (`US-09`, `US-10`, `US-12`):**
   - Nhân viên Pha chế đăng nhập vào `SCR-05`, thấy phiếu đơn mới đẩy qua SSE trong ≤ 2 giây → chạm `"Bắt đầu làm"` (`Chờ` → `Đang làm`) → pha xong chạm `"Hoàn thành"` (`Xong`) → Thu ngân nhìn thấy nhãn `Xong` ngay trên `SCR-03` và huy hiệu số món đã xong trên `SCR-02`. Nếu hết nguyên liệu một món, Pha chế chạm `"Báo hết hàng"` ngay trên thanh công cụ `SCR-05`.
3. **Luồng tách/gộp bàn, giảm giá và hủy có kiểm soát (`US-05`, `US-06`, `US-08`):**
   - Tại `SCR-03`, Thu ngân chọn nút `"Tách bàn"` hoặc `"Gộp bàn"` mở hộp thoại chọn bàn đích hợp lệ; chọn `"Giảm giá"` hoặc `"Hủy đơn"` sẽ mở hộp thoại nhập lý do và ô nhập mã PIN 6 số của Quản lý/Chủ quán.

## 4. Màn hình

### SCR-01: Đăng nhập
- **Vai trò được vào:** Tất cả nhân viên chưa đăng nhập (nếu đã đăng nhập tự động chuyển về `SCR-02` hoặc `SCR-05` theo vai trò) · **User story:** US-01 · **Đường dẫn:** `/dang-nhap`
- **Mục đích:** Xác thực nhân viên bằng tên đăng nhập và mật khẩu để vào đúng khu vực làm việc.
- **Bố cục:** Thẻ đăng nhập rộng tối đa 420 px căn giữa màn hình nền kem `#FAF6F0`, gồm logo chữ Xưởng Cafe, tiêu đề "Đăng nhập hệ thống", ô Tên đăng nhập, ô Mật khẩu (có nút hiện/ẩn) và nút "Đăng nhập" cao 48 px.
- **Thành phần:**
| Thành phần | Loại | Nội dung / dữ liệu | Hành vi khi tương tác | Khi nào vô hiệu / ẩn |
|---|---|---|---|---|
| Ô tên đăng nhập | Input text | `username` | Cắt khoảng trắng hai đầu, chuyển chữ thường | Vô hiệu khi đang gửi yêu cầu |
| Ô mật khẩu | Input password | `password` | Bấm icon mắt để hiện/ẩn ký tự | Vô hiệu khi đang gửi yêu cầu |
| Nút Đăng nhập | Button primary | `"Đăng nhập"` | Gửi `API-02`; thành công chuyển hướng theo vai trò | Vô hiệu và hiện vòng quay khi đang gửi |
- **Trạng thái:**
| Trạng thái | Hiển thị (nguyên văn) |
|---|---|
| Đang tải | Nút hiển thị `"Đang đăng nhập"` kèm vòng quay |
| Rỗng | Hai ô nhập trống kèm chữ gợi ý `"Nhập tên đăng nhập"` và `"Nhập mật khẩu"` |
| Lỗi tải | Khung cảnh báo đỏ phía trên nút: `"Tên đăng nhập hoặc mật khẩu không đúng"` hoặc `"Tài khoản tạm khóa 15 phút do nhập sai quá 5 lần"` |
| Không có quyền | Không áp dụng (trang công khai; người đã đăng nhập tự chuyển trang làm việc) |
| Có dữ liệu | Cho phép nhập và gửi thông tin đăng nhập |
- **Xác nhận và thông báo:** Thành công không hiện hộp xác nhận, chuyển ngay vào trang làm việc chính kèm toast `"Đăng nhập thành công"`.
- **Dữ liệu màn hình (Frontend):**
| Thời điểm | API | Tham số | Dùng dữ liệu nào | Làm mới khi |
|---|---|---|---|---|
| Mở màn hình | API-04 | Không có | `user.role` (chuyển hướng nếu đã đăng nhập) | Khi tải trang |
| Bấm "Đăng nhập" | API-02 | `{ username, password }` | `user` (điều hướng SCR-02 hoặc SCR-05) | — |
  - **Xử lý lỗi:** `ERR-001` → hiện lỗi dưới từng ô theo `details`; `ERR-401` → hiện `"Tên đăng nhập hoặc mật khẩu không đúng"`; `ERR-429` → hiện `"Tài khoản tạm khóa 15 phút do nhập sai quá 5 lần"`; `ERR-500` hoặc lỗi mạng → giữ nguyên `username` và hiện văn bản "Mất kết nối" tại mục 6.
  - **Chống bấm hai lần:** Nút "Đăng nhập" vô hiệu và hiện vòng quay từ lúc bấm đến khi nhận phản hồi.
  - **Trạng thái cục bộ:** Lưu `username`, `password` (không lưu mật khẩu vào `localStorage`), cờ `isSubmitting`.
  - **Kiểm tra phía giao diện:** Kiểm tra `username` 3–30 ký tự `^[a-z0-9_]+$` và `password` 6–72 ký tự; máy chủ kiểm tra lại qua Zod.

### SCR-02: Sơ đồ bàn
- **Vai trò được vào:** Chủ quán, Quản lý, Thu ngân · **User story:** US-03, US-05 · **Đường dẫn:** `/ban`
- **Mục đích:** Quan sát trạng thái toàn bộ 20 bàn, tổng tiền tạm tính của bàn đang phục vụ và chọn bàn hoặc đơn mang đi để lên món.
- **Bố cục:** Thanh trên cùng cố định (menu điều hướng theo vai trò, trạng thái ca hiện tại `"Ca đang mở"` hoặc `"Chưa mở ca"`, nút `"Mang đi"` nổi bật, nút `"Đăng xuất"`). Vùng chính gồm: (1) Dải `"Đơn mang đi đang mở"` hiển thị các đơn `Mang đi` chưa thanh toán (mã đơn, tổng tiền, số món xong `x/y`) để quay lại thanh toán; (2) Thẻ bộ lọc nhanh (`Tất cả`, `Trống`, `Có khách`) và lưới thẻ bàn (4 cột trên máy tính bảng `1024 px`, 5 cột trên laptop `≥ 1280 px`). Mỗi thẻ bàn cao tối thiểu 110 px gồm Tên bàn, nhãn `Trống` hoặc `Có khách`, tổng tiền tạm tính và huy hiệu số món đã xong (`Xong x/y`).
- **Thành phần:**
| Thành phần | Loại | Nội dung / dữ liệu | Hành vi khi tương tác | Khi nào vô hiệu / ẩn |
|---|---|---|---|---|
| Nút Mang đi | Button accent | `"+ Đơn mang đi"` | Mở `SCR-03?type=takeaway` | Vô hiệu nếu chưa mở ca (hiện thông báo bấm để tới `SCR-06`) |
| Nút Mở ca nhanh | Banner button | `"Mở ca để bắt đầu bán"` | Điều hướng sang `SCR-06` | Ẩn khi đã có ca đang mở |
| Thẻ bàn | Card button | Tên bàn, trạng thái, tổng tiền | Bấm để mở `SCR-03?tableId=<id>` | Ẩn bàn có `is_active = false` |
| Bộ lọc trạng thái | Segmented pills | `Tất cả`, `Trống`, `Có khách` | Lọc danh sách bàn ngay trên trình duyệt | Không bao giờ vô hiệu |
- **Trạng thái:**
| Trạng thái | Hiển thị (nguyên văn) |
|---|---|
| Đang tải | Lưới 12 khung xương (skeleton) hình chữ nhật |
| Rỗng | `"Chưa có bàn nào đang hoạt động. Liên hệ Quản lý để tạo bàn tại Quản lý bàn."` |
| Lỗi tải | `"Không tải được sơ đồ bàn. [Thử lại]"` |
| Không có quyền | Vai trò `Pha chế` truy cập bị chuyển về `SCR-05` kèm thông báo `"Bạn không có quyền truy cập trang này"` |
| Có dữ liệu | Hiển thị lưới bàn với trạng thái `Trống` hoặc `Có khách` và tổng tiền `xx.000 đ` |
- **Xác nhận và thông báo:** Khi chưa mở ca mà bấm vào bàn trống, hiển thị hộp thoại `"Chưa mở ca làm việc"` với nội dung `"Bạn cần mở ca và nhập tiền đầu ca trước khi tạo đơn mới."` và nút `"Đi tới Mở ca"`.
- **Dữ liệu màn hình (Frontend):**
| Thời điểm | API | Tham số | Dùng dữ liệu nào | Làm mới khi |
|---|---|---|---|---|
| Mở màn hình | API-07, API-08 | `include_inactive=false` | `shift`, `approvers[]`, `items[]` (trạng thái bàn), `takeaway_orders[]` (đơn mang đi đang mở) | Khi nhận sự kiện SSE `order_updated` từ API-21 hoặc mỗi 15 giây |
| Kết nối thời gian thực | API-21 | Không có | Sự kiện `order_updated`, `menu_updated` | Tự kết nối lại sau 5 giây nếu mất mạng |
| Bấm "Đăng xuất" | API-03 | Không có | `success` (chuyển về SCR-01) | — |
  - **Xử lý lỗi:** `ERR-401` → chuyển về SCR-01 kèm thông báo phiên hết hạn (CLV-17); `ERR-403` → chuyển về SCR-05; lỗi mạng/`ERR-500` → giữ lưới bàn cũ kèm nút `"Thử lại"`.
  - **Chống bấm hai lần:** Nút "Đăng xuất" khóa trong lúc chờ phản hồi.
  - **Trạng thái cục bộ:** Bộ lọc bàn đang chọn (`Tất cả`/`Trống`/`Có khách`).
  - **Kiểm tra phía giao diện:** Không cho vào luồng tạo đơn mới khi `shift === null`.

### SCR-03: Quầy bán hàng (POS)
- **Vai trò được vào:** Chủ quán, Quản lý, Thu ngân · **User story:** US-04, US-05, US-06, US-07, US-08, US-10 · **Đường dẫn:** `/pos`
- **Mục đích:** Màn hình tác nghiệp trung tâm cho phép Thu ngân chọn món nhanh, thêm món vào đơn mở, tách/gộp bàn, giảm giá, hủy món/đơn, theo dõi món đã xong và thanh toán trong ≤ 30 giây.
- **Bố cục:** Chia 2 cột cố định theo chiều ngang:
  - **Cột trái (58% chiều rộng):** Thanh tìm kiếm tên món (`F2`) + hàng nút lọc danh mục (`Tất cả`, `Cà phê`, `Trà`, `Đá xay`) + lưới thẻ món (3–4 cột) hiển thị tên món, giá từ, nhãn `"Hết hàng"` nếu hết. Bấm vào món mở bảng chọn nhanh (Popover/Modal gọn 1 chạm): chọn Size, chọn nhiều Topping, nhập Ghi chú món, chọn Số lượng và nút `"Thêm vào đơn"`.
  - **Cột phải (42% chiều rộng):** Tiêu đề đơn (Tên bàn / `Mang đi` + mã đơn nếu đã gửi), nút thao tác bàn (`Tách bàn`, `Gộp bàn`, `Hủy đơn`), danh sách các dòng món phân rõ 2 nhóm: nhóm `"Đã gửi pha chế"` (kèm badge trạng thái `Chờ`/`Đang làm`/`Xong` và nút `Hủy món`) và nhóm `"Món nháp chưa gửi"` (có nút tăng/giảm/xóa tại chỗ). Phía dưới cố định: Tạm tính, dòng Giảm giá (nút `"Giảm giá"`), Tổng thanh toán lớn và 2 nút lớn: `"Gửi pha chế"` và `"Thanh toán (F9)"`.
- **Thành phần:**
| Thành phần | Loại | Nội dung / dữ liệu | Hành vi khi tương tác | Khi nào vô hiệu / ẩn |
|---|---|---|---|---|
| Ô tìm món | Input search | Từ khóa không dấu/có dấu | Lọc món theo tên ngay lập tức | Không bao giờ vô hiệu |
| Thẻ món trên lưới | Card button | Tên món, giá size mặc định | Bấm mở hộp chọn Size/Topping/Ghi chú (hoặc thêm nhanh nếu chỉ có 1 size và không chọn topping) | Vô hiệu khi `is_available = false` (hiện nhãn `"Hết hàng"`) |
| Nút Gửi pha chế | Button primary | `"Gửi pha chế (n món)"` | Gửi đơn mới hoặc thêm món vào đơn mở với `Idempotency-Key` | Vô hiệu khi chưa có món nháp nào hoặc đang gửi |
| Nút Tách bàn / Gộp bàn | Button outline | `"Tách bàn"` / `"Gộp bàn"` | Mở hộp thoại chọn bàn đích và món cần tách (khi tách) | Ẩn/vô hiệu với đơn `Mang đi` hoặc đơn chưa gửi pha chế |
| Nút Giảm giá | Button outline | `"Giảm giá"` | Mở hộp thoại nhập `%` hoặc `đ`, lý do, chọn `approver_id` + PIN (nếu là Thu ngân) và nút `"Gỡ giảm giá"` (gửi `discount_value = 0`) | Vô hiệu khi đơn chưa có món nào |
| Nút Hủy món / Hủy đơn | Button danger | `"Hủy món"` / `"Hủy đơn"` | Mở hộp thoại nhập lý do 3–200 ký tự (và PIN nếu cần) | Vô hiệu khi đơn đã thanh toán |
| Nút Thanh toán | Button accent | `"Thanh toán (F9)"` | Mở hộp thoại chọn Tiền mặt (có các nút mệnh giá gợi ý + tính tiền thối), Chuyển khoản QR (hiện mã VietQR), Thẻ | Vô hiệu khi đơn chưa gửi pha chế hoặc không còn món chưa hủy (hoặc còn món nháp chưa gửi sẽ nhắc gửi trước) |
- **Trạng thái:**
| Trạng thái | Hiển thị (nguyên văn) |
|---|---|
| Đang tải | Khung xương cho lưới món bên trái và danh sách món bên phải |
| Rỗng | Bên phải khi chưa chọn món: `"Chưa có món nào. Chạm vào món bên trái để thêm vào đơn."`; Khi tìm kiếm không có món: `"Không tìm thấy món phù hợp với từ khóa."` |
| Lỗi tải | `"Không tải được thực đơn hoặc thông tin đơn hàng. [Thử lại]"` |
| Không có quyền | Vai trò `Pha chế` bị chuyển về `SCR-05` kèm `"Bạn không có quyền truy cập trang này"` |
| Có dữ liệu | Đầy đủ lưới món, danh sách món nháp/đã gửi, trạng thái pha chế đồng bộ trực tiếp |
- **Xác nhận và thông báo:**
  - Hộp thoại Hủy đơn: tiêu đề `"Xác nhận hủy toàn bộ đơn"`, ô nhập lý do bắt buộc, ô chọn người duyệt + PIN 6 số (khi là Thu ngân), nút `"Xác nhận hủy"`.
  - Toast thành công: `"Đã gửi order sang quầy pha chế"`, `"Đã áp dụng giảm giá"`, `"Đã gỡ giảm giá cũ do thay đổi món"`, `"Đã tách bàn thành công"`, `"Đã gộp bàn thành công"`, `"Đã hủy món"`, `"Thanh toán thành công"`.
- **Dữ liệu màn hình (Frontend):**
| Thời điểm | API | Tham số | Dùng dữ liệu nào | Làm mới khi |
|---|---|---|---|---|
| Mở màn hình | API-07, API-22, API-08, API-10 | `orderId` (nếu bàn đang `occupied` hoặc mở đơn mang đi) | `shift`, `approvers[]`, `categories[]`, `items[]`, `toppings[]`, `order`, `qr_config` | Khi nhận SSE `order_updated` hoặc `menu_updated` từ API-21 |
| Bấm "Gửi pha chế" | API-09 hoặc API-11 | Body đơn mới hoặc thêm món + `Idempotency-Key` | `order`, `qr_config`, `shop_info` | Xóa nháp cục bộ sau khi thành công |
| Bấm "Xác nhận giảm giá" / "Gỡ giảm giá" | API-12 | `{ version, discount_type, discount_value, discount_reason, approver_id?, approver_pin? }` + `Idempotency-Key` | `order` | Cập nhật đơn ngay sau khi trả 200 |
| Bấm "Thanh toán" | API-13 | `{ version, payment_method, cash_received_vnd }` + `Idempotency-Key` | `order.id` (chuyển sang SCR-04) | — |
| Bấm "Tách bàn" / "Gộp bàn" | API-14 / API-15 | `{ version, target_table_id, items? }` + `Idempotency-Key` | `source_order`, `target_order` | Làm mới đơn hiện tại và sơ đồ bàn |
| Bấm "Hủy đơn" / "Hủy món" | API-16 / API-17 | `{ version, cancel_reason, approver_id?, approver_pin? }` + `Idempotency-Key` | `order` | Làm mới đơn ngay sau khi trả 200 |
  - **Xử lý lỗi:** `ERR-001` → hiện lỗi dưới từng ô; `ERR-401` → giữ nháp ở `localStorage` và chuyển SCR-01; `ERR-403` → hiện `"Mã PIN duyệt của Quản lý không chính xác"`; `ERR-409` → hiện thông báo xung đột ở mục 6 và tải lại `API-10`; `ERR-429` → khóa nhập PIN 15 phút; `ERR-601`/`ERR-603`/`ERR-605`/`ERR-606`/`ERR-608`/`ERR-610` → hiện thông báo tiếng Việt tương ứng; lỗi mạng → giữ nguyên giỏ nháp và dùng cùng `Idempotency-Key` khi bấm thử lại.
  - **Chống bấm hai lần:** Mọi nút ghi (`Gửi pha chế`, `Thanh toán`, `Xác nhận giảm giá`, `Tách bàn`, `Gộp bàn`, `Hủy`) vô hiệu từ lúc bấm đến khi xong và đính kèm `Idempotency-Key` (UUID v4).
  - **Trạng thái cục bộ:** Giỏ nháp theo bàn (`pos_draft_<tableId_or_takeaway>`) lưu trong `localStorage`, từ khóa tìm món, danh mục đang chọn, `pendingIdempotencyKey`.
  - **Kiểm tra phía giao diện:** Kiểm tra số lượng 1–50, `cash_received_vnd >= total_vnd`, `cancel_reason` 3–200 ký tự, `approver_id` và `approver_pin` 6 chữ số (khi vai trò `cashier`); nếu bấm "Thanh toán (F9)" khi vẫn còn món nháp chưa gửi thì hiện thông báo `"Còn món nháp chưa gửi pha chế. Vui lòng gửi pha chế hoặc xóa món nháp trước khi thanh toán."`; máy chủ kiểm tra lại toàn bộ.

### SCR-04: Hóa đơn in nhiệt 80mm
- **Vai trò được vào:** Chủ quán, Quản lý, Thu ngân · **User story:** US-07 · **Đường dẫn:** `/hoa-don/[id]`
- **Mục đích:** Hiển thị và in hóa đơn thanh toán chuẩn khổ giấy nhiệt 80mm bằng trình duyệt.
- **Bố cục:** Khung trang rộng tối đa `80mm` (`302px` trên màn hình), nền trắng, chữ đen rõ nét, dùng `@media print` ẩn thanh nút bấm phía trên (`"In hóa đơn"`, `"Quay lại Sơ đồ bàn"`). Nội dung hóa đơn gồm: Tên quán, địa chỉ, mã đơn `CF-YYYYMMDD-XXXX`, bàn hoặc `Mang đi`, tên thu ngân, thời gian thanh toán `dd/MM/yyyy HH:mm`, bảng món (Tên + Size + Topping + SL + Thành tiền), Tạm tính, Giảm giá, Tổng thanh toán, Phương thức thanh toán, Tiền khách đưa & Tiền thối (nếu tiền mặt), lời cảm ơn.
- **Thành phần:**
| Thành phần | Loại | Nội dung / dữ liệu | Hành vi khi tương tác | Khi nào vô hiệu / ẩn |
|---|---|---|---|---|
| Nút In hóa đơn | Button primary | `"In hóa đơn"` | Gọi `window.print()` | Ẩn khi in (`@media print`) |
| Nút Quay lại | Button outline | `"Về sơ đồ bàn"` | Chuyển về `SCR-02` | Ẩn khi in (`@media print`) |
- **Trạng thái:**
| Trạng thái | Hiển thị (nguyên văn) |
|---|---|
| Đang tải | `"Đang tải hóa đơn"` |
| Rỗng | `"Không tìm thấy hóa đơn yêu cầu."` |
| Lỗi tải | `"Không tải được thông tin hóa đơn. [Thử lại]"` |
| Không có quyền | Vai trò `Pha chế` chuyển về `SCR-05` kèm `"Bạn không có quyền truy cập trang này"` |
| Có dữ liệu | Hóa đơn chuẩn 80mm hiển thị đầy đủ các dòng tính tiền |
- **Xác nhận và thông báo:** Không có hộp xác nhận; tự động gợi ý mở hộp thoại in khi điều hướng từ bước thanh toán thành công (có thể bấm `"In hóa đơn"` để in lại).
- **Dữ liệu màn hình (Frontend):**
| Thời điểm | API | Tham số | Dùng dữ liệu nào | Làm mới khi |
|---|---|---|---|---|
| Mở màn hình | API-10 | `id` (từ URL) | `order` (các dòng món snapshot, tổng tiền, tiền thối, thu ngân) và `shop_info` (`name`, `address`) | Khi tải trang |
  - **Xử lý lỗi:** `ERR-401` → chuyển SCR-01; `ERR-403` → chuyển SCR-05; `ERR-404` → hiện `"Không tìm thấy hóa đơn yêu cầu."`; lỗi mạng/`ERR-500` → hiện `"Không tải được thông tin hóa đơn. [Thử lại]"`.
  - **Chống bấm hai lần:** Không có thao tác ghi dữ liệu.
  - **Trạng thái cục bộ:** Cờ đã gọi hộp thoại `window.print()` lần đầu.
  - **Kiểm tra phía giao diện:** Chỉ kiểm tra định dạng UUID của `id`.

### SCR-05: Màn hình quầy pha chế (KDS)
- **Vai trò được vào:** Pha chế, Quản lý, Chủ quán · **User story:** US-09, US-10, US-12 · **Đường dẫn:** `/pha-che`
- **Mục đích:** Hiển thị các đơn đang chờ pha theo thứ tự thời gian thực, cho phép chuyển trạng thái món (`Chờ` → `Đang làm` → `Xong`) và bật/tắt món hết hàng.
- **Bố cục:** Thanh trên cùng gồm tiêu đề `"Quầy pha chế"`, chỉ báo kết nối thời gian thực (`"Đang kết nối trực tiếp"` màu xanh hoặc `"Đang đồng bộ lại"` màu cam), nút `"Báo hết món"` (mở ngăn kéo gạt công tắc từng món) và nút `"Đăng xuất"`. Vùng chính hiển thị các thẻ phiếu đơn (2–3 cột trên máy tính bảng) sắp theo đơn gửi sớm nhất trước; mỗi thẻ ghi rõ tên bàn / `Mang đi`, mã đơn, thời gian đã chờ (tô nổi bật nếu > 10 phút), từng dòng món kèm size, topping, ghi chú in đậm và nút bấm 1 chạm chuyển trạng thái (`"Bắt đầu làm"` hoặc `"Hoàn thành"`).
- **Thành phần:**
| Thành phần | Loại | Nội dung / dữ liệu | Hành vi khi tương tác | Khi nào vô hiệu / ẩn |
|---|---|---|---|---|
| Nút chuyển trạng thái món | Button large (48 px) | `"Bắt đầu làm"` (`Chờ`→`Đang làm`) hoặc `"Hoàn thành"` (`Đang làm`→`Xong`) | Gửi `API-19` và cập nhật ngay thẻ món | Vô hiệu khi đang gửi; ẩn khi món đã `Xong` hoặc `Đã hủy` |
| Nút Báo hết món | Button outline | `"Báo hết món"` | Mở ngăn kéo danh sách món kèm công tắc Bật/Tắt hết hàng | Không bao giờ vô hiệu |
| Công tắc hết hàng trong ngăn kéo | Switch | `is_available` | Gọi `API-20` cập nhật ngay trạng thái món | Vô hiệu trong lúc đang gọi API |
- **Trạng thái:**
| Trạng thái | Hiển thị (nguyên văn) |
|---|---|
| Đang tải | Khung xương 6 phiếu đơn pha chế |
| Rỗng | `"Hiện chưa có đơn nào cần pha chế."` |
| Lỗi tải | `"Mất kết nối tới máy chủ pha chế. Hệ thống đang tự động thử kết nối lại"` kèm nút `[Tải lại ngay]` |
| Không có quyền | Vai trò `Thu ngân` truy cập bị chuyển về `SCR-02` kèm `"Bạn không có quyền truy cập trang này"` |
| Có dữ liệu | Các phiếu đơn thuộc trạng thái `open` hoặc `paid` có ít nhất 1 món `Chờ` hoặc `Đang làm`, tự cập nhật khi có đơn mới hoặc hủy món; khi mọi món trong đơn đều đã `Xong` hoặc `Đã hủy`, thẻ đơn tự động rời khỏi màn hình pha chế |
- **Xác nhận và thông báo:** Toast `"Đã cập nhật món sang Đang làm"`, `"Đã hoàn thành món"`, `"Đã tắt món: <tên món>"`.
- **Dữ liệu màn hình (Frontend):**
| Thời điểm | API | Tham số | Dùng dữ liệu nào | Làm mới khi |
|---|---|---|---|---|
| Mở màn hình | API-18, API-22 | `include_inactive=false` | `orders[]`, `items[]` (danh sách món để bật/tắt hết hàng) | Khi nhận SSE `order_updated` / `kitchen_updated` từ API-21 hoặc mỗi 15 giây |
| Kết nối thời gian thực | API-21 | Không có | Sự kiện `order_updated`, `kitchen_updated`, `menu_updated` | Tự động kết nối lại sau 5 giây |
| Bấm "Bắt đầu làm" / "Hoàn thành" | API-19 | `itemId`, `{ kitchen_status }` | `item` | Cập nhật thẻ ngay khi nhận 200 |
| Gạt công tắc Báo hết món | API-20 | `id`, `{ is_available }` | `item` | Cập nhật ngay công tắc |
| Bấm "Đăng xuất" | API-03 | Không có | `success` (chuyển về SCR-01) | — |
  - **Xử lý lỗi:** `ERR-401` → chuyển SCR-01; `ERR-403` → chuyển SCR-02; `ERR-607` → hiện thông báo không thể chuyển ngược và gọi lại `API-18`; lỗi mạng → giữ hàng đợi hiện tại, hiện thanh trạng thái `"Đang đồng bộ lại"` và tự kết nối lại.
  - **Chống bấm hai lần:** Khóa nút chuyển trạng thái của từng dòng món (`pendingItemIds`) trong lúc chờ API-19 phản hồi.
  - **Trạng thái cục bộ:** Danh sách `orders[]`, cờ mở ngăn kéo Báo hết món, `pendingItemIds`.
  - **Kiểm tra phía giao diện:** Chỉ hiển thị nút `"Bắt đầu làm"` cho món `waiting` và `"Hoàn thành"` cho món `making`.

### SCR-06: Quản lý ca làm việc & Đối soát tiền mặt
- **Vai trò được vào:** Chủ quán, Quản lý, Thu ngân · **User story:** US-02, US-14 · **Đường dẫn:** `/ca-lam-viec`
- **Mục đích:** Mở ca mới khi bắt đầu buổi làm, chốt ca và đối soát tiền mặt cuối ca, xem lịch sử các ca gần đây.
- **Bố cục:** Phần trên hiển thị trạng thái ca hiện tại: nếu chưa mở ca là biểu mẫu Mở ca (`opening_cash_vnd` + nút `"Mở ca làm việc"`); nếu đang mở ca là thẻ tóm tắt ca hiện tại (người mở, giờ mở, tiền đầu ca, số đơn đã thanh toán, số đơn đang mở, tổng thu theo Tiền mặt / QR / Thẻ) kèm biểu mẫu Chốt ca (`actual_cash_vnd`, ô hiển thị tự động chênh lệch dự kiến, ô ghi chú, nút `"Chốt ca và đối soát"`). Phần dưới là bảng lịch sử các ca đã đóng (phân trang 20 dòng/trang).
- **Thành phần:**
| Thành phần | Loại | Nội dung / dữ liệu | Hành vi khi tương tác | Khi nào vô hiệu / ẩn |
|---|---|---|---|---|
| Ô tiền đầu ca / thực tế | Input number VND | `opening_cash_vnd` / `actual_cash_vnd` | Chỉ nhận số nguyên ≥ 0, định dạng phân cách nghìn | Vô hiệu khi đang gửi |
| Nút Mở ca làm việc | Button primary | `"Mở ca làm việc"` | Gọi `API-05` | Ẩn khi đã có ca đang mở |
| Nút Chốt ca và đối soát | Button danger | `"Chốt ca và đối soát"` | Mở hộp xác nhận rồi gọi `API-06` | Vô hiệu nếu đang gửi hoặc còn đơn `open` (hiện giải thích rõ) |
- **Trạng thái:**
| Trạng thái | Hiển thị (nguyên văn) |
|---|---|
| Đang tải | Khung xương khối thông tin ca và bảng lịch sử ca |
| Rỗng | Bảng lịch sử ca: `"Chưa có ca làm việc nào đã chốt."` |
| Lỗi tải | `"Không tải được dữ liệu ca làm việc. [Thử lại]"` |
| Không có quyền | Vai trò `Pha chế` chuyển về `SCR-05` kèm `"Bạn không có quyền truy cập trang này"` |
| Có dữ liệu | Khối mở/chốt ca hiện hành và bảng lịch sử ca đầy đủ chênh lệch |
- **Xác nhận và thông báo:** Hộp xác nhận chốt ca: `"Xác nhận chốt ca làm việc"`, nội dung `"Sau khi chốt ca sẽ không thể sửa lại số liệu đối soát. Bạn có chắc muốn chốt ca?"`, nút `"Chốt ca"`. Thành công: `"Đã mở ca làm việc"` / `"Đã chốt ca thành công"`.
- **Dữ liệu màn hình (Frontend):**
| Thời điểm | API | Tham số | Dùng dữ liệu nào | Làm mới khi |
|---|---|---|---|---|
| Mở màn hình | API-07, API-39 | `page=1&page_size=20` | `shift`, `items[]`, `total` | Sau khi mở ca hoặc chốt ca |
| Bấm "Mở ca làm việc" | API-05 | `{ opening_cash_vnd }` + `Idempotency-Key` | `shift` | Gọi lại `API-07` |
| Bấm "Chốt ca" | API-06 | `{ actual_cash_vnd, note, version }` + `Idempotency-Key` | `shift` | Gọi lại `API-07` và `API-39` |
  - **Xử lý lỗi:** `ERR-001` → hiện lỗi dưới ô tiền/ghi chú; `ERR-401` → chuyển SCR-01; `ERR-403` → chuyển SCR-05; `ERR-409` → tải lại `API-07`; `ERR-602`/`ERR-604`/`ERR-610` → hiện thông báo nguyên văn theo `07-API.md`; lỗi mạng → giữ giá trị đã nhập và hiện thông báo "Mất kết nối".
  - **Chống bấm hai lần:** Nút "Mở ca làm việc" và "Chốt ca" vô hiệu trong lúc gửi và đính kèm `Idempotency-Key`.
  - **Trạng thái cục bộ:** Giá trị nhập `opening_cash_vnd` hoặc `actual_cash_vnd`, `note`, trang hiện tại của lịch sử ca.
  - **Kiểm tra phía giao diện:** Số tiền là số nguyên ≥ 0; nếu `actual_cash_vnd - expected_cash_vnd !== 0` thì bắt buộc nhập `note` ≥ 3 ký tự.

### SCR-07: Quản lý menu (Món & Giá theo size)
- **Vai trò được vào:** Chủ quán, Quản lý · **User story:** US-11, US-12 · **Đường dẫn:** `/quan-ly/menu`
- **Mục đích:** Xem, tìm kiếm, tạo mới, chỉnh sửa món, thiết lập bảng giá theo size, bật/tắt trạng thái còn hàng hoặc xóa mềm món.
- **Bố cục:** Thanh công cụ gồm ô tìm kiếm tên món, lọc theo danh mục, nút `"+ Thêm món mới"` và đường dẫn nhanh sang `SCR-08` (Danh mục & Topping). Bên dưới là bảng món (Tên món, Danh mục, Các size & giá, Trạng thái còn hàng switch, Thao tác Sửa / Xóa). Hộp thoại Tạo/Sửa món cho phép thêm/xóa các dòng size (`size_name`, `price_vnd`).
- **Thành phần:**
| Thành phần | Loại | Nội dung / dữ liệu | Hành vi khi tương tác | Khi nào vô hiệu / ẩn |
|---|---|---|---|---|
| Nút Thêm món mới | Button primary | `"+ Thêm món mới"` | Mở hộp thoại Tạo món và Size | Không bao giờ vô hiệu |
| Switch Còn hàng | Switch | `is_available` | Gọi `API-20` đổi trạng thái còn hàng/hết hàng | Vô hiệu khi đang gửi |
| Nút Sửa / Xóa | Button actions | `"Sửa"` / `"Xóa"` | Mở hộp thoại sửa (`API-26`) hoặc xác nhận xóa mềm (`API-27`) | Vô hiệu khi đang xử lý |
- **Trạng thái:**
| Trạng thái | Hiển thị (nguyên văn) |
|---|---|
| Đang tải | Khung xương 8 dòng bảng thực đơn |
| Rỗng | `"Chưa có món nào phù hợp. Bấm 'Thêm món mới' để tạo món đầu tiên."` |
| Lỗi tải | `"Không tải được danh sách thực đơn. [Thử lại]"` |
| Không có quyền | `Thu ngân` chuyển về `SCR-02`, `Pha chế` chuyển về `SCR-05` kèm `"Bạn không có quyền truy cập trang này"` |
| Có dữ liệu | Bảng danh sách món kèm giá theo từng size và công tắc còn hàng |
- **Xác nhận và thông báo:** Hộp xác nhận xóa mềm món: `"Xác nhận xóa món"`, nội dung `"Món sẽ bị ẩn khỏi thực đơn bán hàng, các hóa đơn cũ vẫn giữ nguyên. Tiếp tục?"`. Thành công: `"Đã lưu thông tin món"` / `"Đã xóa món khỏi thực đơn"`.
- **Dữ liệu màn hình (Frontend):**
| Thời điểm | API | Tham số | Dùng dữ liệu nào | Làm mới khi |
|---|---|---|---|---|
| Mở màn hình / Lọc | API-22 | `include_inactive=true&q=<từ khóa>&category_id=<uuid>` | `categories[]`, `items[]` | Sau khi tạo, sửa, bật/tắt hoặc xóa món |
| Bấm "Lưu món" (tạo mới) | API-25 | `{ category_id, name, description, is_available, sizes }` | `item` | Đóng hộp thoại và tải lại `API-22` |
| Bấm "Lưu món" (cập nhật) | API-26 | `id` + thông tin món và size | `item` | Đóng hộp thoại và tải lại `API-22` |
| Gạt công tắc Còn hàng | API-20 | `id`, `{ is_available }` | `item` | Cập nhật ngay trên dòng |
| Bấm "Xác nhận xóa" | API-27 | `id` | `deleted` | Tải lại `API-22` |
  - **Xử lý lỗi:** `ERR-001` → hiện lỗi dưới từng ô trong hộp thoại; `ERR-401` → chuyển SCR-01; `ERR-403` → chuyển SCR-02; `ERR-404`/`ERR-409` → hiện thông báo trùng tên món hoặc không tìm thấy; lỗi mạng → giữ dữ liệu đang nhập trong hộp thoại.
  - **Chống bấm hai lần:** Nút "Lưu món" và nút "Xác nhận xóa" vô hiệu trong lúc chờ API phản hồi.
  - **Trạng thái cục bộ:** Dữ liệu biểu mẫu tạo/sửa món (mảng dòng `sizes`), từ khóa tìm và bộ lọc danh mục.
  - **Kiểm tra phía giao diện:** Tên món 1–100 ký tự, ít nhất 1 size với tên 1–20 ký tự không trùng nhau và giá 0–10.000.000 đồng.

### SCR-08: Quản lý danh mục & Topping
- **Vai trò được vào:** Chủ quán, Quản lý · **User story:** US-11 · **Đường dẫn:** `/quan-ly/danh-muc`
- **Mục đích:** Tạo và chỉnh sửa danh mục đồ uống (thứ tự hiển thị, bật/tắt) và danh sách topping kèm giá bán.
- **Bố cục:** Chia 2 tab hoặc 2 khối song song: Khối Danh mục (bảng Tên danh mục, Thứ tự, Trạng thái + nút `"+ Thêm danh mục"`) và Khối Topping (bảng Tên topping, Giá bán VND, Còn hàng + nút `"+ Thêm topping"`).
- **Thành phần:**
| Thành phần | Loại | Nội dung / dữ liệu | Hành vi khi tương tác | Khi nào vô hiệu / ẩn |
|---|---|---|---|---|
| Nút Thêm danh mục / Topping | Button primary | `"+ Thêm danh mục"` / `"+ Thêm topping"` | Mở hộp thoại nhập liệu | Không bao giờ vô hiệu |
| Nút Lưu | Button primary | `"Lưu"` | Gọi `API-23`/`API-24` hoặc `API-28`/`API-29` | Vô hiệu khi đang gửi |
| Nút Xóa danh mục / Topping | Button danger | `"Xóa"` | Mở hộp thoại xác nhận rồi gọi `API-24` (`delete: true`) hoặc `API-29` (`delete: true`) | Vô hiệu khi đang xử lý |
- **Trạng thái:**
| Trạng thái | Hiển thị (nguyên văn) |
|---|---|
| Đang tải | Khung xương 2 bảng danh mục và topping |
| Rỗng | `"Chưa có danh mục nào."` / `"Chưa có topping nào."` |
| Lỗi tải | `"Không tải được danh mục và topping. [Thử lại]"` |
| Không có quyền | `Thu ngân` chuyển `SCR-02`, `Pha chế` chuyển `SCR-05` kèm `"Bạn không có quyền truy cập trang này"` |
| Có dữ liệu | Hiển thị đầy đủ danh mục theo `sort_order` và topping |
- **Xác nhận và thông báo:** Hộp xác nhận xóa danh mục/topping: `"Xác nhận xóa"`, nội dung `"Chỉ xóa được danh mục không còn món đang bán. Tiếp tục?"` hoặc `"Topping sẽ bị ẩn khỏi thực đơn, hóa đơn cũ vẫn giữ nguyên. Tiếp tục?"`. Toast `"Đã lưu danh mục"`, `"Đã lưu topping"`, `"Đã xóa danh mục"`, `"Đã xóa topping"`.
- **Dữ liệu màn hình (Frontend):**
| Thời điểm | API | Tham số | Dùng dữ liệu nào | Làm mới khi |
|---|---|---|---|---|
| Mở màn hình | API-22 | `include_inactive=true` | `categories[]`, `toppings[]` | Sau khi tạo, cập nhật hoặc xóa danh mục/topping |
| Lưu hoặc xóa danh mục | API-23 / API-24 | `{ name, sort_order, is_active, delete? }` | `category` | Tải lại `API-22` |
| Lưu hoặc xóa topping | API-28 / API-29 | `{ name, price_vnd, is_available, delete? }` | `topping` | Tải lại `API-22` |
  - **Xử lý lỗi:** `ERR-001` → hiện lỗi dưới từng trường; `ERR-401` → chuyển SCR-01; `ERR-403` → chuyển SCR-02; `ERR-409` → hiện thông báo tên đã tồn tại hoặc danh mục đang có món; lỗi mạng → giữ dữ liệu hộp thoại.
  - **Chống bấm hai lần:** Nút "Lưu" trong hộp thoại vô hiệu đến khi có kết quả.
  - **Trạng thái cục bộ:** Tab đang mở (Danh mục / Topping), dữ liệu biểu mẫu hộp thoại.
  - **Kiểm tra phía giao diện:** Tên danh mục 2–60 ký tự, tên topping 1–60 ký tự, giá topping 0–500.000 đồng.

### SCR-09: Quản lý sơ đồ bàn
- **Vai trò được vào:** Chủ quán, Quản lý · **User story:** US-12 · **Đường dẫn:** `/quan-ly/ban`
- **Mục đích:** Thêm bàn mới, đổi tên hoặc thứ tự sắp xếp, bật/tắt bàn đang sử dụng.
- **Bố cục:** Thanh công cụ có nút `"+ Thêm bàn"`, bên dưới là bảng danh sách bàn (Tên bàn, Thứ tự, Trạng thái hoạt động, Trạng thái phục vụ hiện tại, Thao tác Sửa / Xóa).
- **Thành phần:**
| Thành phần | Loại | Nội dung / dữ liệu | Hành vi khi tương tác | Khi nào vô hiệu / ẩn |
|---|---|---|---|---|
| Nút Thêm bàn | Button primary | `"+ Thêm bàn"` | Mở hộp thoại nhập tên bàn, thứ tự | Không bao giờ vô hiệu |
| Nút Sửa / Xóa | Button actions | `"Sửa"` / `"Xóa"` | Sửa qua `API-31` hoặc xóa bàn chưa có đơn qua `API-32` | Vô hiệu nút Xóa nếu bàn đang `occupied` |
- **Trạng thái:**
| Trạng thái | Hiển thị (nguyên văn) |
|---|---|
| Đang tải | Khung xương 10 dòng bảng bàn |
| Rỗng | `"Chưa có bàn nào được tạo."` |
| Lỗi tải | `"Không tải được danh sách bàn. [Thử lại]"` |
| Không có quyền | `Thu ngân` chuyển `SCR-02`, `Pha chế` chuyển `SCR-05` kèm `"Bạn không có quyền truy cập trang này"` |
| Có dữ liệu | Danh sách bàn sắp xếp theo `sort_order` |
- **Xác nhận và thông báo:** Hộp xác nhận xóa bàn: `"Xác nhận xóa bàn"`, nội dung `"Chỉ xóa được bàn chưa từng phát sinh đơn hàng. Bạn có chắc muốn xóa?"`. Thành công: `"Đã lưu thông tin bàn"` / `"Đã xóa bàn"`.
- **Dữ liệu màn hình (Frontend):**
| Thời điểm | API | Tham số | Dùng dữ liệu nào | Làm mới khi |
|---|---|---|---|---|
| Mở màn hình | API-08 | `include_inactive=true` | `items[]` | Sau khi tạo, sửa hoặc xóa bàn |
| Bấm "Lưu" (tạo / sửa bàn) | API-30 / API-31 | `{ name, sort_order, is_active }` | `table` | Tải lại `API-08` |
| Bấm "Xác nhận xóa" | API-32 | `id` | `deleted` | Tải lại `API-08` |
  - **Xử lý lỗi:** `ERR-001` → hiện lỗi dưới từng ô; `ERR-401` → chuyển SCR-01; `ERR-403` → chuyển SCR-02; `ERR-409`/`ERR-609` → hiện `"Không thể xóa bàn đã phát sinh đơn hàng, chỉ có thể ngừng sử dụng"`; lỗi mạng → giữ dữ liệu hộp thoại.
  - **Chống bấm hai lần:** Nút "Lưu" và "Xác nhận xóa" vô hiệu trong lúc gửi API.
  - **Trạng thái cục bộ:** Dữ liệu biểu mẫu tạo/sửa bàn đang mở.
  - **Kiểm tra phía giao diện:** Tên bàn 1–30 ký tự, thứ tự 0–999.

### SCR-10: Quản lý nhân viên & phân quyền
- **Vai trò được vào:** Chủ quán, Quản lý · **User story:** US-13 · **Đường dẫn:** `/quan-ly/nhan-vien`
- **Mục đích:** Tạo tài khoản nhân viên, gán vai trò, cấp/đổi mã PIN duyệt 6 số cho Quản lý/Chủ quán và khóa tài khoản khi nghỉ việc.
- **Bố cục:** Thanh công cụ có nút `"+ Thêm nhân viên"`, ô tìm tên/tài khoản, lọc vai trò. Bảng danh sách nhân viên (Tên đăng nhập, Họ tên, Vai trò, Có PIN duyệt, Trạng thái Hoạt động/Đã khóa, Thao tác Sửa).
- **Thành phần:**
| Thành phần | Loại | Nội dung / dữ liệu | Hành vi khi tương tác | Khi nào vô hiệu / ẩn |
|---|---|---|---|---|
| Nút Thêm nhân viên | Button primary | `"+ Thêm nhân viên"` | Mở hộp thoại tạo tài khoản (`API-34`) | Không bao giờ vô hiệu |
| Nút Sửa / Khóa | Button action | `"Chỉnh sửa"` | Mở hộp thoại sửa thông tin, đặt lại mật khẩu/PIN, đổi trạng thái (`API-35`) | Vô hiệu với dòng `Chủ quán` nếu người đang đăng nhập là `Quản lý` |
- **Trạng thái:**
| Trạng thái | Hiển thị (nguyên văn) |
|---|---|
| Đang tải | Khung xương 6 dòng bảng nhân viên |
| Rỗng | `"Chưa có nhân viên nào khớp điều kiện lọc."` |
| Lỗi tải | `"Không tải được danh sách nhân viên. [Thử lại]"` |
| Không có quyền | `Thu ngân` chuyển `SCR-02`, `Pha chế` chuyển `SCR-05` kèm `"Bạn không có quyền truy cập trang này"` |
| Có dữ liệu | Danh sách tài khoản kèm nhãn vai trò tiếng Việt |
- **Xác nhận và thông báo:** Khi bỏ chọn `is_active` (khóa tài khoản), hiển thị xác nhận `"Khóa tài khoản sẽ đăng xuất nhân viên này khỏi mọi thiết bị. Tiếp tục?"`. Thành công: `"Đã lưu thông tin nhân viên"`.
- **Dữ liệu màn hình (Frontend):**
| Thời điểm | API | Tham số | Dùng dữ liệu nào | Làm mới khi |
|---|---|---|---|---|
| Mở màn hình / Lọc | API-33 | `q=<từ khóa>&role=<vai trò>&page=1&page_size=20` | `items[]`, `total` | Sau khi tạo hoặc sửa nhân viên |
| Tạo nhân viên | API-34 | `{ username, full_name, role, password, approval_pin, is_active }` | `user` | Tải lại `API-33` |
| Cập nhật / Khóa nhân viên | API-35 | `id`, body cập nhật | `user` | Tải lại `API-33` |
  - **Xử lý lỗi:** `ERR-001` → hiện lỗi dưới từng ô; `ERR-401` → chuyển SCR-01; `ERR-403` → hiện `"Bạn không có quyền thực hiện thao tác này."`; `ERR-409`/`ERR-609` → hiện `"Phải giữ lại ít nhất một tài khoản Chủ quán đang hoạt động"`; lỗi mạng → giữ dữ liệu đang nhập.
  - **Chống bấm hai lần:** Nút "Lưu" vô hiệu từ lúc bấm đến khi xong.
  - **Trạng thái cục bộ:** Bộ lọc tìm kiếm, vai trò, trang hiện tại và dữ liệu biểu mẫu nhân viên.
  - **Kiểm tra phía giao diện:** `username` 3–30 ký tự `^[a-z0-9_]+$`, `full_name` 2–80 ký tự, `approval_pin` bắt buộc 6 chữ số nếu chọn vai trò `owner` hoặc `manager`.

### SCR-11: Báo cáo doanh thu & món bán chạy
- **Vai trò được vào:** Chủ quán, Quản lý · **User story:** US-15, US-16 · **Đường dẫn:** `/bao-cao`
- **Mục đích:** Theo dõi doanh thu theo khoảng ngày, theo từng ca, theo 3 phương thức thanh toán và xếp hạng món bán chạy.
- **Bố cục:** Thanh lọc trên cùng (Từ ngày, Đến ngày — mặc định hôm nay; nút chọn nhanh `Hôm nay`, `7 ngày qua`, `Tháng này`; liên kết tới `SCR-12` `"Xem đơn đã hủy"`). Hàng thẻ tổng hợp gồm 4 thẻ số lớn (Tổng doanh thu, Số đơn đã thanh toán, Tổng giảm giá, Giá trị trung bình đơn). Dưới là 3 khối: Doanh thu theo phương thức thanh toán (Tiền mặt / QR / Thẻ), Bảng doanh thu theo từng ngày và từng ca, Bảng Top 10 món bán chạy.
- **Thành phần:**
| Thành phần | Loại | Nội dung / dữ liệu | Hành vi khi tương tác | Khi nào vô hiệu / ẩn |
|---|---|---|---|---|
| Bộ lọc ngày | Date pickers + Presets | `fromDate`, `toDate` | Chọn ngày tự động tải lại `API-36` và `API-37` | Vô hiệu trong lúc đang tải |
| Liên kết Đơn đã hủy | Link button | `"Danh sách đơn & món đã hủy"` | Mở `SCR-12` | Không bao giờ vô hiệu |
- **Trạng thái:**
| Trạng thái | Hiển thị (nguyên văn) |
|---|---|
| Đang tải | Khung xương 4 thẻ số và 3 bảng báo cáo |
| Rỗng | `"Chưa có doanh thu trong khoảng thời gian đã chọn."` |
| Lỗi tải | `"Không tải được dữ liệu báo cáo. [Thử lại]"` (hoặc `"Ngày bắt đầu không được lớn hơn ngày kết thúc"`) |
| Không có quyền | `Thu ngân` chuyển `SCR-02`, `Pha chế` chuyển `SCR-05` kèm `"Bạn không có quyền truy cập trang này"` |
| Có dữ liệu | Đầy đủ số liệu tiền tệ chính xác theo `BR-01` và `BR-02` |
- **Xác nhận và thông báo:** Không có thao tác ghi dữ liệu.
- **Dữ liệu màn hình (Frontend):**
| Thời điểm | API | Tham số | Dùng dữ liệu nào | Làm mới khi |
|---|---|---|---|---|
| Mở màn hình / Đổi ngày | API-36, API-37 | `from_date`, `to_date`, `limit=10` | `summary`, `by_payment_method`, `by_day`, `by_shift`, `items[]` | Khi người dùng đổi khoảng ngày |
  - **Xử lý lỗi:** `ERR-001` → hiện `"Ngày bắt đầu không được lớn hơn ngày kết thúc"`; `ERR-401` → chuyển SCR-01; `ERR-403` → chuyển SCR-02; lỗi mạng/`ERR-500` → hiện `"Không tải được dữ liệu báo cáo. [Thử lại]"`.
  - **Chống bấm hai lần:** Khóa bộ lọc ngày trong lúc đang tải dữ liệu.
  - **Trạng thái cục bộ:** `from_date`, `to_date` (mặc định ngày hiện tại theo múi giờ Việt Nam).
  - **Kiểm tra phía giao diện:** Kiểm tra `from_date <= to_date` trước khi gọi API.

### SCR-12: Danh sách đơn và món đã hủy
- **Vai trò được vào:** Chủ quán, Quản lý · **User story:** US-16 · **Đường dẫn:** `/bao-cao/don-huy`
- **Mục đích:** Tra cứu minh bạch toàn bộ đơn đã hủy và các món lẻ đã hủy kèm lý do, người thực hiện, người duyệt và giá trị hủy.
- **Bố cục:** Thanh lọc gồm Khoảng ngày, Loại hủy (`Tất cả`, `Hủy cả đơn`, `Hủy món`), Người thực hiện. Bảng dữ liệu gồm: Thời gian hủy (`dd/MM/yyyy HH:mm`), Mã đơn, Bàn / Mang đi, Nội dung hủy (Tên món & SL hoặc Toàn bộ đơn), Giá trị (`đ`), Lý do hủy, Người hủy, Người duyệt PIN. Phân trang 20 dòng/trang.
- **Thành phần:**
| Thành phần | Loại | Nội dung / dữ liệu | Hành vi khi tương tác | Khi nào vô hiệu / ẩn |
|---|---|---|---|---|
| Bộ lọc ngày & loại hủy | Filter controls | `fromDate`, `toDate`, `type` | Tải lại danh sách phân trang qua `API-38` | Vô hiệu khi đang tải |
| Nút phân trang | Pagination | `Trang trước`, `Trang sau` | Tải trang kế tiếp/trước đó | Vô hiệu ở trang đầu/cuối |
- **Trạng thái:**
| Trạng thái | Hiển thị (nguyên văn) |
|---|---|
| Đang tải | Khung xương 8 dòng bảng hủy đơn |
| Rỗng | `"Không có đơn hoặc món bị hủy trong khoảng thời gian đã chọn."` |
| Lỗi tải | `"Không tải được danh sách đơn đã hủy. [Thử lại]"` |
| Không có quyền | `Thu ngân` chuyển `SCR-02`, `Pha chế` chuyển `SCR-05` kèm `"Bạn không có quyền truy cập trang này"` |
| Có dữ liệu | Bảng liệt kê đầy đủ lịch sử hủy theo thời gian giảm dần |
- **Xác nhận và thông báo:** Không có thao tác ghi dữ liệu.
- **Dữ liệu màn hình (Frontend):**
| Thời điểm | API | Tham số | Dùng dữ liệu nào | Làm mới khi |
|---|---|---|---|---|
| Mở màn hình / Lọc / Chuyển trang | API-38, API-33 | `from_date`, `to_date`, `type`, `actor_id`, `page=1&page_size=20` | `items[]`, `total`, danh sách nhân viên cho bộ lọc `actor_id` | Khi đổi bộ lọc hoặc chuyển trang |
  - **Xử lý lỗi:** `ERR-001` → hiện thông báo lọc ngày không hợp lệ; `ERR-401` → chuyển SCR-01; `ERR-403` → chuyển SCR-02; lỗi mạng/`ERR-500` → hiện `"Không tải được danh sách đơn đã hủy. [Thử lại]"`.
  - **Chống bấm hai lần:** Khóa nút phân trang và bộ lọc trong lúc tải.
  - **Trạng thái cục bộ:** `from_date`, `to_date`, `type`, `actor_id`, `page`.
  - **Kiểm tra phía giao diện:** Kiểm tra `from_date <= to_date`.

## 5. Thành phần dùng chung
- **Thanh điều hướng chính (`AppNavbar`):** Cố định phía trên cao `56 px`, nền `#231914` chữ `#FAF6F0`, chỉ hiển thị đúng các mục mà vai trò hiện tại được phép vào (`Thu ngân`: Sơ đồ bàn, Quầy bán hàng, Ca làm việc; `Pha chế`: Quầy pha chế; `Quản lý` và `Chủ quán`: thêm Menu, Danh mục & Topping, Bàn, Nhân viên, Báo cáo).
- **Hộp thoại xác nhận (`ConfirmDialog`):** Tiêu đề rõ hành động, nội dung giải thích hậu quả, nút Hủy (xám viền) bên trái, nút Xác nhận (nâu đậm hoặc đỏ khi xóa/hủy) bên phải cao `44 px`; khóa nút xác nhận và hiện vòng quay khi đang gọi API.
- **Thông báo nổi (`Toast`):** Tự ẩn sau `3,5 giây`, đặt góc trên bên phải màn hình, có nút đóng.
- **Ô nhập tiền VND (`MoneyInput`):** Chỉ cho gõ chữ số `0–9`, tự định dạng dấu chấm phân cách nghìn khi rời ô, kèm 4 nút gợi ý mệnh giá nhanh khi thanh toán tiền mặt (`50.000`, `100.000`, `200.000`, `500.000`).
- **Hộp thoại duyệt PIN (`PinApprovalModal`):** Dùng chung cho Giảm giá (`SCR-03`) và Hủy món/Hủy đơn (`SCR-03`), hiển thị danh sách chọn nhanh người duyệt (`approver_id` từ `approvers[]` gồm `Quản lý`/`Chủ quán`), ô nhập PIN che ký tự `******` (`approver_pin`), và ô nhập lý do bắt buộc trước khi xác nhận (khi người đang đăng nhập là `Quản lý` hoặc `Chủ quán`, ẩn chọn người duyệt và PIN, chỉ cần nhập lý do và bấm xác nhận).
- **Phân trang chuẩn (`PaginationBar`, CLV-07):** Mặc định `20` dòng/trang, tối đa `100` dòng/trang; sắp xếp mặc định mới nhất trước (`created_at DESC`) cho đơn/ca/nhật ký hủy và `sort_order ASC` cho danh mục/bàn/món.

## 6. Văn bản giao diện dùng chung
| Tình huống | Văn bản nguyên văn |
|---|---|
| Lưu thành công | `"Đã lưu"` |
| Mất kết nối (CLV-16) | `"Mất kết nối mạng. Dữ liệu chưa được gửi, hệ thống sẽ giữ nguyên đơn đang chọn để bạn thử lại khi có mạng."` |
| Phiên hết hạn (CLV-17) | `"Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."` |
| Không có quyền | `"Bạn không có quyền truy cập trang này"` |
| Xung đột sửa đồng thời | `"Dữ liệu bàn hoặc đơn hàng vừa được nhân viên khác cập nhật. Đang tải lại trạng thái mới nhất."` |
| Lỗi hệ thống chung | `"Có lỗi hệ thống xảy ra. Vui lòng thử lại."` |
