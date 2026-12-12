# Đặc tả chức năng
> Vị trí viết: BA · Cập nhật: 2026-12-12 · Phụ thuộc: 01, 03, 12

## 1. Từ điển thuật ngữ
| Thuật ngữ | Định nghĩa | Tên trong code (bảng/biến) | Nhãn trên giao diện |
|---|---|---|---|
| Chủ quán | Vai trò quản trị cao nhất của quán, toàn quyền hệ thống | `owner` | Chủ quán |
| Quản lý | Vai trò điều hành quán, có quyền duyệt giảm giá, hủy đơn và quản lý vận hành | `manager` | Quản lý |
| Thu ngân | Vai trò bán hàng tại quầy, thu tiền, mở và chốt ca làm việc | `cashier` | Thu ngân |
| Pha chế | Vai trò nhận món trên màn hình quầy pha chế, cập nhật tiến độ pha chế và báo hết món | `barista` | Pha chế |
| Bàn | Vị trí ngồi phục vụ khách tại quán | `cafe_table` / `cafe_tables` | Bàn |
| Mang đi | Loại đơn phục vụ khách mua mang về, không gắn bàn | `takeaway` | Mang đi |
| Tại bàn | Loại đơn phục vụ khách ngồi tại một bàn cụ thể | `dine_in` | Tại bàn |
| Đơn hàng | Một lần gọi món của một bàn hoặc một lượt khách mang đi từ lúc mở đến khi thanh toán hoặc hủy | `order` / `orders` | Đơn |
| Món trong đơn | Một dòng đồ uống thuộc đơn hàng, gắn kích cỡ, số lượng, ghi chú và trạng thái pha chế | `order_item` / `order_items` | Món |
| Danh mục | Nhóm phân loại đồ uống trong thực đơn của quán | `category` / `categories` | Danh mục |
| Món | Một sản phẩm đồ uống thuộc một danh mục, có một hoặc nhiều kích cỡ và đơn giá | `menu_item` / `menu_items` | Món |
| Kích cỡ | Cỡ ly của một món kèm giá bán tại thời điểm hiện hành | `menu_item_size` / `menu_item_sizes` | Size |
| Topping | Thành phần thêm chọn kèm theo món (ví dụ trân châu, kem cheese) | `topping` / `toppings` | Topping |
| Ca làm việc | Khoảng thời gian làm việc từ lúc Thu ngân mở ca đến lúc chốt và đối soát tiền mặt | `shift` / `shifts` | Ca |
| Giảm giá | Khoản tiền trừ trực tiếp vào tổng đơn theo phần trăm hoặc số tiền cố định | `discount` | Giảm giá |
| Tiền mặt | Hình thức thanh toán bằng tiền mặt tại quầy có tính tiền thối | `cash` | Tiền mặt |
| Chuyển khoản QR | Hình thức thanh toán bằng quét mã QR chuyển khoản ngân hàng | `qr_transfer` | Chuyển khoản QR |
| Thẻ | Hình thức thanh toán bằng máy quẹt thẻ tại quầy | `card` | Thẻ |
| Nhật ký thao tác | Bản ghi kiểm tra lưu vết người thực hiện, thời điểm và lý do thao tác nhạy cảm | `audit_log` / `audit_logs` | Nhật ký |
| Trạng thái đơn: Mở | Đơn đang phục vụ tại bàn hoặc chờ thanh toán | `open` | Đang phục vụ |
| Trạng thái đơn: Đã thanh toán | Đơn đã thu đủ tiền và hoàn tất | `paid` | Đã thanh toán |
| Trạng thái đơn: Đã gộp | Đơn nguồn đã chuyển toàn bộ món sang bàn đích khi gộp bàn | `merged` | Đã gộp |
| Trạng thái đơn: Đã hủy | Đơn bị hủy toàn bộ kèm lý do và người hủy | `cancelled` | Đã hủy |
| Trạng thái pha chế: Chờ | Món vừa gửi sang quầy pha chế, chưa pha | `waiting` | Chờ |
| Trạng thái pha chế: Đang làm | Món đang được nhân viên pha chế thực hiện | `making` | Đang làm |
| Trạng thái pha chế: Xong | Món đã pha xong sẵn sàng giao cho khách | `done` | Xong |
| Trạng thái pha chế: Đã hủy | Món trong đơn đã bị hủy trước khi thanh toán | `cancelled` | Đã hủy |
| Trạng thái bàn: Trống | Bàn hiện chưa có đơn đang mở | `available` | Trống |
| Trạng thái bàn: Có khách | Bàn đang gắn một đơn có trạng thái Mở | `occupied` | Có khách |

## 2. Danh sách user story
| ID | Tên | Vai trò | Ưu tiên | Màn hình | Đáp ứng MT |
|---|---|---|---|---|---|
| US-01 | Đăng nhập, đăng xuất và giữ phiên | Chủ quán, Quản lý, Thu ngân, Pha chế | Phải có | SCR-01 | MT-03 |
| US-02 | Mở ca làm việc và nhập tiền đầu ca | Chủ quán, Quản lý, Thu ngân | Phải có | SCR-06 | MT-03 |
| US-03 | Xem sơ đồ bàn và tổng tiền tạm tính | Chủ quán, Quản lý, Thu ngân | Phải có | SCR-02 | MT-01 |
| US-04 | Lên đơn tại quầy và gửi quầy pha chế | Chủ quán, Quản lý, Thu ngân | Phải có | SCR-03 | MT-01, MT-02, MT-04 |
| US-05 | Thêm món vào đơn mở, tách bàn và gộp bàn | Chủ quán, Quản lý, Thu ngân | Phải có | SCR-02, SCR-03 | MT-01, MT-03 |
| US-06 | Áp dụng giảm giá có duyệt Quản lý trở lên | Chủ quán, Quản lý, Thu ngân | Phải có | SCR-03 | MT-03 |
| US-07 | Thanh toán 3 hình thức và in hóa đơn 80mm | Chủ quán, Quản lý, Thu ngân | Phải có | SCR-03, SCR-04 | MT-01, MT-03, MT-04 |
| US-08 | Hủy món hoặc hủy đơn có lý do | Chủ quán, Quản lý, Thu ngân | Phải có | SCR-03 | MT-03 |
| US-09 | Nhận đơn và cập nhật trạng thái quầy pha chế | Pha chế, Quản lý, Chủ quán | Phải có | SCR-05 | MT-02 |
| US-10 | Theo dõi trạng thái món đã xong tại quầy thu ngân | Chủ quán, Quản lý, Thu ngân | Phải có | SCR-03 | MT-02 |
| US-11 | Quản lý danh mục, món, giá theo size và topping | Chủ quán, Quản lý | Phải có | SCR-07, SCR-08 | MT-03 |
| US-12 | Bật/tắt món hết hàng và quản lý danh sách bàn | Chủ quán, Quản lý, Pha chế | Phải có | SCR-05, SCR-07, SCR-09 | MT-01 |
| US-13 | Quản lý nhân viên và phân quyền theo vai trò | Chủ quán, Quản lý | Phải có | SCR-10 | MT-03 |
| US-14 | Chốt ca và đối soát tiền mặt cuối ca | Chủ quán, Quản lý, Thu ngân | Phải có | SCR-06 | MT-03 |
| US-15 | Báo cáo doanh thu theo ngày, ca, phương thức thanh toán | Chủ quán, Quản lý | Phải có | SCR-11 | MT-03 |
| US-16 | Báo cáo món bán chạy và danh sách đơn đã hủy | Chủ quán, Quản lý | Phải có | SCR-11, SCR-12 | MT-03 |

## 3. Chi tiết user story

### US-01: Đăng nhập, đăng xuất và giữ phiên
- **Là** nhân viên quán (Chủ quán, Quản lý, Thu ngân, Pha chế), **tôi muốn** đăng nhập bằng tên đăng nhập và mật khẩu, **để** truy cập đúng màn hình công việc theo vai trò được cấp.
- **Ưu tiên:** Phải có
- **Màn hình:** SCR-01 · **Quy tắc:** BR-14 · **Quyền:** xem 11-BAO-MAT
- **Tiêu chí chấp nhận:**
  - AC-01.1: **Cho** tài khoản đang hoạt động (`is_active = true`) tại SCR-01, **khi** nhập đúng `username` và `password` rồi bấm "Đăng nhập", **thì** hệ thống tạo phiên hợp lệ và chuyển hướng Thu ngân tới SCR-02, Pha chế tới SCR-05, Quản lý hoặc Chủ quán tới SCR-02 trong ≤ 1,5 giây.
  - AC-01.2: **Cho** tài khoản nhập sai mật khẩu tại SCR-01, **khi** bấm "Đăng nhập", **thì** trả lỗi HTTP 401 và hiển thị nguyên văn `"Tên đăng nhập hoặc mật khẩu không đúng"`; sai 5 lần liên tiếp trong 15 phút bị khóa 15 phút với thông báo `"Tài khoản tạm khóa 15 phút do nhập sai quá 5 lần"`.
  - AC-01.3: **Cho** người dùng đang đăng nhập và bấm "Đăng xuất", **khi** xác nhận đăng xuất, **thì** phiên hiện tại bị thu hồi trên máy chủ và trình duyệt quay về SCR-01.

### US-02: Mở ca làm việc và nhập tiền đầu ca
- **Là** Thu ngân (hoặc Quản lý, Chủ quán), **tôi muốn** mở ca làm việc mới và khai báo số tiền mặt đầu ca trong két, **để** bắt đầu nhận đơn và có căn cứ đối soát cuối ca.
- **Ưu tiên:** Phải có
- **Màn hình:** SCR-06 · **Quy tắc:** BR-03, BR-12 · **Quyền:** xem 11-BAO-MAT
- **Tiêu chí chấp nhận:**
  - AC-02.1: **Cho** chưa có ca nào đang mở (`status = 'open'`), **khi** Thu ngân nhập `opening_cash_vnd = 500000` tại SCR-06 và bấm "Mở ca làm việc", **thì** hệ thống tạo ca mới trạng thái `Đang mở`, hiển thị `"Đã mở ca làm việc"` và cho phép tạo đơn tại SCR-03.
  - AC-02.2: **Cho** hệ thống đã có một ca đang mở hoặc người dùng nhập số âm `-10000`, **khi** bấm "Mở ca làm việc", **thì** máy chủ từ chối và hiển thị `"Đã có ca đang mở, vui lòng chốt ca hiện tại trước"` hoặc `"Tiền đầu ca phải từ 0 đồng trở lên"`.

### US-03: Xem sơ đồ bàn và tổng tiền tạm tính
- **Là** Thu ngân, **tôi muốn** xem sơ đồ 20 bàn với trạng thái Trống hoặc Có khách cùng tổng tiền hiện tại của từng bàn, **để** xếp chỗ cho khách mới hoặc chọn bàn để thêm món và thanh toán.
- **Ưu tiên:** Phải có
- **Màn hình:** SCR-02 · **Quy tắc:** BR-01 · **Quyền:** xem 11-BAO-MAT
- **Tiêu chí chấp nhận:**
  - AC-03.1: **Cho** Thu ngân mở SCR-02, **khi** trang tải xong trong ≤ 1 giây, **thì** hiển thị toàn bộ bàn đang hoạt động theo thứ tự `sort_order`, bàn trống hiện nhãn `"Trống"`, bàn có đơn mở hiện nhãn `"Có khách"`, số món và tổng tiền tạm tính định dạng VND (ví dụ `"95.000 đ"`), cùng danh sách `"Đơn mang đi đang mở"` (nếu có).
  - AC-03.2: **Cho** người dùng bấm nút "Mang đi" trên SCR-02 (hoặc bấm vào một đơn mang đi đang mở), **khi** đã có ca đang mở, **thì** chuyển sang SCR-03 với đơn `Mang đi` mới hoặc mở lại đúng đơn mang đi đang phục vụ để thêm món hoặc thanh toán.

### US-04: Lên đơn tại quầy và gửi quầy pha chế
- **Là** Thu ngân, **tôi muốn** chọn món, size, topping, ghi chú cho bàn hoặc mang đi rồi gửi sang quầy pha chế, **để** khách không phải chờ lâu trong giờ cao điểm.
- **Ưu tiên:** Phải có
- **Màn hình:** SCR-03 · **Quy tắc:** BR-01, BR-03, BR-08, BR-10, BR-11, BR-15 · **Quyền:** xem 11-BAO-MAT
- **Tiêu chí chấp nhận:**
  - AC-04.1: **Cho** ca đang mở và Thu ngân chọn 3 món (gồm size và topping kèm theo) cho Bàn 05 tại SCR-03, **khi** bấm "Gửi pha chế", **thì** hệ thống tạo đơn mã `CF-YYYYMMDD-XXXX` trong một transaction, chuyển Bàn 05 sang `"Có khách"`, hiển thị toast `"Đã gửi order sang quầy pha chế"` và xóa nháp cục bộ.
  - AC-04.2: **Cho** Thu ngân bấm đúp nút "Gửi pha chế" 2 lần liên tiếp trong vòng 1 giây, **khi** cùng mã `Idempotency-Key` gửi lên máy chủ, **thì** chỉ tạo đúng 1 đơn duy nhất, không tạo đơn trùng.
  - AC-04.3: **Cho** chưa có ca làm việc đang mở hoặc món vừa được đánh dấu hết hàng (`is_available = false`), **khi** Thu ngân bấm "Gửi pha chế", **thì** máy chủ từ chối và thông báo nguyên văn `"Chưa có ca làm việc đang mở"` hoặc `"Món này hiện đã hết hàng"`.

### US-05: Thêm món vào đơn mở, tách bàn và gộp bàn
- **Là** Thu ngân, **tôi muốn** thêm món vào bàn đang có khách, tách một phần món sang bàn trống khác hoặc gộp hai bàn đang mở thành một hóa đơn, **để** đáp ứng linh hoạt khi khách đổi chỗ hoặc ghép nhóm.
- **Ưu tiên:** Phải có
- **Màn hình:** SCR-02, SCR-03 · **Quy tắc:** BR-04, BR-10 · **Quyền:** xem 11-BAO-MAT
- **Tiêu chí chấp nhận:**
  - AC-05.1: **Cho** Bàn 03 đang có đơn mở, **khi** Thu ngân mở Bàn 03 tại SCR-03, thêm 1 món mới và bấm "Gửi pha chế", **thì** món mới được gắn vào đơn hiện tại với trạng thái `Chờ`, không tạo đơn mới và tổng tiền bàn tăng tương ứng.
  - AC-05.2: **Cho** Bàn 03 có 3 món và Bàn 08 đang Trống, **khi** Thu ngân chọn tách 1 món từ Bàn 03 sang Bàn 08 và xác nhận, **thì** tạo đơn mở mới cho Bàn 08 chứa món đã tách (giữ nguyên trạng thái pha chế), trừ đúng số lượng ở Bàn 03 và tính lại tổng tiền cả hai bàn.
  - AC-05.3: **Cho** Bàn 03 và Bàn 04 đều đang có đơn mở, **khi** Thu ngân gộp Bàn 04 vào Bàn 03, **thì** toàn bộ món chưa hủy của Bàn 04 chuyển sang đơn Bàn 03, đơn Bàn 04 đóng lại và Bàn 04 trở về `"Trống"`; nếu chọn bàn đích đã `Trống` khi gộp hoặc bàn đích đã `Có khách` khi tách, hệ thống từ chối và báo lỗi HTTP 409/422.

### US-06: Áp dụng giảm giá có duyệt Quản lý trở lên
- **Là** Thu ngân (với sự phê duyệt của Quản lý hoặc Chủ quán), **tôi muốn** áp dụng giảm giá theo phần trăm hoặc số tiền cố định trên đơn đang mở, **để** xử lý khuyến mãi hoặc bù trừ cho khách mà vẫn kiểm soát thất thoát.
- **Ưu tiên:** Phải có
- **Màn hình:** SCR-03 · **Quy tắc:** BR-01, BR-05 · **Quyền:** xem 11-BAO-MAT
- **Tiêu chí chấp nhận:**
  - AC-06.1: **Cho** đơn đang mở có tạm tính `100.000 đ` tại SCR-03, **khi** Thu ngân chọn giảm `10%`, nhập lý do `"Khách quen mở hàng"` và nhập đúng mã PIN 6 số của Quản lý hoặc Chủ quán, **thì** số tiền giảm `10.000 đ` được lưu kèm ID người duyệt, tổng thanh toán còn `90.000 đ`.
  - AC-06.2: **Cho** nhập sai mã PIN, nhập PIN của tài khoản vai trò Thu ngân/Pha chế, hoặc nhập mức giảm vượt 100% / vượt tạm tính đơn, **khi** bấm "Xác nhận giảm giá", **thì** máy chủ từ chối (HTTP 403 hoặc 422) và giữ nguyên số tiền đơn hàng.

### US-07: Thanh toán 3 hình thức và in hóa đơn 80mm
- **Là** Thu ngân, **tôi muốn** thu tiền mặt (có tính tiền thối), chuyển khoản QR hoặc quẹt thẻ rồi in hóa đơn 80mm, **để** hoàn tất giao dịch cho khách và giải phóng bàn.
- **Ưu tiên:** Phải có
- **Màn hình:** SCR-03, SCR-04 · **Quy tắc:** BR-01, BR-06, BR-10 · **Quyền:** xem 11-BAO-MAT
- **Tiêu chí chấp nhận:**
  - AC-07.1: **Cho** đơn mở tổng `90.000 đ` tại SCR-03, **khi** Thu ngân chọn `Tiền mặt`, nhập khách đưa `100.000 đ`, **thì** màn hình hiển thị tiền thối `"10.000 đ"`; khi bấm "Thanh toán & In hóa đơn", đơn chuyển sang `Đã thanh toán`, bàn trở về `"Trống"` và mở giao diện in hóa đơn 80mm tại SCR-04.
  - AC-07.2: **Cho** Thu ngân chọn `Chuyển khoản QR`, **thì** hiển thị mã VietQR đúng số tiền cần thu kèm mã đơn hàng; khi chọn `Thẻ` thì xác nhận đã quẹt máy POS và ghi nhận doanh thu theo phương thức tương ứng.
  - AC-07.3: **Cho** khách chọn `Tiền mặt` nhưng nhập tiền khách đưa `50.000 đ` nhỏ hơn tổng thanh toán `90.000 đ`, hoặc đơn không còn món hợp lệ nào chưa hủy, **khi** bấm thanh toán, **thì** nút bị chặn và báo `"Số tiền khách đưa phải lớn hơn hoặc bằng tổng thanh toán"`.

### US-08: Hủy món hoặc hủy đơn có lý do
- **Là** Thu ngân hoặc Quản lý, **tôi muốn** hủy một món trong đơn hoặc hủy cả đơn kèm lý do bắt buộc, **để** xử lý khi khách đổi ý hoặc pha chế báo sự cố mà vẫn lưu vết kiểm soát.
- **Ưu tiên:** Phải có
- **Màn hình:** SCR-03 · **Quy tắc:** BR-07 · **Quyền:** xem 11-BAO-MAT
- **Tiêu chí chấp nhận:**
  - AC-08.1: **Cho** món trong đơn đang ở trạng thái `Chờ`, **khi** Thu ngân bấm "Hủy món" và nhập lý do `"Khách đổi sang trà đào"` (≥ 3 ký tự), **thì** món chuyển sang `Đã hủy`, biến mất khỏi hàng chờ pha chế, lưu `audit_logs` và tính lại tổng tiền đơn.
  - AC-08.2: **Cho** món đã ở trạng thái `Đang làm` hoặc `Xong`, hoặc thao tác hủy toàn bộ đơn, **khi** Thu ngân thực hiện hủy, **thì** bắt buộc phải nhập cả lý do và mã PIN duyệt của Quản lý/Chủ quán; thiếu lý do (< 3 ký tự) hoặc thiếu PIN hợp lệ sẽ báo lỗi HTTP 422/403.

### US-09: Nhận đơn và cập nhật trạng thái quầy pha chế
- **Là** nhân viên Pha chế, **tôi muốn** thấy ngay các đơn mới trên màn hình quầy pha chế và bấm chuyển trạng thái từng món từ Chờ sang Đang làm rồi Xong, **để** pha đúng thứ tự khách gọi và báo lại cho thu ngân.
- **Ưu tiên:** Phải có
- **Màn hình:** SCR-05 · **Quy tắc:** BR-11 · **Quyền:** xem 11-BAO-MAT
- **Tiêu chí chấp nhận:**
  - AC-09.1: **Cho** Thu ngân vừa gửi đơn mới có 2 món ở SCR-03, **khi** Pha chế đang mở SCR-05, **thì** phiếu đơn mới xuất hiện trong ≤ 2 giây kèm số bàn (hoặc `"Mang đi"`), tên món, size, topping, ghi chú và thời gian chờ.
  - AC-09.2: **Cho** Pha chế bấm nút `"Bắt đầu làm"` ở món trạng thái `Chờ` hoặc `"Hoàn thành"` ở món trạng thái `Đang làm`, **thì** món chuyển lần lượt `Chờ` → `Đang làm` → `Xong`; không cho chuyển ngược từ `Xong` về `Chờ` trừ khi báo lỗi chuyển trạng thái `ERR-607`.

### US-10: Theo dõi trạng thái món đã xong tại quầy thu ngân
- **Là** Thu ngân, **tôi muốn** nhìn thấy trạng thái từng món (Chờ, Đang làm, Xong) ngay trên chi tiết đơn tại quầy thu ngân và chỉ báo trên sơ đồ bàn, **để** kịp thời gọi khách mang đi hoặc bưng nước ra bàn.
- **Ưu tiên:** Phải có
- **Màn hình:** SCR-03, SCR-02 · **Quy tắc:** BR-11 · **Quyền:** xem 11-BAO-MAT
- **Tiêu chí chấp nhận:**
  - AC-10.1: **Cho** Pha chế vừa bấm chuyển 1 món sang `Xong` tại SCR-05, **khi** Thu ngân đang mở SCR-02 hoặc SCR-03, **thì** nhãn món trên SCR-03 tự động cập nhật thành `"Xong"` và huy hiệu bàn trên SCR-02 hiển thị số món đã xong trong ≤ 2 giây mà không cần tải lại trang.

### US-11: Quản lý danh mục, món, giá theo size và topping
- **Là** Quản lý hoặc Chủ quán, **tôi muốn** tạo và chỉnh sửa danh mục, món uống, giá bán theo từng size và danh sách topping, **để** cập nhật thực đơn mà không làm sai lệch các hóa đơn cũ đã bán.
- **Ưu tiên:** Phải có
- **Màn hình:** SCR-07, SCR-08 · **Quy tắc:** BR-08, BR-09 · **Quyền:** xem 11-BAO-MAT
- **Tiêu chí chấp nhận:**
  - AC-11.1: **Cho** Quản lý tạo mới món `"Cà phê muối"` thuộc danh mục `"Cà phê"`, thêm 2 size (`M: 35.000 đ`, `L: 42.000 đ`) tại SCR-07, **khi** bấm "Lưu món", **thì** món mới xuất hiện ngay trên lưới chọn món của SCR-03.
  - AC-11.2: **Cho** món `"Cà phê sữa đá"` từng được bán trong hóa đơn cũ với giá `29.000 đ`, **khi** Quản lý sửa giá size M thành `32.000 đ`, **thì** đơn mới tính giá `32.000 đ` còn hóa đơn cũ và báo cáo doanh thu ngày cũ giữ nguyên giá `29.000 đ`.
  - AC-11.3: **Cho** tên món trùng trong cùng danh mục hoặc giá âm, **khi** bấm lưu, **thì** báo lỗi rõ ràng `"Tên món đã tồn tại trong danh mục này"` hoặc `"Giá bán phải từ 0 đồng trở lên"`.

### US-12: Bật/tắt món hết hàng và quản lý danh sách bàn
- **Là** Quản lý, Chủ quán hoặc Pha chế, **tôi muốn** bật hoặc tắt nhanh trạng thái còn hàng/hết hàng của món, và Quản lý tạo/đổi tên bàn, **để** tránh thu ngân nhận đơn cho món đã hết nguyên liệu hoặc bàn đang bảo trì.
- **Ưu tiên:** Phải có
- **Màn hình:** SCR-05, SCR-07, SCR-09 · **Quy tắc:** BR-09 · **Quyền:** xem 11-BAO-MAT
- **Tiêu chí chấp nhận:**
  - AC-12.1: **Cho** Pha chế hoặc Quản lý gạt công tắc `"Hết hàng"` cho món `"Trà đào cam sả"`, **khi** thao tác xong, **thì** món hiển thị nhãn `"Hết hàng"` và bị khóa nút chọn tại SCR-03 trong ≤ 2 giây.
  - AC-12.2: **Cho** Quản lý tạo bàn `"Bàn 21"` tại SCR-09 hoặc cố xóa một bàn đang có đơn mở/đã có lịch sử hóa đơn, **thì** tạo bàn thành công; thao tác xóa bàn có dữ liệu liên kết bị từ chối với `"Không thể xóa bàn đã phát sinh đơn hàng, chỉ có thể ngừng sử dụng"`.

### US-13: Quản lý nhân viên và phân quyền theo vai trò
- **Là** Chủ quán hoặc Quản lý, **tôi muốn** tạo tài khoản nhân viên, gán vai trò, thiết lập mã PIN duyệt cho Quản lý và khóa tài khoản khi nhân viên nghỉ việc, **để** đảm bảo mỗi người chỉ thao tác đúng trách nhiệm.
- **Ưu tiên:** Phải có
- **Màn hình:** SCR-10 · **Quy tắc:** BR-13 · **Quyền:** xem 11-BAO-MAT
- **Tiêu chí chấp nhận:**
  - AC-13.1: **Cho** Chủ quán tạo nhân viên mới vai trò `Thu ngân` tại SCR-10, **khi** nhập đủ thông tin hợp lệ, **thì** tài khoản mới đăng nhập được vào SCR-02 và bị chặn truy cập các chức năng Quản lý/Chủ quán (HTTP 403).
  - AC-13.2: **Cho** Quản lý cố chỉnh sửa tài khoản `Chủ quán`, hoặc Chủ quán khóa tài khoản Chủ quán hoạt động duy nhất còn lại, **khi** gửi yêu cầu, **thì** máy chủ từ chối (HTTP 403 hoặc 422) với thông báo `"Phải giữ lại ít nhất một tài khoản Chủ quán đang hoạt động"`.

### US-14: Chốt ca và đối soát tiền mặt cuối ca
- **Là** Thu ngân (hoặc Quản lý, Chủ quán), **tôi muốn** chốt ca cuối buổi, nhập số tiền mặt kiểm đếm thực tế trong két để hệ thống tự tính tiền mặt lý thuyết và chênh lệch, **để** bàn giao tiền rõ ràng cho chủ quán.
- **Ưu tiên:** Phải có
- **Màn hình:** SCR-06 · **Quy tắc:** BR-12, Q-05 · **Quyền:** xem 11-BAO-MAT
- **Tiêu chí chấp nhận:**
  - AC-14.1: **Cho** ca đang mở có tiền đầu ca `500.000 đ`, tổng thu tiền mặt trong ca `1.500.000 đ` và không còn đơn nào trạng thái `open`, **khi** Thu ngân nhập tiền thực tế `1.990.000 đ` và ghi chú `"Thiếu tiền lẻ 10k"`, **thì** hệ thống ghi nhận tiền lý thuyết `2.000.000 đ`, chênh lệch `-10.000 đ` và đóng ca (`status = 'closed'`).
  - AC-14.2: **Cho** vẫn còn ít nhất 1 bàn đang có đơn trạng thái `open`, **khi** bấm "Chốt ca", **thì** máy chủ từ chối (HTTP 422) và hiển thị `"Còn đơn hàng chưa hoàn tất, vui lòng thanh toán hoặc hủy trước khi chốt ca"`.

### US-15: Báo cáo doanh thu theo ngày, ca, phương thức thanh toán
- **Là** Chủ quán hoặc Quản lý, **tôi muốn** xem báo cáo tổng hợp doanh thu theo khoảng ngày, theo từng ca và tách theo Tiền mặt, Chuyển khoản QR, Thẻ, **để** kiểm soát tình hình kinh doanh mỗi ngày.
- **Ưu tiên:** Phải có
- **Màn hình:** SCR-11 · **Quy tắc:** BR-01, BR-02 · **Quyền:** xem 11-BAO-MAT
- **Tiêu chí chấp nhận:**
  - AC-15.1: **Cho** Chủ quán chọn khoảng ngày tại SCR-11, **khi** dữ liệu tải xong trong ≤ 1,5 giây, **thì** hiển thị chính xác tổng doanh thu (chỉ tính đơn `paid`), tổng số đơn, tổng tiền giảm giá và bảng phân tách doanh thu theo 3 phương thức thanh toán và danh sách từng ca trong ngày.
  - AC-15.2: **Cho** ngày bắt đầu lớn hơn ngày kết thúc hoặc khoảng ngày không có đơn nào, **thì** báo lỗi `"Ngày bắt đầu không được lớn hơn ngày kết thúc"` hoặc hiển thị trạng thái rỗng `"Chưa có doanh thu trong khoảng thời gian đã chọn"`.

### US-16: Báo cáo món bán chạy và danh sách đơn đã hủy
- **Là** Chủ quán hoặc Quản lý, **tôi muốn** xem xếp hạng món bán chạy nhất và danh sách chi tiết mọi đơn/món đã bị hủy kèm lý do và người thực hiện, **để** điều chỉnh thực đơn và phát hiện bất thường kịp thời.
- **Ưu tiên:** Phải có
- **Màn hình:** SCR-11, SCR-12 · **Quy tắc:** BR-07 · **Quyền:** xem 11-BAO-MAT
- **Tiêu chí chấp nhận:**
  - AC-16.1: **Cho** Chủ quán xem mục Món bán chạy tại SCR-11 trong khoảng ngày chọn, **khi** tải xong, **thì** hiển thị tối đa 10 món đứng đầu sắp xếp theo tổng số ly bán ra giảm dần (chỉ tính món thuộc đơn `paid` và không bị hủy) kèm tổng doanh thu từng món.
  - AC-16.2: **Cho** Quản lý mở SCR-12 (Danh sách đơn và món đã hủy), **khi** lọc theo ngày hoặc người hủy, **thì** hiển thị đầy đủ mã đơn, tên món (nếu hủy món), giá trị, lý do hủy, tên người thực hiện, tên người duyệt và thời điểm hủy định dạng `dd/MM/yyyy HH:mm`.

## 4. Dữ liệu nhập

### Biểu mẫu: Đăng nhập (SCR-01)
| Trường | Kiểu | Bắt buộc | Ràng buộc | Mặc định | Ví dụ hợp lệ | Thông báo khi sai (nguyên văn) |
|---|---|---|---|---|---|---|
| `username` | Chuỗi | Có | 3–30 ký tự, chỉ gồm `a-z`, `0-9`, `_`, cắt khoảng trắng đầu/cuối, viết thường | `""` | `thungan01` | `"Vui lòng nhập tên đăng nhập hợp lệ (3–30 ký tự)"` |
| `password` | Chuỗi (mật khẩu) | Có | 6–72 ký tự | `""` | `MatKhau123` | `"Mật khẩu phải có từ 6 đến 72 ký tự"` |

### Biểu mẫu: Mở ca làm việc (SCR-06)
| Trường | Kiểu | Bắt buộc | Ràng buộc | Mặc định | Ví dụ hợp lệ | Thông báo khi sai (nguyên văn) |
|---|---|---|---|---|---|---|
| `opening_cash_vnd` | Số nguyên | Có | `0` đến `100000000` (đồng), chia hết cho `1000` hoặc số nguyên không âm | `0` | `500000` | `"Tiền đầu ca phải là số nguyên từ 0 đến 100.000.000 đồng"` |

### Biểu mẫu: Chốt ca làm việc (SCR-06)
| Trường | Kiểu | Bắt buộc | Ràng buộc | Mặc định | Ví dụ hợp lệ | Thông báo khi sai (nguyên văn) |
|---|---|---|---|---|---|---|
| `actual_cash_vnd` | Số nguyên | Có | `0` đến `500000000` (đồng) | `0` | `1990000` | `"Tiền mặt thực tế phải là số nguyên từ 0 đồng trở lên"` |
| `note` | Chuỗi | Không | Tối đa `300` ký tự, cắt khoảng trắng đầu/cuối; bắt buộc ≥ `3` ký tự nếu chênh lệch khác `0` | `""` | `Thiếu tiền lẻ 10.000đ` | `"Vui lòng nhập ghi chú giải trình khi tiền mặt có chênh lệch"` |

### Biểu mẫu: Thêm món vào đơn hàng (SCR-03)
| Trường | Kiểu | Bắt buộc | Ràng buộc | Mặc định | Ví dụ hợp lệ | Thông báo khi sai (nguyên văn) |
|---|---|---|---|---|---|---|
| `order_type` | Enum | Có | Một trong: `dine_in`, `takeaway` | `dine_in` | `dine_in` | `"Loại đơn hàng phải là Tại bàn hoặc Mang đi"` |
| `table_id` | UUID | Bắt buộc nếu `dine_in` | Phải là bàn tồn tại và đang hoạt động; `null` nếu `takeaway` | `null` | `uuid` | `"Vui lòng chọn bàn phục vụ cho đơn tại bàn"` |
| `menu_item_size_id` | UUID | Có | Size thuộc món đang bán (`is_available = true`, chưa xóa mềm) | Size đầu của món | `uuid` | `"Món hoặc kích cỡ này hiện không còn phục vụ"` |
| `topping_ids` | Mảng UUID | Không | Tối đa `10` topping, mỗi topping phải đang bán (`is_available = true`) | `[]` | `["uuid1"]` | `"Một hoặc nhiều topping đã chọn hiện không còn phục vụ"` |
| `quantity` | Số nguyên | Có | `1` đến `50` | `1` | `2` | `"Số lượng mỗi món phải từ 1 đến 50"` |
| `note` | Chuỗi | Không | Tối đa `150` ký tự, cắt khoảng trắng đầu/cuối | `""` | `Ít ngọt, 50% đá` | `"Ghi chú món tối đa 150 ký tự"` |

### Biểu mẫu: Tách bàn / Gộp bàn (SCR-02, SCR-03)
| Trường | Kiểu | Bắt buộc | Ràng buộc | Mặc định | Ví dụ hợp lệ | Thông báo khi sai (nguyên văn) |
|---|---|---|---|---|---|---|
| `target_table_id` | UUID | Có | Khác bàn nguồn; với tách bàn phải là bàn `Trống`; với gộp bàn phải là bàn `Có khách` | — | `uuid` | `"Bàn đích không hợp lệ cho thao tác này"` |
| `items` | Mảng đối tượng | Bắt buộc khi tách | Gồm `{ order_item_id, quantity }`, `1 ≤ quantity ≤ số lượng hiện có`, ít nhất 1 món và không tách hết toàn bộ món nếu không gộp | `[]` | `[{"order_item_id":"uuid","quantity":1}]` | `"Vui lòng chọn ít nhất 1 món hợp lệ để tách bàn"` |

### Biểu mẫu: Áp dụng giảm giá (SCR-03)
| Trường | Kiểu | Bắt buộc | Ràng buộc | Mặc định | Ví dụ hợp lệ | Thông báo khi sai (nguyên văn) |
|---|---|---|---|---|---|---|
| `discount_type` | Enum | Có | Một trong: `percent`, `amount` | `percent` | `percent` | `"Loại giảm giá phải là Phần trăm hoặc Số tiền"` |
| `discount_value` | Số nguyên | Có | `0` (để gỡ giảm giá) hoặc nếu `percent`: `1` đến `100`; nếu `amount`: `1000` đến `subtotal_vnd` | `0` | `10` | `"Giá trị giảm giá vượt quá giới hạn cho phép"` |
| `discount_reason` | Chuỗi | Có | `3`–`200` ký tự, cắt khoảng trắng đầu/cuối | `""` | `Khách quen khai trương` | `"Lý do giảm giá phải từ 3 đến 200 ký tự"` |
| `approver_id` | UUID | Có nếu vai trò `cashier` | Mã tài khoản `manager` hoặc `owner` đang hoạt động | Quản lý đầu tiên | `uuid` | `"Vui lòng chọn Quản lý hoặc Chủ quán duyệt giảm giá"` |
| `approver_pin` | Chuỗi số | Có nếu vai trò `cashier` | Đúng `6` chữ số `^[0-9]{6}$`, khớp PIN của `approver_id` | `""` | `123456` | `"Mã PIN duyệt của Quản lý không chính xác"` |

### Biểu mẫu: Thanh toán đơn hàng (SCR-03)
| Trường | Kiểu | Bắt buộc | Ràng buộc | Mặc định | Ví dụ hợp lệ | Thông báo khi sai (nguyên văn) |
|---|---|---|---|---|---|---|
| `payment_method` | Enum | Có | Một trong: `cash`, `qr_transfer`, `card` | `cash` | `cash` | `"Vui lòng chọn phương thức thanh toán hợp lệ"` |
| `cash_received_vnd` | Số nguyên | Bắt buộc nếu `cash` | Số nguyên `>= total_vnd` và `<= 500000000` | `total_vnd` | `100000` | `"Số tiền khách đưa phải lớn hơn hoặc bằng tổng thanh toán"` |

### Biểu mẫu: Hủy món / Hủy đơn (SCR-03)
| Trường | Kiểu | Bắt buộc | Ràng buộc | Mặc định | Ví dụ hợp lệ | Thông báo khi sai (nguyên văn) |
|---|---|---|---|---|---|---|
| `cancel_reason` | Chuỗi | Có | `3`–`200` ký tự, cắt khoảng trắng đầu/cuối | `""` | `Khách đổi sang món khác` | `"Vui lòng nhập lý do hủy từ 3 đến 200 ký tự"` |
| `approver_id` | UUID | Có điều kiện | Bắt buộc khi `cashier` hủy toàn đơn, hủy món `making`/`done`, hoặc hủy món `waiting` cuối cùng của đơn | Quản lý đầu tiên | `uuid` | `"Thao tác này cần chọn Quản lý hoặc Chủ quán duyệt"` |
| `approver_pin` | Chuỗi số | Có điều kiện | Bắt buộc đúng `6` chữ số khớp `approver_id` khi `cashier` hủy toàn đơn, hủy món `making`/`done`, hoặc hủy món `waiting` cuối cùng của đơn | `""` | `123456` | `"Thao tác này cần mã PIN duyệt hợp lệ của Quản lý hoặc Chủ quán"` |

### Biểu mẫu: Danh mục món (SCR-08)
| Trường | Kiểu | Bắt buộc | Ràng buộc | Mặc định | Ví dụ hợp lệ | Thông báo khi sai (nguyên văn) |
|---|---|---|---|---|---|---|
| `name` | Chuỗi | Có | `2`–`60` ký tự, cắt khoảng trắng đầu/cuối, không trùng (không phân biệt hoa thường) | `""` | `Trà trái cây` | `"Tên danh mục phải từ 2 đến 60 ký tự và không được trùng"` |
| `sort_order` | Số nguyên | Có | `0` đến `999` | `0` | `2` | `"Thứ tự hiển thị phải từ 0 đến 999"` |
| `is_active` | Boolean | Có | `true` hoặc `false` | `true` | `true` | `"Trạng thái danh mục không hợp lệ"` |

### Biểu mẫu: Món uống & Giá theo Size (SCR-07)
| Trường | Kiểu | Bắt buộc | Ràng buộc | Mặc định | Ví dụ hợp lệ | Thông báo khi sai (nguyên văn) |
|---|---|---|---|---|---|---|
| `category_id` | UUID | Có | Danh mục đang tồn tại (`deleted_at IS NULL`) | — | `uuid` | `"Vui lòng chọn danh mục hợp lệ"` |
| `name` | Chuỗi | Có | `1`–`100` ký tự, cắt khoảng trắng đầu/cuối, không trùng trong cùng danh mục | `""` | `Cà phê sữa đá` | `"Tên món không được để trống và không trùng trong cùng danh mục"` |
| `description` | Chuỗi | Không | Tối đa `300` ký tự | `""` | `Cà phê phin pha sữa đặc truyền thống` | `"Mô tả món tối đa 300 ký tự"` |
| `is_available` | Boolean | Có | `true` hoặc `false` | `true` | `true` | `"Trạng thái còn hàng không hợp lệ"` |
| `sizes` | Mảng tối thiểu 1 | Có | `1`–`5` size; mỗi size có `size_name` (`1`–`20` ký tự, không trùng trong món) và `price_vnd` (`0`–`10000000`) | 1 dòng size `M` | `[{"size_name":"M","price_vnd":29000}]` | `"Món phải có ít nhất 1 kích cỡ với tên duy nhất và giá không âm"` |

### Biểu mẫu: Topping (SCR-08)
| Trường | Kiểu | Bắt buộc | Ràng buộc | Mặc định | Ví dụ hợp lệ | Thông báo khi sai (nguyên văn) |
|---|---|---|---|---|---|---|
| `name` | Chuỗi | Có | `1`–`60` ký tự, cắt khoảng trắng đầu/cuối, không trùng (không phân biệt hoa thường) | `""` | `Kem cheese` | `"Tên topping phải từ 1 đến 60 ký tự và không được trùng"` |
| `price_vnd` | Số nguyên | Có | `0` đến `500000` (đồng) | `0` | `8000` | `"Giá topping phải từ 0 đến 500.000 đồng"` |
| `is_available` | Boolean | Có | `true` hoặc `false` | `true` | `true` | `"Trạng thái topping không hợp lệ"` |

### Biểu mẫu: Bàn phục vụ (SCR-09)
| Trường | Kiểu | Bắt buộc | Ràng buộc | Mặc định | Ví dụ hợp lệ | Thông báo khi sai (nguyên văn) |
|---|---|---|---|---|---|---|
| `name` | Chuỗi | Có | `1`–`30` ký tự, cắt khoảng trắng đầu/cuối, duy nhất toàn quán | `""` | `Bàn 05` | `"Tên bàn phải từ 1 đến 30 ký tự và không được trùng"` |
| `sort_order` | Số nguyên | Có | `0` đến `999` | `1` | `5` | `"Thứ tự bàn phải từ 0 đến 999"` |
| `is_active` | Boolean | Có | `true` hoặc `false` | `true` | `true` | `"Trạng thái bàn không hợp lệ"` |

### Biểu mẫu: Nhân viên (SCR-10)
| Trường | Kiểu | Bắt buộc | Ràng buộc | Mặc định | Ví dụ hợp lệ | Thông báo khi sai (nguyên văn) |
|---|---|---|---|---|---|---|
| `username` | Chuỗi | Có | `3`–`30` ký tự, khớp `^[a-z0-9_]+$`, duy nhất toàn quán | `""` | `thungan02` | `"Tên đăng nhập chỉ gồm chữ thường không dấu, số, dấu gạch dưới và dài 3–30 ký tự"` |
| `full_name` | Chuỗi | Có | `2`–`80` ký tự, cắt khoảng trắng đầu/cuối | `""` | `Nguyễn Minh Anh` | `"Họ tên nhân viên phải từ 2 đến 80 ký tự"` |
| `role` | Enum | Có | Một trong: `owner`, `manager`, `cashier`, `barista` | `cashier` | `cashier` | `"Vai trò nhân viên không hợp lệ"` |
| `password` | Chuỗi | Bắt buộc khi tạo | `6`–`72` ký tự (không bắt buộc khi cập nhật nếu giữ nguyên mật khẩu cũ) | — | `MatKhau123` | `"Mật khẩu phải có từ 6 đến 72 ký tự"` |
| `approval_pin` | Chuỗi số | Bắt buộc nếu `owner`/`manager` | Đúng `6` chữ số `^[0-9]{6}$` (tài khoản `cashier`/`barista` để `null`) | `null` | `246810` | `"Quản lý và Chủ quán phải thiết lập mã PIN duyệt đúng 6 chữ số"` |
| `is_active` | Boolean | Có | `true` hoặc `false` | `true` | `true` | `"Trạng thái hoạt động không hợp lệ"` |

*(Lưu ý kiểm tra độ dài chuỗi tiếng Việt có dấu theo CLV-18: độ dài tính theo số ký tự Unicode chuẩn NFC trên cả trình duyệt và máy chủ; tìm kiếm tên món bỏ dấu tiếng Việt không phân biệt hoa thường.)*

## 5. Ngoài phạm vi chi tiết
- Không cho phép chỉnh sửa giá món, thêm món hoặc hủy món trên đơn hàng đã có trạng thái `paid` hoặc `cancelled`.
- Không hỗ trợ thanh toán kết hợp nhiều phương thức trên cùng một hóa đơn (một hóa đơn chọn 1 trong 3 hình thức: `Tiền mặt`, `Chuyển khoản QR`, `Thẻ`).
- Không hỗ trợ xuất hóa đơn điện tử có chữ ký số hay gửi qua email/tin nhắn cho khách hàng.
- Không hỗ trợ in tự động không qua hộp thoại trình duyệt với máy in ESC/POS không cài driver hệ điều hành.
- Không hỗ trợ upload tệp ảnh món hoặc tải lên tệp bất kỳ trong bản phát hành đầu để giao diện bán hàng giữ tốc độ tải nhanh và gọn nhẹ cho quầy thu ngân (CLV-15: không dùng tính năng tải tệp lên hệ thống).
