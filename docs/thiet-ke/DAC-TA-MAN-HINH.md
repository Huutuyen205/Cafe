# Đặc tả màn hình và Quy ước giao diện V1: Cafe POS

- **Người viết:** Antigravity (UX/UI)
- **Người review:** Claude (Architect / PM)
- **Ngày:** 2026-12-22
- **Căn cứ:**
  - [YEU-CAU-V1.md](../yeu-cau/YEU-CAU-V1.md) (FR, BR, Ma trận quyền, RTM)
  - [HOP-DONG-API.md](./HOP-DONG-API.md) (API-01..API-58, SCR-01..SCR-10)
  - [PRD 1.5.0](../../_bmad-output/initiative-cafe-pos/prd-cafe-pos/prd-cafe-pos.md) (OKR, Invariants INV-1..INV-6, Journeys)
  - Hiện trạng code: `src/app/globals.css`, `src/app/login/page.tsx`, `src/app/admin/staff/page.tsx`, `src/components/auth/role-guard.tsx`

---

## 1. Quy ước giao diện (Design System)

### 1.1 Bảng màu (dùng đúng biến CSS trong `src/app/globals.css`)

Hệ thống dùng **2 chế độ giao diện tách biệt**:
- **Chế độ sáng (Nâu cà phê – Kem ấm):** dùng cho Đăng nhập, Sơ đồ bàn, Quầy POS, Quản lý ca, Thực đơn khách vãng lai và toàn bộ khu Quản trị (`SCR-01..03`, `SCR-06..11`).
- **Chế độ tối tương phản cao (WCAG AAA):** dùng riêng cho màn hình Pha chế KDS (`SCR-05`) để dễ đọc dưới ánh đèn quầy bar.
- **Chế độ in nhiệt đơn sắc:** dùng riêng cho hóa đơn 80mm (`SCR-04`), nền trắng `#FFFFFF`, chữ đen `#000000`.

| Nhóm | Biến CSS | Mã màu | Công dụng |
|---|---|---|---|
| Nền & bề mặt (Sáng) | `--color-bg-canvas` | `#FAF6F0` | Nền trang tổng thể, nền ô nhập liệu trên thẻ trắng |
| | `--color-surface-card` | `#FFFDF9` | Nền thẻ món, thẻ bàn, bảng dữ liệu, hộp thoại |
| | `--color-surface-subtle` | `#F2EAE0` | Tiêu đề bảng, nền khối phụ, nút phụ, thanh lọc |
| | `--color-surface-disabled` | `#E6DDD2` | Nền nút hoặc món bị khóa / hết hàng |
| Viền (Sáng) | `--color-border-subtle` | `#E5D8C9` | Viền thẻ, đường kẻ ngang bảng, đường ngăn vùng |
| | `--color-border-strong` | `#C7B4A0` | Viền ô nhập liệu, nút viền, hộp thoại |
| Chữ (Sáng) | `--color-text-primary` | `#261812` | Chữ chính, tên món, số tiền |
| | `--color-text-secondary` | `#644E42` | Nhãn trường, mô tả phụ, ghi chú món |
| | `--color-text-muted` | `#857065` | Gợi ý trống (placeholder), nhãn vô hiệu |
| | `--color-focus-ring` | `#4A2C20` | Viền focus bàn phím (`outline: 2px solid`, offset `2px`) |
| Thương hiệu | `--color-brand-primary` | `#4A2C20` | Thanh tiêu đề trên cùng, nút hành động chính |
| | `--color-brand-primary-hover` | `#361E15` | Trạng thái di chuột nút chính, viền thanh tiêu đề |
| | `--color-brand-primary-fg` | `#FFFDF9` | Chữ trên nền `--color-brand-primary` |
| | `--color-brand-accent` | `#B4652A` | Điểm nhấn caramel: huy hiệu vai trò, bàn đang chọn, tab đang chọn |
| | `--color-brand-accent-subtle` | `#FCEBD9` | Nền thẻ đang được chọn, huy hiệu vai trò trong bảng |
| | `--color-brand-accent-text` | `#7C3F13` | Chữ trên nền `--color-brand-accent-subtle` |
| Trạng thái (WCAG AA) | `--color-status-success` / `-subtle` / `-text` | `#1E6B43` / `#E3F5EC` / `#14532D` | Thành công, bàn trống sẵn sàng, món `DONE`, ca `OPEN`, tài khoản hoạt động |
| | `--color-status-warning` / `-subtle` / `-text` | `#B45309` / `#FEF3C7` / `#78350F` | Cảnh báo, món đang pha `IN_PROGRESS`, bàn `OCCUPIED`, KDS chờ ≥ 5 phút, ca cần giải trình |
| | `--color-status-danger` / `-subtle` / `-text` | `#B91C1C` / `#FEE2E2` / `#7F1D1D` | Lỗi, món hết hàng `OUT_OF_STOCK`, hủy món/đơn, tài khoản bị khóa, KDS chờ ≥ 10 phút, mất mạng |
| KDS nền tối | `--color-kds-bg-canvas` | `#161210` | Nền toàn trang `/kds` |
| | `--color-kds-surface-card` | `#221C19` | Nền từng phiếu món (ticket) |
| | `--color-kds-surface-header` | `#2D2520` | Thanh tiêu đề KDS và phần đầu mỗi phiếu |
| | `--color-kds-border-subtle` | `#3F342E` | Viền thẻ và nút phụ trên KDS |
| | `--color-kds-text-primary` | `#FAF6F0` | Tên bàn, tên món, số lượng, giờ chờ |
| | `--color-kds-text-secondary` | `#D6C8BE` | Topping, ghi chú phụ, mã đơn |
| Hiệu ứng | `--shadow-modal` | `0 16px 40px rgba(38, 24, 18, 0.22)` | Đổ bóng hộp thoại, ngăn kéo |
| | `--color-overlay` | `rgba(38, 24, 18, 0.55)` | Lớp phủ mờ phía sau hộp thoại |

### 1.2 Kiểu chữ và cỡ chữ

- **Font chữ chính:** `--font-sans` (`"Be Vietnam Pro", Inter, system-ui, -apple-system, sans-serif`).
- **Font chữ mã/số kỹ thuật:** `--font-mono` (`"JetBrains Mono", Consolas, monospace`) — dùng cho mã đơn (`ORD-...`), tên đăng nhập, mã tham chiếu thẻ, mã món.
- **Số liệu tiền & đếm:** luôn gắn lớp `.tabular-nums` (`font-variant-numeric: tabular-nums`) để các cột giá tiền, số lượng và đồng hồ KDS thẳng hàng, không nhảy chữ khi cập nhật.

| Cấp chữ | Giao diện sáng (POS / Bàn / Admin) | Giao diện KDS (tối) |
|---|---|---|
| Tiêu đề trang (`h1`) | `22px–24px`, đậm (`700`), `line-height: 1.25` | `20px–22px`, đậm (`700`) |
| Tiêu đề khối / hộp thoại (`h2`) | `18px`, đậm (`700`), `line-height: 1.3` | Tên bàn / Mang đi trên phiếu: `20px–22px`, đậm (`700`) |
| Tên món / Tổng tiền nổi bật | `16px–18px`, đậm (`700`) — Tổng thanh toán POS: `22px–24px` | Tên món trên phiếu: `18px`, đậm (`700`); Số lượng (`×2`): `22px`, đậm (`800`) |
| Nội dung mặc định (`body`) | `14px`, thường (`400`) hoặc bán đậm (`600`), `line-height: 1.45` | Size, topping, ghi chú: `15px–16px`, bán đậm (`600`) |
| Nhãn phụ, tiêu đề cột bảng, huy hiệu | `12px–13px`, bán đậm (`600`–`700`) | Đồng hồ đếm chờ: `18px–20px`, đậm (`700`), `.tabular-nums` |

### 1.3 Kích thước nút bấm và vùng chạm

- **Chuẩn bắt buộc:** mọi nút bấm, liên kết điều hướng, ô nhập liệu, ô chọn (`select`), công tắc bật/tắt (toggle) và thẻ bấm được phải có **chiều cao tối thiểu `44px`** (`min-h-[44px]`) và **chiều rộng tối thiểu `44px`** cho nút chỉ có biểu tượng (`+`, `-`, `×`).
- **Nút hành động chính tần suất cao:**
  - Nút "Thanh toán" / "Gửi pha chế" / "Xác nhận thu tiền" ở POS: `min-h-[48px]` đến `52px`.
  - Nút đổi trạng thái món / "Xong cả phiếu" ở KDS: `min-h-[48px]` đến `56px` để Pha chế chạm chính xác bằng tay ướt hoặc thao tác nhanh.
  - Nút bàn phím PIN 6 số (nếu dùng nút bấm nhanh trên cảm ứng hoặc ô nhập): `min-h-[48px]`.
- **Khoảng cách giữa 2 nút cạnh nhau:** tối thiểu `8px` (`gap-2`) để tránh bấm nhầm, đặc biệt giữa nút nguy hiểm (Hủy món/Hủy đơn) và nút xác nhận chính.
- *Ghi nhận đồng bộ từ code hiện có:* `src/app/admin/staff/page.tsx` đang dùng một số nút `min-h-[38px]` / `40px` / `42px`; khi nâng cấp khung điều hướng chung ở Giai đoạn 3 sẽ đồng bộ toàn bộ lên `min-h-[44px]`.

### 1.4 Khoảng cách và bo góc

- **Hệ khoảng cách (bội số 4px):** `4px` (nhãn–ô nhập), `8px` (giữa các nút/chip), `12px` (lưới thẻ món/bàn trên mobile), `16px` (padding thẻ, lưới desktop), `24px` (padding hộp thoại, khoảng cách khối lớn).
- **Bo góc:**
  - Nút bấm, ô nhập liệu, banner: `12px` (`rounded-xl`).
  - Thẻ nội dung, thẻ bàn, hộp thoại, phiếu KDS: `16px` (`rounded-2xl`).
  - Huy hiệu (badge), chip bộ lọc: `9999px` (`rounded-full`).
- **Giới hạn chiều rộng trang Quản trị / Ca:** `max-w-6xl mx-auto` (`1152px`), riêng `/pos`, `/tables`, `/kds` dùng toàn chiều rộng màn hình (`w-full`) để tận dụng không gian làm việc.

### 1.5 Thông báo và phản hồi người dùng

| Loại | Vị trí | Cách dùng | Hành vi |
|---|---|---|---|
| **Banner cố định đầu vùng nội dung** | Ngay dưới thanh tiêu đề | Cảnh báo nghiêm trọng cần xử lý trước khi tiếp tục: "Chưa mở ca làm việc", "Ca trước lệch > 10.000 đ chưa giải trình", "Mất kết nối máy chủ — đang tự kết nối lại" | Không tự tắt; có nút hành động trực tiếp (vd: "Mở ca ngay", "Thử lại") |
| **Toast thông báo nhanh** | Góc trên phải (1280px) hoặc trên cùng giữa (390px), **không che nút thanh toán ở đáy** | Xác nhận thao tác xong: "Đã gửi phiếu sang KDS", "Đã thu 125.000 đ", "Đã báo hết: Trà đào" | Tự ẩn sau `4 giây`, có nút "Đóng", dùng `role="status"` |
| **Lỗi ngay trong form / hộp thoại** | Trên đầu form (`role="alert"`) và dưới từng ô sai | Lỗi nhập liệu (`VALIDATION_ERROR`), sai PIN (`PIN_INVALID`), sai tiền (`PAYMENT_MISMATCH`) | Giữ nguyên cho tới khi người dùng sửa hoặc đóng hộp thoại |
| **Huy hiệu trạng thái (Badge)** | Trong thẻ bàn, dòng món, dòng bảng | Trạng thái ngắn 1–3 chữ (Trống, Có khách, Chờ, Đang làm, Xong, Đã hủy, Hết hàng) | Luôn đi kèm chữ rõ ràng, **không chỉ dùng màu** để phân biệt |
| **Chỉ báo đồng bộ thời gian thực** | Góc phải thanh tiêu đề ở `/pos`, `/tables`, `/kds` | Hiện trạng thái kết nối SSE / Polling: chấm xanh "Trực tuyến", chấm vàng "Đồng bộ 2 giây" (khi SSE rơi sang polling), chấm đỏ "Mất kết nối" | Bấm vào cho phép tải lại dữ liệu ngay |

### 1.6 Hộp thoại (Modal và Bottom Sheet)

- **Trên 1280px:** căn giữa màn hình, nền `--color-surface-card`, viền `--color-border-strong`, bóng `--shadow-modal`, lớp phủ `--color-overlay`, chiều rộng `max-w-md` (form ngắn, PIN), `max-w-lg` (chọn size/topping, chuyển/tách/gộp bàn), `max-w-2xl` (thu tiền kết hợp kèm VietQR).
- **Trên 390px:** mở dạng ngăn kéo từ đáy màn hình (Bottom Sheet, `rounded-t-2xl`, `max-h-[90vh]`, phần thân cuộn dọc, phần nút xác nhận cố định ở đáy).
- **Quy tắc an toàn:**
  - Khi đang gửi yêu cầu (`submitting = true`): **khóa toàn bộ nút đóng, phím ESC và bấm ra ngoài nền** để tránh đóng nhầm khi giao dịch đang xử lý.
  - Các hộp thoại giao dịch quan trọng (**Thu tiền**, **Nhập PIN duyệt**, **Chốt ca mù**, **Hủy đơn**): **không đóng khi bấm ra ngoài lớp phủ** — phải bấm nút "Hủy" hoặc "Đóng" rõ ràng.
  - Luôn gắn `role="dialog" aria-modal="true"` và tự đưa con trỏ vào ô nhập đầu tiên.

### 1.7 Định dạng tiền tệ, số và thời gian

- **Định dạng tiền VND:** số nguyên, dùng dấu chấm `.` ngăn cách hàng nghìn, theo sau là **1 khoảng trắng và chữ `đ`**, luôn dùng `.tabular-nums`.
  - Ví dụ dương: `35.000 đ`, `0 đ`, `1.250.000 đ`.
  - Giảm giá: `-16.000 đ`.
  - Chênh lệch chốt ca: `0 đ` (khớp), `+5.000 đ` (dư két), `-15.000 đ` (thiếu két).
- **Ô nhập tiền:** `inputMode="numeric"`, chỉ nhận chữ số, tự hiển thị định dạng `35.000` (hoặc hiển thị dòng đọc số `= 35.000 đ` ngay dưới ô nhập để tránh gõ dư/thiếu số 0).
- **Thời gian:** múi giờ cố định `Asia/Ho_Chi_Minh` (UTC+7).
  - Trong ngày (thẻ bàn, phiếu KDS, dòng thanh toán): `HH:mm` (ví dụ `14:05`) và thời gian đã trôi qua dạng `08 phút` hoặc `08:15` (KDS).
  - Lịch sử, hóa đơn 80mm, ca, báo cáo, AuditLog: `dd/MM/yyyy HH:mm` (ví dụ `22/12/2026 14:05`).

### 1.8 Nguyên tắc khóa nút khi đang gửi và chống bấm đúp (`BR-18`, `E02-REQ-04`)

- Mọi thao tác ghi (đăng nhập, tạo/sửa/xóa/tắt, mở/chốt ca, tạo đơn, gọi thêm, giảm giá, hủy, chuyển/tách/gộp, thu tiền, đổi trạng thái KDS) đều có trạng thái `submitting`:
  1. Ngay khi bấm: khóa (`disabled`) nút chính (và các nút ghi khác trong cùng hộp thoại), đổi nhãn thành `"Đang xử lý..."` / `"Đang gửi..."` / `"Đang lưu..."`.
  2. Với các API có `idempotencyKey` (`API-21`, `API-23..30`, `API-51`, `API-52`):
     - Sinh 1 UUID ngay khi bắt đầu lần gửi đó và lưu vào state của hành động hiện tại.
     - Nếu gặp **lỗi mạng / timeout**, **giữ nguyên `idempotencyKey` đó** để nút "Thử lại" gửi đúng khóa cũ, đảm bảo máy chủ trả lại kết quả cũ nếu lần trước đã ghi thành công (`BR-18`).
     - Chỉ tạo `idempotencyKey` mới sau khi yêu cầu thành công hoặc khi người dùng sửa đổi nội dung (thêm/bớt món, đổi số tiền, đổi bàn đích).
  3. Mở khóa nút ngay khi nhận được phản hồi lỗi từ máy chủ hoặc lỗi mạng.

### 1.9 Điều hướng chung giữa các màn hình theo vai trò

Áp dụng nghiêm quy tắc `INV-5` (cô lập quyền Pha chế) và Ma trận quyền mục 2 của `YEU-CAU-V1.md`.

| Màn hình | Đường dẫn | OWNER | MANAGER | CASHIER | BARISTA |
|---|---|:---:|:---:|:---:|:---:|
| Đăng nhập | `/login` | Công khai | Công khai | Công khai | Công khai |
| Thực đơn khách vãng lai | `/menu` | Công khai (không cần đăng nhập) | Công khai | Công khai | Công khai |
| Sơ đồ bàn | `/tables` | Có | Có | Có | Ẩn & chặn |
| Quầy bán hàng POS | `/pos` | Có | Có | Có | Ẩn & chặn |
| Quầy pha chế KDS | `/kds` | Có | Có | Ẩn & chặn | **Chỉ màn này** |
| Ca làm việc | `/shift` | Có | Có | Có | Ẩn & chặn |
| Thực đơn (Quản trị) | `/admin/menu` | Có | Có | Ẩn & chặn | Ẩn & chặn |
| Khu vực & Bàn (Quản trị) | `/admin/tables` | Có | Có | Ẩn & chặn | Ẩn & chặn |
| Nhân sự & PIN (Quản trị) | `/admin/staff` | Có | Có | Ẩn & chặn | Ẩn & chặn |
| Báo cáo & AuditLog | `/admin/reports` | Có | Có | Ẩn & chặn | Ẩn & chặn |

- **Trang mặc định sau khi đăng nhập** (khớp `getDefaultRouteForRole` trong `src/modules/auth/policy.ts`):
  - `BARISTA` → `/kds`
  - `CASHIER` → `/pos`
  - `OWNER`, `MANAGER` → `/admin/staff` *(Giả định A-01: giữ nguyên hành vi code hiện có ở `policy.ts`, có thể chuyển sang `/admin/reports` sau khi hoàn thành Epic 4 nếu Hoàng muốn).*
- **Bố cục thanh điều hướng trên 1280px:**
  - Thanh đầu trang cố định cao `60px`, nền `--color-brand-primary`, chữ `--color-brand-primary-fg`:
    - **Trái:** Tên ứng dụng (`Cafe POS`) + các mục điều hướng ngang theo vai trò:
      - `CASHIER`: `Bán hàng (/pos)` | `Sơ đồ bàn (/tables)` | `Ca làm việc (/shift)`.
      - `OWNER` / `MANAGER`: `Bán hàng (/pos)` | `Sơ đồ bàn (/tables)` | `Pha chế (/kds)` | `Ca (/shift)` | nhóm `Quản trị` (Thực đơn, Bàn, Nhân sự, Báo cáo — hiển thị trực tiếp dạng thanh tab phụ ở các trang `/admin/*` hoặc menu xổ xuống 1 chạm).
      - `BARISTA` (trên `/kds` nền tối `--color-kds-surface-header`): **tuyệt đối không hiện bất kỳ liên kết nào sang POS, Bàn, Ca hay Quản trị (`INV-5`)**; chỉ hiện tiêu đề `KDS Quầy pha chế`, nút `Báo hết món`, trạng thái kết nối, tên người dùng và nút `Đăng xuất`.
    - **Phải:** Huy hiệu trạng thái ca (ở POS/Bàn/Ca: chấm xanh `"Ca đang mở"` hoặc chấm đỏ `"Chưa mở ca"`, bấm vào tới `/shift`) + Huy hiệu tên & vai trò + nút `Đăng xuất` (`min-h-[44px]`).
- **Bố cục điều hướng trên 390px:**
  - Thanh đầu trang gọn cao `56px`: nút mở ngăn kéo điều hướng `☰` (`44×44px`) ở bên trái (riêng `BARISTA` không có ngăn kéo chuyển trang) + tiêu đề màn hình hiện tại + trạng thái ca / nút `Đăng xuất` trong ngăn kéo.
  - Riêng vai trò `CASHIER` (và `OWNER`/`MANAGER` khi đang ở cụm vận hành `/pos`, `/tables`, `/shift`): có thể dùng thanh tab đáy cố định 3 mục (`POS`, `Bàn`, `Ca`, mỗi mục `min-h-[48px]`) để chuyển nhanh 1 chạm bằng ngón cái.

### 1.10 Bảng ánh xạ mã lỗi chung toàn hệ thống

Mọi màn hình đều ưu tiên hiển thị `error.message` tiếng Việt từ máy chủ; nếu thiếu hoặc lỗi ngoài dự kiến thì dùng bảng chuẩn dưới đây:

| HTTP / Mã lỗi | Khi nào xảy ra | Thông báo hiển thị cho người dùng | Hành động trên giao diện |
|---|---|---|---|
| `400 VALIDATION_ERROR` | Dữ liệu nhập sai định dạng hoặc thiếu trường bắt buộc | `"Thông tin nhập chưa hợp lệ. Vui lòng kiểm tra các ô đánh dấu đỏ."` | Giữ nguyên form, đánh dấu lỗi ngay dưới trường tương ứng |
| `401 AUTH_REQUIRED` | Hết phiên đăng nhập hoặc chưa đăng nhập | `"Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."` | Chuyển về `/login` (riêng POS lưu nháp giỏ hàng vào `sessionStorage` theo `E02-REQ-11` trước khi chuyển) |
| `403 FORBIDDEN` | Không đủ vai trò để gọi API | `"Bạn không có quyền thực hiện thao tác này."` | Hiện banner/toast lỗi, không thay đổi dữ liệu |
| `404 NOT_FOUND` | Bản ghi không tồn tại | `"Không tìm thấy dữ liệu yêu cầu. Danh sách sẽ được làm mới."` | Tải lại dữ liệu màn hình |
| `409 IDEMPOTENCY_CONFLICT` | Gửi trùng `idempotencyKey` nhưng nội dung đã đổi | `"Thao tác trước đang xung đột dữ liệu. Vui lòng kiểm tra lại đơn và gửi lại."` | Cấp lại `idempotencyKey` mới, tải lại trạng thái mới nhất |
| `409 ORDER_VERSION_CONFLICT` | Người khác vừa sửa cùng đơn hàng | `"Đơn hàng vừa được cập nhật ở thiết bị khác. Hệ thống đã tải bản mới nhất, vui lòng kiểm tra lại."` | Tự gọi `GET /orders/:id`, cập nhật lại UI |
| `429 PIN_LOCKED` | Nhập sai PIN 5 lần liên tiếp (khóa 5 phút) | `"Xác thực PIN đang bị khóa 5 phút do nhập sai 5 lần. Thử lại sau XX giây."` | Hiện bộ đếm ngược giây từ `details.remainingSeconds`, khóa nút xác nhận PIN |
| Lỗi mạng (`Failed to fetch` / offline) | Mất Wi-Fi, đứt kết nối máy chủ | `"Không thể kết nối máy chủ. Dữ liệu bạn nhập vẫn được giữ nguyên — kiểm tra mạng rồi bấm Thử lại."` | Giữ nguyên toàn bộ dữ liệu trên form/giỏ hàng, giữ `idempotencyKey`, hiện nút `"Thử lại"` |

---

## 2. Đặc tả chi tiết 10 màn hình (`SCR-01` .. `SCR-10`)

---

### SCR-01: Đăng nhập (`/login`)

- **Phục vụ:** `E01-REQ-01..03`, `BR-20`.
- **Ai dùng:** Tất cả 4 vai trò (`OWNER`, `MANAGER`, `CASHIER`, `BARISTA`) khi chưa có phiên. Nếu đã có phiên hợp lệ (`GET /auth/me` trả 200), tự chuyển sang trang mặc định theo vai trò.
- **Bố cục:**
  - **1280px:** Thẻ đăng nhập căn giữa màn hình (`max-w-md`, padding `32px`), nền trang `--color-bg-canvas`, thẻ `--color-surface-card` có `--shadow-modal`.
  - **390px:** Thẻ tràn rộng trừ lề ngang `16px`, padding `24px`, không cần cuộn khi bàn phím chưa mở.
- **Thành phần chính:**
  1. Huy hiệu `"Quản lý bán hàng quán Cafe"`, tiêu đề `"Đăng nhập hệ thống"`, mô tả 4 vai trò.
  2. Khối thông báo lỗi (`role="alert"`) ẩn khi chưa có lỗi.
  3. Ô `"Tên đăng nhập"` (`min-h-[46px]`, `autoComplete="username"`, tự chuẩn hóa chữ thường khi gửi).
  4. Ô `"Mật khẩu"` (`min-h-[46px]`, `type="password"`, có nút ẩn/hiện mật khẩu `44×44px`).
  5. Nút chính `"Đăng nhập"` (`w-full min-h-[48px]`).
  6. Liên kết nhỏ `"Xem thực đơn"` (`min-h-[44px]`) ở chân thẻ dẫn tới `/menu` cho khách vãng lai.
- **Thao tác và API gọi:**

| Thao tác | API | Đầu vào chính | Kết quả trên UI |
|---|---|---|---|
| Vào trang `/login` | `API-04` `GET /auth/me` | Cookie phiên | Nếu 200: chuyển sang trang mặc định của vai trò. Nếu 401: giữ nguyên màn đăng nhập |
| Bấm `"Đăng nhập"` / Enter | `API-02` `POST /auth/login` | `{ username, password }` | Thành công (200): chuyển ngay sang trang mặc định (`getDefaultRouteForRole`) |

- **Trạng thái hiển thị:**
  - *Đang tải:* khi mở trang có thể hiển thị form ngay (hoặc spinner nhẹ nếu đang kiểm tra `/auth/me`); khi gửi form đổi nút thành `"Đang đăng nhập..."`.
  - *Trống:* 2 ô nhập trống với placeholder `vd: owner, cashier, barista` và `Nhập mật khẩu`.
  - *Lỗi:* hiện khối đỏ ngay trên form, giữ lại `username`, xóa trắng `password` khi sai mật khẩu để nhập lại nhanh.
  - *Mất mạng:* hiện lỗi `"Không thể kết nối máy chủ. Kiểm tra Wi-Fi rồi thử lại."`, giữ nguyên giá trị đã nhập.
- **Thông báo lỗi theo mã lỗi hợp đồng:**

| Mã lỗi | Nguyên nhân | Thông báo & xử lý UI |
|---|---|---|
| `400 VALIDATION_ERROR` | Thiếu tên đăng nhập hoặc mật khẩu | `"Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu."` |
| `401 AUTH_INVALID_CREDENTIALS` | Sai tên đăng nhập hoặc mật khẩu | `"Tên đăng nhập hoặc mật khẩu không đúng."` (xóa ô mật khẩu, focus lại ô mật khẩu) |
| `403 ACCOUNT_LOCKED` | Tài khoản bị khóa bởi Quản lý/Chủ quán | `"Tài khoản đã bị khóa. Liên hệ Quản lý hoặc Chủ quán."` |
| `429 LOGIN_LOCKED` *(xem mục 6 — Cần bổ sung API)* | Sai mật khẩu 5 lần liên tiếp (`BR-20`) | `"Bạn đã nhập sai mật khẩu 5 lần. Tài khoản tạm khóa đăng nhập trong 5 phút."` (khóa nút nếu còn thời gian đếm ngược) |

- **Khóa nút khi đang gửi:** Khóa nút `"Đăng nhập"` và 2 ô nhập liệu ngay khi submit; đổi nhãn thành `"Đang đăng nhập..."`, chỉ mở lại khi có lỗi.

---

### SCR-02: Sơ đồ bàn (`/tables`)

- **Phục vụ:** `E01-REQ-11..12`, `E02-REQ-01`, `BR-10`.
- **Ai dùng:** `OWNER`, `MANAGER`, `CASHIER`. (`BARISTA` bị `RoleGuard` chuyển về `/kds` theo `INV-5`).
- **Bố cục:**
  - **1280px:**
    - Thanh điều hướng chung ở trên cùng.
    - Thanh công cụ đầu trang: bộ lọc khu vực dạng tab ngang (`Tất cả`, `Tầng 1`, `Sân vườn`, `Tầng 2`), bộ lọc trạng thái (`Tất cả`, `Trống`, `Có khách`), nút nổi bật `"+ Đơn mang đi"` (mở `/pos?mode=takeaway`) và bộ đếm tổng quan (`"Đang phục vụ: 7/20 bàn"`).
    - Lưới thẻ bàn theo từng khu vực: `4–5 cột` (`grid-cols-4 xl:grid-cols-5 gap-4`), mỗi thẻ tối thiểu `132px` chiều cao.
  - **390px:**
    - Tab khu vực cuộn ngang 1 dòng; nút `"+ Mang đi"` nằm ở góc trên phải (`min-h-[44px]`).
    - Lưới thẻ bàn `2 cột` (`grid-cols-2 gap-3`), thẻ gọn dễ chạm bằng 1 tay.
- **Thành phần chính:**
  1. Banner kiểm tra ca mở (từ `API-50`): nếu chưa mở ca, hiện banner cảnh báo màu vàng/đỏ `"Chưa mở ca làm việc — chưa thể tạo đơn mới"` kèm nút `"Mở ca ngay"` (`/shift`).
  2. Tab khu vực & chip lọc trạng thái (`Tất cả`, `Trống`, `Có khách`).
  3. **Thẻ bàn (`TableCard`):**
     - Chỉ hiển thị khu vực và bàn có `active = true`.
     - **Bàn trống (`EMPTY`):** nền `--color-surface-card`, viền xanh nhạt hoặc viền chuẩn, huy hiệu xanh `"Trống"`, tên bàn to (`18px` đậm).
     - **Bàn đang có khách (`OCCUPIED`):** nền `--color-brand-accent-subtle` hoặc viền nổi `--color-status-warning`, huy hiệu cam `"Có khách"`, hiển thị: tên bàn, tổng tiền tạm tính (`145.000 đ` `.tabular-nums`), thời gian ngồi tính từ `submittedAt` (`18 phút`), và tiến độ pha chế từ `doneCount/itemCount` (vd: `"Pha xong 2/3 món"`, đổi màu xanh khi `doneCount === itemCount`).
  4. Thanh trạng thái kết nối SSE/Polling (`Trực tuyến` / `Tự cập nhật 2s` / `Mất kết nối`).
- **Thao tác và API gọi:**

| Thao tác | API | Đầu vào chính | Kết quả trên UI |
|---|---|---|---|
| Mở trang `/tables` | `API-14` `GET /floor`, `API-50` `GET /shifts/current`, `API-43` `GET /events/stream` | — | Tải danh sách khu vực & 20 bàn, trạng thái ca mở, mở luồng SSE |
| Nhận sự kiện `floor.changed` / `order.changed` / `shift.changed` | `API-14` `GET /floor` (và `API-50` nếu `shift.changed`) | — | Làm mới thẻ bàn tức thì (fallback polling 5 giây nếu SSE đứt) |
| Chạm vào **Bàn trống** | Chuyển trang `/pos?tableId=<id>&mode=dine-in` | — | Mở màn hình POS đã gắn sẵn bàn này để lên đơn |
| Chạm vào **Bàn có khách** | Chuyển trang `/pos?orderId=<order.id>` | — | Mở màn hình POS tải sẵn đơn `SUBMITTED` của bàn để xem món, gọi thêm, chuyển/tách/gộp hoặc thu tiền |
| Chạm `"+ Đơn mang đi"` | Chuyển trang `/pos?mode=takeaway` | — | Mở POS ở chế độ Mang đi trả trước |

- **Trạng thái hiển thị:**
  - *Đang tải:* lưới 12 khung skeleton hình chữ nhật mô phỏng thẻ bàn.
  - *Trống:*
    - Chưa có khu vực/bàn nào được cấu hình: `"Quán chưa có bàn nào đang hoạt động."` kèm nút `"Thiết lập khu vực & bàn"` (chỉ hiện với `OWNER`/`MANAGER`).
    - Lọc theo trạng thái không ra kết quả (vd: lọc "Có khách" khi quán đang vắng): `"Hiện chưa có bàn nào đang phục vụ."`
  - *Lỗi:* banner đỏ kèm nút `"Tải lại sơ đồ"`.
  - *Mất mạng:* giữ nguyên sơ đồ vừa tải gần nhất (đánh dấu mờ nhẹ + banner `"Mất kết nối — thông tin bàn có thể chưa phải mới nhất"` + nút `"Kết nối lại"`).
- **Thông báo lỗi theo mã lỗi hợp đồng:**
  - Dùng bảng mã lỗi chung (`401 AUTH_REQUIRED`, `403 FORBIDDEN`, lỗi mạng).
- **Khóa nút khi đang gửi:** Màn hình này chỉ đọc và điều hướng; nút `"Tải lại"` bị khóa tạm trong lúc đang gọi `GET /floor`.

---

### SCR-03: Quầy bán hàng POS (`/pos`)

- **Phục vụ:** `E02-REQ-01..11`, `BR-01..13`, `BR-18`, `BR-19`, `NFR-01`.
- **Ai dùng:** `OWNER`, `MANAGER`, `CASHIER`. (`BARISTA` bị chặn bởi `RoleGuard` theo `INV-5`).
- **Bố cục:**
  - **1280px (2 cột không cuộn toàn trang, tối ưu tốc độ ≤ 30 giây):**
    - **Thanh trên cùng:** điều hướng chung + thanh chế độ đơn hiện tại (`Mang đi` | `Tại bàn: B03` + nút `"Đổi bàn / Sơ đồ"` + nút `"Đơn đã thu hôm nay"` để in lại bill 80mm).
    - **Cột trái (~62% chiều rộng) — Thực đơn:**
      - Hàng trên: ô tìm kiếm nhanh theo tên/mã món (`min-h-[44px]`) + dãy chip danh mục (`Tất cả`, `Cà phê phin`, `Espresso`, `Trà trái cây`, `Đá xay`, `Bánh ngọt`).
      - Lưới thẻ món `3–4 cột`, mỗi thẻ cao tối thiểu `96px`, hiện: tên món đậm, giá gốc (`35.000 đ`), nhãn cỡ mặc định nếu có size; món `OUT_OF_STOCK` hiện nền `--color-surface-disabled`, huy hiệu đỏ `"Hết hàng"` và khóa bấm (`disabled`).
    - **Cột phải (~38%, tối thiểu `400px`) — Giỏ hàng / Đơn hiện tại:**
      - **Đầu cột:** thông tin bàn/mang đi, mã đơn (nếu đã gửi), chọn hình thức thanh toán (khi tạo đơn tại bàn mới: nút chuyển `Trả sau (Ngồi bàn)` | `Trả trước`).
      - **Giữa cột (cuộn độc lập):**
        - Nếu là đơn đang mở (`SUBMITTED`): phân tách rõ 2 phần — **Món đã gửi pha chế** (kèm huy hiệu trạng thái từng món: `Chờ`, `Đang làm`, `Xong`, `Đã hủy` gạch ngang, nút `Hủy món` bên phải từng món chưa hủy) và **Món mới chuẩn bị gọi thêm** (có nút `-`, `+`, `Sửa size/topping`, `Xóa nháp`).
        - Nếu là đơn mới: danh sách dòng món trong giỏ nháp (`-`, số lượng, `+`, tên + size + topping + ghi chú, thành tiền, nút `Sửa`).
      - **Đáy cột (cố định):**
        - Tạm tính, dòng Giảm giá (kèm nút `"Giảm giá"` / `"Gỡ"`), Tổng cộng (`22px` đậm).
        - Thanh thao tác phụ cho đơn đang mở (`SUBMITTED`): `Chuyển bàn` | `Tách bàn` | `Gộp bàn` | `Hủy đơn`.
        - Nút hành động chính (`min-h-[52px]`, full-width):
          - Đơn `PAY_FIRST` mới: `"Thu tiền & Gửi pha chế — 115.000 đ"`.
          - Đơn `PAY_LATER` mới: `"Gửi pha chế (Mở bàn B03)"`.
          - Đơn `SUBMITTED` có thêm món nháp: `"Gọi thêm X món"` (nút phụ cạnh nút `"Thu tiền — 145.000 đ"`).
          - Đơn `SUBMITTED` không có món nháp: `"Thu tiền — 145.000 đ"`.
  - **390px (1 cột + thanh giỏ cố định ở đáy):**
    - Toàn màn hình là thực đơn (ô tìm kiếm + chip danh mục cuộn ngang + lưới món `2 cột`).
    - Dưới đáy màn hình (ngay trên thanh điều hướng đáy): **Thanh tóm tắt giỏ cố định** cao `56px` hiện `"3 món · 115.000 đ"` và nút `"Xem đơn / Thanh toán"`.
    - Chạm thanh tóm tắt mở **Bottom Sheet toàn màn hình (`92vh`)** chứa đầy đủ giỏ hàng, thao tác bàn, giảm giá, hủy và nút thu tiền/gửi pha chế.
- **Thành phần chính:**
  1. Banner chặn/cảnh báo khi chưa mở ca (`API-50`) — vô hiệu hóa nút gửi đơn và thu tiền, hiện nút `"Mở ca ngay"` (`/shift`).
  2. Bộ lọc danh mục + tìm kiếm món + lưới thẻ món (`MenuItemCard`).
  3. Hộp thoại tùy chỉnh món (`ItemConfigModal`): chọn size (`SizeOption` đang `ACTIVE`), chọn nhiều topping (`Modifier` đang `AVAILABLE`, topping `OUT_OF_STOCK` bị khóa và hiện `"Hết"`), số lượng (`1..50`), ô ghi chú (tối đa `150 ký tự` kèm bộ đếm `0/150`).
  4. Khung giỏ hàng / chi tiết đơn (`OrderPanel`).
  5. Hộp thoại giảm giá (`DiscountModal`): chọn `%` hoặc `Số tiền`, nhập lý do (`3..200` ký tự), tự tính thử số tiền giảm theo `BR-02` và thông báo có cần PIN `MANAGER`/`OWNER` hay bắt buộc `OWNER` (`> 20%`).
  6. Hộp thoại hủy món / hủy đơn (`VoidModal`): nhập lý do (`3..200` ký tự) + khung duyệt PIN nếu người thao tác là `CASHIER`.
  7. Hộp thoại duyệt PIN 6 số (`PinApprovalModal`): chọn người duyệt từ `API-05 GET /auth/approvers` (lọc chỉ `OWNER` nếu yêu cầu giảm `> 20%`), ô nhập 6 số bảo mật (`inputMode="numeric"`).
  8. Hộp thoại Chuyển bàn / Tách bàn / Gộp bàn (`TableOperationModal`).
  9. Hộp thoại Thanh toán (`PaymentModal`): hỗ trợ 1 phương thức hoặc **kết hợp** (`CASH`, `VIETQR`, `CARD`), nút mệnh giá nhanh, tính tiền thối, hiện mã VietQR tĩnh (`VietQrCard`), nhập mã tham chiếu thẻ.
  10. Ngăn kéo `"Đơn đã thu hôm nay"` (`PaidOrdersDrawer`): tìm theo mã đơn/bàn (`API-22 GET /orders?status=PAID&date=<hôm nay>&q=...`), xem chi tiết và bấm `"In lại hóa đơn 80mm"`.
- **Thao tác và API gọi:**

| Thao tác | API | Đầu vào chính | Kết quả trên UI |
|---|---|---|---|
| Vào `/pos` | `API-10` `GET /catalog`, `API-14` `GET /floor`, `API-50` `GET /shifts/current`, `API-31` `GET /store`, `API-43` `GET /events/stream` | — | Tải thực đơn, bàn, ca, cấu hình quán/VietQR và lắng nghe SSE |
| Mở bàn đang có đơn | `API-22` `GET /orders/:id` | `id` | Nạp `OrderDto`, giữ `version` để sửa đơn |
| Mở thanh toán VietQR cho đơn **Trả trước mới** | `API-20` `POST /orders/reserve-code` | — | Nhận `{ code }` (`ORD-...`) để sinh mã VietQR trước khi tạo đơn |
| Gửi đơn Trả sau hoặc Tạo + Thu tiền đơn Trả trước | `API-21` `POST /orders` | `idempotencyKey, serviceType, paymentMode, tableId?, orderCode?, draftStartedAt, items, discount?, payments?` | Trả `201 { order }`: xóa giỏ nháp; nếu `PAY_FIRST` kích hoạt in `SCR-04` và toast thành công; nếu `PAY_LATER` nạp ngay đơn vừa mở hoặc quay về `/tables` |
| Gọi thêm món vào đơn mở | `API-23` `POST /orders/:id/items` | `idempotencyKey, version, items` | Cập nhật `OrderDto` với `batchNo` mới; xóa giỏ gọi thêm; hiện toast `"Đã gửi thêm X món sang KDS"` |
| Áp dụng / gỡ giảm giá | `API-05` `GET /auth/approvers`, `API-24` `POST /orders/:id/discount` | `idempotencyKey, version, discount \| null` | Cập nhật `discountAmount`, `total`, `version` |
| Hủy 1 dòng món | `API-05` (nếu cần), `API-25` `POST /orders/:id/items/:itemId/void` | `idempotencyKey, version, reason, approval?` | Dòng món chuyển gạch ngang `VOIDED`, tổng tiền giảm; nếu là món cuối → đơn thành `VOIDED` và giải phóng bàn |
| Hủy cả đơn | `API-05` (nếu cần), `API-26` `POST /orders/:id/void` | `idempotencyKey, version, reason, approval?` | Đơn thành `VOIDED`, bàn thành trống, đưa về `/tables` hoặc đơn mới |
| Chuyển bàn | `API-27` `POST /orders/:id/transfer` | `idempotencyKey, version, tableId` | Đổi `tableId`/`tableName` trên đơn, toast `"Đã chuyển sang bàn Bxx"` |
| Tách món sang bàn trống | `API-28` `POST /orders/:id/split` | `idempotencyKey, version, tableId, items[{ orderItemId, quantity }]` | Cập nhật đơn hiện tại + toast kèm link mở đơn mới trên bàn đích |
| Gộp 2 bàn | `API-29` `POST /orders/:id/merge` | `idempotencyKey, version, targetOrderId, targetVersion` | Chuyển màn hình sang đơn đích đã gộp, bàn nguồn thành trống |
| Thu tiền đơn Trả sau | `API-30` `POST /orders/:id/pay` | `idempotencyKey, version, payments` | Đơn thành `PAID`, bàn thành trống, mở in hóa đơn `SCR-04` |
| Xem danh sách đơn để in lại | `API-22` `GET /orders?status=PAID&date=...&q=...&page=1` + `GET /orders/:id` | Bộ lọc ngày/tìm kiếm | Hiện danh sách đơn đã thu và gọi in `SCR-04` |
| Nhận SSE `catalog.changed` | `API-10` `GET /catalog` | — | Cập nhật trạng thái hết hàng của món/topping trong ≤ 2 giây (`E03-REQ-05`) |
| Nhận SSE `order.changed` | `API-22` `GET /orders/:id` (nếu đang mở đơn) | — | Cập nhật tiến độ pha chế (`QUEUED`/`IN_PROGRESS`/`DONE`) của từng món |

- **Trạng thái hiển thị:**
  - *Đang tải:* lưới 12 thẻ món skeleton ở cột trái; khối dòng món skeleton ở cột phải.
  - *Trống:*
    - Giỏ chưa có món: `"Chưa chọn món nào. Chạm vào thực đơn bên trái để thêm món."`
    - Tìm kiếm không có món khớp: `"Không tìm thấy món phù hợp với từ khóa."` + nút `"Xóa tìm kiếm"`.
    - Chưa có bàn trống khi Chuyển/Tách bàn: `"Hiện không còn bàn trống nào."`
  - *Lỗi:* banner/alert rõ nguyên nhân ngay tại ngữ cảnh (trên hộp thoại đang mở hoặc trên cột đơn).
  - *Mất mạng (`E02-REQ-11`):* **tuyệt đối không xóa giỏ hàng**; lưu tạm giỏ hàng + `draftStartedAt` + `idempotencyKey` vào `sessionStorage`, hiện banner đỏ `"Mất kết nối — giỏ hàng đã được giữ nguyên"` cùng nút `"Thử gửi lại"` dùng đúng `idempotencyKey` cũ.
- **Thông báo lỗi theo mã lỗi hợp đồng:**

| Mã lỗi | Khi nào | Thông báo tiếng Việt & xử lý UI |
|---|---|---|
| `409 SHIFT_REQUIRED` | Tạo đơn, gọi thêm hoặc thu tiền khi chưa có ca `OPEN` | `"Chưa có ca làm việc đang mở. Vui lòng mở ca trước khi bán hàng."` + nút `"Mở ca ngay"` (`/shift`) |
| `409 TABLE_OCCUPIED` | Tạo đơn trả sau / Chuyển / Tách vào bàn đã có khách | `"Bàn vừa được chọn đang có khách. Vui lòng chọn bàn trống khác."` (tự tải lại `GET /floor`) |
| `409 TABLE_INACTIVE` | Bàn đã bị quản lý tạm ngưng sử dụng | `"Bàn này hiện tạm ngưng phục vụ. Vui lòng chọn bàn khác."` (tự tải lại `GET /floor`) |
| `409 ITEM_UNAVAILABLE` | Món hoặc topping vừa báo hết / ngừng bán / size ngưng dùng | `"Món sau vừa hết hàng: [details.names]. Vui lòng bỏ hoặc đổi món."` (tô đỏ các dòng liên quan trong giỏ và tự gọi `GET /catalog`) |
| `400 PAYMENT_MISMATCH` | Tổng các khoản thanh toán ≠ tổng đơn, tiền khách đưa < khoản tiền mặt, hoặc thiếu mã tham chiếu thẻ | `"Số tiền thanh toán chưa khớp tổng đơn hoặc thiếu thông tin thanh toán. Vui lòng kiểm tra lại."` |
| `409 ORDER_NOT_OPEN` | Gọi thêm, giảm giá, hủy, chuyển/tách/gộp hoặc thu tiền trên đơn đã `PAID` / `VOIDED` / `MERGED` | `"Đơn hàng này đã thanh toán, đã hủy hoặc đã gộp. Không thể thao tác tiếp."` (tải lại trạng thái đơn) |
| `409 ORDER_VERSION_CONFLICT` | Thiết bị khác vừa sửa đơn | `"Đơn vừa thay đổi ở máy khác. Hệ thống đã tải bản mới nhất — vui lòng kiểm tra và thao tác lại."` |
| `403 APPROVAL_REQUIRED` | Thu ngân giảm giá / hủy nhưng thiếu `approval` | `"Thao tác này cần mã PIN duyệt của Quản lý hoặc Chủ quán."` (mở ngay khung nhập PIN) |
| `403 APPROVER_ROLE_INSUFFICIENT` | Dùng PIN Quản lý cho mức giảm > 20% | `"Mức giảm giá trên 20% bắt buộc dùng mã PIN của Chủ quán."` (lọc lại danh sách chỉ hiện `OWNER`) |
| `403 APPROVER_LOCKED_OR_NO_PIN` / `APPROVER_NOT_FOUND` | Người duyệt bị khóa hoặc chưa cài PIN | `"Người duyệt không hợp lệ hoặc chưa được cài mã PIN 6 số."` (tải lại `GET /auth/approvers`) |
| `401 PIN_INVALID` | Nhập sai mã PIN 6 số | `"Mã PIN không đúng. Còn [details.remainingAttempts] lần thử."` (xóa trắng ô PIN để nhập lại) |
| `429 PIN_LOCKED` | Sai PIN 5 lần liên tiếp | `"Đã khóa xác thực PIN 5 phút do nhập sai 5 lần. Thử lại sau XX giây."` |
| `400 SPLIT_INVALID` | Tách toàn bộ món khỏi bàn cũ (vi phạm `BR-11`) hoặc tách số lượng sai | `"Cần giữ lại ít nhất 1 món ở bàn cũ khi tách bàn. Nếu muốn đổi hết món, hãy dùng Chuyển bàn."` |

- **Khóa nút khi đang gửi:** Khóa nút chính (`Gửi pha chế`, `Gọi thêm`, `Xác nhận thu tiền`, `Xác nhận giảm giá`, `Xác nhận hủy`, `Chuyển/Tách/Gộp`) cùng toàn bộ nút sửa giỏ hàng trong lúc yêu cầu đang chạy; đổi nhãn sang `"Đang xử lý..."` và bảo toàn `idempotencyKey` khi lỗi mạng.

---

### SCR-04: Hóa đơn nhiệt 80mm (Thành phần in)

- **Phục vụ:** `E02-REQ-09`, `BR-01`, `BR-12`, `OQ-5`.
- **Ai dùng:** `OWNER`, `MANAGER`, `CASHIER` (kích hoạt từ `SCR-03` ngay sau khi thu tiền thành công hoặc khi bấm `"In lại hóa đơn"`).
- **Bố cục (chuẩn máy in nhiệt 80mm bằng `@media print`):**
  - `@page { size: 80mm auto; margin: 0; }`
  - Khung in: chiều rộng `72mm` (lề `4mm` mỗi bên tránh cắt chữ trên giấy `80mm`), nền trắng `#FFFFFF`, chữ đen `#000000`, font sans-serif rõ nét + `.tabular-nums`, đường kẻ đứt nét `1px dashed #000`.
  - **Trên màn hình 1280px & 390px:** khi người dùng bấm `"Xem & In lại"`, hiện trong hộp thoại xem trước nhỏ gọn (`max-w-[340px]`) kèm 2 nút `min-h-[44px]`: `"In hóa đơn"` (`window.print()`) và `"Đóng"`. Khi in ngay sau thanh toán: tự dựng vùng in ẩn `print-only` và gọi `window.print()`, đồng thời hiện nút `"In lại hóa đơn"` trong toast/hộp thoại hoàn tất phòng trường hợp nhân viên bấm hủy hộp thoại in của trình duyệt.
- **Thành phần trên tờ hóa đơn (từ trên xuống):**
  1. **Đầu hóa đơn (căn giữa):** Tên quán (in đậm `16px`, từ `API-31 GET /store`), địa chỉ quán (`12px`).
  2. **Tiêu đề:** `HÓA ĐƠN THANH TOÁN` (nếu là in lại thêm dòng nhỏ `(Bản in lại)` — *Giả định A-02*).
  3. **Thông tin đơn (`12px`):**
     - Mã đơn: `ORD-YYYYMMDD-NNNN` (font mono, đậm)
     - Phục vụ: `Mang đi` hoặc `Bàn B03` (và `Tại bàn - Trả trước` nếu `DINE_IN + PAY_FIRST`)
     - Thời gian: `dd/MM/yyyy HH:mm` (giờ Việt Nam, lấy `paidAt`, fallback `submittedAt`)
     - Thu ngân: `paidByName`, nếu trống thì `createdByName` (DEC-032)
  4. **Danh sách món** (chỉ in các dòng `status !== 'VOIDED'`):
     - Dòng 1: `Tên món (Size)` — căn trái, in đậm.
     - Dòng phụ (nếu có): `+ Topping A (+10.000), + Topping B` và `Ghi chú: ...` (`11px`).
     - Dòng giá: `SL × Đơn giá` bên trái — `Thành tiền` bên phải (`.tabular-nums`).
  5. **Tổng kết tiền:**
     - `Tạm tính`: `155.000 đ`
     - `Giảm giá` (chỉ hiện nếu `discountAmount > 0`): `-16.000 đ` (kèm phần trăm nếu `PERCENT` và lý do rút gọn)
     - **`TỔNG CỘNG` (`15px`, đậm):** `139.000 đ`
  6. **Chi tiết thanh toán (hỗ trợ trả kết hợp):**
     - Liệt kê từng khoản trong `payments[]`:
       - `Tiền mặt`: số tiền khoản + dòng phụ `Khách đưa: 200.000 đ` và **`Tiền thối: 61.000 đ`** (chỉ hiện tiền thối nếu `changeAmount > 0`).
       - `Chuyển khoản VietQR`: số tiền khoản.
       - `Thẻ`: số tiền khoản + `(Mã: <reference>)`.
  7. **Chân hóa đơn (căn giữa):** `"Cảm ơn quý khách và hẹn gặp lại!"`.
- **Thao tác và API gọi:**
  - Dùng dữ liệu `OrderDto` sẵn có từ `API-21` / `API-30` hoặc gọi `API-22 GET /orders/:id` khi in lại, kết hợp `API-31 GET /store` (đã cache ở POS).
- **Trạng thái hiển thị:**
  - *Đang tải (khi in lại):* hiện spinner `"Đang tải hóa đơn..."` trong hộp thoại xem trước.
  - *Trống / Lỗi:* nếu `GET /store` lỗi hoặc chưa cấu hình tên quán, vẫn cho in hóa đơn với tên mặc định `"QUÁN CÀ PHÊ"` (không làm kẹt quầy thanh toán); nếu `GET /orders/:id` lỗi → hiện thông báo lỗi + nút `"Thử lại"`.
  - *Mất mạng:* nếu hóa đơn vừa thanh toán xong đã có `OrderDto` trong bộ nhớ thì **vẫn in bình thường** không cần mạng; nếu in lại đơn cũ khi mất mạng → báo `"Không thể tải hóa đơn do mất kết nối."`.
- **Thông báo lỗi theo mã lỗi hợp đồng:** `401 AUTH_REQUIRED`, `403 FORBIDDEN`, `404 NOT_FOUND` (`"Không tìm thấy hóa đơn này."`).
- **Khóa nút khi đang gửi:** Nút `"In hóa đơn"` không gọi API ghi; khóa nhẹ `500ms` khi vừa bấm `window.print()` để tránh mở hộp thoại in lặp.

---

### SCR-05: Quầy pha chế KDS (`/kds`)

- **Phục vụ:** `E03-REQ-01..07`, `BR-16`, `INV-3`, `INV-5`, `OKR-2`, `OQ-3`.
- **Ai dùng:** `BARISTA`, `OWNER`, `MANAGER`. (`CASHIER` bị `RoleGuard` chuyển về `/pos`).
  - **Bắt buộc (`INV-5`):** khi `BARISTA` đăng nhập, tuyệt đối ẩn mọi liên kết tới `/pos`, `/tables`, `/shift`, `/admin/*`.
- **Bố cục (nền tối `--color-kds-bg-canvas` `#161210`):**
  - **1024×768 (Chuẩn máy tính bảng ngang tại quầy pha chế — ưu tiên số 1):**
    - Thanh tiêu đề cao `60px` (`--color-kds-surface-header`):
      - Trái: `"KDS Quầy pha chế"` + bộ đếm lớn `"Đang chờ: X phiếu · Y món"`.
      - Phải: Huy hiệu đồng bộ (`Trực tuyến` / `Polling 2s` / `Mất mạng`) + nút nổi bật `"Báo hết món"` (`min-h-[44px]`, mở ngăn kéo phải) + (chỉ `OWNER`/`MANAGER`: link `POS`, `Quản trị`) + nút `"Đăng xuất"`.
    - Vùng hàng đợi phiếu (xếp **FIFO từ trái sang phải, trên xuống dưới**, phiếu cũ nhất luôn đứng đầu): lưới **3 cột** (`grid-cols-3 gap-4`), mỗi thẻ phiếu rộng ~`315px`, cuộn dọc mượt, không cần cuộn ngang.
  - **1280px:** lưới **4 cột** (`grid-cols-4 gap-4`).
  - **390px:** lưới **1 cột** (`grid-cols-1 gap-3`), nút `"Báo hết món"` và bộ đếm xếp gọn trên 2 dòng đầu trang.
- **Thành phần chính trên mỗi thẻ phiếu (`KdsTicketCard`):**
  1. **Đầu phiếu (`--color-kds-surface-header`):**
     - Tên bàn to đậm (`Bàn B03` hoặc huy hiệu nổi `MANG ĐI`) + mã đơn rút gọn (`#0042` / `ORD-...`) + nhãn lượt gọi (`Lượt 2` nếu `batchNo > 1`).
     - **Đồng hồ đếm chờ (`.tabular-nums`, tính từ `serverTime` + độ trôi local để không lệch giờ máy):**
       - `< 5 phút`: nền tối trung tính, chữ sáng.
       - `>= 5 phút` và `< 10 phút`: dải đầu phiếu chuyển **vàng hổ phách** (`--color-status-warning`, chữ trắng/tối tương phản cao — `E03-REQ-03`).
       - `>= 10 phút`: dải đầu phiếu chuyển **đỏ cảnh báo** (`--color-status-danger`, chữ trắng, viền đỏ quanh phiếu).
  2. **Danh sách món trong phiếu:**
     - Mỗi dòng món là vùng bấm lớn (`min-h-[56px]`):
       - Số lượng to đậm (`×2`) + Tên món + `(Size L)`.
       - Topping nổi bật màu kem/vàng nhạt (`+ Kem muối, + Trân châu`).
       - Ghi chú khách đóng khung nổi bật (`Ghi chú: Ít ngọt, không đá`) để không pha nhầm.
       - Nút trạng thái 1 chạm bên phải (`min-h-[48px] min-w-[104px]`):
         - Khi `QUEUED`: nút `"Bắt đầu"` → gọi `PATCH /kds/items` chuyển `IN_PROGRESS`.
         - Khi `IN_PROGRESS`: nút màu xanh `"Xong"` → gọi `PATCH /kds/items` chuyển `DONE`.
         - Khi `DONE`: hiện dấu `✓ Xong` màu xanh, làm mờ nhẹ, **khóa bấm** (chỉ đi tới theo `BR-16`).
       - **Khi món bị hủy (`status === 'VOIDED'` theo `E03-REQ-04`):** dòng món hiện nền đỏ sẫm, chữ gạch ngang, huy hiệu nhấp nháy nhẹ `"ĐÃ HỦY — KHÔNG PHA"`, giữ lại đúng 10 phút theo dữ liệu server rồi tự biến mất; không có nút chuyển trạng thái.
  3. **Chân phiếu (thao tác cả phiếu 1 chạm):**
     - Nếu phiếu còn món `QUEUED`: nút `"Làm cả phiếu"` (chuyển tất cả món `QUEUED` sang `IN_PROGRESS`).
     - Nếu phiếu còn món `QUEUED` hoặc `IN_PROGRESS`: nút lớn màu xanh `"Xong cả phiếu"` (`min-h-[48px]`, chỉ gửi các món đang `IN_PROGRESS` sang `DONE`; nếu vẫn còn món `QUEUED`, hỏi hoặc chuyển thẳng tùy trạng thái — *Giả định A-03: khi phiếu có cả `QUEUED` và `IN_PROGRESS`, nút chân phiếu hiển thị `"Làm tất cả"` nếu chưa có món nào `IN_PROGRESS`, và hiển thị `"Xong cả phiếu"` để hoàn tất các món đang `IN_PROGRESS` hoặc gọi lần lượt `IN_PROGRESS` rồi `DONE` nếu backend chỉ cho chuyển từng bước theo `BR-16`*).
  4. **Ngăn kéo `"Báo hết món / Topping"` (`OutOfStockDrawer`, trượt từ bên phải, rộng `400px` trên 1024px+ / full màn hình trên 390px):**
     - 2 tab: `Món uống / Bánh` và `Topping`.
     - Ô tìm kiếm nhanh món/topping + danh sách kèm **nút bật/tắt 1 chạm** (`min-h-[44px]`: `"Còn hàng"` màu xanh ↔ `"Báo hết"` màu đỏ). Không hiện món `ARCHIVED`.
- **Thao tác và API gọi:**

| Thao tác | API | Đầu vào chính | Kết quả trên UI |
|---|---|---|---|
| Vào `/kds` | `API-40` `GET /kds/queue`, `API-43` `GET /events/stream` | — | Tải toàn bộ phiếu đang chờ, lưu `cursor` và độ lệch `serverTime`, mở SSE |
| Nhận phiếu mới có món chưa ACK | `API-42` `POST /kds/ack` | `{ itemIds }` | Ghi nhận thời điểm KDS nhận phiếu (`kdsAckAt` cho `OKR-2`), chạy nền không chặn thao tác |
| Nhận SSE `kds.changed` hoặc bộ đếm polling mỗi 2 giây | `API-40` `GET /kds/queue?since=<cursor>` | `cursor` | Nếu `changed: false`: giữ nguyên UI; nếu `changed: true`: cập nhật hàng đợi và phát âm thanh/hiệu ứng nhẹ cho phiếu mới |
| Chạm nút đổi trạng thái 1 món hoặc cả phiếu | `API-41` `PATCH /kds/items` | `{ itemIds, status: 'IN_PROGRESS' \| 'DONE' }` | Cập nhật trạng thái món ngay sau khi server xác nhận; khi mọi món `DONE` (không còn món hủy trong 10 phút), phiếu rời hàng đợi |
| Mở ngăn kéo `"Báo hết món"` | `API-10` `GET /catalog` | — | Tải danh sách món và topping hiện hành |
| Chạm công tắc Còn / Hết món hoặc topping | `API-13` `PATCH /catalog/items/:id/availability` hoặc `PATCH /catalog/modifiers/:id/availability` | `{ available: boolean }` | Cập nhật trạng thái ngay lập tức, phát `catalog.changed` sang POS trong ≤ 2 giây |

- **Trạng thái hiển thị:**
  - *Đang tải:* 3 thẻ phiếu skeleton nền `--color-kds-surface-card`.
  - *Trống:* thẻ giữa màn hình `"Hiện chưa có phiếu pha chế nào. Phiếu mới sẽ tự động hiện ngay tại đây."`
  - *Lỗi:* thanh cảnh báo đỏ trên cùng (tương phản cao trên nền tối) kèm nút `"Tải lại hàng đợi"`.
  - *Mất mạng / Đứt SSE (`E03-REQ-06`):*
    - Nếu chỉ đứt SSE nhưng API còn thông: tự chuyển sang polling mỗi **2 giây**, hiện nhãn vàng `"Đang đồng bộ dự phòng (2s)"` — Pha chế thao tác bình thường.
    - Nếu mất mạng hoàn toàn: giữ nguyên các phiếu đang hiển thị trên màn hình, hiện banner đỏ nổi bật `"Mất kết nối mạng — phiếu mới chưa thể tải về. Đang tự thử lại..."`, khóa tạm nút đổi trạng thái khi không gửi được và báo rõ nếu bấm lúc mất mạng.
- **Thông báo lỗi theo mã lỗi hợp đồng:**

| Mã lỗi | Khi nào | Thông báo tiếng Việt & xử lý UI |
|---|---|---|
| `409 INVALID_TRANSITION` | Cố chuyển ngược trạng thái (vd: `DONE → IN_PROGRESS`) hoặc món vừa bị hủy ở POS | `"Trạng thái món đã thay đổi ở quầy thu ngân hoặc đã hoàn tất. Hàng đợi vừa được cập nhật lại."` (tự gọi `GET /kds/queue`) |
| `409` *(món `ARCHIVED` trên `API-13` — xem mục 6)* | Món đã bị Quản lý ngừng kinh doanh (`ARCHIVED`) | `"Món này đã ngừng kinh doanh nên không thể bật/tắt trạng thái còn hàng."` (tự tải lại `GET /catalog`) |
| `401 AUTH_REQUIRED` / `403 FORBIDDEN` | Hết phiên hoặc sai quyền | Chuyển về `/login` hoặc báo không đủ quyền |

- **Khóa nút khi đang gửi:** Khóa riêng nút trạng thái của dòng món / phiếu đang gọi `PATCH /kds/items` (hoặc công tắc món đang gọi `API-13`) và hiện spinner nhỏ trên nút đó; các phiếu khác vẫn thao tác bình thường không bị đứng toàn màn hình.

---

### SCR-06: Quản trị thực đơn (`/admin/menu`)

- **Phục vụ:** `E01-REQ-08..10`, `BR-07`, `BR-08`.
- **Ai dùng:** `OWNER`, `MANAGER`. (`CASHIER`, `BARISTA` bị chặn bởi `RoleGuard`).
- **Bố cục:**
  - **1280px:**
    - Thanh điều hướng chung + thanh tab khu quản trị (`Thực đơn`, `Khu vực & Bàn`, `Nhân sự & PIN`, `Báo cáo`).
    - 3 tab con bên trong trang Thực đơn: **`Món uống & Bánh`** (mặc định) | **`Danh mục`** | **`Topping / Tùy chọn`**.
    - Tab `Món uống & Bánh`: thanh lọc (chọn danh mục, trạng thái `Tất cả / Còn bán / Hết hàng / Ngừng bán`, ô tìm tên/mã) + nút `"+ Thêm món"` (`min-h-[44px]`), bên dưới là bảng danh sách món (Mã món, Tên món, Danh mục, Giá gốc & các cỡ size, Trạng thái, Công tắc nhanh Còn/Hết, nút `Sửa`).
    - Tab `Danh mục` và Tab `Topping`: danh sách bảng + nút `"+ Thêm danh mục"` / `"+ Thêm topping"`.
  - **390px:**
    - 3 tab con ngang đầy đủ chiều rộng; bảng chuyển thành danh sách thẻ dọc (mỗi thẻ hiện tên, mã, giá, trạng thái, công tắc Còn/Hết và nút `Sửa` cao `44px`).
- **Thành phần chính:**
  1. 3 tab quản trị: Món, Danh mục, Topping.
  2. Công tắc nhanh bật/tắt Còn hàng ↔ Hết hàng (không hiện cho món `ARCHIVED`).
  3. Hộp thoại Thêm / Sửa Danh mục (`name`, `sortOrder`, `status: ACTIVE | HIDDEN`).
  4. Hộp thoại Thêm / Sửa Món (`code`, `name`, `categoryId`, `basePrice`, `status: AVAILABLE | OUT_OF_STOCK | ARCHIVED`, và danh sách **SizeOption** động: nút `"+ Thêm size"`, từng dòng gồm `name`, `extraPrice`, nút `Ẩn/Ngừng dùng size` chuyển thành `INACTIVE` để không phá hóa đơn cũ theo `BR-08`).
  5. Hộp thoại Thêm / Sửa Topping (`name`, `price`, công tắc `AVAILABLE | OUT_OF_STOCK`).
  6. Ghi chú nhỏ trong form sửa giá: *"Thay đổi tên hoặc giá chỉ áp dụng cho đơn mới, không làm thay đổi hóa đơn cũ (BR-08)."*
- **Thao tác và API gọi:**

| Thao tác | API | Đầu vào chính | Kết quả trên UI |
|---|---|---|---|
| Vào trang `/admin/menu` | `API-10` `GET /catalog?includeArchived=1` | — | Nạp toàn bộ danh mục, món (kèm size và món `ARCHIVED`), topping |
| Thêm / Sửa danh mục | `API-11` `POST /catalog/categories`, `PATCH /catalog/categories/:id` | `{ name, sortOrder?, status? }` | Đóng modal, toast thành công, tải lại catalog |
| Thêm / Sửa món & size | `API-12` `POST /catalog/items`, `PATCH /catalog/items/:id` | `{ code, name, categoryId, basePrice, sizes[], status? }` | Đóng modal, toast thành công, tải lại catalog |
| Thêm / Sửa topping | `API-12` `POST /catalog/modifiers`, `PATCH /catalog/modifiers/:id` | `{ name, price, status? }` | Đóng modal, toast thành công, tải lại catalog |
| Bật / Tắt hết hàng nhanh | `API-13` `PATCH /catalog/items/:id/availability`, `PATCH /catalog/modifiers/:id/availability` | `{ available }` | Cập nhật công tắc và badge ngay |

- **Trạng thái hiển thị:**
  - *Đang tải:* bảng skeleton 6 dòng.
  - *Trống:* `"Chưa có món nào trong mục này."` kèm nút `"+ Thêm món"` / `"+ Thêm danh mục"` / `"+ Thêm topping"`.
  - *Lỗi:* banner đỏ đầu trang hoặc thông báo lỗi ngay trong hộp thoại form.
  - *Mất mạng:* giữ nguyên hộp thoại và dữ liệu đang nhập, hiện thông báo `"Lỗi kết nối máy chủ. Vui lòng thử lưu lại."`
- **Thông báo lỗi theo mã lỗi hợp đồng:**

| Mã lỗi | Khi nào | Thông báo tiếng Việt & xử lý UI |
|---|---|---|
| `400 VALIDATION_ERROR` | Giá âm, tên trống, mã sai định dạng, thiếu danh mục | `"Vui lòng kiểm tra lại tên, mã món và giá bán (số nguyên VND ≥ 0)."` |
| `409 CODE_TAKEN` | Mã món bị trùng | `"Mã món này đã tồn tại. Vui lòng chọn mã khác."` (đánh dấu đỏ ô Mã món) |
| `409` *(món `ARCHIVED` ở `API-13`)* | Bật/tắt hết hàng cho món đã ngừng bán | `"Món đã ở trạng thái Ngừng bán. Hãy mở Sửa món để kích hoạt lại trước."` |
| `403 FORBIDDEN` / `404 NOT_FOUND` | Không đủ quyền hoặc mục đã bị thay đổi | Dùng thông báo chuẩn mục 1.10 |

- **Khóa nút khi đang gửi:** Khóa nút `"Lưu"` / `"Tạo mới"` và nút `"Hủy"` trong modal (nhãn `"Đang lưu..."`); khóa công tắc Còn/Hết của từng dòng trong lúc gọi `API-13`.

---

### SCR-07: Quản trị khu vực và bàn (`/admin/tables`)

- **Phục vụ:** `E01-REQ-11..12`, `BR-10`.
- **Ai dùng:** `OWNER`, `MANAGER`. (`CASHIER`, `BARISTA` bị chặn).
- **Bố cục:**
  - **1280px:**
    - Thanh điều hướng chung + thanh tab quản trị.
    - Bố cục 2 cột: **Cột trái (`340px`)** là danh sách **Khu vực** (`Tầng 1`, `Sân vườn`, `Tầng 2`) kèm nút `"+ Thêm khu vực"`, nút `Sửa` và trạng thái `Đang dùng / Tạm ngưng`; **Cột phải (phần còn lại)** là danh sách **Bàn** thuộc khu vực đang chọn kèm nút `"+ Thêm bàn"` và thẻ/bảng bàn (Tên bàn, Thứ tự, Trạng thái hoạt động, Trạng thái phục vụ hiện tại `Trống / Có khách`, nút `Sửa`).
  - **390px:**
    - Danh sách khu vực dạng thanh chọn/chip cuộn ngang ở trên + nút `"+ Khu vực"` và nút `"Sửa khu vực"`, bên dưới là danh sách thẻ bàn 1 cột.
- **Thành phần chính:**
  1. Danh sách khu vực với tổng số bàn và số bàn đang có khách.
  2. Hộp thoại Thêm / Sửa Khu vực (`name`, `sortOrder`, công tắc `active`).
  3. Bảng/thẻ danh sách bàn kèm chỉ báo rõ nếu bàn đang `OCCUPIED` (ghi chú không thể tắt khi đang có khách).
  4. Hộp thoại Thêm / Sửa Bàn (`name`, chọn `areaId`, `sortOrder`, công tắc `active`).
- **Thao tác và API gọi:**

| Thao tác | API | Đầu vào chính | Kết quả trên UI |
|---|---|---|---|
| Vào trang `/admin/tables` | `API-14` `GET /floor` *(xem mục 6 về `includeInactive`)* | — | Tải toàn bộ khu vực và bàn |
| Thêm / Sửa / Bật-tắt khu vực | `API-15` `POST /areas`, `PATCH /areas/:id` | `{ name, sortOrder?, active? }` | Đóng modal, toast thành công, tải lại `GET /floor` |
| Thêm / Sửa / Bật-tắt bàn | `API-16` `POST /tables`, `PATCH /tables/:id` | `{ name, areaId, sortOrder?, active? }` | Đóng modal, toast thành công, tải lại `GET /floor` |

- **Trạng thái hiển thị:**
  - *Đang tải:* skeleton 3 dòng khu vực bên trái, 6 dòng bàn bên phải.
  - *Trống:*
    - Chưa có khu vực: `"Chưa có khu vực nào. Hãy tạo khu vực đầu tiên (vd: Tầng 1)."`
    - Khu vực chưa có bàn: `"Khu vực này chưa có bàn nào."` + nút `"+ Thêm bàn"`.
  - *Lỗi / Mất mạng:* banner đỏ + giữ dữ liệu đang nhập trong modal để thử lại.
- **Thông báo lỗi theo mã lỗi hợp đồng:**

| Mã lỗi | Khi nào | Thông báo tiếng Việt & xử lý UI |
|---|---|---|
| `409 TABLE_OCCUPIED` | Tắt khu vực có bàn đang có khách hoặc tắt bàn đang có khách (`SUBMITTED`) | `"Không thể tạm ngưng vì đang có bàn phục vụ khách. Vui lòng thu tiền hoặc chuyển bàn trước."` |
| `409 NAME_TAKEN` | Trùng tên bàn (hoặc tên khu vực) | `"Tên này đã tồn tại. Vui lòng đặt tên khác."` |
| `400 VALIDATION_ERROR` | Tên trống hoặc thứ tự không hợp lệ | `"Vui lòng nhập tên hợp lệ và chọn khu vực."` |

- **Khóa nút khi đang gửi:** Khóa nút `"Lưu"` / `"Tạo mới"` trong modal với nhãn `"Đang lưu..."`.

---

### SCR-08: Quản trị nhân sự và mã PIN duyệt (`/admin/staff`)

- **Phục vụ:** `E01-REQ-04..07`, `BR-19`.
- **Ai dùng:**
  - `OWNER`: xem tất cả, tạo/sửa cả 4 vai trò (`OWNER`, `MANAGER`, `CASHIER`, `BARISTA`), cài/đổi mã PIN 6 số cho `OWNER` và `MANAGER`.
  - `MANAGER`: xem tất cả, **chỉ** tạo/sửa `CASHIER` và `BARISTA`; **không** có quyền đặt PIN (các dòng `OWNER`/`MANAGER` hiện nhãn `"Ngoài phạm vi"`).
  - `CASHIER`, `BARISTA`: bị chặn bởi `RoleGuard`.
- **Bố cục:** *(đã có nền triển khai tại `src/app/admin/staff/page.tsx`, đồng bộ thanh điều hướng chung và chiều cao nút ≥ 44px)*
  - **1280px:** Thanh điều hướng chung + thanh tab quản trị → tiêu đề + nút `"+ Thêm nhân sự"` → thanh lọc (`Vai trò`, `Trạng thái`, tổng tài khoản) → bảng 6 cột (`Họ tên`, `Tên đăng nhập`, `Vai trò`, `Trạng thái`, `Mã PIN duyệt`, `Thao tác`).
  - **390px:** Bộ lọc xếp 2 cột gọn; bảng chuyển thành danh sách thẻ nhân sự dọc, mỗi thẻ có nút `"Đặt/Đổi PIN"` (nếu là `OWNER`) và nút `"Sửa"` (`min-h-[44px]`).
- **Thành phần chính:**
  1. Thanh lọc theo vai trò và trạng thái (`ACTIVE` / `LOCKED`).
  2. Bảng/thẻ nhân sự với huy hiệu vai trò, huy hiệu trạng thái và tình trạng PIN (`Đã cài PIN` / `Chưa cài PIN` / `Không áp dụng`).
  3. Hộp thoại Thêm nhân sự (`CreateStaffModal`: `username`, `fullName`, `role`, `password >= 8 ký tự`, và `approvalPin` 6 số tùy chọn nếu là `OWNER` tạo `OWNER`/`MANAGER`).
  4. Hộp thoại Sửa nhân sự (`EditStaffModal`: `fullName`, `role`, `status`, mật khẩu mới tùy chọn; ghi chú nhỏ nếu khóa tài khoản thì mọi phiên đang mở sẽ bị đăng xuất ngay).
  5. Hộp thoại Đặt/Đổi mã PIN 6 số (`SetPinModal`, chỉ `OWNER` thấy).
- **Thao tác và API gọi:**

| Thao tác | API | Đầu vào chính | Kết quả trên UI |
|---|---|---|---|
| Vào trang / Đổi bộ lọc | `API-07` `GET /users?role&status` | `role?, status?` | Tải danh sách nhân sự |
| Tạo tài khoản | `API-07` `POST /users` | `{ username, fullName, role, password, approvalPin? }` | Đóng modal, hiện banner xanh, tải lại danh sách |
| Sửa / Khóa tài khoản | `API-07` `PATCH /users/:id` | `{ fullName?, role?, status?, password? }` | Đóng modal, hiện banner xanh, tải lại danh sách |
| Đặt / Đổi mã PIN 6 số | `API-07` `PUT /users/:id/pin` | `{ approvalPin }` | Đóng modal, hiện banner xanh, tải lại danh sách |

- **Trạng thái hiển thị:**
  - *Đang tải:* dòng `"Đang tải danh sách nhân sự..."` hoặc 5 dòng skeleton.
  - *Trống:* `"Chưa có nhân sự phù hợp bộ lọc."` + nút `"Xóa bộ lọc"`.
  - *Lỗi / Mất mạng:* banner đỏ trên trang hoặc chữ đỏ trong modal, giữ nguyên giá trị nhập.
- **Thông báo lỗi theo mã lỗi hợp đồng (và code hiện có):**

| Mã lỗi | Khi nào | Thông báo tiếng Việt & xử lý UI |
|---|---|---|
| `400 VALIDATION_ERROR` | Mật khẩu < 8 ký tự, PIN không đủ 6 chữ số, tên đăng nhập < 3 ký tự | `"Thông tin chưa hợp lệ (mật khẩu tối thiểu 8 ký tự, mã PIN gồm đúng 6 chữ số)."` |
| `403 FORBIDDEN_ROLE_SCOPE` | Quản lý cố tạo/sửa tài khoản `OWNER` hoặc `MANAGER` | `"Quản lý chỉ được tạo và chỉnh sửa tài khoản Thu ngân hoặc Pha chế."` |
| `403 FORBIDDEN` | Không phải `OWNER` nhưng gửi yêu cầu đặt PIN | `"Chỉ Chủ quán mới có quyền cài đặt mã PIN duyệt."` |
| `409 USERNAME_TAKEN` | Trùng tên đăng nhập | `"Tên đăng nhập đã tồn tại trong hệ thống."` |
| `409 LAST_ACTIVE_OWNER` | Khóa hoặc hạ vai trò Chủ quán hoạt động cuối cùng | `"Không thể khóa hoặc hạ quyền Chủ quán đang hoạt động cuối cùng."` |
| `400 PIN_NOT_SUPPORTED` | Đặt PIN cho `CASHIER` hoặc `BARISTA` | `"Chỉ tài khoản Chủ quán và Quản lý mới được cài đặt mã PIN duyệt."` |
| `404 USER_NOT_FOUND` | Tài khoản không còn tồn tại | `"Không tìm thấy tài khoản nhân sự."` |

- **Khóa nút khi đang gửi:** Khóa nút `"Tạo tài khoản"`, `"Lưu thay đổi"`, `"Lưu mã PIN"` trong lúc gửi (`"Đang lưu..."`); riêng `SetPinModal` khóa sẵn nút lưu cho tới khi nhập đủ 6 chữ số.

---

### SCR-09: Quản lý ca — Mở ca, Chốt ca mù & Giải trình (`/shift`)

- **Phục vụ:** `E04-REQ-01..04`, `BR-03`, `BR-13..15`, `INV-1`, `OKR-3`.
- **Ai dùng:**
  - `OWNER`, `MANAGER`, `CASHIER`: xem trạng thái ca hiện tại, Mở ca, Chốt ca mù, gửi Giải trình chênh lệch.
  - Riêng `OWNER` và `MANAGER`: thấy thêm tab `"Lịch sử ca"` gọi `API-54` (`GET /shifts`, `GET /shifts/:id`).
  - `BARISTA`: bị chặn bởi `RoleGuard`.
- **Bố cục:**
  - **1280px:**
    - Thanh điều hướng chung.
    - Nếu là `OWNER`/`MANAGER`: có 2 tab `"Ca hiện tại"` và `"Lịch sử ca"`. (`CASHIER` chỉ thấy phần `"Ca hiện tại"`).
    - Thẻ trung tâm (`max-w-2xl mx-auto`) hiển thị 1 trong 4 trạng thái nghiệp vụ rõ ràng (không lẫn lộn):
      1. **Cần giải trình ca vừa đóng (`pendingExplanation !== null`):** khối cảnh báo cam nổi bật hiện mã ca và mức chênh lệch (`variance`), ô nhập `"Lý do giải trình"` (`3..500` ký tự, bộ đếm ký tự) và nút `"Gửi giải trình"`. **Khóa/ẩn form Mở ca mới** với ghi chú `"Cần hoàn tất giải trình chênh lệch > 10.000 đ trước khi mở ca tiếp theo (BR-15)."`
      2. **Chưa có ca đang mở (`shift === null`, không có `pendingExplanation`):** form `"Mở ca làm việc mới"` gồm ô nhập `"Tiền đầu két (VND)"` (`>= 0`, gợi ý nút nhanh `500.000`, `1.000.000`, `2.000.000`) và nút chính `"Mở ca làm việc"`.
      3. **Đang có ca mở (`shift !== null`):**
         - Khối thông tin ca: Người mở ca (`openedByName`), Giờ mở ca (`openedAt`), Tiền đầu két (`openingCash`), Số bàn đang phục vụ (`openTableCount`).
         - **Tuyệt đối KHÔNG hiển thị tiền mặt sổ sách (`expectedCash`) hay doanh thu tiền mặt trong ca** (đảm bảo Chốt ca mù `E04-REQ-02`).
         - Nút `"Đi tới Quầy POS"` và nút `"Chốt ca mù"` (mở hộp thoại chốt ca).
      4. **Biên bản kết quả ngay sau khi bấm Chốt ca (nhận phản hồi `API-52`):**
         - Hiện bảng đối soát rõ ràng: `Tiền đầu két`, `Tiền mặt sổ sách (expectedCash)`, `Tiền thực đếm (countedCash)`, **`Chênh lệch (variance)`** (màu xanh nếu `|variance| <= 10.000 đ`, màu đỏ nếu `> 10.000 đ`).
         - Hiện bảng **"Bàn đang mở bàn giao ca sau (`handover[]`)"**: Mã đơn, Tên bàn, Tổng tiền (nếu trống hiện `"Không còn bàn đang mở"`).
         - Nếu `explanationRequired === true`: hiện ngay form bắt buộc nhập giải trình (giống trạng thái 1). Nếu `false`: hiện nút `"Xong — Mở ca mới khi cần"`.
  - **390px:** Thẻ full-width trừ lề `16px`, các số tiền xếp dạng danh sách nhãn trái – giá trị phải dễ đọc, nút `min-h-[48px]`.
- **Hộp thoại Chốt ca mù (`BlindCloseShiftModal`):**
  - Nhắc rõ: *"Nhập chính xác số tiền mặt thực tế đếm được trong két. Sau khi xác nhận, ca sẽ đóng ngay và không thể sửa số đếm (BR-15)."*
  - Nếu `openTableCount > 0`: hiện khung thông báo màu vàng `"Hiện còn X bàn trả sau đang mở — các bàn này sẽ được bàn giao tự động sang ca sau."`
  - Ô nhập `"Tiền mặt thực đếm (VND)"` + hiển thị chữ đọc số rõ ràng (`= 2.450.000 đ`).
  - Nút `"Xác nhận chốt ca"` (`min-h-[48px]`).
- **Thao tác và API gọi:**

| Thao tác | API | Đầu vào chính | Kết quả trên UI |
|---|---|---|---|
| Vào trang `/shift` | `API-50` `GET /shifts/current`, `API-43` `GET /events/stream` | — | Hiển thị đúng 1 trong 3 trạng thái đầu (Cần giải trình / Chưa mở / Đang mở) |
| Mở ca mới | `API-51` `POST /shifts/open` | `{ idempotencyKey, openingCash }` | Chuyển sang trạng thái Đang mở ca, toast `"Đã mở ca làm việc"`, hiện nút `"Đi tới POS"` |
| Xác nhận Chốt ca mù | `API-52` `POST /shifts/current/close` | `{ idempotencyKey, shiftId, countedCash }` | Đóng modal, hiển thị Biên bản đối soát mù + danh sách bàn bàn giao + form giải trình (nếu lệch > 10.000 đ) |
| Gửi giải trình chênh lệch | `API-53` `POST /shifts/:id/explanation` | `{ explanation }` | Toast `"Đã lưu giải trình"`, mở khóa chức năng Mở ca mới |
| Xem lịch sử ca (`OWNER`/`MANAGER`) | `API-54` `GET /shifts`, `GET /shifts/:id` | — | Bảng lịch sử ca (ca `OPEN` hiện `"Chờ chốt ca"` ở cột tiền sổ sách) + hộp thoại chi tiết ca |

- **Trạng thái hiển thị:**
  - *Đang tải:* thẻ skeleton 4 dòng thông tin.
  - *Trống (tab Lịch sử ca):* `"Chưa có ca làm việc nào được ghi nhận."`
  - *Lỗi:* thông báo đỏ rõ nguyên nhân trên đầu form/modal.
  - *Mất mạng:* giữ nguyên số tiền thực đếm / nội dung giải trình đã nhập và giữ `idempotencyKey`, hiện nút `"Thử gửi lại"`.
- **Thông báo lỗi theo mã lỗi hợp đồng:**

| Mã lỗi | Khi nào | Thông báo tiếng Việt & xử lý UI |
|---|---|---|
| `400 VALIDATION_ERROR` | Tiền đầu két / thực đếm âm hoặc không phải số nguyên; giải trình < 3 hoặc > 500 ký tự | `"Vui lòng nhập số tiền hợp lệ (≥ 0 đ) hoặc nội dung giải trình từ 3 đến 500 ký tự."` |
| `409 SHIFT_ALREADY_OPEN` | Mở ca khi thiết bị khác vừa mở ca trước | `"Hiện đã có ca làm việc đang mở. Hệ thống đã tải lại thông tin ca."` (gọi lại `GET /shifts/current`) |
| `409 EXPLANATION_REQUIRED` | Mở ca mới khi ca trước lệch > 10.000 đ chưa giải trình | `"Ca trước có chênh lệch trên 10.000 đ chưa giải trình. Vui lòng hoàn tất giải trình trước khi mở ca mới."` (gọi lại `GET /shifts/current`) |
| `409` *(ca đã đóng / đã giải trình — xem mục 6)* | Chốt ca đã đóng ở máy khác hoặc gửi giải trình lần 2 | `"Trạng thái ca đã thay đổi. Hệ thống đã cập nhật bản mới nhất."` |

- **Khóa nút khi đang gửi:** Khóa nút `"Mở ca làm việc"`, `"Xác nhận chốt ca"`, `"Gửi giải trình"` và khóa đóng modal chốt ca khi đang gọi API (`"Đang xử lý..."`), bảo toàn `idempotencyKey` cho `API-51` và `API-52`.

---

### SCR-10: Báo cáo và Nhật ký kiểm soát (`/admin/reports`)

- **Phục vụ:** `E04-REQ-05..07`, `BR-21`, `OKR-3`, `OKR-4`, `INV-5`.
- **Ai dùng:** `OWNER`, `MANAGER`. (`CASHIER` và `BARISTA` bị chặn `403` / chuyển hướng bởi `RoleGuard`).
- **Bố cục:**
  - **1280px:**
    - Thanh điều hướng chung + thanh tab quản trị.
    - **Thanh bộ lọc ngày chung** (áp dụng cho cả 4 tab): nút chọn nhanh (`Hôm nay`, `Hôm qua`, `7 ngày qua`, `Tháng này`) + 2 ô chọn ngày `Từ ngày (from)` – `Đến ngày (to)` theo múi giờ Việt Nam + nút `"Áp dụng"`.
    - **4 tab báo cáo:**
      1. **`Doanh thu`** (mặc định):
         - 4 thẻ KPI tổng quan: `Tổng doanh thu`, `Số đơn đã thu`, `Tổng giảm giá`, `Giá trị trung bình/đơn`.
         - Bố cục 2 cột: bảng `Theo phương thức thanh toán` (`Tiền mặt`, `VietQR`, `Thẻ` — số tiền + tỷ trọng %) và bảng `Theo ngày` (`byDay[]`).
         - Bảng `Theo ca làm việc` (`byShift[]`): bấm vào 1 ca mở hộp thoại chi tiết ca (`API-54 GET /shifts/:id`) để xem chênh lệch và giải trình.
      2. **`Món bán chạy`**: bảng xếp hạng theo số lượng bán (`STT`, `Tên món`, `Số lượng`, `Doanh thu trước giảm giá`) kèm ghi chú `"Doanh thu từng món tính trước giảm giá (E04-REQ-06)."`
      3. **`Đơn hủy & Món hủy`**: bảng tổng hợp cả đơn hủy và món hủy lẻ (`Mã đơn`, `Loại`, `Bàn / Mang đi`, `Giá trị`, `Lý do`, `Người hủy`, `Người duyệt PIN`, `Thời gian`).
      4. **`Nhật ký AuditLog`**: bộ lọc thêm theo loại hành động (`action`) + bảng chỉ đọc (`Thời gian`, `Hành động`, `Người thực hiện`, `Người duyệt`, `Đối tượng`, `Chi tiết`) + thanh phân trang (`Trước` / `Trang X / Y` / `Sau`, mỗi nút `min-h-[44px]`).
  - **390px:**
    - Chip chọn nhanh ngày cuộn ngang; 2 ô ngày xếp 2 cột.
    - 4 thẻ KPI xếp lưới `2×2`.
    - 4 tab báo cáo cuộn ngang; các bảng số liệu cho phép cuộn ngang gọn (`overflow-x-auto`) hoặc thẻ dọc đối với `Đơn hủy` và `AuditLog` để đọc đủ cột lý do không bị cắt chữ.
- **Thành phần chính:**
  1. Bộ lọc khoảng ngày chuẩn giờ Việt Nam (`YYYY-MM-DD`).
  2. 4 thẻ KPI với số lớn `.tabular-nums`.
  3. 4 bảng báo cáo tương ứng 4 tab + hộp thoại xem chi tiết ca (`API-54`).
  4. Thanh phân trang cho `AuditLog`.
- **Thao tác và API gọi:**

| Thao tác | API | Đầu vào chính | Kết quả trên UI |
|---|---|---|---|
| Mở tab `Doanh thu` / đổi ngày | `API-55` `GET /reports/revenue?from&to` | `from, to` | Hiển thị KPI + 3 bảng `byMethod`, `byDay`, `byShift` |
| Bấm vào 1 ca trong bảng `byShift` | `API-54` `GET /shifts/:id` | `id` | Mở modal chi tiết ca (đầu két, sổ sách, thực đếm, lệch, giải trình, bàn giao) |
| Mở tab `Món bán chạy` / đổi ngày | `API-56` `GET /reports/top-items?from&to` | `from, to` | Hiển thị bảng xếp hạng món theo số lượng |
| Mở tab `Đơn hủy & Món hủy` / đổi ngày | `API-57` `GET /reports/voids?from&to` | `from, to` | Hiển thị danh sách đơn/món hủy đầy đủ lý do và người duyệt |
| Mở tab `AuditLog` / lọc `action` / chuyển trang | `API-58` `GET /audit-logs?from&to&action&page` | `from, to, action?, page` | Hiển thị nhật ký bất biến có phân trang |

- **Trạng thái hiển thị:**
  - *Đang tải:* 4 thẻ KPI skeleton + bảng skeleton 6 dòng (tải riêng theo tab đang mở để phản hồi nhanh).
  - *Trống:*
    - Doanh thu / Món bán chạy: `"Chưa có đơn hàng đã thanh toán trong khoảng thời gian đã chọn."`
    - Đơn hủy: `"Không có đơn hủy hay món hủy nào trong khoảng thời gian này."`
    - AuditLog: `"Không có bản ghi nhật ký nào khớp bộ lọc."`
  - *Lỗi / Mất mạng:* banner đỏ ngay trong tab đang xem kèm nút `"Tải lại"`.
- **Thông báo lỗi theo mã lỗi hợp đồng:**
  - `400 VALIDATION_ERROR`: `"Khoảng ngày không hợp lệ (ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc)."`
  - `401 AUTH_REQUIRED`, `403 FORBIDDEN` (`"Báo cáo chỉ dành cho Chủ quán và Quản lý."`), `404 NOT_FOUND`, lỗi mạng.
- **Khóa nút khi đang gửi:** Khóa nút `"Áp dụng"` và các nút chuyển trang khi đang tải dữ liệu tab hiện tại.

---

### Ảnh món trên SCR-06, SCR-03 và SCR-11 (E05-REQ-04)

Ở SCR-06, chủ quán và quản lý dùng nút **Ảnh** của món đã lưu. Xem trước rồi xác nhận thêm, thay hoặc gỡ. Khi ảnh đã đổi ở phiên khác, tải bản mới trước khi sửa tiếp. Khi chưa rõ kết quả vì mất kết nối, tải lại để đối chiếu. Ở quầy và trang khách, dùng khung ảnh cố định, cắt vừa khung, tải khi cần và hiện hình minh họa nếu thiếu tệp hoặc không tải được. Vẫn đọc được tên, giá và nhãn tạm hết.

### SCR-11: Thực đơn cho khách vãng lai (`/menu`)

- **Phục vụ:** `E05-REQ-01..03`, `OQ-7`, `API-60`.
- **Ai dùng:** Khách vãng lai (công khai, không cần đăng nhập). Chỉ xem thực đơn, gọi món trực tiếp với nhân viên quán; **không có liên kết nào dẫn vào khu nhân viên** (`/login`, `/pos`, `/tables`, `/kds`, `/shift`, `/admin/*`).
- **Tiêu đề trang riêng cho khách:** Mặc định `"Thực đơn quán"`, cập nhật thành `"[Tên quán] — Thực đơn"` khi tải xong tên quán không rỗng (không hiện tiêu đề nội bộ POS & KDS).
- **Bố cục (chế độ sáng Nâu cà phê – Kem ấm, dùng token màu & phông có sẵn, không tràn ngang từ `360px`):**
  - **Phần đầu trang (`header`):** Nền `--color-brand-primary`, chữ `--color-brand-primary-fg`. Hiển thị tên quán (nếu tên quán rỗng thì hiện `"Thực đơn"`), địa chỉ quán (ẩn dòng nếu rỗng), hướng dẫn gọi món với nhân viên và giờ cập nhật gần nhất (`HH:mm`, `.tabular-nums`).
  - **Thanh tìm kiếm & nhảy nhanh danh mục (cố định đầu trang `sticky top-0`):**
    - Ô tìm kiếm món và topping hỗ trợ gõ không dấu tiếng Việt (`min-h-[44px]`), có nút `"Xóa"` (`min-h-[44px] min-w-[44px]`) khi đang có từ khóa.
    - Hàng chip danh mục cuộn ngang (`min-h-[44px]` mỗi nút) gồm các danh mục có món và chip `"Topping"` (nếu có topping) để cuộn nhanh tới từng khu vực.
  - **360px / 390px (điện thoại):** Lưới thẻ món `1 cột`, lưới topping `1 cột`, thanh chip danh mục cuộn ngang gọn trong vùng chứa, không tràn ngang toàn trang.
  - **768px / 1280px (máy tính bảng / máy tính):** Khung nội dung căn giữa `max-w-4xl`, lưới thẻ món `2 cột`, lưới topping `2–3 cột`.
- **Thành phần chính:**
  1. **Thẻ món:**
     - Món không có cỡ: hiển thị tên món và `basePrice` định dạng VND (`.tabular-nums`).
     - Món có cỡ (`sizes.length > 0`): hiển thị **giá cuối cùng của từng cỡ (`basePrice + extraPrice`)**, không bắt khách tự cộng.
     - Món hết hàng (`available: false`): nền `--color-surface-disabled`, chữ `--color-text-secondary` đạt tương phản WCAG AA, kèm huy hiệu chữ `"Tạm hết"` (`--color-status-danger-subtle` / `--color-status-danger-text`) — không chỉ dùng màu.
     - Không hiển thị mã món nội bộ, đơn hàng, thông tin ngân hàng hay số liệu/khuyến mãi/giờ mở cửa tự chế.
  2. **Khu riêng `"Topping thêm"`:** Liệt kê riêng danh sách topping kèm giá (`.tabular-nums`) và huy hiệu `"Tạm hết"` khi `available: false`.
- **Thao tác, đồng bộ và API gọi:**

| Thao tác | API | Kết quả trên UI |
|---|---|---|
| Mở trang `/menu` | `API-60` `GET /api/v1/public/menu` | Hiển thị tên quán, địa chỉ, danh mục, món và topping |
| Tự tải lại mỗi `30 giây` (khi tab đang mở) và ngay khi quay lại tab (`visibilitychange`) hoặc có mạng lại (`online`) | `API-60` `GET /api/v1/public/menu` | Tải nền êm: không nhảy trang, không xóa hay mất focus ô tìm kiếm; chặn phản hồi cũ ghi đè phản hồi mới bằng bộ đếm thứ tự + `AbortController` |
| Gõ tìm kiếm (có dấu hoặc không dấu) | Lọc cục bộ trên dữ liệu đã tải | Lọc đồng thời món và topping theo tên chuẩn hóa không dấu |
| Chạm chip danh mục / `"Topping"` | Cuộn mượt cục bộ | Cuộn tới đúng khu vực tương ứng (tôn trọng `prefers-reduced-motion`) |

- **Trạng thái hiển thị:**
  - *Đang tải lần đầu:* khung skeleton mô phỏng ô tìm kiếm, dãy chip danh mục và lưới thẻ món (`aria-busy="true"`).
  - *Lỗi mạng khi chưa có dữ liệu:* thẻ báo lỗi (`role="alert"`) kèm nút `"Thử lại"` (`min-h-[44px]`).
  - *Lỗi mạng khi đã có dữ liệu:* **giữ nguyên thực đơn đang hiển thị** và hiện banner cảnh báo (`role="alert"`) *"Thông tin đang hiển thị có thể chưa mới nhất"* kèm nút `"Thử lại"`.
  - *Thực đơn trống:* thông báo rõ ràng khi chưa có món và topping nào.
  - *Không tìm thấy món:* thông báo không có kết quả khớp từ khóa kèm nút `"Xóa tìm kiếm"` (`min-h-[44px]`) trả con trỏ về ô tìm kiếm.
  - *Tên quán rỗng:* tự dùng tiêu đề dự phòng `"Thực đơn"` (và tiêu đề tab `"Thực đơn quán"`).
- **Khả năng tiếp cận & bàn phím:** Mọi nút và ô nhập đạt tối thiểu `44px`, dùng được đầy đủ bằng bàn phím (`Tab`, `Enter`, `Space`) với viền `:focus-visible`, tương phản màu đạt WCAG AA.

---

## 3. Luồng chi tiết nghiệp vụ POS (`SCR-02`, `SCR-03`, `SCR-04`)

### 3.1 Kiểm tra điều kiện mở ca (`INV-1`, `BR-03`)

1. Ngay khi vào `/pos` hoặc `/tables`, hệ thống gọi `API-50 GET /shifts/current`.
2. Nếu `shift === null`:
   - Vẫn cho xem thực đơn và sơ đồ bàn, nhưng hiện **Banner cố định màu đỏ/cam** ở đầu màn hình:
     - Nếu `pendingExplanation !== null`: `"Ca trước chênh lệch > 10.000 đ chưa giải trình — chưa thể mở ca và bán hàng."` + nút `"Giải trình ngay"` (`/shift`).
     - Nếu không: `"Chưa mở ca làm việc — hãy mở ca trước khi tạo đơn hoặc thu tiền."` + nút `"Mở ca ngay"` (`/shift`).
   - Khóa nút `"Gửi pha chế"`, `"Gọi thêm"`, `"Thu tiền"`.
3. Nếu một thiết bị khác đóng ca trong lúc Thu ngân đang chọn món, SSE `shift.changed` cập nhật ngay trạng thái; nếu Thu ngân bấm gửi trước khi SSE tới, máy chủ trả `409 SHIFT_REQUIRED` và POS **giữ nguyên giỏ hàng** để mở ca xong gửi tiếp.

### 3.2 Luồng Trả trước (`PAY_FIRST`: Mang đi & Tại bàn trả trước)

Áp dụng cho `TAKEAWAY` (luôn `PAY_FIRST`, `BR-09`) và `DINE_IN` chọn chế độ `Trả trước` (ghi nhận `tableId` để ghi tên bàn trên phiếu KDS và hóa đơn nhưng **không giữ trạng thái `OCCUPIED`** theo `BR-10`).

1. Khi Thu ngân chọn món đầu tiên trên đơn mới, hệ thống ghi `draftStartedAt = new Date().toISOString()` (dùng đo `OKR-1`).
2. Thu ngân chọn các món (xem mục 3.4), tùy chọn thêm giảm giá (nếu có, mở `DiscountModal` — nhập lý do và PIN nếu cần).
3. Bấm `"Thu tiền & Gửi pha chế"` → mở `PaymentModal`:
   - Nếu chọn có phương thức **VietQR**: gọi `API-20 POST /orders/reserve-code` một lần cho phiên đơn nháp này để lấy trước mã `ORD-YYYYMMDD-NNNN` và dựng mã VietQR tĩnh (`E02-REQ-10`).
   - Nhập số tiền cho phương thức thanh toán (Tiền mặt / VietQR / Thẻ / Kết hợp).
4. Bấm `"Xác nhận thu tiền"`:
   - Gọi duy nhất `API-21 POST /orders` với `{ idempotencyKey, serviceType, paymentMode: 'PAY_FIRST', tableId?, orderCode?, draftStartedAt, items, discount?, payments }`.
   - Giao dịch tạo đơn `PAID` + lưu `Payment` + đẩy KDS trong 1 transaction (`BR-09`).
5. Thành công (`201`):
   - Tự kích hoạt in hóa đơn 80mm (`SCR-04`).
   - Hiện toast `"Đã thu [số tiền] và gửi phiếu sang KDS"` kèm nút `"In lại"` (trong 6 giây).
   - Xóa giỏ hàng, reset `draftStartedAt` và `idempotencyKey`, sẵn sàng đón khách tiếp theo.

### 3.3 Luồng Trả sau (`PAY_LATER`: Ngồi bàn)

1. Từ `/tables` chạm vào **Bàn trống** (vd: `B03`) → mở `/pos?tableId=<id>&mode=dine-in` (mặc định chọn `Trả sau`). Hoặc ngay tại `/pos` bấm chọn bàn trống.
2. Thu ngân chọn món → ghi `draftStartedAt` ở lần chạm món đầu tiên.
3. Bấm `"Gửi pha chế (Mở bàn B03)"`:
   - Gọi `API-21 POST /orders` với `{ idempotencyKey, serviceType: 'DINE_IN', paymentMode: 'PAY_LATER', tableId, draftStartedAt, items }` (không gửi `payments`).
4. Thành công (`201`):
   - Bàn chuyển thành `OCCUPIED`, phiếu lên KDS ngay (`<= 2 giây`).
   - Hiện toast `"Đã gửi đơn [ORD-...] bàn B03 sang KDS"`.
   - Tự chuyển về `/tables` hoặc giữ đơn ở chế độ xem (có nút nhanh `"Về sơ đồ bàn"` — *Giả định A-04: giữ lại màn hình đơn vừa mở để tiện kiểm tra hoặc bấm `"Về sơ đồ bàn"` / `"+ Đơn mới"` trong 1 chạm*).

### 3.4 Chọn size, topping và ghi chú (tối ưu số chạm)

- **Món KHÔNG có `SizeOption` đang `ACTIVE` và không cần topping:**
  - Chạm thẳng vào thẻ món → **thêm ngay 1 phần vào giỏ (1 chạm)**, không bật modal. Nếu muốn thêm topping hoặc ghi chú cho dòng đó, bấm nút `"Sửa"` ngay trên dòng giỏ hàng để mở `ItemConfigModal`.
- **Món CÓ `SizeOption` đang `ACTIVE`:**
  - **Phương án tối ưu tốc độ:** chạm thẻ món → mở `ItemConfigModal` (chọn sẵn size `ACTIVE` đầu tiên/nhỏ nhất, số lượng `1`), người dùng chỉ cần bấm chọn size (nếu đổi), chạm các chip topping muốn thêm (tắt/bật 1 chạm, mỗi chip hiện giá `+10.000 đ`), gõ ghi chú nhanh (hoặc chọn chip ghi chú nhanh phổ biến không phải tính năng ngoài mà là gợi ý điền text sẵn vào ô `note` như `Ít đá`, `Ít ngọt`, `Đá riêng` — chỉ điền text vào `note <= 150` ký tự) rồi bấm `"Thêm vào đơn — 45.000 đ"`.
  - **Món đã có trong giỏ nháp:** bấm `+` / `-` ngay trên dòng món để tăng/giảm số lượng (giảm từ `1` về `0` sẽ bỏ dòng khỏi giỏ nháp).
  - **Ràng buộc:** giới hạn `1..50` mỗi dòng, tối đa `30` dòng mỗi lần gửi (`API-21`), `note` tối đa `150` ký tự; món/topping `OUT_OF_STOCK` hiển thị mờ và khóa chọn (`INV-3`).

### 3.5 Gọi thêm món (`API-23`)

1. Mở đơn `SUBMITTED` từ `/tables` (hoặc đang xem đơn đó ở `/pos`).
2. Các món cũ đã gửi được hiển thị ở nhóm `"Đã gửi pha chế"` (chỉ đọc giá/size, hiện trạng thái pha `Chờ / Đang làm / Xong`).
3. Thu ngân chạm chọn món mới ở cột thực đơn → món mới vào nhóm `"Món gọi thêm (chưa gửi)"`.
4. Nếu đơn hiện đang có giảm giá (`discountAmount > 0`), hiện dòng nhắc màu vàng trên nút gọi thêm: *"Đơn đang có giảm giá — khi gọi thêm món, giảm giá cũ sẽ tự động gỡ để duyệt lại (BR-05)."*
5. Bấm `"Gọi thêm X món"` → gọi `API-23 POST /orders/:id/items` với `{ idempotencyKey, version, items }`.
6. Thành công: các món mới thành lượt `batchNo` mới trên KDS, giữ nguyên giá và trạng thái các món cũ (`E02-REQ-03`).

### 3.6 Giảm giá và Hủy món / Hủy đơn có duyệt PIN (`INV-4`, `BR-02`, `BR-04..06`, `BR-19`)

- **Quy tắc hiển thị ô nhập PIN trong hộp thoại:**
  - Tính mức phần trăm quy đổi trước khi gửi:
    - Giảm theo `%`: `pct = value`; tiền giảm dự kiến = `Math.round((subtotal * value) / 100 / 1000) * 1000` (làm tròn nửa lên tới `1.000 đ`, không vượt `subtotal` theo `BR-02`).
    - Giảm theo `Số tiền`: kiểm tra `value * 100 > subtotal * 20` để biết có vượt `20%` không (`BR-04`).
  - **Ai cần nhập PIN?**
    - `OWNER`: **tự duyệt mọi mức giảm giá và mọi thao tác hủy** (không hiện ô PIN, chỉ nhập lý do `3..200` ký tự).
    - `MANAGER`: tự duyệt giảm `<= 20%` và hủy món/đơn; nếu giảm **`> 20%`** thì **hiện khung chọn người duyệt `OWNER` + nhập PIN 6 số của Chủ quán**.
    - `CASHIER`: **mọi giảm giá và mọi hủy món/đơn đã gửi đều bắt buộc chọn người duyệt và nhập PIN 6 số** (nếu giảm `<= 20%` hoặc hủy: chọn `MANAGER` hoặc `OWNER`; nếu giảm `> 20%`: chỉ hiện `OWNER`).
- **Gỡ giảm giá:** nút `"Gỡ giảm giá"` trên đơn `SUBMITTED` gọi `API-24` với `discount: null`, **không cần PIN** (chỉ xác nhận 1 lần).
- **Hủy món lẻ (`API-25`) và Hủy cả đơn (`API-26`):**
  - Chỉ áp dụng cho đơn `SUBMITTED` và món chưa `VOIDED`.
  - Mở `VoidModal`: hiện tên món (hoặc toàn bộ đơn + tổng tiền), ô `"Lý do hủy"` (bắt buộc `3..200` ký tự) + khung PIN nếu cần.
  - Nếu món đang hủy là **món chưa hủy cuối cùng của đơn**, hiện cảnh báo đỏ nổi bật: *"Đây là món cuối cùng — hủy món này sẽ hủy toàn bộ đơn và trả bàn về trạng thái Trống (BR-06)."*
  - Gửi thành công: món hủy hiện gạch ngang trên POS và gửi cảnh báo sang KDS trong 10 phút (`E03-REQ-04`); nếu đơn đang có giảm giá, giảm giá cũ tự động gỡ (`BR-05`).

### 3.7 Chuyển bàn, Tách bàn, Gộp bàn (`API-27`, `API-28`, `API-29`, `BR-11`)

Các nút chỉ hiển thị khi đang mở đơn `SUBMITTED` tại bàn (`PAY_LATER`) và **không có món gọi thêm chưa gửi** (nếu đang có món nháp chưa gửi, nhắc `"Hãy gửi hoặc xóa món gọi thêm trước khi thao tác bàn"`).
Nếu đơn nguồn (hoặc đơn đích khi gộp) đang có giảm giá, hiện cảnh báo vàng: *"Giảm giá hiện tại sẽ được gỡ sau khi tách/gộp bàn và cần duyệt lại (BR-05)."*

1. **Chuyển bàn (`API-27`):**
   - Mở modal chọn 1 bàn từ danh sách bàn `active = true` và `status = EMPTY` (lọc từ `GET /floor`).
   - Xác nhận → gọi `POST /orders/:id/transfer` `{ idempotencyKey, version, tableId }` → giữ nguyên trạng thái pha chế, cập nhật tên bàn trên đơn.
2. **Tách bàn (`API-28`):**
   - Mở modal 2 bước trong cùng 1 khung:
     - Bước 1: Chọn 1 bàn đích đang `EMPTY`.
     - Bước 2: Chọn các dòng món chưa `VOIDED` và số lượng muốn tách (`1 .. item.quantity`).
   - Kiểm tra ngay trên UI: tổng số lượng còn lại ở bàn cũ phải **≥ 1 món** (`BR-11`); nếu người dùng chọn tách hết toàn bộ món, khóa nút `"Xác nhận tách"` và gợi ý `"Muốn chuyển toàn bộ món, hãy dùng chức năng Chuyển bàn."`
   - Gọi `POST /orders/:id/split` `{ idempotencyKey, version, tableId, items }` → nhận `{ order, newOrder }`, hiện toast có nút `"Mở bàn mới"`.
3. **Gộp bàn (`API-29`):**
   - Mở modal chọn 1 bàn đích đang `OCCUPIED` (khác bàn hiện tại, có đơn `SUBMITTED`).
   - Khi chọn bàn đích, gọi `GET /orders/:targetOrderId` để lấy `targetVersion` mới nhất và hiển thị tóm tắt: `"Gộp [Bàn B03 — 85.000 đ] vào [Bàn B05 — 120.000 đ] → Tổng sau gộp: 205.000 đ"`.
   - Gọi `POST /orders/:id/merge` `{ idempotencyKey, version, targetOrderId, targetVersion }` → đơn nguồn thành `MERGED` (không tính là đơn hủy), bàn nguồn thành `EMPTY`, chuyển màn hình sang đơn đích đã gộp.

### 3.8 Thu tiền kết hợp, tính tiền thối và VietQR (`API-20`, `API-21`, `API-30`, `API-31`, `BR-12`)

Trong `PaymentModal`, bố cục chia 2 phần rõ ràng (trái/trên: tổng cần thu & danh sách khoản thanh toán; phải/dưới: bàn phím tiền nhanh hoặc mã VietQR):

1. **Mặc định khi mở hộp thoại:** tự tạo 1 dòng thanh toán **`Tiền mặt`** với `amount = order.total` và `receivedAmount = order.total` (nếu khách đưa đúng tiền, chỉ cần **1 chạm `"Xác nhận thu tiền"`**).
2. **Chế độ nhanh 1 phương thức:** 3 nút lớn `min-h-[48px]` ở đầu modal: `Tiền mặt` | `VietQR` | `Thẻ`. Bấm nút nào sẽ chuyển khoản mặc định sang phương thức đó với đủ số tiền `order.total`.
3. **Chế độ thu tiền kết hợp:**
   - Bấm `"+ Thêm phương thức"` để thêm dòng thứ 2 (hoặc thứ 3).
   - Khi sửa số tiền dòng 1 (ví dụ tổng `200.000 đ`, dòng 1 Tiền mặt sửa thành `100.000 đ`), dòng 2 tự động gợi ý đúng phần còn thiếu (`100.000 đ`) để không phải nhẩm tay.
   - Hiện thanh kiểm soát ngay phía dưới:
     - `Tổng cần thu: 200.000 đ`
     - `Đã phân bổ: 200.000 đ` (xanh khi khớp, đỏ kèm `"Còn thiếu XX đ"` hoặc `"Vượt quá XX đ"` khi lệch — khóa nút xác nhận nếu chưa khớp `BR-12`).
4. **Chi tiết theo từng phương thức:**
   - **Tiền mặt (`CASH`):**
     - Ô `"Số tiền thanh toán"` (mặc định bằng phần còn thiếu) và ô `"Khách đưa (receivedAmount)"`.
     - Dãy nút mệnh giá tiền nhanh VN (`Đủ tiền`, `50.000`, `100.000`, `200.000`, `500.000` — cộng hoặc đặt trực tiếp vào `receivedAmount`).
     - Khung **`Tiền thối = receivedAmount - amount`** hiển thị cỡ chữ lớn `20px` đậm màu xanh (`--color-status-success-text`). Nếu `receivedAmount < amount`, hiện lỗi đỏ `"Tiền khách đưa phải lớn hơn hoặc bằng số tiền mặt cần thu."` và khóa nút xác nhận.
   - **Chuyển khoản VietQR (`VIETQR`):**
     - Kiểm tra `store.vietQr` từ `API-31 GET /store`:
       - Nếu `store.vietQr === null`: hiện khung cảnh báo đỏ `"Chưa cấu hình tài khoản ngân hàng VietQR cho quán. Vui lòng thu bằng Tiền mặt hoặc Thẻ."` — **tuyệt đối không hiện mã QR giả (`E02-REQ-10`)**, khóa chọn xác nhận với dòng VietQR.
       - Nếu đã cấu hình: lấy mã đơn (`order.code` nếu Trả sau, hoặc gọi `API-20 POST /orders/reserve-code` nếu Trả trước mới), dựng chuỗi EMVCo VietQR đúng chuẩn CRC16 kèm đúng số tiền `amount` và nội dung chuyển khoản là mã `ORD-...`, hiển thị mã QR kích thước `200×200px` kèm thông tin tài khoản, số tiền và mã `ORD-...` để đối chiếu.
       - Thu ngân kiểm tra tiền đã vào tài khoản quán rồi bấm xác nhận thủ công.
   - **Thẻ máy ngoài (`CARD`):**
     - Ô nhập bắt buộc `"Mã tham chiếu / số hóa đơn máy POS thẻ"` (`reference`, không để trống theo `BR-12`).
5. **Xác nhận và in 80mm:**
   - Bấm `"Xác nhận thu tiền"` → gọi `API-21` (nếu Trả trước mới) hoặc `API-30` (nếu Trả sau).
   - Thành công → mở in `SCR-04` và hiển thị tóm tắt tiền thối lớn trong 5 giây (hoặc tới khi Thu ngân bấm `"Đơn tiếp theo"`).

### 3.9 Mục tiêu tốc độ ≤ 30 giây cho đơn 3 món (`OKR-1`, `NFR-01`) — Đếm số chạm tối thiểu

**Kịch bản A — Đơn Mang đi trả trước, 3 món (1 món không size, 2 món có size/topping), thanh toán Tiền mặt (khách đưa 200.000 đ):**

| Bước | Thao tác của Thu ngân | Số chạm | Thời gian ước tính |
|---|---|:---:|---|
| 1 | Ở sẵn `/pos` chế độ `Mang đi`, chạm món 1 (không size, vd: Bánh sừng bò) → vào thẳng giỏ | 1 | ~2s |
| 2 | Chạm món 2 (có size) → chọn size L → chạm `"Thêm vào đơn"` | 3 | ~5s |
| 3 | Chạm món 3 (có size + 1 topping) → giữ size mặc định, chạm chip topping → chạm `"Thêm vào đơn"` | 3 | ~6s |
| 4 | Chạm `"Thu tiền & Gửi pha chế"` | 1 | ~2s |
| 5 | Chạm nút tiền nhanh `"200.000"` (hiện tiền thối ngay) | 1 | ~2s |
| 6 | Chạm `"Xác nhận thu tiền"` (gọi API + hiện in 80mm) | 1 | ~3s |
| **Tổng** | **Hoàn tất đơn 3 món có size/topping + tiền thối** | **10 chạm** *(7 chạm nếu 3 món không size)* | **~20 giây (đạt chuẩn Good ≤ 30 giây)** |

**Kịch bản B — Đơn Ngồi bàn trả sau từ sơ đồ bàn, 3 món (2 món không size, 1 món có size), gửi KDS:**

| Bước | Thao tác của Thu ngân | Số chạm | Thời gian ước tính |
|---|---|:---:|---|
| 1 | Từ `/tables`, chạm bàn trống `B03` → vào `/pos` đã gắn bàn `B03` | 1 | ~2s |
| 2 | Chạm món 1 (không size) → vào thẳng giỏ | 1 | ~2s |
| 3 | Chạm món 2 (không size) → vào thẳng giỏ | 1 | ~2s |
| 4 | Chạm món 3 (có size) → chọn size L → chạm `"Thêm vào đơn"` | 3 | ~5s |
| 5 | Chạm `"Gửi pha chế (Mở bàn B03)"` | 1 | ~2s |
| **Tổng** | **Mở bàn 3 món và đẩy KDS** | **7 chạm** | **~13 giây (đạt chuẩn Excellent ≤ 20 giây)** |

**Kỹ thuật UX bắt buộc để giữ tốc độ ≤ 30 giây:**
1. Không bật hộp thoại thừa cho món không có `SizeOption` (1 chạm thêm thẳng vào giỏ).
2. Tự chọn sẵn `SizeOption` đầu tiên khi mở `ItemConfigModal`.
3. Chuyển danh mục và tìm kiếm chạy hoàn toàn trên dữ liệu `GET /catalog` đã nạp sẵn (0ms độ trễ mạng).
4. Mặc định sẵn phương thức `Tiền mặt` bằng đúng `total` + 5 nút mệnh giá nhanh (`Đủ tiền`, `50k`, `100k`, `200k`, `500k`).
5. Không yêu cầu xác nhận kép thừa ở các bước an toàn (chỉ xác nhận ở thao tác có rủi ro: Hủy món/đơn, Chốt ca mù, Gộp bàn).

---

## 4. Danh sách thành phần dùng chung (`src/components/`)

Tổ chức gọn theo nhóm để triển khai sạch ở Giai đoạn 3, không trộn logic gọi server vào component hiển thị thuần:

| Đường dẫn dự kiến | Trạng thái | Công dụng & Props chính | Màn hình sử dụng |
|---|---|---|---|
| `src/components/auth/role-guard.tsx` | **Đã có** | Kiểm tra phiên `/api/v1/auth/me` và vai trò `allowedRoles`, hỗ trợ `surface="light" \| "kds"` | Tất cả trừ `SCR-01` |
| `src/components/layout/app-shell.tsx` | Mới | Khung thanh điều hướng chung theo vai trò (desktop 1280px + drawer & bottom tab 390px), badge trạng thái ca, nút Đăng xuất | `SCR-02`, `SCR-03`, `SCR-06..10` |
| `src/components/layout/admin-tabs.tsx` | Mới | Thanh tab phụ chuyển nhanh giữa Thực đơn, Bàn, Nhân sự, Báo cáo | `SCR-06`, `SCR-07`, `SCR-08`, `SCR-10` |
| `src/components/ui/money-text.tsx` | Mới | Định dạng tiền VND (`35.000 đ`), hỗ trợ `signed` (`+`/`-`) và lớp `.tabular-nums` + hàm thuần `formatVnd()` | `SCR-02..04`, `SCR-06`, `SCR-09`, `SCR-10` |
| `src/components/ui/status-badge.tsx` | Mới | Huy hiệu trạng thái thống nhất (`success`, `warning`, `danger`, `accent`, `neutral`) theo biến CSS | Tất cả `SCR-02..10` |
| `src/components/ui/feedback-banner.tsx` | Mới | Banner cảnh báo / lỗi / thông tin đầu trang có nút hành động và nút đóng | Tất cả `SCR-01..10` |
| `src/components/ui/toast-provider.tsx` | Mới | Quản lý toast tự ẩn 4 giây ở góc trên, không che nút thanh toán đáy | `SCR-02..10` |
| `src/components/ui/modal-dialog.tsx` | Mới | Hộp thoại dùng chung: modal giữa màn hình (1280px) ↔ bottom sheet (390px), hỗ trợ `locked` khi đang gửi, `dismissible`, focus trap | `SCR-03..10` |
| `src/components/ui/empty-state.tsx` | Mới | Khối hiển thị trạng thái trống thống nhất (tiêu đề, mô tả, nút hành động tùy chọn) | `SCR-02`, `SCR-03`, `SCR-05..10` |
| `src/components/ui/skeleton-block.tsx` | Mới | Khung chờ tải dữ liệu cho thẻ bàn, thẻ món, dòng bảng, phiếu KDS (hỗ trợ nền sáng và tối) | `SCR-02`, `SCR-03`, `SCR-05..10` |
| `src/components/ui/connection-badge.tsx` | Mới | Chỉ báo kết nối SSE / Polling 2s / Mất mạng kèm nút tải lại thủ công | `SCR-02`, `SCR-03`, `SCR-05`, `SCR-09` |
| `src/components/ui/currency-input.tsx` | Mới | Ô nhập số tiền nguyên VND (`inputMode="numeric"`), hiển thị định dạng `35.000 đ` ngay bên dưới và nút mệnh giá nhanh tùy chọn | `SCR-03`, `SCR-06`, `SCR-09` |
| `src/components/shift/shift-guard-banner.tsx` | Mới | Banner cảnh báo chưa mở ca hoặc ca trước chưa giải trình, nối trực tiếp tới `/shift` | `SCR-02`, `SCR-03` |
| `src/components/pos/table-card.tsx` | Mới | Thẻ bàn hiển thị trạng thái `EMPTY`/`OCCUPIED`, tổng tiền, thời gian ngồi, tiến độ `doneCount/itemCount` | `SCR-02`, `SCR-03` (modal chọn bàn) |
| `src/components/pos/item-config-modal.tsx` | Mới | Hộp thoại chọn size, topping, số lượng `1..50` và ghi chú `<= 150` ký tự | `SCR-03` |
| `src/components/pos/pin-approval-fields.tsx` | Mới | Khối chọn người duyệt (`API-05`) + nhập PIN 6 số + đếm ngược khóa 5 phút (`429 PIN_LOCKED`), nhúng vào modal giảm giá và hủy | `SCR-03` |
| `src/components/pos/discount-modal.tsx` | Mới | Hộp thoại áp dụng giảm giá (`%` / số tiền), tự tính làm tròn `1.000 đ`, tự quyết định có cần PIN `MANAGER`/`OWNER` hay không | `SCR-03` |
| `src/components/pos/void-modal.tsx` | Mới | Hộp thoại hủy 1 món hoặc hủy cả đơn kèm lý do `3..200` ký tự, cảnh báo món cuối và nhúng `PinApprovalFields` | `SCR-03` |
| `src/components/pos/table-operation-modal.tsx` | Mới | Hộp thoại Chuyển bàn, Tách bàn (chọn món & SL) và Gộp bàn | `SCR-03` |
| `src/components/pos/payment-modal.tsx` | Mới | Hộp thoại thanh toán đơn lẻ và kết hợp (`CASH`, `VIETQR`, `CARD`), nút tiền nhanh, tính tiền thối | `SCR-03` |
| `src/components/pos/vietqr-card.tsx` | Mới | Tạo chuỗi EMVCo VietQR chuẩn CRC16 từ `API-31` + hiển thị mã QR SVG và thông tin chuyển khoản | `SCR-03` |
| `src/components/print/receipt-80mm.tsx` | Mới | Mẫu hóa đơn nhiệt 80mm (`@media print`) + hộp thoại xem trước khi in lại | `SCR-04` (dùng trong `SCR-03`) |
| `src/components/kds/kds-ticket-card.tsx` | Mới | Thẻ phiếu pha chế nền tối, đồng hồ SLA 5/10 phút, nút 1 chạm từng món/cả phiếu, cảnh báo món hủy 10 phút | `SCR-05` |
| `src/components/kds/out-of-stock-drawer.tsx` | Mới | Ngăn kéo báo hết món / topping 1 chạm trên KDS | `SCR-05` |
| `src/components/menu/public-menu-view.tsx` | Mới | Giao diện thực đơn công khai cho khách vãng lai (tìm không dấu, nhảy danh mục, giá cuối theo cỡ, khu topping, tự làm mới 30 giây & khi quay lại tab) | `SCR-11` |
| `src/components/menu/public-menu-utils.ts` | Mới | Hàm thuần chuẩn hóa tìm không dấu, tính giá cuối theo cỡ, định dạng VND, lọc thực đơn và kiểm tra dữ liệu `API-60` | `SCR-11` |

---

## 5. Giả định thiết kế (Assumptions)

Các điểm chưa chốt chi tiết ở tài liệu nguồn được chọn theo phương án đơn giản nhất để không chặn thiết kế:

| Mã | Màn hình | Giả định đã chọn | Lý do |
|---|---|---|---|
| **A-01** | `SCR-01` | Giữ nguyên trang mặc định sau đăng nhập theo `src/modules/auth/policy.ts` (`OWNER`/`MANAGER` → `/admin/staff`, `CASHIER` → `/pos`, `BARISTA` → `/kds`) | Nhất quán với code Epic 1 đang có |
| **A-02** | `SCR-04` | Khi in lại từ danh sách đơn đã thu, in thêm dòng nhỏ `(Bản in lại)` dưới tiêu đề hóa đơn | Giúp phân biệt hóa đơn gốc và bản in lại, dễ kiểm soát thất thoát |
| **A-03** | `SCR-05` | Nút thao tác nhanh ở chân phiếu KDS chỉ gửi các món ở cùng trạng thái kế tiếp hợp lệ (`QUEUED → IN_PROGRESS`, rồi `IN_PROGRESS → DONE`) theo đúng ràng buộc 1 chiều `BR-16` | Không vi phạm `409 INVALID_TRANSITION` của `API-41` |
| **A-04** | `SCR-03` | Sau khi gửi đơn `PAY_LATER` (mở bàn), giữ màn hình tại đơn vừa mở với nút `"Về sơ đồ bàn"` nổi bật để Thu ngân kiểm tra lại hoặc chuyển bàn khác trong 1 chạm | Giảm nguy cơ gửi nhầm không kịp phát hiện, vẫn linh hoạt |
| **A-05** | `SCR-03` | Hiển thị mã QR VietQR bằng bộ sinh SVG thuần TypeScript (không cài thêm thư viện ngoài); nếu cần thêm thư viện tạo QR ở Giai đoạn 3 sẽ xin duyệt Hoàng theo `AGENTS.md` | Tuân thủ luật không tự thêm thư viện |
| **A-06** | `SCR-04` | Tên nhân viên trên hóa đơn 80mm tạm hiển thị `createdByName` (hoặc tên người thu nếu bổ sung `paidByName` ở mục 6) | Khớp đúng `OrderDto` hiện tại trong `HOP-DONG-API.md` |

---

## 6. Cần bổ sung API

Đối chiếu giữa yêu cầu 10 màn hình (`SCR-01..10`) và [HOP-DONG-API.md](./HOP-DONG-API.md), các điểm sau cần Architect (Claude) và Backend (Codex) bổ sung hoặc làm rõ trước khi code Giai đoạn 3:

| # | API liên quan | Màn hình ảnh hưởng | Điểm đang thiếu trong hợp đồng API | Đề xuất bổ sung gọn nhất |
|---|---|---|---|---|
| 1 | `API-02` `POST /auth/login` | `SCR-01` | Chưa có mã lỗi `429 LOGIN_LOCKED` (kèm `details.remainingSeconds`) cho quy tắc `BR-20` (sai mật khẩu 5 lần khóa 5 phút) | Bổ sung `429 LOGIN_LOCKED` với `details: { remainingSeconds, lockedUntil }` tương tự `PIN_LOCKED` |
| 2 | `API-13` `PATCH /catalog/*/availability` | `SCR-05`, `SCR-06` | Hợp đồng ghi `Món ARCHIVED thì 409` nhưng chưa đặt tên mã lỗi cụ thể | Chốt mã `409 ITEM_ARCHIVED` |
| 3 | `API-14` `GET /floor` | `SCR-02`, `SCR-07` | Chưa rõ có trả về khu vực/bàn đang tắt (`active: false`) hay không; `SCR-07` cần thấy cả mục đã tắt để bật lại, còn `SCR-02` chỉ hiện mục đang hoạt động | Hỗ trợ `?includeInactive=1` (chỉ `O, M`, giống `API-10`) hoặc ghi rõ luôn trả đủ kèm cờ `active` |
| 4 | `API-11`, `API-12`, `API-15` | `SCR-06`, `SCR-07` | Chưa nêu mã lỗi khi trùng tên Danh mục, Topping hoặc Khu vực (`API-16` đã có `NAME_TAKEN`) | Thống nhất dùng `409 NAME_TAKEN` cho cả 3 nhóm nếu backend kiểm tra trùng tên |
| 5 | `API-21` `POST /orders` | `SCR-03` | Cho phép truyền `discount` và `orderCode` nhưng chưa liệt kê các mã lỗi liên quan: lỗi duyệt PIN (`403 APPROVAL_REQUIRED`, `403 APPROVER_ROLE_INSUFFICIENT`, `403 APPROVER_LOCKED_OR_NO_PIN`, `401 PIN_INVALID`, `429 PIN_LOCKED`) và lỗi `orderCode` hết hạn/đã dùng | Liệt kê đầy đủ nhóm lỗi duyệt PIN (dùng chung cho `API-21`, `API-24`, `API-25`, `API-26`) và mã `409 ORDER_CODE_INVALID` (nếu `orderCode` không hợp lệ/đã dùng) |
| 6 | `API-22` `GET /orders` | `SCR-03`, `SCR-04` | Chỉ ghi `{ items, total, page, pageSize }` nhưng chưa chốt danh sách trường của từng phần tử `items[]` cho ngăn kéo "Đơn đã thu hôm nay" để in lại hóa đơn | Chốt tối thiểu: `{ id, code, status, serviceType, tableName, total, paidAt, submittedAt, createdByName, itemCount }` |
| 7 | `API-22`, `OrderDto` | `SCR-03`, `SCR-04` | `OrderDto` mục 4 chưa có `mergedIntoOrderId` (đã có trong bảng `Order` mục 3) và `paidByName` (cho đơn bàn giao ca trước, ca sau thu tiền) | Thêm `mergedIntoOrderId: string \| null` (để POS tự chuyển sang đơn đích nếu mở nhầm đơn đã gộp) và tùy chọn `paidByName: string \| null` |
| 8 | `API-23..29` (Thao tác đơn mở) | `SCR-03` | Chưa liệt kê nhất quán các mã lỗi xung đột dùng chéo (vd: `API-23` thiếu `SHIFT_REQUIRED`, `ITEM_UNAVAILABLE`; `API-24..29` thiếu `ORDER_NOT_OPEN`; `API-27/28` thiếu `TABLE_INACTIVE`, `TABLE_OCCUPIED`; `API-25` khi hủy món đã hủy) | Xác nhận bảng mã lỗi dùng chung cho nhóm `API-23..30`: `SHIFT_REQUIRED`, `ORDER_NOT_OPEN`, `ORDER_VERSION_CONFLICT`, `TABLE_OCCUPIED`, `TABLE_INACTIVE`, `ITEM_UNAVAILABLE`, `ITEM_ALREADY_VOIDED` |
| 9 | `API-40` `GET /kds/queue` | `SCR-05` | Chưa có cờ `acked: boolean` (hoặc `kdsAckAt`) trên từng món để client biết món nào cần gọi `API-42 POST /kds/ack` khi tải lại trang | Nên thêm `acked: boolean` (hoặc xác nhận client gọi `POST /kds/ack` an toàn cho mọi `itemId` mới thấy trong phiên vì server chỉ ghi lần đầu) |
| 10 | `API-50` `GET /shifts/current` | `SCR-09` | Khi có `pendingExplanation`, hiện chỉ trả `{ shiftId, variance }`. `CASHIER` không được gọi `API-54 GET /shifts/:id` nên nếu tải lại trang sẽ thiếu ngữ cảnh (`openedAt`, `closedAt`, `expectedCash`, `countedCash`) để biết đang giải trình ca nào | Mở rộng `pendingExplanation` thành `{ shiftId, openedAt, closedAt, expectedCash, countedCash, variance }` |
| 11 | `API-52`, `API-53`, `API-54` | `SCR-09`, `SCR-10` | `API-52`/`53` chưa đặt tên mã lỗi 409 khi ca đã đóng hoặc đã giải trình; `API-54 GET /shifts` chưa rõ tham số lọc ngày `?from&to&page` và cấu trúc phân trang | Chốt mã `409 SHIFT_NOT_OPEN`, `409 EXPLANATION_ALREADY_SUBMITTED` và chuẩn phân trang `{ items, total, page, pageSize }` cho `GET /shifts` |
| 12 | `API-55..58` (Nhóm Báo cáo & AuditLog) | `SCR-10` | Chưa chốt tên trường chi tiết bên trong `byDay[]`, `byMethod[]`, `byShift[]` (`API-55`), cấu trúc bọc ngoài `API-56` (`{ items }` hay mảng trực tiếp), schema JSON của `API-57` (đơn hủy/món hủy) và `API-58` (`AuditLog` kèm danh sách mã `action` chuẩn để làm bộ lọc) | Chốt DTO cụ thể trong `schemas.ts` cho 4 API báo cáo trước khi bắt đầu code `SCR-10` |
