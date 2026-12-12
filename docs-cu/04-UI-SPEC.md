# 04 — Đặc tả Giao diện Người dùng (UI Specification)

- **Phiên bản:** v1.0
- **Trạng thái:** Đã chốt
- **Vai trò phụ trách:** `[UX]`
- **Cập nhật lần cuối:** 2026-12-12

---

## 1. Moodboard bằng lời

**Xưởng Rang Mộc** mang cảm giác của một góc quán rang cà phê thủ công yên tĩnh giữa Sài Gòn buổi sáng: ấm áp, mộc mạc nhưng hiện đại và gọn gàng.
- **Không gian & Bề mặt:** Lấy cảm hứng từ màu giấy kraft kem sáng (`#FAF6F0`) và bọt sữa yến mạch (`#F2EAE0`), tạo khoảng thở rộng rãi để ảnh chụp hạt cà phê và túi kraft nổi bật tự nhiên.
- **Nhấn thị giác:** Màu nâu rang Espresso (`#4E2F1E`) dùng cho nút hành động chính, kết hợp màu đất nung ấm (`#9E4725`) cho điểm nhấn khuyến mãi freeship và trạng thái chọn mức xay.
- **Hình ảnh:** Ưu tiên ảnh chụp lớn tỉ lệ `4:3` (Hero, Giới thiệu) và `1:1` hoặc `4:5` (Thẻ sản phẩm), ánh sáng tự nhiên dịu, không dùng hiệu ứng đổ bóng gắt hay màu neon.
- **Ưu tiên Mobile (Mobile-first):** 70% khách hàng thao tác bằng một tay trên điện thoại — mọi nút CTA chính, thanh chọn mức xay, nút tăng/giảm số lượng đều cao tối thiểu `44px` với chữ tiếng Việt rõ dấu, dễ đọc.

---

## 2. Design Tokens

### 2.1. Bảng màu (Tất cả đạt chuẩn tương phản WCAG 2.1 AA)

| Token CSS | Mã màu Hex | Vai trò sử dụng | Tỷ lệ tương phản |
|---|---|---|---|
| `--bg-canvas` | `#FAF6F0` | Nền trang chính (Warm Cream) | — |
| `--bg-surface` | `#FFFFFF` | Nền thẻ sản phẩm, form, bảng | — |
| `--bg-subtle` | `#F2EAE0` | Nền khối phụ, thẻ thông số, thanh tiến trình freeship | — |
| `--border-default` | `#DDD2C4` | Viền thẻ, đường kẻ phân chia mảnh | — |
| `--border-input` | `#8C7A6B` | Viền ô nhập liệu, checkbox, radio (đạt ≥ 3:1 trên `#FFFFFF`) | `3.5:1` trên `#FFFFFF` |
| `--text-primary` | `#231914` | Tiêu đề, văn bản chính, giá bán | `15.4:1` trên `#FAF6F0` |
| `--text-secondary` | `#5C4A3E` | Mô tả ngắn, nhãn phụ, hương vị | `7.4:1` trên `#FAF6F0` |
| `--text-muted` | `#6B584B` | Chú thích thời gian, breadcrumb | `5.6:1` trên `#FAF6F0` |
| `--brand-primary` | `#4E2F1E` | Nút CTA chính, trạng thái active | `11.5:1` với chữ `#FAF6F0` |
| `--brand-primary-hover` | `#3B2215` | Hover nút chính | `14.1:1` với chữ `#FAF6F0` |
| `--brand-accent` | `#9E4725` | Điểm nhấn phụ, badge nổi bật, thanh tiến trình freeship | `5.9:1` với chữ `#FFFFFF` |
| `--status-success-fg` / `bg` | `#1E5B3A` / `#EAF6EE` | Trạng thái thành công, Đã giao | `7.1:1` |
| `--status-warning-fg` / `bg` | `#7A4B00` / `#FEF4E0` | Tồn kho thấp, Chờ xác nhận, Đang rang | `6.8:1` |
| `--status-danger-fg` / `bg` | `#9B1C1C` / `#FDECEC` | Lỗi form, Hết hàng, Đã hủy | `7.2:1` |
| `--status-info-fg` / `bg` | `#1E4E79` / `#EBF4FB` | Đã xác nhận, Đang giao hàng | `7.6:1` |

### 2.2. Kiểu chữ (Typography — Hỗ trợ đầy đủ dấu tiếng Việt)
- **Heading (`--font-heading`):** `Fraunces` (weights `500`, `600`, `700`), tải qua `next/font/google` với `subsets: ["vietnamese", "latin"]`.
- **Body & UI (`--font-sans`):** `Be Vietnam Pro` (weights `400`, `500`, `600`, `700`), tải qua `next/font/google` với `subsets: ["vietnamese", "latin"]`.

| Cấp chữ | Mobile (`< 768px`) | Desktop (`>= 768px`) | Line-height | Weight |
|---|---|---|---|---|
| `Display / Hero H1` | `32px` (`2rem`) | `48px` (`3rem`) | `1.15` | `600` (`Fraunces`) |
| `Page H1` | `26px` (`1.625rem`) | `36px` (`2.25rem`) | `1.2` | `600` (`Fraunces`) |
| `Section H2` | `22px` (`1.375rem`) | `28px` (`1.75rem`) | `1.25` | `600` (`Fraunces`) |
| `Card Title H3` | `18px` (`1.125rem`) | `18px` (`1.125rem`) | `1.35` | `600` (`Be Vietnam Pro`) |
| `Body Base` | `16px` (`1rem`) | `16px` (`1rem`) | `1.6` | `400` (`Be Vietnam Pro`) |
| `Body Small / Meta` | `14px` (`0.875rem`) | `14px` (`0.875rem`) | `1.5` | `400/500` (`Be Vietnam Pro`) |
| `Badge / Caption` | `12px` (`0.75rem`) | `12px` (`0.75rem`) | `1.35` | `600` (`Be Vietnam Pro`) |

### 2.3. Khoảng cách, Bo góc & Breakpoints
- **Hệ lưới khoảng cách:** Bội số `4px` (`4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80px`). Container tối đa `1200px` (`px-4` mobile, `px-6` tablet, `px-8` desktop).
- **Bo góc:** Nút & input `8px` (`rounded-lg`), thẻ sản phẩm & panel `12px` (`rounded-xl`), badge & chip lọc `9999px` (`rounded-full`).
- **Breakpoints kiểm thử bắt buộc:** `360px` (mobile nhỏ), `390px` (mobile chuẩn E2E), `768px` (tablet), `1280px` (laptop), `1440px` (desktop chuẩn E2E).

---

## 3. Danh mục Component dùng chung

| Component | Mô tả hành vi & quy chuẩn UI |
|---|---|
| `ShopHeader` | Thanh đầu trang dính (`sticky top-0`), cao `64px`, nền `#FAF6F0/95` blur nhẹ. Mobile: Logo giữa/trái, nút Menu Drawer bên trái, nút Tài khoản & Giỏ hàng (kèm badge số lượng) bên phải. Desktop: Logo + 3 link (`Trang chủ`, `Sản phẩm`, `Giới thiệu`) + Tài khoản/Đăng nhập + Giỏ hàng. |
| `ShopFooter` | Nền `#231914` chữ `#FAF6F0`, gồm 3 cột trên desktop (1 cột xếp dọc trên mobile): Thương hiệu & triết lý rang mộc, Địa chỉ quán TP.HCM & giờ mở cửa `07:00 – 21:00`, Liên kết nhanh. |
| `ProductCard` | Ảnh tỉ lệ `4:5` (`object-cover`, góc bo `12px`), badge mức rang/Hết hàng, Tên sản phẩm (tối đa 2 dòng), Ghi chú hương vị (1 dòng), Trọng lượng (`250g`), Giá VND đậm (`PriceDisplay`). Toàn thẻ bấm được tới `/san-pham/[slug]`. |
| `GrindSelector` | Nhóm nút chọn dạng chip lớn (`min-h-[44px]`) hiển thị 5 mức xay: Nguyên hạt, Pha Phin, Pha Espresso, Pha Pour Over, Ủ lạnh Cold Brew. |
| `QuantityStepper` | Cụm `-`, số lượng (`aria-label`), `+` kích thước mỗi nút tối thiểu `44x44px`, tự vô hiệu hóa `-` ở `1` và `+` ở `min(stock_quantity, 50)`. |
| `OrderStatusBadge` | Pill hiển thị tiếng Việt và màu semantic theo `order_status` (`pending`, `confirmed`, `roasting`, `shipping`, `delivered`, `cancelled`). |
| `EmptyState` / `ErrorState` | Khối căn giữa minh họa icon Lucide thanh mảnh, tiêu đề ngắn, mô tả rõ và nút hành động quay lại hoặc thử lại. |
| `AdminSidebar` | Thanh bên trái `240px` trên desktop (`Tổng quan`, `Sản phẩm`, `Đơn hàng`, `Về cửa hàng`, `Đăng xuất`). Trên mobile `< 768px` chuyển thành thanh điều hướng cuộn ngang hoặc Drawer nút Menu trên top bar Admin. |

---

## 4. Đặc tả chi tiết 14 Màn hình (`SCR-01` .. `SCR-14`)

> **Quy ước chung cho 5 trạng thái trên mọi màn hình:** Mỗi màn hình dưới đây đặc tả đầy đủ 5 trạng thái: **Mặc định**, **Trống**, **Đang tải**, **Lỗi**, **Không có quyền**.

### SCR-01 — Trang chủ (`/`)
- **US liên quan:** `US-01`
- **API sử dụng:** `API-02` (`?featured=true&limit=4`) hoặc truy vấn Server Component tương đương.
- **Hành vi Mobile (360–390px) & Desktop (1280–1440px):**
  - *Mobile:* Hero xếp dọc (ảnh lớn tỉ lệ `4:3` ở trên, tiêu đề `Fraunces` + 1 nút CTA "Khám phá cà phê" rộng 100% ở dưới), lưới sản phẩm nổi bật `1` cột (hoặc `2` cột gọn từ 360px nếu vừa, ưu tiên `1` cột lớn ở 360px và `2` cột từ `640px`), 3 thẻ quy trình rang mộc xếp dọc, khối thông tin quán TP.HCM.
  - *Desktop:* Hero 2 cột cân xứng (50% chữ bên trái, 50% ảnh lớn bên phải), lưới 4 cột cho sản phẩm nổi bật, 3 cột quy trình, 2 cột thông tin quán & lời mời ghé thưởng thức.
- **5 Trạng thái:**
  1. *Mặc định:* Hiển thị Hero, 4 sản phẩm nổi bật, câu chuyện rang mộc và thông tin quán tại TP.HCM.
  2. *Trống:* Nếu chưa có sản phẩm nổi bật nào (`data = []`), khối sản phẩm hiển thị `EmptyState` "Sản phẩm mới đang được rang mẻ tiếp theo" + nút "Xem tất cả sản phẩm".
  3. *Đang tải:* Hiển thị Skeleton cho 4 thẻ sản phẩm (trong `loading.tsx` / Suspense).
  4. *Lỗi:* Hiển thị thông báo lỗi tải mục sản phẩm nổi bật kèm nút "Thử tải lại" mà không làm sập phần Hero và thông tin quán.
  5. *Không có quyền:* Màn hình công khai; không chặn xem. Nếu người dùng bấm các liên kết vào khu vực cần đăng nhập sẽ chuyển sang luồng kiểm tra quyền tại trang đích.

### SCR-02 — Giới thiệu xưởng rang & quán (`/gioi-thieu`)
- **US liên quan:** `US-01`
- **API sử dụng:** Trang nội dung tĩnh / Server Component (không bắt buộc gọi API động; liên kết trực tiếp tới `/san-pham`).
- **Hành vi Mobile & Desktop:**
  - *Mobile:* Ảnh xưởng rang khổ rộng, các đoạn câu chuyện căn đọc `65ch`, 3 thẻ giá trị cốt lõi xếp dọc, thẻ địa chỉ & giờ mở cửa TP.HCM kèm nút "Xem thực đơn hạt rang".
  - *Desktop:* Bố cục bài viết biên tập rộng tối đa `960px`, khối ảnh xen kẽ câu chuyện 2 cột, thẻ địa chỉ + giờ mở cửa rõ ràng.
- **5 Trạng thái:**
  1. *Mặc định:* Hiển thị trọn vẹn câu chuyện thương hiệu Xưởng Rang Mộc, nguồn hạt Việt Nam, địa chỉ Q.1 TP.HCM, hotline và giờ mở cửa.
  2. *Trống:* Nếu thiếu dữ liệu nội dung phụ, vẫn hiển thị thông tin cốt lõi của quán (fallback nội dung chuẩn đã cấu hình).
  3. *Đang tải:* `loading.tsx` hiển thị khung skeleton tiêu đề và khối ảnh chữ.
  4. *Lỗi:* `error.tsx` hiển thị `ErrorState` kèm nút "Tải lại trang".
  5. *Không có quyền:* Màn hình công khai cho mọi vai trò (`guest`, `customer`, `admin`).

### SCR-03 — Danh sách sản phẩm & bộ lọc (`/san-pham`)
- **US liên quan:** `US-02`
- **API sử dụng:** `API-01` (`GET /api/categories`), `API-02` (`GET /api/products`)
- **Hành vi Mobile & Desktop:**
  - *Mobile:* Ô tìm kiếm đặt trên cùng, hàng chip danh mục cuộn ngang (`overflow-x-auto`), nút mở bộ lọc mức rang + dropdown sắp xếp nằm trên cùng 1 hàng, lưới sản phẩm `2` cột (`gap-3` ở 390px, `1` cột nếu `< 360px` hoặc `2` cột gọn).
  - *Desktop:* Cột bộ lọc bên trái (`260px` gồm Danh mục, Mức rang), vùng bên phải gồm thanh tìm kiếm + sắp xếp + lưới `3` cột sản phẩm và thanh phân trang ở cuối.
- **5 Trạng thái:**
  1. *Mặc định:* Hiển thị thanh lọc và tối đa 12 sản phẩm/trang đồng bộ URL query params.
  2. *Trống:* Khi lọc/tìm không ra kết quả, hiển thị `EmptyState` "Không tìm thấy loại cà phê phù hợp" + nút "Xóa toàn bộ bộ lọc".
  3. *Đang tải:* Lưới 6–12 Skeleton card đồng bộ kích thước `ProductCard` để chống nhảy bố cục (`CLS = 0`).
  4. *Lỗi:* Khi `API-01`/`API-02` lỗi, hiển thị `ErrorState` kèm nút "Thử lại".
  5. *Không có quyền:* Màn hình công khai; tự động ẩn các sản phẩm có `is_active = false` hoặc `deleted_at IS NOT NULL` ở tầng dữ liệu/API.

### SCR-04 — Chi tiết sản phẩm (`/san-pham/[slug]`)
- **US liên quan:** `US-03`
- **API sử dụng:** `API-03` (`GET /api/products/[slug]`)
- **Hành vi Mobile & Desktop:**
  - *Mobile:* Ảnh sản phẩm tỉ lệ `1:1` toàn chiều rộng, khối tên + giá + mức rang + xuất xứ + hương vị, cụm `GrindSelector` dạng chip 2 cột, `QuantityStepper`, nút "Thêm vào giỏ hàng" lớn cao `48px` dễ bấm, bên dưới là Accordion/khối Mô tả chi tiết và Gợi ý pha chế.
  - *Desktop:* Bố cục 2 cột (50% ảnh lớn bên trái dính nhẹ khi cuộn, 50% thông tin + chọn mức xay + số lượng + nút Thêm giỏ bên phải); phần mô tả và hướng dẫn pha chế phía dưới.
- **5 Trạng thái:**
  1. *Mặc định:* Hiển thị đầy đủ thông số sản phẩm, chọn mặc định `whole_bean` và số lượng `1`, nút Thêm giỏ sẵn sàng (hoặc vô hiệu hóa kèm nhãn "Tạm hết hàng" nếu `stock_quantity = 0`).
  2. *Trống:* Nếu `slug` không tồn tại hoặc sản phẩm bị ẩn/xóa mềm, hiển thị trang 404 thân thiện "Không tìm thấy sản phẩm này" + nút quay về `/san-pham`.
  3. *Đang tải:* Skeleton ảnh vuông bên trái và các dòng thông số bên phải.
  4. *Lỗi:* Hiển thị `ErrorState` khi gặp lỗi kết nối máy chủ kèm nút thử lại.
  5. *Không có quyền:* Công khai cho sản phẩm đang bán; sản phẩm đang tạm ẩn (`is_active = false`) không cho phép khách/customer xem (trả 404).

### SCR-05 — Giỏ hàng (`/gio-hang`)
- **US liên quan:** `US-04`
- **API sử dụng:** `API-04` (`POST /api/cart/validate`)
- **Hành vi Mobile & Desktop:**
  - *Mobile:* Danh sách từng món xếp dạng thẻ dọc (ảnh nhỏ `72x72`, tên + mức xay, đơn giá, `QuantityStepper`, nút Xóa), bên dưới là thanh tiến trình freeship và thẻ Tóm tắt đơn hàng + nút "Tiến hành đặt hàng".
  - *Desktop:* Bố cục 2 cột: 2/3 bên trái là bảng/thẻ các món trong giỏ, 1/3 bên phải là thẻ Tóm tắt đơn hàng dính (`sticky`) gồm Tạm tính, Phí giao hàng dự kiến, Tổng cộng và CTA.
- **5 Trạng thái:**
  1. *Mặc định:* Hiển thị toàn bộ món từ `localStorage` đã đối chiếu giá & tồn kho với `API-04`, kèm cảnh báo trực tiếp trên dòng nếu tồn kho giảm hơn số lượng khách chọn.
  2. *Trống:* Hiển thị `EmptyState` "Giỏ hàng của bạn đang trống" + nút "Khám phá cà phê rang xay".
  3. *Đang tải:* Skeleton danh sách giỏ hàng khi đang đồng bộ `API-04`.
  4. *Lỗi:* Nếu `API-04` lỗi mạng, hiển thị banner cảnh báo "Không thể kiểm tra tồn kho mới nhất" + nút "Thử lại", tạm vô hiệu hóa nút Thanh toán.
  5. *Không có quyền:* Màn hình công khai; khi bấm "Tiến hành đặt hàng" nếu chưa đăng nhập, chuyển hướng mượt sang `/dang-nhap?next=/thanh-toan`.

### SCR-06 — Đăng nhập & Đăng ký (`/dang-nhap`, `/dang-ky`)
- **US liên quan:** `US-05`
- **API sử dụng:** `API-06` (`POST /api/auth/login`), `API-05` (`POST /api/auth/register`)
- **Hành vi Mobile & Desktop:**
  - *Mobile:* Thẻ form căn giữa toàn chiều rộng `px-4`, ô nhập cao `44px`, nút submit rộng `100%`, link chuyển đổi giữa Đăng nhập ↔ Đăng ký rõ ràng.
  - *Desktop:* Thẻ form tối đa `440px` căn giữa trang trên nền `#FAF6F0`, có nút quay về Trang chủ.
- **5 Trạng thái:**
  1. *Mặc định:* Hiển thị form trống (Form 1 hoặc Form 2 trong `02-SPEC.md`) với nhãn rõ ràng và thông báo lỗi inline bên dưới từng ô.
  2. *Trống:* Trạng thái ban đầu trước khi người dùng nhập; nhấn Submit khi bỏ trống sẽ báo lỗi validation ngay từng trường bắt buộc.
  3. *Đang tải:* Nút submit hiển thị spinner + chữ "Đang xử lý..." và khóa các ô nhập để tránh gửi trùng.
  4. *Lỗi:* Hiển thị Alert màu đỏ phía trên form khi sai mật khẩu (`401`) hoặc email đã tồn tại (`409`).
  5. *Không có quyền:* Nếu người dùng **đã đăng nhập** mà truy cập `/dang-nhap` hoặc `/dang-ky`, tự động chuyển hướng sang `/tai-khoan` (hoặc `/admin` nếu là admin).

### SCR-07 — Đặt hàng & Thanh toán COD (`/thanh-toan`)
- **US liên quan:** `US-06`
- **API sử dụng:** `API-08` (`GET /api/profile`), `API-04` (`POST /api/cart/validate`), `API-10` (`POST /api/orders`)
- **Hành vi Mobile & Desktop:**
  - *Mobile:* Khối tóm tắt đơn thu gọn (có thể mở rộng xem chi tiết món) nằm trên hoặc dưới form, Form 4 xếp 1 cột, 2 thẻ chọn Phương thức thanh toán lớn dễ chạm (`COD` mặc định và `Chuyển khoản ngân hàng`), nút "Đặt hàng ngay" cố định rõ nét cuối form.
  - *Desktop:* 2 cột: bên trái (60%) là Form 4 thông tin giao hàng TP.HCM & phương thức thanh toán; bên phải (40%) là thẻ Tóm tắt đơn hàng, tạm tính, phí giao hàng và tổng thanh toán.
- **5 Trạng thái:**
  1. *Mặc định:* Tự điền sẵn họ tên, SĐT, địa chỉ mặc định từ `API-08`; kiểm tra giỏ hàng bằng `API-04`; sẵn sàng gửi `API-10`.
  2. *Trống:* Nếu giỏ hàng trống khi vào `/thanh-toan`, hiển thị `EmptyState` "Giỏ hàng trống, chưa thể thanh toán" + nút quay về `/san-pham`.
  3. *Đang tải:* Skeleton khi tải hồ sơ & kiểm tra tồn kho; khóa nút "Đặt hàng" với trạng thái loading khi đang tạo đơn.
  4. *Lỗi:* Hiển thị lỗi validation từng ô hoặc lỗi `409 OUT_OF_STOCK` (nêu rõ sản phẩm vừa hết hàng kèm link quay về `/gio-hang`).
  5. *Không có quyền:* Bắt buộc đăng nhập; nếu khách `guest` truy cập `/thanh-toan`, `proxy.ts` hoặc Server Component chuyển hướng sang `/dang-nhap?next=/thanh-toan`.

### SCR-08 — Xác nhận đặt hàng thành công (`/dat-hang-thanh-cong/[id]`)
- **US liên quan:** `US-06`
- **API sử dụng:** `API-12` (`GET /api/orders/[id]`)
- **Hành vi Mobile & Desktop:**
  - *Mobile & Desktop:* Thẻ xác nhận tối đa `720px` căn giữa gồm icon check thành công, mã đơn hàng `MOC-YYYYMMDD-XXXX`, tóm tắt địa chỉ nhận, danh sách sản phẩm đã đặt, tổng tiền; nếu `payment_method = 'bank_transfer'` hiển thị thêm hộp thông tin tài khoản ngân hàng của quán + nút sao chép mã đơn; 2 nút hành động "Xem chi tiết đơn hàng" và "Tiếp tục mua sắm".
- **5 Trạng thái:**
  1. *Mặc định:* Hiển thị đầy đủ biên nhận đơn hàng vừa đặt.
  2. *Trống:* Không tìm thấy đơn (`404`) → hiển thị `EmptyState` "Không tìm thấy thông tin đơn hàng".
  3. *Đang tải:* Skeleton khung xác nhận đơn hàng.
  4. *Lỗi:* Hiển thị `ErrorState` khi gặp lỗi tải dữ liệu đơn.
  5. *Không có quyền:* Nếu chưa đăng nhập chuyển về `/dang-nhap`; nếu đăng nhập bằng tài khoản khác không sở hữu đơn (và không phải `admin`), hiển thị màn hình 403 "Bạn không có quyền xem đơn hàng này".

### SCR-09 — Hồ sơ cá nhân (`/tai-khoan`)
- **US liên quan:** `US-08`
- **API sử dụng:** `API-08` (`GET /api/profile`), `API-09` (`PATCH /api/profile`), `API-07` (`POST /api/auth/logout`)
- **Hành vi Mobile & Desktop:**
  - *Mobile:* Thanh tab tài khoản (Hồ sơ | Đơn hàng của tôi) nằm ngang ở trên, Form 3 xếp 1 cột, nút "Lưu thay đổi" và nút "Đăng xuất" tách biệt rõ.
  - *Desktop:* Khung tài khoản 2 cột (cột menu tài khoản 240px bên trái, Form 3 bên phải).
- **5 Trạng thái:**
  1. *Mặc định:* Hiển thị email (chỉ đọc) và các trường họ tên, SĐT, địa chỉ mặc định có thể chỉnh sửa.
  2. *Trống:* Địa chỉ mặc định để trống ở tài khoản mới, hiển thị placeholder gợi ý địa chỉ TP.HCM.
  3. *Đang tải:* Skeleton form khi tải hồ sơ; nút Lưu hiển thị loading khi đang gửi `PATCH`.
  4. *Lỗi:* Báo lỗi inline theo từng trường khi sai SĐT/độ dài hoặc Alert khi lỗi máy chủ.
  5. *Không có quyền:* Bắt buộc đăng nhập; `guest` bị chuyển hướng tới `/dang-nhap?next=/tai-khoan`.

### SCR-10 — Lịch sử đơn hàng & Chi tiết đơn hàng (`/tai-khoan/don-hang`, `/tai-khoan/don-hang/[id]`)
- **US liên quan:** `US-07`
- **API sử dụng:** `API-11` (`GET /api/orders`), `API-12` (`GET /api/orders/[id]`), `API-13` (`POST /api/orders/[id]/cancel`)
- **Hành vi Mobile & Desktop:**
  - *Mobile:* Danh sách đơn hiển thị dạng thẻ dọc (Mã đơn, ngày đặt, badge trạng thái, số món, tổng tiền, nút "Xem chi tiết"). Trang chi tiết xếp dọc tiến trình trạng thái, địa chỉ, danh sách món, nút "Hủy đơn hàng" (chỉ hiện khi `status === 'pending'`) mở Modal nhập Form 5 `cancel_reason`.
  - *Desktop:* Danh sách dạng bảng gọn gàng; trang chi tiết chia 2 cột (danh sách món + tiến trình bên trái, thông tin nhận hàng + tổng tiền + thao tác hủy bên phải).
- **5 Trạng thái:**
  1. *Mặc định:* Danh sách đơn sắp xếp mới nhất trước hoặc chi tiết đầy đủ của đơn được chọn.
  2. *Trống:* Khi khách chưa từng đặt đơn, hiển thị `EmptyState` "Bạn chưa có đơn hàng nào" + nút "Đặt gói cà phê đầu tiên".
  3. *Đang tải:* Skeleton 5 thẻ/dòng đơn hàng.
  4. *Lỗi:* `ErrorState` kèm nút thử lại khi tải hoặc thông báo lỗi cụ thể nếu hủy đơn thất bại (`409`/`422`).
  5. *Không có quyền:* `guest` bị chuyển về `/dang-nhap`; `customer` truy cập `[id]` của người khác nhận màn hình `403` "Bạn không có quyền truy cập đơn hàng này".

### SCR-11 — [Admin] Bảng điều khiển tổng quan (`/admin`)
- **US liên quan:** `US-09`
- **API sử dụng:** `API-14` (`GET /api/admin/dashboard`)
- **Hành vi Mobile & Desktop:**
  - *Mobile:* 4 thẻ KPI xếp lưới 2×2 (hoặc 1 cột ở 360px), bên dưới là danh sách 5 đơn mới nhất và cảnh báo sản phẩm sắp hết hàng.
  - *Desktop:* `AdminSidebar` bên trái; 4 thẻ KPI trên 1 hàng ngang; phía dưới chia 2 cột gồm Bảng 5 đơn hàng mới nhất và Bảng sản phẩm sắp hết hàng (`stock_quantity <= 5`).
- **5 Trạng thái:**
  1. *Mặc định:* Hiển thị đủ 4 chỉ số, 5 đơn gần nhất và danh sách tồn kho thấp.
  2. *Trống:* Khi chưa có đơn hoặc không có sản phẩm sắp hết hàng, hiển thị thông báo tích cực/trống rõ ràng trong từng khối.
  3. *Đang tải:* Skeleton 4 thẻ KPI và 2 bảng phụ.
  4. *Lỗi:* `ErrorState` kèm nút tải lại.
  5. *Không có quyền:* `guest` chuyển về `/dang-nhap?next=/admin`; tài khoản `customer` hiển thị màn hình 403 "Khu vực chỉ dành cho quản trị viên" + nút quay về Trang chủ.

### SCR-12 — [Admin] Quản lý danh sách sản phẩm (`/admin/san-pham`)
- **US liên quan:** `US-10`, `US-11`
- **API sử dụng:** `API-15` (`GET /api/admin/products`), `API-01` (`GET /api/categories`), `API-18` (`PATCH /api/admin/products/[id]`), `API-19` (`DELETE /api/admin/products/[id]`)
- **Hành vi Mobile & Desktop:**
  - *Mobile:* Thanh công cụ gồm nút "+ Thêm sản phẩm", ô tìm kiếm, lọc trạng thái; danh sách sản phẩm hiển thị dạng thẻ ngang gọn (ảnh, tên, SKU, giá, tồn kho, switch bật/tắt hiển thị, nút Sửa & Xóa mềm).
  - *Desktop:* Bảng quản trị đầy đủ cột (Ảnh, Tên & SKU, Danh mục, Giá VND, Tồn kho, Hiển thị, Thao tác Sửa / Xóa mềm có hộp thoại xác nhận).
- **5 Trạng thái:**
  1. *Mặc định:* Hiển thị toàn bộ sản phẩm chưa xóa mềm (`deleted_at IS NULL`), phân trang 20/trang.
  2. *Trống:* Không có sản phẩm khớp bộ lọc/từ khóa → `EmptyState` + nút "Xóa bộ lọc" hoặc "+ Thêm sản phẩm".
  3. *Đang tải:* Skeleton bảng/thẻ sản phẩm.
  4. *Lỗi:* `ErrorState` khi tải hoặc Toast báo lỗi nếu bật/tắt hoặc xóa mềm thất bại.
  5. *Không có quyền:* `guest` chuyển `/dang-nhap`; `customer` bị chặn với màn hình `403`.

### SCR-13 — [Admin] Tạo mới & Chỉnh sửa sản phẩm (`/admin/san-pham/moi`, `/admin/san-pham/[id]`)
- **US liên quan:** `US-10`, `US-11`
- **API sử dụng:** `API-01` (`GET /api/categories`), `API-20` (`POST /api/admin/uploads/product-image`), `API-16` (`POST /api/admin/products`), `API-17` (`GET /api/admin/products/[id]`), `API-18` (`PATCH /api/admin/products/[id]`), `API-19` (`DELETE /api/admin/products/[id]`)
- **Hành vi Mobile & Desktop:**
  - *Mobile:* Form 6 xếp 1 cột, khung tải ảnh xem trước hiển thị ngay trên đầu, nút "Lưu sản phẩm" rộng 100%.
  - *Desktop:* Form 6 chia 2 cột (cột chính thông tin mô tả bên trái; cột phụ Giá, Tồn kho, Danh mục, Ảnh tải lên, Nổi bật/Hiển thị bên phải).
- **5 Trạng thái:**
  1. *Mặc định:* Form sẵn sàng nhập mới hoặc điền sẵn dữ liệu sản phẩm đang sửa; tự tạo gợi ý `slug` khi gõ tên ở chế độ tạo mới.
  2. *Trống:* Tại `/admin/san-pham/[id]`, nếu `id` không tồn tại hoặc đã xóa mềm, hiển thị màn hình 404 "Không tìm thấy sản phẩm" + nút quay về `/admin/san-pham`.
  3. *Đang tải:* Skeleton form khi tải sản phẩm sửa; hiển thị tiến trình khi upload ảnh (`API-20`) và spinner khi lưu.
  4. *Lỗi:* Báo lỗi inline theo Form 6, lỗi định dạng/dung lượng ảnh (> 5 MB), hoặc lỗi `409` trùng `slug`/`sku`.
  5. *Không có quyền:* `guest` chuyển `/dang-nhap`; `customer` bị chặn với màn hình `403`.

### SCR-14 — [Admin] Quản lý đơn hàng & Chi tiết đơn (`/admin/don-hang`, `/admin/don-hang/[id]`)
- **US liên quan:** `US-12`
- **API sử dụng:** `API-21` (`GET /api/admin/orders`), `API-22` (`GET /api/admin/orders/[id]`), `API-23` (`PATCH /api/admin/orders/[id]/status`)
- **Hành vi Mobile & Desktop:**
  - *Mobile:* Bộ lọc trạng thái cuộn ngang + ô tìm mã đơn/SĐT; danh sách đơn dạng thẻ dọc; trang chi tiết hiển thị thông tin khách, danh sách món (kèm mức xay cần xay), nút chuyển sang bước tiếp theo (`Xác nhận đơn`, `Bắt đầu rang/xay`, `Giao hàng`, `Hoàn tất giao`) và nút `Hủy đơn` (mở modal nhập Form 5 `cancel_reason`).
  - *Desktop:* Bảng quản lý đơn hàng đầy đủ cột; trang chi tiết 2 cột (danh sách món & ghi chú khách bên trái; thông tin giao hàng & bảng điều khiển chuyển trạng thái bên phải).
- **5 Trạng thái:**
  1. *Mặc định:* Danh sách đơn hàng 20/trang mới nhất trước hoặc chi tiết đơn hàng với chỉ các nút chuyển trạng thái hợp lệ theo `BR-06`.
  2. *Trống:* Không có đơn khớp bộ lọc → `EmptyState` "Không có đơn hàng nào phù hợp".
  3. *Đang tải:* Skeleton bảng đơn hàng hoặc chi tiết đơn; khóa nút khi đang gửi `API-23`.
  4. *Lỗi:* `ErrorState` khi tải hoặc Toast thông báo lỗi nếu chuyển trạng thái không hợp lệ (`409`) / thiếu lý do hủy (`422`).
  5. *Không có quyền:* `guest` chuyển `/dang-nhap`; `customer` bị chặn với màn hình `403`.
