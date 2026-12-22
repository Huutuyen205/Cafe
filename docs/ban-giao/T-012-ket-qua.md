# Phiếu bàn giao T-012 · Màn hình quản trị thực đơn (SCR-06)

**Task** T-012 · **Từ** Antigravity · **Đến** Codex (review & kiểm thử) · 22/12/2026

## Đã làm

- Xây dựng màn hình quản trị thực đơn `/admin/menu` (`SCR-06`) phục vụ `E01-REQ-08..10`, `BR-07`, `BR-08` theo `DAC-TA-MAN-HINH.md` và `HOP-DONG-API.md` (API-10..13), dùng bảng màu nâu cà phê – kem (`globals.css`), số liệu tiền VND `.tabular-nums`, vùng chạm tối thiểu `44px`.
- Bọc bảo vệ vai trò bằng `RoleGuard` (`OWNER`, `MANAGER`); `CASHIER` bị đẩy về `/pos` và `BARISTA` bị đẩy về `/kds` (`INV-5`). Tách thanh điều hướng quản trị dùng chung `AdminShell` cho `/admin/menu` và `/admin/staff`.
- Triển khai đủ 3 tab con: **Món uống & Bánh** (mặc định), **Danh mục**, **Topping**:
  - Tải toàn bộ thực đơn quản trị qua `GET /api/v1/catalog?includeArchived=1`, có skeleton đang tải, trạng thái trống có nút hành động, banner lỗi và nút tải lại.
  - Lọc món theo tên/mã, danh mục (kể cả danh mục `HIDDEN`), trạng thái (`AVAILABLE`, `OUT_OF_STOCK`, `ARCHIVED`); lọc topping theo tên và trạng thái.
  - Báo hết / mở còn hàng 1 chạm cho món và topping (`PATCH /api/v1/catalog/items/:id/availability`, `PATCH /api/v1/catalog/modifiers/:id/availability`), chỉ gửi `{ available: boolean }`, khóa riêng từng dòng đang lưu, ẩn công tắc nhanh với món `ARCHIVED`.
  - Hộp thoại Thêm/Sửa Danh mục, Món & Kích cỡ, Topping dạng Modal (desktop 1280px) và Bottom Sheet (mobile 390px), khóa đóng/ESC/nút gửi khi `saving = true`, giữ nguyên dữ liệu nhập khi lỗi mạng hoặc lỗi API (`400`, `409 CODE_TAKEN`, `409 NAME_TAKEN`, `409 ITEM_ARCHIVED`, `404`), có nhắc `BR-08`.
  - Kích cỡ động (`SizeOption`): thêm mới với `localKey` bằng `useRef` (tránh trùng key khi bấm nhanh), ngừng dùng chuyển `INACTIVE` không xóa cứng; khu vực kích cỡ đã ngừng dùng cho phép bấm "Mở lại" giữ nguyên `id` cũ và gửi `status: 'ACTIVE'` tường minh.

## File đã sửa hoặc tạo

| Phạm vi | Đường dẫn |
|---|---|
| Điều hướng quản trị | `src/components/admin/admin-shell.tsx` |
| Màn hình thực đơn | `src/app/admin/menu/page.tsx` |
| Thành phần & tiện ích thực đơn | `src/components/catalog/catalog-modals.tsx`, `src/components/catalog/catalog-utils.ts` |
| Điều hướng nhân sự | `src/app/admin/staff/page.tsx` (dùng chung `AdminShell`, giữ nguyên nghiệp vụ nhân sự & PIN) |
| Phiếu bàn giao | `docs/ban-giao/T-012-ket-qua.md` |

Không sửa backend, schema, test hay file điều phối (`TASKS.md`, `DECISIONS.md`, `BUGS.md`, `TIEN-DO.md`). Không cài thư viện mới, không đọc `.env`, không commit.

## Lệnh đã chạy và kết quả

| Lệnh | Kết quả | Chi tiết |
|---|---|---|
| `npm run lint` | Đạt (mã thoát 0) | 0 cảnh báo, 0 lỗi trên 59 file (`164ms`) |
| `npm run typecheck` | Đạt (mã thoát 0) | `prisma generate && next typegen && tsc --noEmit` thành công |
| `npm run dev:local -- --port 3217` + kiểm thử trình duyệt Orca (1280px & 390px) | Đạt, đã dừng sạch server | Xác nhận `PORT_3217_OPEN=False` và `POSTMASTER_PID_EXISTS=False` sau khi dừng |

### Kết quả kiểm thử thật trên trình duyệt (`http://127.0.0.1:3217`, cụm `.local-db`)

- **Phân quyền (`RoleGuard` & `INV-5`):**
  - `cashier` vào `/admin/menu` bị đẩy về `/pos`.
  - `barista` vào `/admin/menu` bị đẩy về `/kds`.
  - `owner` đăng nhập vào `/admin/staff`, bấm tab `Thực đơn` sang `/admin/menu` hiển thị đủ 15 món, 5 danh mục, 5 topping mẫu.
  - `manager` vào `/admin/menu` xem đủ cả món `ARCHIVED` qua `?includeArchived=1`.
- **1280×800px:** Không tràn ngang (`scrollWidth=1265`, `innerWidth=1280`), mọi nút/ô nhập/liên kết đều `>= 44px` (`minBtn=44`).
  - Tìm kiếm `CF01` lọc còn 1 dòng; công tắc nhanh `Báo hết` / `Mở còn hàng` trên `CF01` đổi đúng `OUT_OF_STOCK` ↔ `AVAILABLE` kèm toast.
  - Tạo món trùng mã `CF01` nhận `409` và hiển thị `"Mã món này đã tồn tại. Vui lòng chọn mã khác."`, giữ nguyên form.
  - Tạo món mới `T12_144907` (`32.000 đ`) kèm 2 size `M (+0 đ)` và `L (+5.000 đ)` thành công (`POST 201`), phát hiện và đã sửa ngay lỗi trùng React key khi bấm nhanh `+ Thêm size` (đổi sang `useRef`), chạy lại không còn lỗi console.
  - Sửa `T12_144907`: bấm `Ngừng dùng` size `L` → lưu (`PATCH 200`) hiển thị `+1 size ngừng dùng`; mở sửa lại bấm `Mở lại` → lưu (`PATCH 200`) hiện lại `L (+5.000 đ)` giữ nguyên `id` và gửi `status: 'ACTIVE'`.
  - Lưu trữ `T12_144907` sang `ARCHIVED` → hiện huy hiệu `Ngừng bán` và ẩn nút công tắc nhanh (hiện `Đã ngừng bán`).
  - Tab **Danh mục**: thêm trùng tên `Cà phê phin` nhận `409` và hiển thị `"Tên này đã được sử dụng. Vui lòng chọn tên khác."`.
  - Tab **Topping**: công tắc nhanh `Kem muối` đổi `OUT_OF_STOCK` ↔ `AVAILABLE` (`PATCH 200`); thêm trùng tên `Trân châu` nhận `409` và hiển thị đúng thông báo.
- **390×844px (mobile):** Không tràn ngang (`scrollWidth=390`, `innerWidth=390`), 16 thẻ món xếp dọc gọn, mọi nút/ô nhập `>= 44px` (`minBtn=44`); hộp thoại `Thêm món mới` hiển thị dạng Bottom Sheet (`90vh`, nút chân hộp thoại cố định) không che khuất hay vỡ bố cục.

## Sửa lỗi sau review vòng 1 (BUG-012..014)

- **BUG-012 (`src/components/catalog/catalog-utils.ts`, `src/components/catalog/catalog-modals.tsx`):** Bỏ hoàn toàn `sanitizeDigits`; giữ nguyên giá trị nhập thô cho giá gốc, phụ thu kích cỡ, giá topping và thứ tự danh mục; báo lỗi đỏ ngay dưới ô và chặn gửi (không phát request nào) khi dán/nhập số âm (`-1000`, `-500`, `-1`), số thập phân (`1.5`), ký hiệu khoa học (`1e3`) hoặc vượt `2.147.483.647`.
- **BUG-013 (`src/components/catalog/catalog-modals.tsx`, `src/app/admin/menu/page.tsx`):**
  - `PATCH` trên `CategoryModal`, `ItemModal`, `ModifierModal` chỉ gửi đúng các trường đã thay đổi so với bản lúc mở hộp thoại; không gửi `status`, `basePrice`, `sizes` nếu không sửa; nếu có sửa `sizes` thì gửi đủ toàn bộ danh sách kích cỡ kèm `id` cũ và `status` tường minh (`ACTIVE`/`INACTIVE`) theo `DEC-019`.
  - Chặn `PATCH` rỗng (hiện thông báo `"Chưa có thay đổi nào để lưu."` và không gọi API).
  - Trong `loadCatalog()`, dùng bộ đếm tuần tự `loadSeqRef` kết hợp `AbortController` để hủy và bỏ qua phản hồi `GET` cũ, không ghi đè dữ liệu từ lượt `GET` mới hơn.
- **BUG-014 (`src/components/admin/admin-shell.tsx`):** Không chuyển trang trong `finally` khi `POST /api/v1/auth/logout` gặp lỗi mạng hoặc HTTP lỗi; giữ nguyên trang quản trị, hiện cảnh báo đỏ phiên có thể vẫn còn hiệu lực kèm nút `"Thử đăng xuất lại"` và chỉ chuyển `/login` khi máy chủ trả `2xx`.

### Lệnh và bằng chứng kiểm thử lại (vòng 2)

- `npm run lint`: Đạt (0 cảnh báo, 0 lỗi trên 59 file, `333ms`).
- `npm run typecheck`: Đạt (`prisma generate && next typegen && tsc --noEmit`, mã thoát 0).
- Kiểm thử thật trên trình duyệt Orca với `npm run dev:local -- --port 3217` (`.local-db`, vai `manager` và `barista`):
  - **BUG-012:** Nhập `-1000`, `1.5`, `1e3` vào giá gốc (`#item-price`), `-500` vào phụ thu size, `-1` vào thứ tự danh mục (`#cat-sort`), `1e3` vào giá topping (`#mod-price`): mọi ô đều giữ nguyên chuỗi thô, hiển thị cảnh báo hợp lệ và ghi nhận `0` lời gọi `fetch`.
  - **BUG-013:** Mở sửa `CF01` bấm lưu ngay không đổi gì → hiện `"Chưa có thay đổi nào để lưu."`, `0` lời gọi `PATCH`. Giữ hộp thoại sửa `CF01` đang mở (lúc đầu `AVAILABLE`), dùng tài khoản `barista` gọi thật `PATCH /api/v1/catalog/items/:id/availability` `{ available: false }` (`200 OUT_OF_STOCK`), sau đó `manager` chỉ đổi tên sang `Cà phê sữa (mới)` và lưu → body gửi đi đúng duy nhất `{"name":"Cà phê sữa (mới)"}`, sau lưu `CF01` đổi tên mới và vẫn giữ nguyên trạng thái `Hết hàng` (`OUT_OF_STOCK`). Đã khôi phục `CF01` về `Cà phê sữa` / `AVAILABLE`.
  - **BUG-014:** Mô phỏng lỗi mạng (`TypeError`) khi bấm `Đăng xuất` → giữ nguyên `/admin/menu`, hiện cảnh báo phiên có thể còn hiệu lực kèm nút `"Thử đăng xuất lại"`; mô phỏng HTTP `500` khi bấm thử lại → giữ nguyên `/admin/menu`, hiện `"Đăng xuất thất bại..."`; bỏ giả lập và bấm `"Thử đăng xuất lại"` → gọi `POST /api/v1/auth/logout` `200` và chuyển về `/login`.
  - Đã đóng tab trình duyệt, dừng sạch `dev:local` và xác nhận `PORT_3217_OPEN=False`, `POSTMASTER_PID_EXISTS=False`.

## Sửa lỗi BUG-015 (`priceVersion` và xử lý `409 PRICE_VERSION_CONFLICT`)

- **Cập nhật frontend thực đơn (`src/components/catalog/catalog-utils.ts`, `src/components/catalog/catalog-modals.tsx`, `src/app/admin/menu/page.tsx`):**
  - Dùng kiểu `EditItemInput` từ `src/modules/catalog/schemas.ts`. Khi `PATCH /api/v1/catalog/items/:id` có `basePrice` hoặc `sizes` trong diff, tự động gửi kèm `priceVersion` từ bản món lúc mở (hoặc lúc tải lại) hộp thoại.
  - Không gửi `priceVersion` khi `POST /api/v1/catalog/items` hoặc khi `PATCH` chỉ đổi `name`, `code`, `categoryId`, `status`.
  - Khi nhận `409 PRICE_VERSION_CONFLICT`, `mapCatalogError` trả mã `PRICE_VERSION_CONFLICT` với thông báo rõ dữ liệu đang mở đã cũ; `ItemModal` khóa nút `Lưu thay đổi`, không tự ghi đè, và hiện nút `Tải lại bản mới nhất` để gọi `reloadItemById()` tải lại snapshot mới nhất (cập nhật giá, kích cỡ và `priceVersion` mới ngay trong hộp thoại) rồi cho phép sửa tiếp và lưu.
  - Giữ nguyên toàn bộ hành vi `BUG-012..014`.

### Lệnh và bằng chứng kiểm thử BUG-015

- `npm run lint`: Đạt (0 cảnh báo, 0 lỗi trên 59 file, `140ms`).
- `npm run typecheck`: Đạt (`prisma generate && next typegen && tsc --noEmit`, mã thoát 0).
- Kiểm thử thật trên trình duyệt Orca với `npm run dev:local -- --port 3217` (`.local-db`), dùng món thử riêng `B15_151924` (`30.000 đ`, cỡ `M +0 đ` và `L +5.000 đ`):
  - **POST không gửi `priceVersion`:** `POST /api/v1/catalog/items` → `201`, `hasPv=false`.
  - **Đổi tên và báo hết không đụng `priceVersion`:** Báo hết / mở còn hàng nhanh và `PATCH` chỉ đổi tên (`Món thử BUG-015 đổi tên`) đều thành công; `priceVersion` giữ nguyên (`PV_UNCHANGED_AFTER_STOCK_AND_RENAME=True`).
  - **Xung đột đồng thời OWNER vs MANAGER:** MANAGER mở sửa `B15_151924` (giữ `priceVersion` cũ); OWNER đồng thời cập nhật phụ thu cỡ `L` thành `10.000 đ` và thêm cỡ `XL` (`+15.000 đ`) → `200`, `priceVersion` đổi mới. MANAGER sửa tên cỡ `M` → `M-nhỏ` trên form cũ rồi lưu → gửi `PATCH` với `["sizes","priceVersion"]`, nhận `409` (`"Giá hoặc kích cỡ đã thay đổi. Vui lòng tải lại món trước khi sửa."`), nút `Lưu thay đổi` bị khóa và máy chủ vẫn giữ nguyên `["M:0","L:10000","XL:15000"]`.
  - **Tải lại bản mới và lưu thành công:** MANAGER bấm `Tải lại bản mới nhất` → hộp thoại nạp đủ `M (0)`, `L (10000)`, `XL (15000)`, hiện thông báo xanh và mở lại nút lưu; MANAGER đổi `M` → `M-nhỏ` rồi lưu → `PATCH 200` kèm `priceVersion` mới, bảng hiển thị đủ `M-nhỏ (+0 đ)`, `L (+10.000 đ)`, `XL (+15.000 đ)`.
  - **Lưu trữ món thử (không xóa dữ liệu):** Chuyển `B15_151924` sang `ARCHIVED` → `PATCH 200` chỉ gửi `["status"]` (không gửi `priceVersion`), hiển thị `Ngừng bán` / `Đã ngừng bán`.
  - Đã đóng tab trình duyệt, dừng sạch `dev:local` và xác nhận `PORT_3217_OPEN=False`, `POSTMASTER_PID_EXISTS=False`.

## Chưa làm và rủi ro

- Phần chưa thử trực tiếp trên mạng chậm giả lập: chưa cố ý tạo độ trễ ngược chiều giữa hai lượt `GET /api/v1/catalog` song song trên trình duyệt (đã rà mã xác nhận `loadSeqRef` + `AbortController` hủy lượt cũ và bỏ qua phản hồi sai số thứ tự), và chưa chạy riêng ca song song cho topping (dùng cùng cơ chế diff `PATCH` không gửi `status` như `ItemModal`).
- Chưa chạy `npm test` hay `npm run build` trong phạm vi bàn giao frontend này (Codex review & kiểm thử tích hợp/build).
- Chưa nối cập nhật realtime SSE (`catalog.changed`) ở trình duyệt vì `API-43` thuộc T-030; hiện tải lại ngay sau mỗi thao tác và có nút `Tải lại`.
- CSDL thử cục bộ `.local-db/dev` còn giữ 1 bản ghi món thử `T12_144907` (trạng thái `ARCHIVED`) do quy định không xóa dữ liệu.

## Giả định đề xuất cho Codex ghi `DECISIONS.md`

1. **Liên kết điều hướng khu quản trị (`AdminShell`):** Chỉ hiển thị các tuyến đã triển khai (`/admin/menu`, `/admin/staff`, `/pos`, `/kds`), chưa thêm liên kết tới `/admin/tables` (T-014) và `/admin/reports` (T-041) để tránh liên kết 404.
2. **Định dạng gửi `sizes` khi sửa món:** Khi lưu `PATCH /api/v1/catalog/items/:id`, giao diện gửi tường minh cả kích cỡ `ACTIVE` (giữ `id` cũ và gửi `status: 'ACTIVE'` khi mở lại) và `INACTIVE` để khớp `DEC-016` và tránh trường hợp bỏ trống `status` làm kích cỡ đã ngừng dùng không được kích hoạt lại.

## Cần người nhận chú ý

- Kiểm tra lại `src/app/admin/staff/page.tsx` sau khi chuyển sang dùng chung `AdminShell` (nhân sự/PIN giữ nguyên).
- Nếu đồng ý giả định trên, cập nhật `DECISIONS.md`, `TASKS.md` và `TIEN-DO.md` ở bước review/commit T-012.

## Kết luận kiểm tra chéo của Codex ngày 22/12/2026

Đồng ý commit cục bộ. Codex đã rà mã, đối chiếu kết quả thử trình duyệt của Antigravity và đóng BUG-012 đến BUG-014. Lệnh node --import tsx kiểm tra parseVndInput qua 9/9 trường hợp. Sau sửa, npm run check trả mã 0, lint và typecheck thành công, 8/8 kiểm thử đơn vị và 21/21 tích hợp, build 19/19 trang. Chưa thử riêng việc hai yêu cầu đọc trả về ngược thứ tự và cập nhật topping đồng thời. Đã ghi DEC-018, DEC-019, cập nhật BUGS.md, TASKS.md, TIEN-DO.md và bảng truy vết trong YEU-CAU-V1.md.

Codex đã review giao diện BUG-015 và chạy npm run check sau khi ghép hai phần. Mã thoát 0, lint và typecheck thành công, 8/8 đơn vị, 23/23 tích hợp và 19/19 trang được tạo. Claude đã kiểm tra độc lập mã và đồng ý đóng BUG-015. Khi tải lại, dữ liệu nhập dở sẽ được thay bằng bản mới.
