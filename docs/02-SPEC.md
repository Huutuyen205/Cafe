# 02 — Đặc tả yêu cầu phần mềm (SRS)

- **Phiên bản:** v1.0
- **Trạng thái:** Đã chốt
- **Vai trò phụ trách:** `[PM]` `[BA]`
- **Cập nhật lần cuối:** 2026-12-12

---

## 1. Mục tiêu & Chỉ số thành công

### 1.1. Mục tiêu sản phẩm
Xây dựng website bán cà phê rang xay trực tuyến cho **Xưởng Rang Mộc** (quán cà phê nhỏ tại TP.HCM), tối ưu cho khách mua lẻ độ tuổi 20–45 sử dụng điện thoại di động, đồng thời cung cấp trang quản trị gọn nhẹ để chủ quán quản lý danh mục sản phẩm và xử lý đơn hàng hằng ngày.

### 1.2. Chỉ số thành công (KPIs)
| Chỉ số | Ngưỡng mục tiêu | Cách đo kiểm |
|---|---|---|
| Tỷ lệ hoàn tất luồng đặt hàng COD trên mobile | 100% luồng E2E từ xem sản phẩm → đặt hàng thành công không lỗi | Playwright viewport 390px |
| Thời gian hoàn tất thao tác đặt hàng (khi đã đăng nhập) | ≤ 60 giây trên 3 bước (Chọn sản phẩm → Giỏ hàng → Đặt hàng) | Kiểm thử kịch bản người dùng |
| Hiệu năng bản production trên thiết bị di động | Lighthouse Performance ≥ 85, LCP ≤ 2,5 giây, CLS ≤ 0,1 | Lighthouse Mobile |
| Khả năng truy cập (Accessibility) | Lighthouse Accessibility ≥ 90; 0 lỗi mức `serious` hoặc `critical` | `@axe-core/playwright` |
| Chuẩn kỹ thuật & SEO | Lighthouse Best Practices ≥ 90, SEO ≥ 90 | Lighthouse Mobile |

---

## 2. Thuật ngữ (Glossary)

Các thuật ngữ dưới đây được sử dụng **thống nhất** trong toàn bộ bộ tài liệu `docs/` và giao diện người dùng:

| Thuật ngữ | Mã hệ thống / Định nghĩa chuẩn |
|---|---|
| **Khách vãng lai** (`guest`) | Người truy cập chưa đăng nhập. Chỉ có quyền đọc dữ liệu công khai và giữ giỏ hàng cục bộ trên trình duyệt (`localStorage`). |
| **Khách hàng** (`customer`) | Người dùng đã đăng nhập có vai trò `customer` trong bảng `profiles`. Có quyền đặt hàng, xem và hủy đơn chờ xác nhận của chính mình, sửa hồ sơ cá nhân. |
| **Quản trị viên** (`admin`) | Chủ quán có vai trò `admin` trong bảng `profiles`. Toàn quyền quản lý sản phẩm, ảnh sản phẩm và đơn hàng trong khu vực `/admin`. |
| **Danh mục** (`categories`) | Nhóm phân loại hạt/sản phẩm cà phê rang xay (ví dụ: Cà phê Phin truyền thống, Single Origin Arabica, Espresso Blend, Cold Brew). |
| **Sản phẩm** (`products`) | Gói cà phê rang xay đóng gói trọng lượng chuẩn (250 g / 500 g) đang kinh doanh. |
| **Mức rang** (`roast_level`) | Độ rang của hạt cà phê: `light` (Rang sáng), `medium` (Rang vừa), `medium_dark` (Rang vừa đậm), `dark` (Rang đậm). |
| **Mức xay** (`grind_option`) | Kiểu xay khách chọn khi mua gói cà phê: `whole_bean` (Nguyên hạt), `phin` (Xay pha Phin), `espresso` (Xay pha Espresso), `pour_over` (Xay pha Pour Over / V60), `cold_brew` (Xay ủ lạnh Cold Brew). |
| **Giỏ hàng** (`cart`) | Danh sách sản phẩm + mức xay + số lượng tạm lưu ở `localStorage` của trình duyệt trước khi tạo đơn hàng. |
| **Đơn hàng** (`orders`) | Chứng từ mua hàng được ghi nhận trên hệ thống với mã đơn dạng `MOC-YYYYMMDD-XXXX`. |
| **Chi tiết đơn hàng** (`order_items`) | Từng dòng sản phẩm trong đơn hàng, lưu snapshot tên sản phẩm, SKU, mức xay, đơn giá và số lượng tại thời điểm đặt. |
| **Trạng thái đơn hàng** (`order_status`) | Gồm 6 giá trị: `pending` (Chờ xác nhận), `confirmed` (Đã xác nhận), `roasting` (Đang rang/xay), `shipping` (Đang giao), `delivered` (Đã giao), `cancelled` (Đã hủy). |
| **Phương thức thanh toán** (`payment_method`) | Gồm 2 giá trị: `cod` (Thanh toán khi nhận hàng) và `bank_transfer` (Chuyển khoản ngân hàng thủ công). |
| **Xóa mềm** (Soft Delete) | Ẩn sản phẩm khỏi cửa hàng bằng cách đặt `is_active = false` và gán thời điểm `deleted_at`, không xóa bản ghi khỏi cơ sở dữ liệu. |

---

## 3. Vai trò & Ma trận phân quyền

| Chức năng / Tài nguyên | Khách vãng lai (`guest`) | Khách hàng (`customer`) | Quản trị viên (`admin`) |
|---|---|---|---|
| Xem trang chủ, trang giới thiệu quán | Có | Có | Có |
| Xem danh mục & sản phẩm đang bán (`is_active = true`, `deleted_at IS NULL`) | Có | Có | Có |
| Xem sản phẩm đã ẩn hoặc đã xóa mềm | Không | Không | Có |
| Thêm / sửa / xóa sản phẩm trong giỏ hàng `localStorage` | Có | Có | Có |
| Đăng ký / Đăng nhập tài khoản | Có | — | — |
| Đăng xuất | — | Có | Có |
| Xem & cập nhật hồ sơ cá nhân của chính mình | Không | Có | Có (của chính mình) |
| Đọc / sửa hồ sơ của người dùng khác | Không | Không | Đọc danh sách/chi tiết đơn gắn với khách; không tự ý sửa mật khẩu người khác |
| Tạo đơn hàng mới (`/thanh-toan`) | Không (chuyển hướng đăng nhập) | Có | Có |
| Xem danh sách & chi tiết đơn hàng của chính mình | Không | Có | Có |
| Xem / sửa đơn hàng của người dùng khác | Không | Không | Có (trên `/admin/don-hang`) |
| Hủy đơn hàng của chính mình | Không | Chỉ khi đơn ở trạng thái `pending` | Có (từ `pending`, `confirmed`, `roasting`, `shipping`) |
| Truy cập `/admin/*` và các API `/api/admin/*` | Không (401/Redirect) | Không (403 Forbidden) | Có |
| Tạo, sửa, ẩn/hiện, xóa mềm sản phẩm & tải ảnh lên Storage | Không | Không | Có |
| Cập nhật trạng thái đơn hàng bất kỳ (theo máy trạng thái `BR-06`) | Không | Không | Có |

---

## 4. Sitemap

| Mã màn hình | Đường dẫn (Route) | Tên màn hình | Yêu cầu đăng nhập / Quyền | US liên quan |
|---|---|---|---|---|
| **SCR-01** | `/` | Trang chủ | Công khai (`guest`) | US-01 |
| **SCR-02** | `/gioi-thieu` | Giới thiệu xưởng rang & quán | Công khai (`guest`) | US-01 |
| **SCR-03** | `/san-pham` | Danh sách sản phẩm & bộ lọc | Công khai (`guest`) | US-02 |
| **SCR-04** | `/san-pham/[slug]` | Chi tiết sản phẩm | Công khai (`guest`) | US-03 |
| **SCR-05** | `/gio-hang` | Giỏ hàng | Công khai (`guest`) | US-04 |
| **SCR-06** | `/dang-nhap`, `/dang-ky` | Đăng nhập & Đăng ký tài khoản | Khách chưa đăng nhập (nếu đã đăng nhập chuyển hướng `/tai-khoan`) | US-05 |
| **SCR-07** | `/thanh-toan` | Đặt hàng & Thanh toán COD | `customer` hoặc `admin` | US-06 |
| **SCR-08** | `/dat-hang-thanh-cong/[id]` | Xác nhận đặt hàng thành công | Chủ sở hữu đơn hàng hoặc `admin` | US-06 |
| **SCR-09** | `/tai-khoan` | Hồ sơ cá nhân | `customer` hoặc `admin` | US-08 |
| **SCR-10** | `/tai-khoan/don-hang`, `/tai-khoan/don-hang/[id]` | Lịch sử đơn hàng & Chi tiết đơn hàng | Chủ sở hữu đơn hàng | US-07 |
| **SCR-11** | `/admin` | Tổng quan vận hành (Dashboard) | Chỉ `admin` | US-09 |
| **SCR-12** | `/admin/san-pham` | Quản lý danh sách sản phẩm | Chỉ `admin` | US-10, US-11 |
| **SCR-13** | `/admin/san-pham/moi`, `/admin/san-pham/[id]` | Tạo mới & Chỉnh sửa sản phẩm | Chỉ `admin` | US-10, US-11 |
| **SCR-14** | `/admin/don-hang`, `/admin/don-hang/[id]` | Quản lý đơn hàng & Chi tiết đơn | Chỉ `admin` | US-12 |

---

## 5. User Stories & Acceptance Criteria

### US-01 — Xem trang chủ & trang giới thiệu xưởng rang
- **Với vai trò** khách vãng lai, **tôi muốn** xem câu chuyện xưởng rang, triết lý chọn hạt, địa chỉ quán tại TP.HCM và các dòng cà phê nổi bật, **để** tin tưởng chất lượng trước khi mua.
- **AC-01.1:**
  - *Given* người dùng truy cập `/` trên viewport 390px hoặc 1440px,
  - *When* trang tải xong,
  - *Then* hiển thị đầy đủ Hero banner lớn, nút CTA tới `/san-pham`, tối đa 4 sản phẩm nổi bật (`is_featured = true`, `is_active = true`, `deleted_at IS NULL`), phần giới thiệu quy trình rang mộc và thông tin liên hệ quán tại TP.HCM với 0 lỗi tràn ngang (`scrollWidth <= innerWidth`).
- **AC-01.2:**
  - *Given* người dùng bấm vào liên kết "Giới thiệu" trên thanh điều hướng,
  - *When* chuyển tới `/gioi-thieu`,
  - *Then* hiển thị câu chuyện xưởng rang, 3 giá trị cốt lõi, giờ mở cửa (`07:00 – 21:00`), địa chỉ quán (`18/4 Nguyễn Văn Tráng, Q.1, TP.HCM`), số điện thoại (`0909 123 456`) và CTA khám phá sản phẩm.

### US-02 — Xem danh sách sản phẩm, lọc theo loại, tìm kiếm, sắp xếp
- **Với vai trò** khách mua lẻ, **tôi muốn** duyệt toàn bộ sản phẩm cà phê rang xay, lọc theo danh mục, mức rang, từ khóa và sắp xếp theo giá, **để** nhanh chóng tìm đúng loại cà phê hợp khẩu vị.
- **AC-02.1:**
  - *Given* người dùng truy cập `/san-pham`,
  - *When* danh sách mặc định hiển thị,
  - *Then* tải trang đầu tiên gồm tối đa 12 sản phẩm đang hoạt động (`is_active = true`, `deleted_at IS NULL`), hiển thị ảnh, tên, mức rang, trọng lượng (g), giá VND định dạng chuẩn và nhãn "Hết hàng" nếu `stock_quantity = 0`.
- **AC-02.2:**
  - *Given* người dùng đang ở `/san-pham`,
  - *When* chọn bộ lọc danh mục (ví dụ `arabica-single-origin`), mức rang (`medium`), nhập từ khóa tìm kiếm (tối thiểu 1 ký tự, tối đa 100 ký tự) hoặc đổi kiểu sắp xếp (`newest`, `price_asc`, `price_desc`),
  - *Then* URL query params cập nhật đồng bộ (`?category=...&roast=...&q=...&sort=...`), danh sách cập nhật đúng điều kiện trong ≤ 1,5 giây; nếu không có kết quả phù hợp sẽ hiển thị trạng thái trống kèm nút "Xóa bộ lọc".

### US-03 — Xem chi tiết sản phẩm, chọn mức xay & thêm vào giỏ
- **Với vai trò** khách mua lẻ, **tôi muốn** xem chi tiết hương vị, xuất xứ, mức rang, tồn kho của từng gói cà phê, chọn mức xay phù hợp và thêm vào giỏ hàng, **để** đặt đúng loại cho dụng cụ pha tại nhà.
- **AC-03.1:**
  - *Given* người dùng truy cập `/san-pham/[slug]` của sản phẩm đang bán có `stock_quantity >= 1`,
  - *When* chọn một mức xay trong 5 tùy chọn (`whole_bean`, `phin`, `espresso`, `pour_over`, `cold_brew`), chọn số lượng `1 .. min(stock_quantity, 50)` và bấm "Thêm vào giỏ hàng",
  - *Then* mục tương ứng `(product_id, grind_option)` được cộng dồn vào `localStorage`, badge số lượng trên icon Giỏ hàng ở Header tăng đúng số lượng vừa thêm và hiển thị thông báo Toast thành công trong ≤ 300 ms.
- **AC-03.2:**
  - *Given* sản phẩm có `stock_quantity = 0`,
  - *When* người dùng xem trang `/san-pham/[slug]`,
  - *Then* hiển thị trạng thái "Tạm hết hàng", nút "Thêm vào giỏ hàng" bị vô hiệu hóa (`disabled`) và không thể thêm vào giỏ.
- **AC-03.3:**
  - *Given* người dùng truy cập `/san-pham/[slug]` không tồn tại hoặc đã bị ẩn (`is_active = false` hoặc `deleted_at IS NOT NULL`),
  - *When* máy chủ phản hồi,
  - *Then* trả về trạng thái 404 với giao diện thân thiện và nút quay lại `/san-pham`.

### US-04 — Xem và chỉnh sửa giỏ hàng
- **Với vai trò** khách mua lẻ, **tôi muốn** xem lại toàn bộ các gói cà phê đã chọn, thay đổi số lượng hoặc xóa bớt món và biết trước phí giao hàng, **để** cân đối đơn hàng trước khi thanh toán.
- **AC-04.1:**
  - *Given* giỏ hàng có ít nhất 1 sản phẩm và người dùng mở `/gio-hang`,
  - *When* hệ thống đối chiếu giá và tồn kho hiện tại qua `API-04`,
  - *Then* hiển thị từng dòng gồm ảnh, tên sản phẩm, trọng lượng, mức xay, đơn giá hiện hành, số lượng, thành tiền dòng, tạm tính (`subtotal_vnd`), phí giao hàng dự kiến (`0 ₫` nếu `subtotal_vnd >= 300.000 ₫`, ngược lại `25.000 ₫`), tổng cộng và thanh tiến trình "Mua thêm X ₫ để được miễn phí giao hàng" nếu dưới 300.000 ₫.
- **AC-04.2:**
  - *Given* người dùng tăng/giảm số lượng trong khoảng `1 .. min(stock_quantity, 50)` hoặc bấm "Xóa" sản phẩm khỏi giỏ,
  - *When* thao tác hoàn tất,
  - *Then* `localStorage` và tổng tiền trang `/gio-hang` cập nhật ngay lập tức; nếu giỏ trống hết, hiển thị màn hình giỏ trống kèm nút "Khám phá cà phê".

### US-05 — Đăng ký, đăng nhập, đăng xuất tài khoản
- **Với vai trò** khách mua lẻ hoặc chủ quán, **tôi muốn** đăng ký tài khoản mới hoặc đăng nhập/đăng xuất an toàn bằng email và mật khẩu, **để** lưu địa chỉ nhận hàng và theo dõi lịch sử đơn.
- **AC-05.1:**
  - *Given* khách vãng lai ở `/dang-ky`,
  - *When* nhập đầy đủ họ tên (2–100 ký tự), email hợp lệ, số điện thoại Việt Nam hợp lệ (10 số), mật khẩu (tối thiểu 8 ký tự), xác nhận mật khẩu khớp nhau và gửi biểu mẫu,
  - *Then* tài khoản mới được tạo với `role = 'customer'`, bản ghi `profiles` được khởi tạo đầy đủ và phiên đăng nhập được thiết lập; nếu email đã tồn tại trả mã lỗi 409 với thông báo tiếng Việt rõ ràng.
- **AC-05.2:**
  - *Given* người dùng nhập đúng email & mật khẩu tại `/dang-nhap?next=/thanh-toan`,
  - *When* đăng nhập thành công,
  - *Then* hệ thống thiết lập cookie phiên an toàn, chuyển hướng tới `/thanh-toan` (hoặc `/admin` nếu `role = 'admin'` và không có `next`, hoặc `/` mặc định cho `customer`) và giữ nguyên giỏ hàng `localStorage`.
- **AC-05.3:**
  - *Given* người dùng đang đăng nhập và bấm "Đăng xuất",
  - *When* yêu cầu hoàn tất,
  - *Then* cookie phiên bị xóa, các route bảo vệ (`/tai-khoan`, `/thanh-toan`, `/admin`) không còn truy cập được và chuyển về `/dang-nhap`.

### US-06 — Đặt hàng COD (hoặc chọn hiển thị thông tin chuyển khoản)
- **Với vai trò** khách hàng đã đăng nhập, **tôi muốn** điền hoặc dùng sẵn thông tin người nhận tại TP.HCM, chọn phương thức thanh toán COD (hoặc chuyển khoản), xác nhận đơn hàng, **để** xưởng rang chuẩn bị cà phê và giao tận nơi.
- **AC-06.1:**
  - *Given* khách hàng đã đăng nhập, giỏ hàng có ít nhất 1 sản phẩm còn đủ tồn kho và đang ở `/thanh-toan`,
  - *When* điền đầy đủ thông tin nhận hàng hợp lệ (tên người nhận, SĐT, địa chỉ số nhà/đường, phường/xã, quận/huyện tại TP.HCM), chọn `cod` hoặc `bank_transfer` và bấm "Đặt hàng",
  - *Then* máy chủ kiểm tra giá & tồn kho nguyên tử trong DB, tạo `orders` (mã `MOC-YYYYMMDD-XXXX`) và `order_items`, trừ `stock_quantity` tương ứng, xóa giỏ hàng `localStorage` và chuyển hướng tới `/dat-hang-thanh-cong/[id]`.
- **AC-06.2:**
  - *Given* trong khoảng thời gian đặt hàng có sản phẩm trong giỏ vừa hết hàng hoặc không đủ tồn kho (`requested > stock_quantity`),
  - *When* khách hàng bấm "Đặt hàng",
  - *Then* giao dịch bị hủy hoàn toàn (không trừ kho, không tạo đơn), trả lỗi 409 chỉ rõ tên sản phẩm thiếu tồn kho để khách điều chỉnh lại giỏ hàng.
- **AC-06.3:**
  - *Given* khách chọn `bank_transfer`,
  - *When* đơn hàng được tạo thành công và chuyển tới `/dat-hang-thanh-cong/[id]`,
  - *Then* màn hình hiển thị thêm khối thông tin chuyển khoản gồm tên ngân hàng, số tài khoản, chủ tài khoản, số tiền chính xác `total_vnd` và nội dung chuyển khoản là mã đơn hàng `order_number`.

### US-07 — Xem lịch sử & chi tiết đơn hàng cá nhân, hủy đơn chờ xác nhận
- **Với vai trò** khách hàng đã đăng nhập, **tôi muốn** xem danh sách đơn hàng đã đặt, theo dõi tiến trình xử lý và hủy đơn khi đơn vẫn còn ở trạng thái Chờ xác nhận, **để** chủ động quản lý việc mua hàng.
- **AC-07.1:**
  - *Given* khách hàng truy cập `/tai-khoan/don-hang`,
  - *When* trang tải xong,
  - *Then* chỉ hiển thị các đơn hàng có `user_id` trùng với người dùng hiện tại, sắp xếp mới nhất trước (`created_at DESC`), phân trang 10 đơn/trang, kèm badge trạng thái rõ ràng.
- **AC-07.2:**
  - *Given* khách hàng mở chi tiết đơn hàng `/tai-khoan/don-hang/[id]` có `status = 'pending'`,
  - *When* bấm "Hủy đơn hàng", nhập lý do hủy (5–255 ký tự) và xác nhận trong hộp thoại,
  - *Then* trạng thái đơn chuyển sang `cancelled`, lưu `cancel_reason` và `cancelled_at`, đồng thời số lượng tồn kho `stock_quantity` của từng sản phẩm trong đơn được cộng hoàn lại chính xác.
- **AC-07.3:**
  - *Given* đơn hàng đang ở trạng thái `confirmed`, `roasting`, `shipping`, `delivered` hoặc `cancelled`,
  - *When* khách hàng xem chi tiết đơn hàng (hoặc gọi API hủy đơn trực tiếp),
  - *Then* nút "Hủy đơn hàng" không hiển thị và API trả lỗi `409 Conflict` nếu cố tình gửi yêu cầu hủy.

### US-08 — Xem và cập nhật hồ sơ cá nhân
- **Với vai trò** khách hàng đã đăng nhập, **tôi muốn** xem và chỉnh sửa họ tên, số điện thoại và địa chỉ giao hàng mặc định tại TP.HCM, **để** các lần đặt hàng sau được điền sẵn nhanh chóng.
- **AC-08.1:**
  - *Given* người dùng mở `/tai-khoan`,
  - *When* chỉnh sửa họ tên, SĐT, địa chỉ mặc định (số nhà/đường, phường/xã, quận/huyện) đúng định dạng và bấm "Lưu thay đổi",
  - *Then* dữ liệu được lưu vào bảng `profiles` (giữ nguyên `role` và `email`), hiển thị Toast "Đã cập nhật hồ sơ" và thông tin mới tự động điền sẵn ở lần vào `/thanh-toan` tiếp theo.

### US-09 — [Admin] Xem bảng điều khiển tổng quan vận hành
- **Với vai trò** quản trị viên (`admin`), **tôi muốn** xem các chỉ số vận hành chính ngay khi vào `/admin`, **để** nắm nhanh tình hình đơn cần xử lý và tồn kho trong ngày.
- **AC-09.1:**
  - *Given* tài khoản có `role = 'admin'` truy cập `/admin`,
  - *When* trang tải xong,
  - *Then* hiển thị 4 thẻ thống kê: (1) Đơn hàng chờ xác nhận (`pending`), (2) Tổng đơn hàng trong tháng hiện tại (theo `Asia/Ho_Chi_Minh`), (3) Doanh thu ước tính trong tháng của các đơn không bị hủy (`status != 'cancelled'`), (4) Số sản phẩm đang bán sắp hết hàng (`stock_quantity <= 5`, `is_active = true`, `deleted_at IS NULL`); kèm danh sách 5 đơn mới nhất và sản phẩm sắp hết hàng.
- **AC-09.2:**
  - *Given* người dùng là `customer` cố truy cập `/admin` hoặc `/api/admin/dashboard`,
  - *When* máy chủ kiểm tra quyền,
  - *Then* từ chối truy cập (chuyển hướng hoặc hiển thị màn hình 403 trên UI; API trả đúng HTTP `403 Forbidden`).

### US-10 — [Admin] Xem danh sách sản phẩm, tạo sản phẩm mới & tải ảnh sản phẩm
- **Với vai trò** quản trị viên, **tôi muốn** xem toàn bộ sản phẩm (kể cả sản phẩm đang tạm ẩn), tạo sản phẩm cà phê mới và tải ảnh từ máy tính lên hệ thống, **để** cập nhật thực đơn rang xay mới cho khách.
- **AC-10.1:**
  - *Given* quản trị viên truy cập `/admin/san-pham`,
  - *When* trang tải xong,
  - *Then* hiển thị danh sách sản phẩm chưa xóa mềm (`deleted_at IS NULL`) gồm cả `is_active = true` và `is_active = false`, hỗ trợ lọc theo danh mục, trạng thái hiển thị và tìm kiếm theo tên/SKU.
- **AC-10.2:**
  - *Given* quản trị viên mở `/admin/san-pham/moi`, tải lên tệp ảnh hợp lệ (JPG/PNG/WebP, kích thước ≤ 5 MB) qua `API-20` và điền đầy đủ thông tin sản phẩm hợp lệ,
  - *When* bấm "Tạo sản phẩm",
  - *Then* ảnh được lưu vào Supabase Storage bucket `product-images`, sản phẩm mới được lưu vào bảng `products` và hiển thị ngay trong danh sách `/admin/san-pham` (cũng như `/san-pham` nếu `is_active = true`).

### US-11 — [Admin] Sửa sản phẩm, cập nhật tồn kho, bật/tắt & xóa mềm sản phẩm
- **Với vai trò** quản trị viên, **tôi muốn** chỉnh sửa thông tin, giá bán, số lượng tồn kho, bật/tắt hiển thị hoặc xóa mềm sản phẩm ngừng bán, **để** dữ liệu cửa hàng luôn chính xác mà không mất lịch sử đơn cũ.
- **AC-11.1:**
  - *Given* quản trị viên mở `/admin/san-pham/[id]`,
  - *When* cập nhật tên, giá VND, tồn kho, ghi chú hương vị hoặc trạng thái `is_active` hợp lệ và lưu,
  - *Then* dữ liệu trong `products` được cập nhật, màn hình `/san-pham` phản ánh thay đổi ở lần tải tiếp theo.
- **AC-11.2:**
  - *Given* quản trị viên bấm "Xóa sản phẩm" tại `/admin/san-pham` hoặc `/admin/san-pham/[id]` và xác nhận trong hộp thoại,
  - *When* yêu cầu `DELETE /api/admin/products/[id]` thực thi,
  - *Then* sản phẩm được gán `is_active = false` và `deleted_at = now()` (xóa mềm), biến mất khỏi cả `/san-pham` và `/admin/san-pham`, nhưng các bản ghi `order_items` trước đó vẫn nguyên vẹn.

### US-12 — [Admin] Quản lý danh sách đơn hàng & cập nhật trạng thái đơn hàng
- **Với vai trò** quản trị viên, **tôi muốn** xem danh sách tất cả đơn hàng, lọc theo trạng thái/mã đơn/SĐT và chuyển trạng thái từng đơn theo quy trình rang-giao hàng, **để** điều phối đơn hàng nhịp nhàng và minh bạch với khách.
- **AC-12.1:**
  - *Given* quản trị viên truy cập `/admin/don-hang`,
  - *When* lọc theo trạng thái (`pending`, `confirmed`, `roasting`, `shipping`, `delivered`, `cancelled`) hoặc tìm theo mã đơn `MOC-...` / số điện thoại nhận hàng,
  - *Then* bảng đơn hàng hiển thị danh sách khớp điều kiện, phân trang 20 đơn/trang, sắp xếp mới nhất trước.
- **AC-12.2:**
  - *Given* quản trị viên mở chi tiết đơn hàng `/admin/don-hang/[id]`,
  - *When* chuyển trạng thái hợp lệ theo máy trạng thái `BR-06` (ví dụ `pending` → `confirmed`, hoặc chuyển sang `cancelled` kèm lý do 5–255 ký tự),
  - *Then* trạng thái đơn hàng cập nhật ngay; nếu chuyển sang `cancelled`, `stock_quantity` của sản phẩm được hoàn lại nguyên tử; nếu cố gửi bước nhảy sai luồng (ví dụ `pending` → `delivered` trực tiếp, hoặc đổi đơn đã `delivered`/`cancelled`), API trả lỗi `409 Conflict`.

---

## 6. Quy tắc nghiệp vụ (Business Rules)

- **BR-01 — Đơn vị tiền tệ & định dạng:** Mọi giá tiền lưu dưới dạng số nguyên `VND` (`>= 0`). Giá bán sản phẩm tối thiểu `10.000 ₫`, tối đa `50.000.000 ₫`. Hiển thị theo chuẩn Việt Nam dùng dấu chấm phân cách hàng nghìn kèm ký hiệu ` ₫` (ví dụ `185.000 ₫`).
- **BR-02 — Định danh sản phẩm (Slug & SKU):**
  - `slug`: viết thường, không dấu, chỉ gồm `a-z`, `0-9`, dấu gạch ngang `-`, dài 3–120 ký tự, duy nhất toàn hệ thống (áp dụng cho cả sản phẩm chưa xóa).
  - `sku`: viết hoa hoặc chữ số + gạch ngang (`^[A-Z0-9-]+$`), dài 3–40 ký tự, duy nhất toàn hệ thống.
- **BR-03 — Kiểm soát tồn kho & số lượng đặt:**
  - Số lượng mỗi dòng trong giỏ hàng từ `1` đến `min(stock_quantity, 50)`.
  - Một đơn hàng tối đa `20` dòng sản phẩm khác nhau (`order_items`).
  - Không thể đặt hàng nếu sản phẩm có `is_active = false`, `deleted_at IS NOT NULL`, hoặc `stock_quantity < quantity`.
- **BR-04 — Tính phí vận chuyển TP.HCM:**
  - `subtotal_vnd` = tổng `(unit_price_vnd * quantity)` tính **hoàn toàn ở phía máy chủ** theo giá hiện tại trong bảng `products` (tuyệt đối không tin giá từ trình duyệt gửi lên).
  - Nếu `subtotal_vnd >= 300000` → `shipping_fee_vnd = 0`.
  - Nếu `subtotal_vnd < 300000` → `shipping_fee_vnd = 25000`.
  - `total_vnd = subtotal_vnd + shipping_fee_vnd`.
- **BR-05 — Mã đơn hàng:** Sinh tự động ở máy chủ theo định dạng `MOC-YYYYMMDD-XXXX` (ngày theo múi giờ `Asia/Ho_Chi_Minh`, `XXXX` là 4 ký tự hex/số in hoa ngẫu nhiên không trùng lặp).
- **BR-06 — Máy trạng thái đơn hàng & hoàn kho:**
  - Luồng chuyển trạng thái hợp lệ cho **Admin**:
    - `pending` → `confirmed` hoặc `cancelled`
    - `confirmed` → `roasting` hoặc `cancelled`
    - `roasting` → `shipping` hoặc `cancelled`
    - `shipping` → `delivered` hoặc `cancelled`
    - `delivered` → *(trạng thái cuối, không chuyển tiếp)*
    - `cancelled` → *(trạng thái cuối, không chuyển tiếp)*
  - Luồng hủy cho **Customer**: chỉ được phép chuyển `pending` → `cancelled` cho đơn của chính mình.
  - Bất kỳ chuyển đổi sang `cancelled` từ trạng thái hợp lệ nào đều phải hoàn lại đúng `quantity` vào `products.stock_quantity` trong cùng một transaction DB, ghi nhận `cancelled_at = now()` và `cancel_reason`.
- **BR-07 — Số điện thoại Việt Nam:** Chuẩn hóa bỏ khoảng trắng thừa, phải khớp biểu thức chính quy `^0[35789][0-9]{8}$` (đúng 10 chữ số, bắt đầu bằng `03`, `05`, `07`, `08`, `09`).
- **BR-08 — Xóa mềm sản phẩm:** Hành động xóa sản phẩm của Admin không chạy `DELETE FROM products` mà cập nhật `is_active = false` và `deleted_at = now()`. Các truy vấn cửa hàng (`SCR-01`, `SCR-03`, `SCR-04`) luôn lọc `is_active = true AND deleted_at IS NULL`; danh sách Admin (`SCR-12`) lọc `deleted_at IS NULL`.
- **BR-09 — Tải ảnh sản phẩm:** Chỉ chấp nhận định dạng `image/jpeg`, `image/png`, `image/webp`; dung lượng tối đa `5 MB` (`5.242.880 bytes`). Lưu tại bucket `product-images` dưới đường dẫn `products/<uuid>.<ext>`.
- **BR-10 — Phân quyền tối thiểu & Bảo mật vai trò:** Tài khoản mới đăng ký luôn có `role = 'customer'`. Khách hàng không thể tự cập nhật cột `role` hoặc `email` thông qua API hồ sơ hoặc Supabase REST API (được chặn cả ở tầng API và trigger DB).

---

## 7. Đặc tả chi tiết từng trường của mọi Form

Mọi form đều kiểm tra hợp lệ ở cả trình duyệt (phản hồi tức thì cho người dùng) và máy chủ bằng **Zod** (tuyệt đối tin cậy tầng máy chủ).

### Form 1 — Đăng ký tài khoản (`/dang-ky`, `US-05`)
| Tên trường | Kiểu | Bắt buộc | Độ dài / Miền giá trị | Định dạng / Ràng buộc | Mặc định | Thông báo lỗi khi sai |
|---|---|---|---|---|---|---|
| `full_name` | text | Có | 2 – 100 ký tự | Loại bỏ khoảng trắng đầu/cuối (`trim`) | `""` | `"Họ tên phải từ 2 đến 100 ký tự."` |
| `email` | email | Có | 5 – 255 ký tự | Định dạng email hợp lệ, chuyển chữ thường | `""` | `"Vui lòng nhập địa chỉ email hợp lệ."` |
| `phone` | tel | Có | 10 ký tự | Regex `^0[35789][0-9]{8}$` | `""` | `"Số điện thoại phải gồm 10 số, bắt đầu bằng 03, 05, 07, 08 hoặc 09."` |
| `password` | password | Có | 8 – 72 ký tự | Tối thiểu 8 ký tự | `""` | `"Mật khẩu phải có từ 8 đến 72 ký tự."` |
| `confirm_password` | password | Có | 8 – 72 ký tự | Phải trùng khớp hoàn toàn với `password` | `""` | `"Mật khẩu xác nhận không khớp."` |

### Form 2 — Đăng nhập (`/dang-nhap`, `US-05`)
| Tên trường | Kiểu | Bắt buộc | Độ dài / Miền giá trị | Định dạng / Ràng buộc | Mặc định | Thông báo lỗi khi sai |
|---|---|---|---|---|---|---|
| `email` | email | Có | 5 – 255 ký tự | Định dạng email hợp lệ | `""` | `"Vui lòng nhập địa chỉ email hợp lệ."` |
| `password` | password | Có | 1 – 72 ký tự | Không được rỗng | `""` | `"Vui lòng nhập mật khẩu."` |

*(Khi sai email hoặc mật khẩu từ Supabase Auth, hiển thị thông báo chung: `"Email hoặc mật khẩu không chính xác."` để tránh lộ tài khoản tồn tại.)*

### Form 3 — Cập nhật hồ sơ cá nhân (`/tai-khoan`, `US-08`)
| Tên trường | Kiểu | Bắt buộc | Độ dài / Miền giá trị | Định dạng / Ràng buộc | Mặc định | Thông báo lỗi khi sai |
|---|---|---|---|---|---|---|
| `full_name` | text | Có | 2 – 100 ký tự | `trim` | Giá trị hiện tại | `"Họ tên phải từ 2 đến 100 ký tự."` |
| `phone` | tel | Có | 10 ký tự | Regex `^0[35789][0-9]{8}$` | Giá trị hiện tại | `"Số điện thoại phải gồm 10 số, bắt đầu bằng 03, 05, 07, 08 hoặc 09."` |
| `default_address` | text | Không | 0 hoặc 5 – 255 ký tự | Nếu nhập, phải dài 5–255 ký tự | `null` / Giá trị hiện tại | `"Địa chỉ chi tiết phải từ 5 đến 255 ký tự."` |
| `default_ward` | text | Không | 0 hoặc 2 – 100 ký tự | Nếu nhập, phải dài 2–100 ký tự | `null` / Giá trị hiện tại | `"Tên phường/xã phải từ 2 đến 100 ký tự."` |
| `default_district` | text | Không | 0 hoặc 2 – 100 ký tự | Chọn từ danh sách Quận/Huyện TP.HCM hoặc nhập 2–100 ký tự | `null` / Giá trị hiện tại | `"Tên quận/huyện phải từ 2 đến 100 ký tự."` |

### Form 4 — Đặt hàng COD / Chuyển khoản (`/thanh-toan`, `US-06`)
| Tên trường | Kiểu | Bắt buộc | Độ dài / Miền giá trị | Định dạng / Ràng buộc | Mặc định | Thông báo lỗi khi sai |
|---|---|---|---|---|---|---|
| `shipping_name` | text | Có | 2 – 100 ký tự | `trim` | `profiles.full_name` | `"Tên người nhận phải từ 2 đến 100 ký tự."` |
| `shipping_phone` | tel | Có | 10 ký tự | Regex `^0[35789][0-9]{8}$` | `profiles.phone` | `"Số điện thoại người nhận không hợp lệ (10 số Việt Nam)."` |
| `shipping_address` | text | Có | 5 – 255 ký tự | `trim`, số nhà, tên đường | `profiles.default_address` | `"Vui lòng nhập địa chỉ giao hàng từ 5 đến 255 ký tự."` |
| `shipping_ward` | text | Có | 2 – 100 ký tự | `trim` | `profiles.default_ward` | `"Vui lòng nhập phường/xã từ 2 đến 100 ký tự."` |
| `shipping_district` | select / text | Có | 2 – 100 ký tự | Quận/Huyện hoặc TP. Thủ Đức tại TP.HCM | `profiles.default_district` | `"Vui lòng chọn quận/huyện tại TP.HCM."` |
| `payment_method` | radio | Có | Enum | Một trong: `cod`, `bank_transfer` | `cod` | `"Vui lòng chọn phương thức thanh toán hợp lệ."` |
| `customer_note` | textarea | Không | 0 – 500 ký tự | `trim` | `""` | `"Ghi chú tối đa 500 ký tự."` |

### Form 5 — Hủy đơn hàng (Khách tại `/tai-khoan/don-hang/[id]` & Admin tại `/admin/don-hang/[id]`, `US-07`, `US-12`)
| Tên trường | Kiểu | Bắt buộc | Độ dài / Miền giá trị | Định dạng / Ràng buộc | Mặc định | Thông báo lỗi khi sai |
|---|---|---|---|---|---|---|
| `cancel_reason` | textarea | Có | 5 – 255 ký tự | `trim`, không chỉ chứa khoảng trắng | `""` | `"Vui lòng nhập lý do hủy đơn từ 5 đến 255 ký tự."` |

### Form 6 — Tạo / Chỉnh sửa sản phẩm (`/admin/san-pham/moi` & `/admin/san-pham/[id]`, `US-10`, `US-11`)
| Tên trường | Kiểu | Bắt buộc | Độ dài / Miền giá trị | Định dạng / Ràng buộc | Mặc định | Thông báo lỗi khi sai |
|---|---|---|---|---|---|---|
| `category_id` | select | Có | UUID v4 | Tồn tại trong bảng `categories` | Danh mục đầu tiên | `"Vui lòng chọn danh mục sản phẩm hợp lệ."` |
| `name` | text | Có | 3 – 150 ký tự | `trim` | `""` | `"Tên sản phẩm phải từ 3 đến 150 ký tự."` |
| `slug` | text | Có | 3 – 120 ký tự | Regex `^[a-z0-9]+(?:-[a-z0-9]+)*$` (tự gợi ý từ `name`) | Tự sinh từ `name` | `"Đường dẫn (slug) chỉ gồm chữ thường, số và dấu gạch ngang."` |
| `sku` | text | Có | 3 – 40 ký tự | Regex `^[A-Z0-9-]+$` (tự viết hoa) | `""` | `"Mã SKU dài 3–40 ký tự, chỉ gồm chữ in hoa, số và dấu gạch ngang."` |
| `origin` | text | Có | 2 – 120 ký tự | `trim` (ví dụ: Cầu Đất, Đà Lạt) | `""` | `"Xuất xứ phải từ 2 đến 120 ký tự."` |
| `roast_level` | select | Có | Enum | `light`, `medium`, `medium_dark`, `dark` | `medium` | `"Vui lòng chọn mức rang hợp lệ."` |
| `tasting_notes` | text | Có | 3 – 200 ký tự | `trim` (ví dụ: Socola đen, Hạt phỉ, Caramel) | `""` | `"Ghi chú hương vị phải từ 3 đến 200 ký tự."` |
| `weight_grams` | number | Có | Số nguyên `50 – 5000` | `integer` (g) | `250` | `"Khối lượng phải là số nguyên từ 50 đến 5.000 gram."` |
| `price_vnd` | number | Có | Số nguyên `10000 – 50000000` | `integer` (VND) | `""` | `"Giá bán phải là số nguyên từ 10.000 ₫ đến 50.000.000 ₫."` |
| `stock_quantity` | number | Có | Số nguyên `0 – 100000` | `integer >= 0` | `0` | `"Số lượng tồn kho phải là số nguyên từ 0 trở lên."` |
| `short_description` | textarea | Có | 10 – 300 ký tự | `trim` | `""` | `"Mô tả ngắn phải từ 10 đến 300 ký tự."` |
| `description` | textarea | Có | 20 – 3000 ký tự | `trim` | `""` | `"Mô tả chi tiết phải từ 20 đến 3.000 ký tự."` |
| `brew_guide` | textarea | Không | 0 – 1000 ký tự | `trim` (tỉ lệ pha, nhiệt độ nước khuyên dùng) | `""` | `"Hướng dẫn pha tối đa 1.000 ký tự."` |
| `image_url` | file / URL | Có | 10 – 500 ký tự | Tải qua `API-20` (JPG/PNG/WebP ≤ 5 MB) hoặc URL hợp lệ từ Storage/nội bộ | `""` | `"Vui lòng tải lên ảnh sản phẩm hợp lệ (JPG, PNG, WebP tối đa 5 MB)."` |
| `is_featured` | checkbox | Có | Boolean | `true` hoặc `false` | `false` | `"Giá trị nổi bật không hợp lệ."` |
| `is_active` | switch | Có | Boolean | `true` hoặc `false` | `true` | `"Trạng thái hiển thị không hợp lệ."` |

---

## 8. Yêu cầu phi chức năng (NFR)

| Nhóm | Yêu cầu cụ thể có số đo |
|---|---|
| **Hiệu năng** | - Lighthouse Mobile Performance ≥ 85.<br>- Largest Contentful Paint (LCP) ≤ 2,5 giây; Cumulative Layout Shift (CLS) ≤ 0,1.<br>- Ảnh sử dụng `next/image` với kích thước phù hợp, ưu tiên `priority` cho ảnh Hero và ảnh sản phẩm đầu trang. |
| **Responsive & Mobile-first** | - Không vỡ bố cục, không tràn ngang (`scrollWidth <= innerWidth`) ở các mốc: **360 px**, **390 px**, **768 px**, **1280 px**, **1440 px**.<br>- Mọi vùng chạm (nút, thẻ chọn mức xay, stepper) tối thiểu **44 × 44 px** trên thiết bị di động. |
| **Khả năng truy cập (A11y)** | - Tuân thủ WCAG 2.1 mức AA (tương phản chữ thường ≥ 4.5:1, chữ lớn/viền UI ≥ 3:1).<br>- Kiểm tra bằng `@axe-core/playwright`: **0 lỗi** mức `serious` và `critical` trên mọi màn hình.<br>- Hỗ trợ điều hướng bàn phím đầy đủ, `focus-visible` rõ nét, mọi ảnh có `alt` mô tả tiếng Việt. |
| **Bảo mật** | - Bật RLS 100% các bảng trên Supabase Postgres.<br>- `SUPABASE_SECRET_KEY` chỉ dùng ở server/script, tuyệt đối không gắn tiền tố `NEXT_PUBLIC_`.<br>- Mọi API mutating kiểm tra phiên bằng `supabase.auth.getUser()` và validate đầu vào bằng Zod ở máy chủ.<br>- Tính tiền và trừ kho thực hiện nguyên tử trong hàm RPC Postgres; khách không thể gửi giá giả hoặc nâng quyền `role`. |
| **SEO & Khả năng chia sẻ** | - Đầy đủ thẻ `<title>`, `meta description`, Open Graph (`og:title`, `og:description`, `og:image`), `robots.txt` (chặn `/admin`, `/tai-khoan`, `/thanh-toan`), `sitemap.xml` (gồm các trang công khai và toàn bộ trang sản phẩm đang bán). |

---

## 9. Ngoài phạm vi (Out of Scope cho v1.0)

1. Tích hợp cổng thanh toán trực tuyến tự động (VNPay, Momo, Stripe, PayOS webhook).
2. Tích hợp đơn vị vận chuyển bên thứ ba (GHN, GHTK, Ahamove API) và tính cước theo khoảng cách KM.
3. Gói đăng ký định kỳ (Coffee Subscription) tự động tạo đơn hằng tuần/tháng.
4. Hệ thống mã giảm giá (Voucher/Coupon), tích điểm thành viên, đánh giá/bình luận sản phẩm.
5. Đăng nhập OAuth (Google/Facebook) và xác thực SĐT qua SMS OTP.
6. Đa ngôn ngữ (tiếng Anh) hoặc đa chi nhánh kho hàng.
