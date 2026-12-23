# Phiếu bàn giao T-074: Ảnh sản phẩm trên `/admin/menu`, `/menu` và `/pos`

Task: T-074 | Từ: Antigravity (UX/UI & Frontend) | Đến: Codex (Trưởng nhóm / Reviewer)
Ngày: 2026-12-23
Phục vụ: `E05-REQ-04` (quản lý ảnh trên món đã lưu; hiển thị ảnh sản phẩm và hình mặc định trên `/admin/menu`, `/menu` và `/pos`).

## Đã làm

1. **Component ảnh dùng chung (`src/components/catalog/product-image.tsx`):**
   - Triển khai `ProductImage` dùng chung cho `/admin/menu`, `/menu` và `/pos`.
   - Ảnh thật dùng `loading="lazy"`, `decoding="async"`, `object-fit: cover` (`object-cover`).
   - Khung chứa có kích thước / tỷ lệ cố định (`w-12 h-12`, `w-16 h-16`, `w-[88px] h-[88px] sm:w-28 sm:h-28`, `aspect-[16/10]`, `aspect-[4/3]`) giúp tránh nhảy layout (CLS).
   - Khi chưa có ảnh hoặc tải ảnh lỗi (`onError` hoặc `complete && naturalWidth === 0`), tự động hiển thị hình mặc định SVG nguyên bản theo bảng màu ấm của quán (ly cà phê, hơi thơm, hạt cà phê trong `viewBox="0 0 160 120"`, `preserveAspectRatio="xMidYMid slice"` không méo ở mọi tỷ lệ khung).
   - Trạng thái lỗi gắn theo URL hiện tại nên khi đổi sang URL mới sẽ tự thử tải lại.
   - Hỗ trợ `muted` cho món hết hàng / ngừng bán mà không làm mất chữ trạng thái.

2. **Tiện ích kiểm tra ảnh và xử lý lỗi (`src/components/catalog/catalog-utils.ts`):**
   - Thêm hằng số và hàm kiểm tra đầu vào: định dạng `image/jpeg`, `image/png`, `image/webp`; dung lượng tối đa `4 MiB` (`4.194.304` byte); độ phân giải tối đa `20.000.000` điểm ảnh (`20 MP`); chuẩn hóa header `X-Current-Image` (`item.imageUrl` hoặc chuỗi `'none'`).
   - Bổ sung ánh xạ lỗi trong `mapCatalogError` cho `409 IMAGE_CHANGED`, `400 INVALID_IMAGE`, `413 IMAGE_TOO_LARGE`, `503 IMAGE_STORAGE_UNAVAILABLE`, giữ xử lý `401`, `403`, `404` và ưu tiên `error.message` từ máy chủ.

3. **Hộp thoại quản lý ảnh riêng cho từng món đã lưu (`src/components/catalog/item-image-modal.tsx`):**
   - Gửi `PUT /api/v1/catalog/items/{id}/image` với thân raw `File` và đúng `Content-Type` (`image/jpeg`, `image/png`, `image/webp`); gửi `DELETE` cùng tuyến khi gỡ ảnh. Cả hai đều gửi header `X-Current-Image` bằng `item.imageUrl` hoặc `'none'`.
   - Không chạm vào `ItemModal`, không gửi `imageUrl` trong payload lưu món, không thay đổi logic giá hay luồng thanh toán.
   - Có xem trước ảnh mới (kèm tên tệp, dung lượng, độ phân giải `W × H px`), so sánh ảnh hiện tại với ảnh mới khi thay ảnh, yêu cầu xác nhận trước khi tải lên / thay ảnh / gỡ ảnh.
   - Xử lý `200 { imageUrl, cleanupPending }`: nếu `cleanupPending === true`, hiển thị thông báo rõ rằng ảnh cũ chưa xóa khỏi kho ảnh và cần kiểm tra kho ảnh (vì backend không tự dọn lại).
   - Xử lý `409 IMAGE_CHANGED` bằng cảnh báo yêu cầu tải lại, khóa nút gửi cũ và cung cấp nút `"Tải lại bản mới nhất"`; xử lý `401` (đẩy về `/login`), `403`, `503`, `400`, `413`, `404`.
   - Giới hạn thời gian chờ `PUT` và `DELETE` là `40 giây` (`AbortController`): khi hết thời gian chờ hoặc mất phản hồi mạng, mở khóa nút đóng hộp thoại, không tự gửi lại và hướng dẫn tải lại thực đơn để kiểm tra trạng thái ảnh.

4. **Cập nhật 3 màn hình giao diện:**
   - **`/admin/menu` (`src/app/admin/menu/page.tsx`):** thêm ảnh thu nhỏ `ProductImage` trên cả bảng desktop (`48×48`) và thẻ di động (`64×64`), thêm nút `"Ảnh"` riêng (`min-h-[44px]`, `aria-label="Quản lý ảnh món ..."`) cho từng món đã lưu để mở `ItemImageModal`.
   - **`/menu` (`src/components/menu/public-menu-utils.ts`, `src/components/menu/public-menu-view.tsx`):** cập nhật `parsePublicMenuPayload` giữ trường tùy chọn `imageUrl?: string` (chỉ nhận URL `http://`, `https://` hoặc `/`, giữ tương thích ngược khi không có `imageUrl`); bố cục thẻ món gọn, đẹp, responsive với `ProductImage` vuông (`88×88` di động, `112×112` desktop) và skeleton khớp kích thước.
   - **`/pos` (`src/components/pos/pos-menu-panel.tsx`, `src/components/pos/item-config-modal.tsx`):** hiển thị dải ảnh `ProductImage` tỷ lệ `16:10` gọn trên mỗi thẻ món kèm huy hiệu `"Hết hàng"` tương phản cao khi hết món, cập nhật skeleton khớp khung, và thêm ảnh thu nhỏ `48×48` ở tiêu đề `ItemConfigModal` (không đổi logic chọn cỡ, topping, giá tạm tính hay thanh toán).

## File đã sửa

### Tạo mới
- `src/components/catalog/product-image.tsx`
- `src/components/catalog/item-image-modal.tsx`
- `docs/ban-giao/T-074-ket-qua.md`

### Chỉnh sửa
- `src/components/catalog/catalog-utils.ts`
- `src/app/admin/menu/page.tsx`
- `src/components/menu/public-menu-utils.ts`
- `src/components/menu/public-menu-view.tsx`
- `src/components/pos/pos-menu-panel.tsx`
- `src/components/pos/item-config-modal.tsx`

*(Không sửa backend, không sửa test, không sửa `package.json`, không sửa sổ nhóm `TASKS.md`/`BUGS.md`/`DECISIONS.md`, không commit, không đọc `.env` hay tệp ngoài workspace.)*

## Lệnh đã chạy và kết quả

| Lệnh | Mã thoát | Kết quả tóm tắt |
|---|---:|---|
| `npm run lint` | `0` | `0` cảnh báo, `0` lỗi trên `213` file (chạy lại sau khi sửa `item-image-modal.tsx`) |
| `npm run typecheck` | `0` | `prisma generate`, `next typegen`, `tsc --noEmit` đạt (chạy lại sau khi sửa `item-image-modal.tsx`) |
| `npm run test:unit` | `0` | `13/13` file test, `138/138` test đơn vị đạt (không sửa file test) |
| `node .local-db/qa-t074.mjs` (trình duyệt thật Orca trên `http://127.0.0.1:3217`, kho ảnh giả lập cổng `3218`) | `0` | Đạt toàn bộ luồng Owner thêm/thay/gỡ ảnh, cảnh báo tệp sai, `/menu` & `/pos` ở `390px` và `1280px`, `0` lỗi console |

## Kết quả thử trình duyệt thật (Orca trên `http://127.0.0.1:3217`)

Thực hiện bằng tài khoản thử `OWNER` đọc từ `.local-db/T074-preview/.local-db/tai-khoan-thu.json` qua script cục bộ (không in mật khẩu), tệp ảnh tạo trực tiếp trong trình duyệt bằng `<canvas>`, không khởi động hay dừng server:

1. **Màn hình `/admin/menu` trước khi có ảnh (`1280×800`):**
   - `overflow = false`, `0` điều khiển `< 44px`, `0` thẻ `<img>`, `30` SVG mặc định (`15` dòng desktop + `15` thẻ di động).
2. **Cảnh báo tệp sai trong cửa sổ `Quản lý ảnh món` (món `Bạc xỉu` — `CF03`):**
   - Chọn tệp `bad.svg` (`image/svg+xml`): hiện cảnh báo `"Chỉ hỗ trợ ảnh định dạng JPEG, PNG hoặc WebP tĩnh."`.
   - Chọn tệp `too-big.png` (`> 4 MiB`): hiện cảnh báo `"Ảnh không được vượt quá 4 MB."`.
3. **Owner tải ảnh lên (`640×480` PNG tạo từ `<canvas>`):**
   - Xem trước hiển thị nhãn `"Xem trước ảnh mới"`, độ phân giải `640 × 480 px`, nút xác nhận `"Xác nhận tải ảnh lên"`.
   - Sau xác nhận: hiện thông báo `"Đã tải ảnh lên cho món \"Bạc xỉu\"."`; ảnh hiển thị từ `http://127.0.0.1:3218/storage/v1/object/public/menu-images/c77cf5fe8420232a9140305ed46c98fa.webp` (`naturalWidth: 640`, `naturalHeight: 480`, `loading="lazy"`, `objectFit="cover"`).
   - Responsive `/admin/menu`: `1280px` (`overflow = false`), `390×844` (`scrollWidth = 390`, `innerWidth = 390`, `overflow = false`, `0` nút `< 44px`, ảnh tải thành công).
4. **Màn hình khách `/menu` (`390×844` và `1280×800`):**
   - `390px`: `scrollWidth = 390`, `innerWidth = 390`, `overflow = false`, `0` nút `< 44px`; món `Bạc xỉu` hiển thị đúng ảnh WebP (`naturalWidth: 640`, `loading="lazy"`, `objectFit="cover"`), `14` món còn lại hiển thị hình mặc định SVG.
   - `1280px`: `scrollWidth = 1265 <= 1280`, `overflow = false`, `0` nút `< 44px`, ảnh tải đầy đủ, `14` SVG mặc định.
5. **Màn hình quầy `/pos` (`1280×800` và `390×844`):**
   - `1280px`: `scrollWidth = 1280`, `innerWidth = 1280`, `overflow = false`, `0` nút `< 44px`; món `Bạc xỉu` hiển thị đúng ảnh WebP (`naturalWidth: 640`, `loading="lazy"`, `objectFit="cover"`), `14` món còn lại hiển thị hình mặc định SVG.
   - `390px`: `scrollWidth = 390`, `innerWidth = 390`, `overflow = false`, ảnh tải thành công, `14` SVG mặc định.
6. **Owner thay ảnh (`800×600` JPEG tạo từ `<canvas>`):**
   - Xem trước hiển thị đủ `"Ảnh hiện tại"`, `"Ảnh mới thay thế"`, `800 × 600 px`, nút `"Xác nhận thay ảnh"`.
   - Sau xác nhận: hiện `"Đã thay ảnh cho món \"Bạc xỉu\"."`, URL đổi sang `.../858f3eb6a75a774795211680966da114.webp` (`naturalWidth: 800`, khác URL cũ).
7. **Owner gỡ ảnh có xác nhận và kiểm tra hình mặc định:**
   - Bấm `"Gỡ ảnh"` mở hộp xác nhận (`"Xác nhận gỡ ảnh"`), không xóa ngay.
   - Sau xác nhận: hiện `"Đã gỡ ảnh khỏi món \"Bạc xỉu\"."`; `/admin/menu` quay về `30` SVG mặc định (`0` ảnh); sau khi qua TTL cache 5 giây, `/menu` quay về `15/15` SVG mặc định (`0` ảnh).
8. **Console trình duyệt:** `0` lỗi (`consoleErrors: []`).

### Ảnh chụp bằng chứng đã lưu (đã xem kiểm tra trực quan, không chứa mật khẩu hay PIN)
- `.local-db/T074-preview/t074-menu-390.png` (`/menu` ở `390×844` có ảnh thật `Bạc xỉu` và hình mặc định SVG ở các món khác)
- `.local-db/T074-preview/t074-image-modal-1280.png` (cửa sổ `Quản lý ảnh món` trên desktop `1280×800` ở trạng thái xem trước và xác nhận tải lên)
- Ngoài ra có thêm ảnh chụp tham khảo tại `.local-db/t074-admin-1280.png`, `.local-db/t074-admin-390.png`, `.local-db/t074-menu-1280.png`, `.local-db/t074-pos-1280.png`, `.local-db/t074-pos-390.png`.

## Chưa làm / rủi ro

- Các nhánh lỗi máy chủ `409 IMAGE_CHANGED`, `403`, `503`, `cleanupPending: true` và giới hạn chờ `40 giây` đã được kiểm tra kỹ qua mã nguồn, `lint` và `typecheck`, chưa dựng giả lập lỗi mạng/xung đột trực tiếp trên trình duyệt trong phiên này.
- Chưa tự duyệt hay đóng task; chờ Codex review độc lập và quyết định bước tiếp theo.

## Cần người nhận chú ý

- Hai góp ý review cho `src/components/catalog/item-image-modal.tsx` (`cleanupPending` nhắc kiểm tra kho ảnh và timeout `40 giây` với `AbortController` mở khóa đóng modal, không tự gửi lại) đã hoàn tất và đã được xác nhận `lint` + `typecheck` sạch.
- `src/components/menu/public-menu-utils.ts` đã cập nhật `parsePublicMenuPayload` giữ `imageUrl?: string` an toàn mà vẫn giữ nguyên `8/8` test đơn vị hiện có trong `tests/public-menu-utils.test.ts`.
- Không chỉnh sửa backend, test, `package.json`, `TASKS.md` hay commit; toàn bộ thay đổi chỉ nằm trong 8 file frontend và phiếu bàn giao này.

## Review cuối của Codex

Đồng ý phần giao diện của Antigravity sau khi đối chiếu mã, ảnh chụp 390px và 1280px, kiểm tra hai chỉnh sửa về mất phản hồi và dọn ảnh. Claude duyệt phần Codex thực hiện gồm hai bài test mới, thông báo lỗi, giới hạn quét CSS và khai báo trực tiếp sharp đúng phiên bản đã khóa.

- `node node_modules/vitest/vitest.mjs run` đạt 140/140. Oxlint với --deny-warnings mã 0. Bộ tích hợp ở T-073 đạt 120/120.
- Lần build thử đầu dừng khi PostCSS quét quá lâu. Sau khi giới hạn vào src, chạy `node node_modules/next/dist/bin/next build` trên bản sao tách khỏi .env đạt 41/41. Đối chiếu bản sao với mã hiện tại trùng nguồn và các gói phụ thuộc.
- Đã dừng máy chủ thử và cụm PostgreSQL thử, kiểm tra hai cổng 3217, 3218 đã đóng. Chưa đưa lên Vercel hoặc chạy migration thật.
