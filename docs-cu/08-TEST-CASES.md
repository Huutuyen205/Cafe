# 08 — Kịch bản kiểm thử & Ma trận truy vết (Test Cases & RTM)

- **Phiên bản:** v1.0
- **Trạng thái:** Đã chốt
- **Vai trò phụ trách:** `[QA]`
- **Cập nhật lần cuối:** 2026-12-12

---

## 1. Quy ước kiểm thử

- **Môi trường thực thi:** Bản build production chạy tại máy local (`npm run build && npm run start` trên `http://localhost:3000`).
- **Kích thước màn hình bắt buộc:** Desktop `1440 × 900 px` và Mobile `390 × 844 px` (kiểm tra thêm `360 px` không tràn ngang).
- **Tài khoản test E2E:** Tạo động bằng `SUPABASE_SECRET_KEY` (email xác nhận dạng `e2e+<random>@example.com`), xóa sạch sau khi kiểm thử xong.
- **Cột kết quả:** Giữ trạng thái `Chưa chạy` trong giai đoạn tài liệu; cập nhật `Pass` / `Fail` trong giai đoạn thi công.

---

## 2. Danh sách Test Cases (`TC-01` .. `TC-40`)

### Nhóm A — Trang chủ, Giới thiệu & Bộ lọc sản phẩm (`US-01`, `US-02`, `US-03`, `US-04`)

| Mã TC | AC liên quan | Loại test | Mô tả kịch bản & bước thực hiện | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|---|
| **TC-01** | AC-01.1 | Chuẩn / Responsive | Mở `/` trên viewport `1440px` và `390px`. | Hiển thị Hero, CTA, tối đa 4 sản phẩm nổi bật đang bán, khối thông tin quán TP.HCM; `scrollWidth <= innerWidth`. | Chưa chạy |
| **TC-02** | AC-01.2 | Chuẩn | Bấm liên kết "Giới thiệu" đi tới `/gioi-thieu`. | Hiển thị câu chuyện xưởng rang, địa chỉ `18/4 Nguyễn Văn Tráng, Q.1, TP.HCM`, giờ mở cửa `07:00 – 21:00`, SĐT `0909 123 456`. | Chưa chạy |
| **TC-03** | AC-02.1 | Chuẩn | Mở `/san-pham` không truyền tham số lọc. | Hiển thị tối đa 12 sản phẩm đang bán (`is_active = true`, `deleted_at IS NULL`); sản phẩm `stock_quantity = 0` hiện nhãn "Hết hàng"; sản phẩm bị ẩn/xóa mềm không xuất hiện. | Chưa chạy |
| **TC-04** | AC-02.2 | Chuẩn | Tại `/san-pham`, chọn danh mục `single-origin-arabica`, mức rang `light`, sắp xếp `price_asc` và tìm từ khóa `"Cầu Đất"`. | URL cập nhật `?category=single-origin-arabica&roast=light&sort=price_asc&q=...`, danh sách trả về đúng sản phẩm khớp. | Chưa chạy |
| **TC-05** | AC-02.2 | Trống | Tìm từ khóa không tồn tại `"khongco123"` tại `/san-pham`. | Hiển thị trạng thái trống kèm nút "Xóa bộ lọc"; bấm nút sẽ khôi phục danh sách ban đầu. | Chưa chạy |
| **TC-06** | AC-03.1 | Chuẩn | Vào `/san-pham/arabica-cau-dat-washed`, chọn mức xay `pour_over`, số lượng `2`, bấm "Thêm vào giỏ hàng". | Badge giỏ hàng tăng `+2`, hiển thị Toast thành công, dữ liệu lưu đúng trong `localStorage`. | Chưa chạy |
| **TC-07** | AC-03.2 | Biên | Vào `/san-pham/cau-dat-honey-limited` (sản phẩm seed có `stock_quantity = 0`). | Hiển thị "Tạm hết hàng", nút "Thêm vào giỏ hàng" bị vô hiệu hóa (`disabled`). | Chưa chạy |
| **TC-08** | AC-03.3 | Lỗi | Truy cập `/san-pham/slug-khong-ton-tai` và `GET /api/products/slug-khong-ton-tai`. | UI hiển thị trang 404; API trả HTTP `404`. | Chưa chạy |
| **TC-09** | AC-04.1, AC-04.2 | Biên | Thêm gói `145.000 ₫` x `2` (`290.000 ₫`) vào `/gio-hang`, kiểm tra phí ship; sau đó tăng thành `3` (`435.000 ₫`). | Ở `290.000 ₫` (< 300.000 ₫): phí giao hàng = `25.000 ₫`, tổng `315.000 ₫`; khi tăng lên `435.000 ₫` (>= 300.000 ₫): phí giao hàng = `0 ₫`, tổng `435.000 ₫`. | Chưa chạy |
| **TC-10** | AC-04.2 | Biên | Tăng số lượng ở `/gio-hang` vượt giới hạn hoặc xóa toàn bộ món khỏi giỏ. | Không cho vượt `min(stock_quantity, 50)`; khi xóa hết món, hiển thị trạng thái giỏ hàng trống + nút "Khám phá cà phê". | Chưa chạy |

### Nhóm B — Xác thực, Hồ sơ & Đặt hàng COD (`US-05`, `US-06`, `US-07`, `US-08`)

| Mã TC | AC liên quan | Loại test | Mô tả kịch bản & bước thực hiện | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|---|
| **TC-11** | AC-05.1 | Chuẩn | Đăng ký tại `/dang-ky` với họ tên hợp lệ, email mới, SĐT `0909123456`, mật khẩu 8+ ký tự. | Tạo tài khoản `role = 'customer'`, tạo bản ghi `profiles`, API trả `201`. | Chưa chạy |
| **TC-12** | AC-05.1 | Lỗi | Gửi Form Đăng ký với SĐT sai (`0123456789`), mật khẩu ngắn (`123`), xác nhận mật khẩu lệch, hoặc email đã tồn tại. | Hiển thị đúng thông báo lỗi từng ô (`422`) và trả `409 DUPLICATE_EMAIL` khi trùng email. | Chưa chạy |
| **TC-13** | AC-05.2, AC-05.3 | Chuẩn | Khách có sẵn hàng trong giỏ vào `/thanh-toan` khi chưa đăng nhập → chuyển `/dang-nhap?next=/thanh-toan` → đăng nhập → sau đó đăng xuất. | Đăng nhập xong quay về `/thanh-toan` với giỏ hàng còn nguyên; đăng xuất xong truy cập lại `/tai-khoan` bị đẩy về `/dang-nhap`. | Chưa chạy |
| **TC-14** | AC-08.1 | Chuẩn | Vào `/tai-khoan`, cập nhật họ tên, SĐT `0918222333`, địa chỉ `45 Lê Lợi`, phường `Bến Nghé`, quận `Quận 1`. | Lưu thành công (`200`), hiện Toast; mở `/thanh-toan` thấy tự điền sẵn các trường này. | Chưa chạy |
| **TC-15** | AC-08.1 | Lỗi | Gửi `PATCH /api/profile` với SĐT sai định dạng `12345` hoặc địa chỉ 2 ký tự `"ab"`. | API trả `422 VALIDATION_ERROR`, không ghi DB. | Chưa chạy |
| **TC-16** | AC-06.1 | Chuẩn | Đặt hàng COD tại `/thanh-toan` với 1 sản phẩm (`stock_quantity = 20`, `qty = 2`). | Tạo đơn `MOC-YYYYMMDD-XXXX` (`201`), chuyển tới `/dat-hang-thanh-cong/[id]`, xóa giỏ `localStorage`, tồn kho sản phẩm giảm còn `18`. | Chưa chạy |
| **TC-17** | AC-06.3 | Chuẩn | Đặt hàng chọn `bank_transfer` tại `/thanh-toan`. | Trang `/dat-hang-thanh-cong/[id]` hiển thị khối thông tin chuyển khoản ngân hàng kèm số tiền `total_vnd` và nội dung là `order_number`. | Chưa chạy |
| **TC-18** | AC-06.2 | Biên / Lỗi | Đặt hàng với số lượng vượt quá tồn kho hiện tại (`qty > stock_quantity`) hoặc sản phẩm vừa bị ẩn. | Giao dịch hủy hoàn toàn, API trả `409 OUT_OF_STOCK`, không tạo đơn và không trừ kho. | Chưa chạy |
| **TC-19** | AC-07.1 | Chuẩn | Đăng nhập tài khoản đã đặt đơn, mở `/tai-khoan/don-hang` và bấm vào chi tiết đơn. | Hiển thị đúng danh sách đơn của tài khoản đó, mới nhất lên đầu. | Chưa chạy |
| **TC-20** | AC-07.2 | Chuẩn | Mở chi tiết đơn `pending` tại `/tai-khoan/don-hang/[id]`, bấm Hủy đơn, nhập lý do `"Đổi địa chỉ nhận hàng"`, xác nhận. | Trạng thái chuyển sang `cancelled`, lưu lý do, tồn kho sản phẩm được cộng hoàn trả chính xác về số lượng ban đầu. | Chưa chạy |
| **TC-21** | AC-07.3 | Lỗi | Thử hủy đơn đã ở trạng thái `confirmed` hoặc `delivered` bằng gọi `POST /api/orders/[id]/cancel`. | Nút Hủy không hiện trên UI; API trả `409 CONFLICT`, tồn kho không đổi. | Chưa chạy |

### Nhóm C — Quản trị Admin (`US-09`, `US-10`, `US-11`, `US-12`)

| Mã TC | AC liên quan | Loại test | Mô tả kịch bản & bước thực hiện | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|---|
| **TC-22** | AC-09.1 | Chuẩn | Đăng nhập bằng `admin`, mở `/admin`. | Hiển thị 4 thẻ KPI (đơn chờ xác nhận, đơn tháng, doanh thu tháng, sản phẩm tồn kho ≤ 5), 5 đơn gần nhất và bảng sản phẩm sắp hết hàng. | Chưa chạy |
| **TC-23** | AC-10.1, AC-10.2 | Chuẩn | Tại `/admin/san-pham/moi`, tải ảnh PNG hợp lệ (`< 5 MB`) qua `API-20`, nhập đủ Form 6 và bấm Tạo sản phẩm. | Ảnh lưu vào bucket `product-images` (`201`), sản phẩm xuất hiện ở `/admin/san-pham` và `/san-pham`. | Chưa chạy |
| **TC-24** | AC-10.2 | Biên / Lỗi | Tải lên tệp `.txt` hoặc tệp ảnh `> 5 MB` qua `API-20`; hoặc tạo sản phẩm trùng `sku`/`slug`. | `API-20` trả `422 VALIDATION_ERROR`; `API-16` trả `409` khi trùng `slug` hoặc `sku`. | Chưa chạy |
| **TC-25** | AC-11.1 | Chuẩn | Tại `/admin/san-pham/[id]`, sửa giá bán, tồn kho và tắt `is_active = false`. | Lưu thành công (`200`), sản phẩm vẫn thấy trong `/admin/san-pham` (nhãn Đang ẩn) và biến mất khỏi `/san-pham`. | Chưa chạy |
| **TC-26** | AC-11.2 | Chuẩn | Bấm Xóa mềm một sản phẩm (kể cả sản phẩm đã từng có trong `order_items`) tại `/admin/san-pham`. | `API-19` trả `200`, sản phẩm bị ẩn khỏi danh sách `/admin/san-pham` và `/san-pham`, chi tiết đơn hàng cũ vẫn hiển thị nguyên vẹn snapshot sản phẩm. | Chưa chạy |
| **TC-27** | AC-12.1 | Chuẩn | Tại `/admin/don-hang`, lọc theo trạng thái `pending` và tìm theo mã đơn `MOC-...`. | Hiển thị đúng các đơn khớp điều kiện, phân trang hoạt động chính xác. | Chưa chạy |
| **TC-28** | AC-12.2 | Chuẩn | Tại `/admin/don-hang/[id]`, chuyển trạng thái lần lượt `pending` → `confirmed` → `roasting` → `shipping` → `delivered`. | Mỗi bước trả `200`, cập nhật đúng `confirmed_at` và `delivered_at`. | Chưa chạy |
| **TC-29** | AC-12.2 | Chuẩn | Admin hủy một đơn đang ở trạng thái `roasting` kèm lý do `"Hết lô hạt mùa này"`. | Trạng thái chuyển `cancelled`, hoàn lại tồn kho nguyên tử. | Chưa chạy |
| **TC-30** | AC-12.2 | Lỗi | Gửi `PATCH /api/admin/orders/[id]/status` nhảy cóc từ `pending` sang `delivered` hoặc chuyển từ `delivered` sang trạng thái khác. | API trả `409 INVALID_STATUS_TRANSITION`, trạng thái không thay đổi. | Chưa chạy |

### Nhóm D — Bảo mật phân quyền, RLS, Responsive & Accessibility

| Mã TC | AC / NFR | Loại test | Mô tả kịch bản & bước thực hiện | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|---|
| **TC-31** | NFR Bảo mật | Phân quyền UI & API | Khách `guest` truy cập `/tai-khoan`, `/thanh-toan`, `/admin` và gọi `POST /api/orders`, `GET /api/admin/dashboard`. | Trang chuyển hướng về `/dang-nhap`; tất cả API bảo vệ trả HTTP `401 UNAUTHORIZED`. | Chưa chạy |
| **TC-32** | AC-09.2 | Phân quyền UI & API | Tài khoản `customer` truy cập `/admin`, `/admin/san-pham`, `/admin/don-hang` và gọi mọi endpoint `/api/admin/*`. | UI chặn bằng màn hình 403; tất cả API `/api/admin/*` trả đúng HTTP `403 FORBIDDEN`. | Chưa chạy |
| **TC-33** | NFR Bảo mật | Phân quyền chéo | User A (`customer`) truy cập `/tai-khoan/don-hang/[id-cua-B]`, `GET /api/orders/[id-cua-B]`, `POST /api/orders/[id-cua-B]/cancel`. | UI chặn `403`; API trả `403` hoặc `404`, tuyệt đối không lộ dữ liệu của User B. | Chưa chạy |
| **TC-34** | NFR Bảo mật / RLS | Supabase REST API trực tiếp | Dùng `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` + JWT của User A gọi thẳng Supabase REST: đọc `orders` của User B; đọc sản phẩm ẩn; `PATCH profiles` đặt `role='admin'`; `INSERT orders` với `total_vnd=0`. | Mọi truy vấn đọc trả 0 dòng của User B / sản phẩm ẩn; mọi thao tác nâng `role` hoặc `INSERT` trực tiếp `orders` bị trigger/RLS từ chối (`403`/`42501`/`P0001`). | Chưa chạy |
| **TC-35** | NFR Bảo mật / RLS | Supabase REST API (`anon`) | Dùng `anon` key chưa đăng nhập gọi thẳng Supabase REST `INSERT`/`UPDATE`/`DELETE` trên 5 bảng và `storage.objects`. | Tất cả bị RLS từ chối (`401`/`403`/`42501`). | Chưa chạy |
| **TC-36** | NFR Responsive | Giao diện | Kiểm tra toàn bộ 14 màn hình ở `390px` và `1440px`, chụp màn hình kiểm tra không tràn chữ, không vỡ lưới, vùng chạm mobile ≥ `44px`. | `scrollWidth <= innerWidth` trên 100% màn hình, bố cục khớp `04-UI-SPEC.md`. | Chưa chạy |
| **TC-37** | NFR A11y | Accessibility | Chạy `@axe-core/playwright` trên tất cả màn hình công khai, tài khoản và admin ở `1440px` và `390px`. | **0 lỗi** mức `serious` và `critical`. | Chưa chạy |
| **TC-38** | NFR SEO | SEO kỹ thuật | Kiểm tra `GET /sitemap.xml`, `GET /robots.txt`, thẻ meta title/description/Open Graph trên `/` và `/san-pham/[slug]`. | `robots.txt` chặn `/admin`, `/tai-khoan`, `/thanh-toan`; `sitemap.xml` chứa sản phẩm đang bán; có đủ thẻ OG. | Chưa chạy |
| **TC-39** | NFR Hiệu năng | Lighthouse Mobile | Chạy Lighthouse Mobile trên bản build production local tại `/`, `/san-pham`, `/san-pham/[slug]`. | Performance ≥ 85, Accessibility ≥ 90, Best Practices ≥ 90, SEO ≥ 90. | Chưa chạy |
| **TC-40** | AC-06.1 | Bảo toàn giá | Gửi `POST /api/orders` (hoặc kiểm tra payload client) khi giá DB là `195.000 ₫` (không có field giá từ client). | Máy chủ tự tính `unit_price_vnd = 195000`, không thể giả mạo đơn giá từ trình duyệt. | Chưa chạy |

---

## 3. Ma trận truy vết yêu cầu (RTM — Requirements Traceability Matrix)

| US | AC | Màn hình (`SCR`) | API (`API`) | Bảng DB | Test Cases (`TC`) |
|---|---|---|---|---|---|
| **US-01** | AC-01.1, AC-01.2 | SCR-01, SCR-02 | API-02 | `products`, `categories` | TC-01, TC-02, TC-36, TC-37, TC-38, TC-39 |
| **US-02** | AC-02.1, AC-02.2 | SCR-03 | API-01, API-02 | `categories`, `products` | TC-03, TC-04, TC-05, TC-34, TC-36, TC-37 |
| **US-03** | AC-03.1, AC-03.2, AC-03.3 | SCR-04 | API-03 | `products`, `categories` | TC-06, TC-07, TC-08, TC-38, TC-39 |
| **US-04** | AC-04.1, AC-04.2 | SCR-05 | API-04 | `products` | TC-09, TC-10, TC-36, TC-37 |
| **US-05** | AC-05.1, AC-05.2, AC-05.3 | SCR-06 | API-05, API-06, API-07 | `profiles` | TC-11, TC-12, TC-13, TC-31, TC-34, TC-35 |
| **US-06** | AC-06.1, AC-06.2, AC-06.3 | SCR-07, SCR-08 | API-04, API-08, API-10, API-12 | `profiles`, `products`, `orders`, `order_items` | TC-13, TC-16, TC-17, TC-18, TC-31, TC-34, TC-40 |
| **US-07** | AC-07.1, AC-07.2, AC-07.3 | SCR-10 | API-11, API-12, API-13 | `orders`, `order_items`, `products` | TC-19, TC-20, TC-21, TC-33, TC-34 |
| **US-08** | AC-08.1 | SCR-09 | API-08, API-09, API-07 | `profiles` | TC-14, TC-15, TC-31, TC-34 |
| **US-09** | AC-09.1, AC-09.2 | SCR-11 | API-14 | `orders`, `products`, `profiles` | TC-22, TC-32, TC-36, TC-37 |
| **US-10** | AC-10.1, AC-10.2 | SCR-12, SCR-13 | API-01, API-15, API-16, API-20 | `categories`, `products`, `profiles` | TC-23, TC-24, TC-32, TC-35 |
| **US-11** | AC-11.1, AC-11.2 | SCR-12, SCR-13 | API-17, API-18, API-19, API-20 | `categories`, `products`, `order_items`, `profiles` | TC-25, TC-26, TC-32 |
| **US-12** | AC-12.1, AC-12.2 | SCR-14 | API-21, API-22, API-23 | `orders`, `order_items`, `products`, `profiles` | TC-27, TC-28, TC-29, TC-30, TC-32 |
