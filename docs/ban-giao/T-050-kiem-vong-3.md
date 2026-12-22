# Kiểm thử độc lập bản sửa sau UAT vòng 3 (BUG-074 đến BUG-078)

Task: T-050 | Từ: Antigravity | Đến: Claude | 23/12/2026

## Tổng kết

| Mã lỗi | Kết luận | Số lượt thử | Tóm tắt ngắn |
|---|---|---|---|
| BUG-074 | Đạt | 2 lượt đầy đủ (1280×800 và 390×844) | Cuộn cuối hàng đợi rồi ngắt mạng: hộp lỗi vẫn nằm trong tầm nhìn, toàn bộ 671 nút trên phiếu bị khóa, bấm không gửi `PATCH`. Có mạng lại nút tự mở, không có thao tác cũ tự gửi, bấm thật cập nhật đúng máy chủ |
| BUG-075 | Chưa đạt trọn vẹn | 1 lượt đầy đủ ở 390×844 (nút phiếu mới + hộp dính phía trên) | Phần nút `↓ Có N phiếu mới` **đạt** (cách nút `Làm cả phiếu (2)` 30,3 px, bấm chuột thật trúng và chạy đúng). Phần hộp dính phía trên **chưa đạt**: khi cuộn qua phiếu ở 390×844, hộp lỗi `sticky top-2` (cao 118 px, `y = 7..125`) đè lên dòng món đầu và che 32 px nút `Bắt đầu` (`elementFromPoint` trúng hộp dính) |
| BUG-076 | Đạt | 1 lượt trình duyệt + quét tĩnh 154 tệp `src` | Tab Món bán chạy bỏ `E04-REQ-06`; hộp Chốt ca mù (21 bàn mở) đổi thành "ghi lại", không còn "chụp ảnh"; 0 chuỗi giao diện trong `src/` còn mã `E0x-REQ`, `BR-`, `DEC-`, `BUG-` |
| BUG-077 | Đạt | 1 lượt ca đang mở + 1 lượt ca đã đóng (đều kiểm lúc đang tải và sau tải) | Lúc đang tải hiện `Đang tải…`, sau tải hiện `Mở lúc dd/mm/yyyy HH:mm`, không hiện mã nội bộ (`cuid`) ở bất kỳ chỗ nào trong hộp thoại |
| BUG-078 | Chưa đạt trọn vẹn | 1 lượt đầy đủ Chủ quán & Quản lý (390×844 và 1280×800) + 1 lượt đo `/pos` và hộp mở ca | `/admin/staff` (Chủ quán & Quản lý) và nút `Ca đang mở` ở `/pos` đều **đạt** (không tràn ngang, đúng bảng 6 cột ở 1280 px, nút ≥ 44 px). Riêng nút chọn nhanh `0 đ` ở hộp Mở ca (`open-shift-modal.tsx:471`) đo **41,3 × 44 px** (thiếu `min-w-[44px]`, chưa đạt rộng tối thiểu 44 px ở cả 1280 và 390) |

## Đã làm và bằng chứng chi tiết

Môi trường thử: ứng dụng đang chạy sẵn ở `http://localhost:3217` (không bật thêm, không tắt). Thử trên trình duyệt thật của Orca với các hồ sơ tách biệt (`kiem3-cashier-pos`, `kiem3-barista-kds`, `kiem3-barista-notice`, `kiem3-owner-76-77`, `kiem3-staff-owner`, `kiem3-staff-manager`). Trước khi thử chưa có ca mở (`currentShift.shift = null`), nên đã mở ca thử `cmxzb18ap0026foud9aucqy7r` qua giao diện POS với tiền đầu ca `500.000 đ` (sau khi đo xong hộp Mở ca), dọn hủy toàn bộ 5 đơn trả sau tạm (`ORD-20261223-0761` đến `ORD-20261223-0765`, đều chưa thu tiền), chốt ca đúng số `500.000 đ` (`expectedCash = 500000`, `countedCash = 500000`, `variance = 0`, `explanationRequired = false`, xác nhận `currentShift = null`), và đóng sạch mọi tab kiểm thử. Không đọc `.env`, không in mật khẩu hay PIN, không sửa mã nguồn, `BUGS.md`, `UAT.md` và không commit.

### 1. BUG-074 (`/kds` mất mạng khi đang cuộn xuống cuối) — Đạt (2/2 lượt)

- **Chuẩn bị**: Tạo đơn trả sau 2 món `ORD-20261223-0761` trên bàn `W01` (`Bạc xỉu`, `Cà phê sữa`) nằm cuối hàng đợi (> 318 phiếu). Đăng nhập tài khoản Pha chế (`barista`) trên hồ sơ `kiem3-barista-kds`, gắn bộ ghi thụ động `window.__kdsPatchLog` cho mọi yêu cầu `PATCH /api/v1/kds/items` (chỉ ghi nhật ký, không can thiệp phản hồi).
- **Lượt 1 (1280×800)**:
  - Cuộn xuống cuối (`scrollY = 22.274 px`), ngắt mạng tab bằng `exec --command "set offline true"`.
  - Hộp lỗi `⚠ Mất kết nối mạng — phiếu mới chưa thể tải về. Đang tự thử lại... [Tải lại hàng đợi]` bám dính rõ trong khung nhìn (`top = 7 px`, `bottom = 74 px`, cao `67 px`) khi `scrollY = 22.351 px`.
  - Toàn bộ `671/671` nút trên phiếu (`enabledArticleButtons = 0`), gồm 2 nút `Bắt đầu` và nút `Làm cả phiếu (2)` của `#0761`, đều ở trạng thái `disabled = true`.
  - Bấm chuột thật và bấm DOM vào cả nút từng món lẫn `Làm cả phiếu (2)` khi mất mạng: `PATCH` tăng `0 → 0` (ảnh `.local-db/uat-v3/kiem3-bug074-cycle1-offline.png`).
  - Nối mạng lại (`set offline false`): hộp lỗi biến mất, nút mở khóa. Chờ 2,5 giây: `PATCH` vẫn là `0`, đối chiếu `GET /api/v1/kds/queue` cả 2 món vẫn là `QUEUED` (không có thao tác cũ tự gửi).
  - Bấm chuột thật vào `Làm cả phiếu (2)`: gửi `1` `PATCH`, máy chủ xác nhận cả 2 món chuyển `IN_PROGRESS` (ảnh `.local-db/uat-v3/kiem3-bug074-cycle1-online-clicked.png`).
- **Lượt 2 (390×844 mobile)**:
  - Cuộn xuống cuối (`scrollY = 78.139 px`), ngắt mạng tab (`set offline true`).
  - Hộp lỗi vẫn nằm trọn trong khung nhìn (`top = 7 px`, `bottom = 125 px`, cao `118 px`) khi `scrollY = 78.267 px`.
  - Toàn bộ `671/671` nút trên phiếu (`enabledArticleButtons = 0`), gồm 2 nút `Xong` và nút `Xong cả phiếu (2)` của `#0761`, đều `disabled = true`.
  - Bấm chuột thật và bấm DOM vào nút `Xong` và `Xong cả phiếu (2)` khi mất mạng: `PATCH` giữ nguyên `1 → 1` (ảnh `.local-db/uat-v3/kiem3-bug074-cycle2-offline.png`).
  - Nối mạng lại, chờ 2,5 giây: `PATCH` vẫn là `1`, cả 2 món vẫn là `IN_PROGRESS` trên máy chủ.
  - Bấm chuột thật vào nút `Xong` của món `Bạc xỉu`: gửi `1` `PATCH` (tổng `2`), máy chủ xác nhận `Bạc xỉu = DONE`, `Cà phê sữa = IN_PROGRESS` (ảnh `.local-db/uat-v3/kiem3-bug074-cycle2-online-clicked.png`).

### 2. BUG-075 (`/kds` 390×844: nút phiếu mới và hộp dính phía trên) — Chưa đạt trọn vẹn

- **Phần A — Nút `↓ Có N phiếu mới` không che `Làm cả phiếu` của phiếu cuối (Đạt, 1/1)**:
  - Ở `390×844` (`scrollWidth = 390`, `overflowPx = 0`), cuộn về đầu trang (`scrollY = 0`), tạo 4 đơn trả sau mới (`ORD-20261223-0762` đến `ORD-20261223-0765`, mỗi đơn 2 món) làm hiện nút `↓ Có 4 phiếu mới`.
  - Cuộn thẳng xuống cuối trang (`scrollY = 79.400 px`): vì phiếu mới đầu tiên nằm phía trên khung nhìn, nút nổi `↓ Có 1 phiếu mới` vẫn hiển thị (`top = 779 px`, `bottom = 827 px`, `left = 223 px`, `right = 373 px`).
  - Nút `Làm cả phiếu (2)` của phiếu cuối (`ORD-20261223-0765`, bàn `B19`) nằm ở `top = 700 px`, `bottom = 748 px`, `left = 23 px`, `right = 368 px` — cách mép trên của nút nổi **30,3 px** (`overlapY = 0 px`, ảnh `.local-db/uat-v3/kiem3-bug075-bottom-390.png`).
  - Kiểm tra `document.elementFromPoint` tại 3 tọa độ ngang (20%, 50%, 85% của nút `Làm cả phiếu (2)`): cả 3/3 điểm đều trúng đúng `Làm cả phiếu (2)`, không chạm nút phiếu mới.
  - Bấm chuột thật vào góc phải nút (`x = 316, y = 724`): cả 2 món của `#0765` chuyển `IN_PROGRESS` trên máy chủ, trang không nhảy cuộn (`scrollY = 79.381 px`, ảnh `.local-db/uat-v3/kiem3-bug075-after-click-390.png`).
- **Phần B — Hộp dính phía trên khi cuộn ở 390×844 (Chưa đạt, tái hiện 1/1)**:
  - Hộp báo lỗi mạng (`src/components/kds/kds-board.tsx:1200`, `sticky top-2 z-20`) cao **118 px** ở `390×844`, bám tại `y = 7..125 px` khi cuộn.
  - Tại đầu trang (`scrollY = 0`): không che phiếu đầu (`banner.bottom = 312 < firstCard.top = 443`).
  - Khi đưa phiếu vào giữa màn hình (`block: 'center'`): không che phiếu (`banner.bottom = 125 < card.top = 269`).
  - **Khi cuộn tới đầu một phiếu** (`scrollIntoView({ block: 'start' })`, `scrollY = 79.351 px`, ảnh `.local-db/uat-v3/kiem3-bug075-sticky-network-390.png`): hộp dính đè trực tiếp lên tiêu đề phiếu, che **43 px** dòng món đầu (`×1 Bạc xỉu (M)`, `y = 82..152`) và che **32 px** nút `Bắt đầu` (`y = 93..141`, `centerCoveredByBanner = true`). Khi cuộn nút `Bắt đầu` vào dải `y = 24..72` (ảnh `.local-db/uat-v3/kiem3-bug075-sticky-network-overlap-390.png`), hộp dính che toàn bộ nút (`coveredByBanner = true`).
  - Hộp thông báo `notice` (`src/components/kds/kds-board.tsx:1275`) dùng cùng cơ chế `sticky top-2 z-30` bên trong `<main>` (đè lên lưới phiếu khi cuộn trong 4,5 giây lúc đang trực tuyến). Đã thử kích hoạt `notice` 409 qua kịch bản tự động nhưng không bắt kịp trước nhịp tải lại nên chưa có ảnh riêng cho `notice`.

### 3. BUG-076 (Chữ ở báo cáo món bán chạy, hộp chốt ca và quét `src`) — Đạt (1/1)

- **Báo cáo món bán chạy** (`/admin/reports`, Chủ quán, ảnh `.local-db/uat-v3/kiem3-bug076-top-items.png`): ghi đúng `"Xếp hạng theo số lượng bán thực tế (đã loại món hủy). Doanh thu từng món tính trước giảm giá."`, không còn `E04-REQ-06` hay mã nội bộ nào.
- **Hộp Chốt ca mù** (`/shift` khi có 21 bàn trả sau đang mở, Chủ quán, ảnh `.local-db/uat-v3/kiem3-bug076-blind-close.png`): ghi đúng `"Các bàn này sẽ được ghi lại và bàn giao tự động sang ca sau; tiền thu khi khách trả sẽ tính vào ca thu tiền."`, không còn chữ `"chụp ảnh"`.
- **Quét toàn bộ `src/`** (`node .local-db/uat-v3/kiem3-scan-src.mjs`, 154 tệp `.ts`/`.tsx`, loại trừ `src/generated/` và lọc sạch ghi chú nhưng giữ nguyên chuỗi ký tự):
  - Nhóm bắt buộc (`E0x-REQ`, `BR-`, `DEC-`, `BUG-`, `chụp ảnh`): **0** kết quả.
  - Nhóm mở rộng (`INV-`, `NFR-`, `FR-`, `API-`, `SizeOption`, `AuditLog`): 73 dòng, 100% là tên hàm/biến/kiểu dữ liệu TypeScript và Prisma (`writeAuditLog`, `sizeOptionId`, `AuditLogsTab`, `tx.sizeOption`), **0** chuỗi hiện ra màn hình người dùng.

### 4. BUG-077 (Chi tiết ca đang mở và đã đóng, kể cả lúc đang tải) — Đạt (1/1 mỗi loại)

- Trì hoãn `GET /api/v1/shifts/:id` 1.500 ms trên tab `/shift` (Chủ quán) để kiểm tra cả lúc đang tải lẫn sau khi tải xong:
  - **Ca đang mở** (`cmxzb18ap0026foud9aucqy7r`):
    - Đang tải (`aria-busy="true"`, ảnh `.local-db/uat-v3/kiem3-bug077-open-loading.png`): dòng phụ là `"Đang tải…"`, không lộ mã nội bộ (`containsExactId = false`, `hasAnyCuid = false`).
    - Sau tải (ảnh `.local-db/uat-v3/kiem3-bug077-open-loaded.png`): dòng phụ là `"Mở lúc 23/12/2026 05:57"` (không dùng `font-mono`), trạng thái `"Ca đang mở"`, không lộ mã nội bộ.
  - **Ca đã đóng** (ca mở lúc `23/12/2026 05:24`):
    - Đang tải (`aria-busy="true"`, ảnh `.local-db/uat-v3/kiem3-bug077-closed-loading.png`): dòng phụ là `"Đang tải…"`, không lộ mã nội bộ.
    - Sau tải (ảnh `.local-db/uat-v3/kiem3-bug077-closed-loaded.png`): dòng phụ là `"Mở lúc 23/12/2026 05:24"`, trạng thái `"Ca đã đóng"`, không lộ mã nội bộ.
- **Ghi nhận nhỏ khi đọc mã** (`src/components/shift/shift-detail-modal.tsx:143`): nhánh lỗi (`detail === null && error !== null`) không lộ mã nội bộ nhưng dòng phụ trên tiêu đề vẫn giữ chữ `"Đang tải…"`.

### 5. BUG-078 (`/admin/staff`, nút vừa sửa ở `/pos` và nút chọn nhanh tiền ở hộp mở ca) — Chưa đạt trọn vẹn

- **`/admin/staff` — Đạt (Chủ quán & Quản lý, cả 390×844 và 1280×800)**:
  - **Chủ quán (`OWNER`, 11 tài khoản)**:
    - `390×844` (ảnh `.local-db/uat-v3/kiem3-bug078-staff-owner-390.png`): `scrollWidth = 390`, `overflowPx = 0`, `tableOverflowPx = 0`, ẩn `thead` (`display: none`), từng người hiển thị dạng thẻ lưới 2 cột đọc đủ Họ tên, Tên đăng nhập, Vai trò, Trạng thái, nhãn `"PIN duyệt: ..."`, nút `Đổi PIN`/`Đặt PIN` và `Sửa`. Toàn bộ 19 nút/ô chọn hiển thị đều đạt `height ≥ 44 px` (`minHeightAll = 44`, `minMainBtnWidth = 44`).
    - `1280×800` (ảnh `.local-db/uat-v3/kiem3-bug078-staff-owner-1280.png`): giữ đúng dạng bảng 6 cột (`thead: table-header-group`, `tr: table-row`, đủ `HỌ TÊN`, `TÊN ĐĂNG NHẬP`, `VAI TRÒ`, `TRẠNG THÁI`, `MÃ PIN DUYỆT`, `THAO TÁC`), 18 nút/ô chọn chính đều ≥ 44 px.
  - **Quản lý (`MANAGER`, 7 tài khoản Thu ngân & Pha chế)**:
    - `390×844` (ảnh `.local-db/uat-v3/kiem3-bug078-staff-manager-390.png`): `scrollWidth = 390`, `overflowPx = 0`, `tableOverflowPx = 0`, 7/7 thẻ đọc đủ thông tin, toàn bộ 11 nút/ô chọn hiển thị đạt `height ≥ 44 px` (`minHeightAll = 44`, `minMainBtnWidth = 44`).
    - `1280×800` (ảnh `.local-db/uat-v3/kiem3-bug078-staff-manager-1280.png`): đúng bảng 6 cột (`table-header-group`, `table-row`), toàn bộ 10 nút/ô chọn chính đều ≥ 44 px.
- **Nút vừa sửa ở `/pos` (`Ca đang mở`, `src/app/pos/page.tsx:2593`) — Đạt**:
  - `390×844` (ảnh `.local-db/uat-v3/kiem3-bug078-pos-390.png`): **83,2 × 44 px**, `overflowPx = 0`, toàn bộ 5 nút/liên kết đầu trang cao `44 px`.
  - `1280×800` (ảnh `.local-db/uat-v3/kiem3-bug078-pos-1280.png`): **83,2 × 44 px** (bỏ `sm:min-h-[32px]` nên desktop cũng đạt 44 px), `overflowPx = 0`.
- **Nút chọn nhanh tiền ở hộp Mở ca (`src/components/pos/open-shift-modal.tsx`) — Chưa đạt (2/2 khung nhìn)**:
  - Đo thực tế ở cả `1280×800` (ảnh `.local-db/uat-v3/kiem3-bug078-openshift-1280.png`) và `390×844` (ảnh `.local-db/uat-v3/kiem3-bug078-openshift-390.png`):
    - `0 đ`: **41,3 × 44 px** (**rộng < 44 px — chưa đạt!**)
    - `500.000 đ`: **80,5 × 44 px** (đạt)
    - `1.000.000 đ`: **90,9 × 44 px** (đạt)
    - `2.000.000 đ`: **90,9 × 44 px** (đạt)
  - Nguyên nhân: `src/components/pos/open-shift-modal.tsx:489` đã thêm `min-w-[44px]` cho vòng lặp `QUICK_SHIFT_AMOUNTS.map(...)`, nhưng **bỏ sót nút `0 đ`** ở dòng 471 (vẫn chỉ có `min-h-[44px] px-3`).

## File đã sửa

Chỉ tạo `docs/ban-giao/T-050-kiem-vong-3.md` (các kịch bản tạm và ảnh bằng chứng đặt trong `.local-db/uat-v3/` thuộc `.gitignore`). Không sửa mã nguồn, không sửa `BUGS.md` hay `UAT.md`, không commit.

## Lệnh đã chạy và kết quả

| Lệnh | Mã thoát | Kết quả |
|---|---|---|
| `git status --short; git log -n 5 --oneline; git diff -- src/; git diff -- BUGS.md` | 0 | Xác nhận 8 tệp mã sửa từ Claude và 5 dòng BUG-074..078 trong `BUGS.md` |
| `node .local-db/uat-v3/kiem3-scan-src.mjs` | 0 | Quét 154 tệp `src/`: 0 chuỗi hiển thị chứa `E0x-REQ`, `BR-`, `DEC-`, `BUG-`, `chụp ảnh`; xác nhận ban đầu `currentShift = null` |
| `node .local-db/uat-v3/kiem3-step1-pos-shift.mjs` | 1 | Mở ca `500.000 đ` qua UI, đo nút `Ca đang mở` ở `/pos` đạt 83,2×44 px; thoát mã 1 do bắt được nút chọn nhanh `0 đ` ở hộp Mở ca chỉ rộng **41,3 px** (< 44 px) ở cả 1280 và 390 |
| `node .local-db/uat-v3/kiem3-step2c-bug078-staff.mjs` | 0 | `/admin/staff` đạt 100% với cả Chủ quán (11 người) và Quản lý (7 người) ở 390×844 và 1280×800 |
| `node .local-db/uat-v3/kiem3-step2b-bug076-077.mjs` (lượt 1 lệch bộ chọn nút `Xem` trên bảng lịch sử ca desktop; lượt 2 sửa bộ chọn) | 1 (lượt 1), 0 (lượt 2) | Lượt 2 đạt 100%: BUG-076 (Món bán chạy + Chốt ca mù) và BUG-077 (Chi tiết ca mở & đóng lúc đang tải và sau tải) |
| `node .local-db/uat-v3/kiem3-step2a-kds-bug074-075.mjs` (lượt 1 đọc nhầm khóa `catalog.items` thay vì `catalog.categories[].items`; lượt 2 sửa khóa) | 1 (lượt 1), 0 (lượt 2) | BUG-074 đạt 2/2 lượt (1280×800 và 390×844); BUG-075 đạt nút phiếu mới (hở 30,3 px, bấm thật chạy), nhưng ghi nhận hộp dính `sticky top-2` (cao 118 px) che dòng món đầu (43 px) và nút `Bắt đầu` (32 px) khi cuộn ở 390×844 |
| `node .local-db/uat-v3/kiem3-step3-notice-and-cleanup.mjs` (3 lượt thử kích hoạt `notice` 409; lượt 3 chạy xong phần dọn đơn) | 1 (lượt 1, 2), 0 (lượt 3) | Hủy sạch 5/5 đơn trả sau thử (`ORD-20261223-0761..0765`, HTTP 200); chưa kích hoạt được `notice` 409 kịp trước nhịp tải lại; bước chốt ca lượt 3 báo 400 do thiếu `shiftId` trong payload |
| Lệnh chốt ca `POST /api/v1/shifts/current/close` kèm `shiftId` và `countedCash: 500000` | 0 | HTTP 200, `status = CLOSED`, `openingCash = 500000`, `expectedCash = 500000`, `countedCash = 500000`, `variance = 0`, `explanationRequired = false`, `currentShift = null` |
| `npm run lint` | 0 | 0 cảnh báo, 0 lỗi trên 196 tệp |
| `orca tab list --json` | 0 | Xác nhận không còn tab kiểm thử `kiem3-*` nào mở sót |

## Phần chưa thử / rủi ro

- Chưa chụp ảnh trực tiếp hộp `notice` (`sticky top-2 z-30`) trên `/kds` ở `390×844` do kịch bản đua 409 chưa kịp bấm trước nhịp tải lại (đã kiểm tra thực tế bằng hộp lỗi mạng `sticky top-2 z-20` và đối chiếu trực tiếp mã `kds-board.tsx:1275`).
- Chưa thử trạng thái lỗi mạng khi mở `ShiftDetailModal` trên trình duyệt thật (chỉ đọc mã `shift-detail-modal.tsx:143` thấy dòng phụ vẫn giữ `"Đang tải…"` khi `error !== null`).
- Chưa thử thao tác đặt/đổi PIN hoặc tạo/sửa nhân sự trực tiếp trên giao diện `390×844` của `/admin/staff` (chỉ kiểm tra bố cục danh sách, tràn ngang và kích thước vùng chạm).
- Chưa chạy lại `npm run typecheck`, `npm test` và `npm run build` (ngoài phạm vi kiểm độc lập trình duyệt của vòng này).

## Cần người nhận chú ý

1. **BUG-074, BUG-076, BUG-077**: đạt đầy đủ tiêu chí kiểm tra.
2. **BUG-078 còn 1 chỗ sót nhỏ cần sửa trước khi đóng**: thêm `min-w-[44px]` cho nút chọn nhanh `0 đ` ở `src/components/pos/open-shift-modal.tsx:471` (hiện đo **41,3 × 44 px** ở cả 1280 và 390; các nút còn lại và toàn bộ `/admin/staff`, `/pos` đều đạt).
3. **BUG-075 còn điểm chưa đạt ở hộp dính phía trên**: phần nút nổi `↓ Có N phiếu mới` ở đáy trang đã đạt (`pb-24` tạo khoảng hở 30,3 px), nhưng hai hộp `sticky top-2` ở `src/components/kds/kds-board.tsx:1200,1275` vẫn trôi đè lên dòng món và nút ở mép trên khi cuộn trên màn hình `390×844`. Nên tách danh sách phiếu vào vùng cuộn riêng bên dưới thanh thông báo (hoặc đặt thông báo trong khung không phủ lên thẻ) để vừa luôn thấy lỗi/thông báo khi đang cuộn sâu, vừa không che bất kỳ món hay nút nào.


## Thử lại lần 2

Kiểm thử độc lập bản sửa lần 2 của Claude (`open-shift-modal.tsx`, `kds-board.tsx`, `shift-detail-modal.tsx`) trên ứng dụng đang chạy ở `http://localhost:3217`, trình duyệt thật của Orca với hồ sơ riêng (`kiem3-r2-pos`, `kiem3-r2-owner`, `kiem3-r2-barista`). Mở ca thử `cmxzbf2u8004dfoud9kptj6bq` với tiền đầu ca `500.000 đ` qua giao diện POS sau khi đo nút `0 đ`, dọn hủy sạch 3/3 đơn trả sau tạm (`ORD-20261223-0766..0768`, HTTP 200), chốt ca đúng số `500.000 đ` (`variance = 0`, `explanationRequired = false`), và đóng sạch mọi tab kiểm thử.

### Tổng kết lần 2

| Mục kiểm tra | Kết luận | Số lượt thử | Tóm tắt bằng chứng |
|---|---|---|---|
| 1. BUG-078: nút `0 đ` ở hộp mở ca | **Đạt** | 1 lượt ở 1280×800 + 1 lượt ở 390×844 | Nút `0 đ` đo đúng **44 × 44 px** ở cả 1280×800 và 390×844 (`overflowPx = 0`). 3 nút còn lại giữ nguyên 80,5–90,9 × 44 px |
| 2. BUG-075: khung dính gọn ở `/kds` 390×844 | **Đạt** | 1 lượt đầy đủ cả 4 tiêu chí mới ở 390×844 | Hộp lỗi mạng gọn còn **56 px** (giảm từ 118 px), không tràn ngang; phiếu đầu/giữa/cuối cuộn thoát khung dính; bấm `↓ Có 1 phiếu mới` và `Xem phiếu` hiện phiếu đích không bị che nút; hộp lỗi mạng + thông báo xếp chồng sạch (hở 7 px, không đè nhau) |
| 3. BUG-074: kiểm nhanh lại sau khi dời hộp lỗi | **Đạt** | 1 lượt đầy đủ ở 390×844 | Cuộn cuối (`scrollY = 79.848 px`), ngắt mạng: hộp lỗi bám ở `y = 7..63 px`, nút ghi đúng `Tải lại` (61,1×44 px), 674/674 nút phiếu bị khóa, bấm gửi 0 `PATCH`. Có mạng lại nút tự mở, 0 thao tác cũ tự gửi, bấm thật `Bắt đầu` cập nhật `IN_PROGRESS` |
| 4. BUG-077: chi tiết ca khi tải lỗi | **Đạt** | 1 lượt chặn mạng + 1 lượt bấm `Tải lại` hồi phục | Khi chặn `GET /api/v1/shifts/cm*`, dòng phụ ghi đúng `Chưa tải được thông tin ca`, không còn `Đang tải…`, không lộ mã nội bộ; bỏ chặn và bấm `Tải lại` hiện lại `Mở lúc 23/12/2026 06:08` |

### Chi tiết bằng chứng lần 2

1. **BUG-078 (`open-shift-modal.tsx:471`) — Đạt**:
   - `1280×800` (ảnh `.local-db/uat-v3/kiem3-r2-bug078-openshift-1280.png`): `0 đ = 44 × 44 px`, `500.000 đ = 80,5 × 44 px`, `1.000.000 đ = 90,9 × 44 px`, `2.000.000 đ = 90,9 × 44 px`, `overflowPx = 0`.
   - `390×844` (ảnh `.local-db/uat-v3/kiem3-r2-bug078-openshift-390.png`): kích thước y hệt (`0 đ = 44 × 44 px`), `overflowPx = 0`.
2. **BUG-075 (`/kds` 390×844 theo 4 tiêu chí mới) — Đạt**:
   - **Độ gọn hộp lỗi mạng**: giảm từ **118 px** xuống **56 px** (`top = 7 px`, `bottom = 63 px`, rộng `369 px`), `overflowPx = 0`, chữ `⚠ Mất kết nối mạng — phiếu mới chưa thể tải về. Đang tự thử lại...` đọc đủ không cắt chữ, nút `Tải lại` đạt `61,1 × 44 px` (ảnh `.local-db/uat-v3/kiem3-r2-bug075-offline-compact-390.png`).
   - **Phiếu đầu, phiếu giữa, phiếu cuối cuộn thoát khung dính**:
     - Phiếu đầu (`ORD-20261222-0001`, cao `510 px`, 3 món): ở `scrollY = 0` nằm hẳn dưới khung lỗi và nhắc âm báo (`cardTop = 381 > bannerBottom = 251`, ảnh `.local-db/uat-v3/kiem3-r2-bug075-clear-first-390.png`); nút `Làm cả phiếu (2)` nằm ở `y = 830..878` nên chỉ cần cuộn nhẹ ~100–200 px là trọn phiếu nằm trong khoảng trống `781 px` (`y = 63..844`) bên dưới thanh dính `56 px` mà không bị che nút nào.
     - Phiếu giữa (`ORD-20261223-0560`, `scrollY = 40.393 px`): `cardTop = 309`, `cardBottom = 535`, `bannerBottom = 63`, mọi dòng món và nút đều nằm trong khung nhìn và `hitsSelf = true`.
     - Phiếu cuối (`ORD-20261223-0767`, `scrollY = 79.914 px`): `cardTop = 455`, `cardBottom = 760`, `bannerBottom = 63`, toàn bộ 3 nút đều `inViewport = true` và `hitsSelf = true` (ảnh `.local-db/uat-v3/kiem3-r2-bug075-clear-last-390.png`).
   - **Bấm nút phiếu mới và nút Xem phiếu trong cảnh báo hủy**:
     - Bấm thật nút `↓ Có 1 phiếu mới` cho đơn mới `ORD-20261223-0768`: nhảy thẳng tới phiếu đích (`cardTop = 455`, `cardBottom = 760`), cả 3/3 nút (`Bắt đầu`, `Bắt đầu`, `Làm cả phiếu (2)`) đều nằm gọn trong khung nhìn và `hitsSelf = true` (ảnh `.local-db/uat-v3/kiem3-r2-bug075-after-new-jump-390.png`).
     - Hủy món đang pha `Bạc xỉu` của `ORD-20261223-0766` khi đang ở đầu trang (`scrollY = 0`), bấm thật `Xem phiếu` trên hộp cảnh báo đỏ (`top = 11`, `bottom = 160`, cao `149 px`): phiếu đích hiện ở `cardTop = 263`, `cardBottom = 581` (cách hộp cảnh báo hủy hơn 100 px), cả 2 nút còn lại (`Bắt đầu`, `Làm cả phiếu (1)`) đều `coveredByVoidAlert = false` và `hitsSelf = true` (ảnh `.local-db/uat-v3/kiem3-r2-bug075-after-void-xem-phieu-390.png`).
   - **Có cả lỗi mạng và thông báo cùng lúc**: giả lập `409 INVALID_TRANSITION` cho riêng 1 lệnh `PATCH /api/v1/kds/items` trên trình duyệt rồi ngắt mạng tab ngay lập tức để hai hộp hiện song song trong cùng khung dính `sticky top-2 z-30 space-y-2` (ảnh `.local-db/uat-v3/kiem3-r2-bug075-stacked-both-390.png`). Đo thực tế: hộp lỗi mạng `top = 7`, `bottom = 63` (cao `56 px`); hộp thông báo `top = 70`, `bottom = 123` (cao `53 px`); tổng khung dính `116 px`, khoảng hở giữa hai hộp `7 px`, `overlapY = 0 px`, `overflowPx = 0`, cả hai cùng cha dính và đọc rõ chữ.
   - **Đánh giá trải nghiệm cho pha chế**: không thấy gây hại thực tế. Với thanh dính gọn `56 px`, màn hình 390×844 còn tới `781 px` chiều cao thoáng (~92,5% khung nhìn), tốt hơn nhiều so với cố định cả thanh đầu trang nhiều dòng trên điện thoại; nút nhảy phiếu mới và nút Xem phiếu đều căn phiếu đích vào giữa màn hình nên không bị che nút.
3. **BUG-074 (kiểm nhanh lại 1 lượt ở 390×844) — Đạt**:
   - Cuộn cuối (`scrollY = 79.848 px`), ngắt mạng (`set offline true`): hộp lỗi hiển thị ở `y = 7..63 px`, nút ghi `Tải lại`, toàn bộ `674/674` nút trên phiếu đều `disabled = true`, bấm gửi `0` `PATCH`.
   - Nối mạng (`set offline false`): hộp lỗi biến mất, nút mở khóa, chờ 2 giây vẫn `0` `PATCH` tự gửi, 2 món của `ORD-20261223-0766` giữ nguyên `QUEUED`. Bấm chuột thật `Bắt đầu` ở món đầu tiên → cập nhật đúng `Bạc xỉu = IN_PROGRESS` trên máy chủ.
4. **BUG-077 (dòng phụ chi tiết ca khi tải lỗi) — Đạt**:
   - Chặn mạng riêng `**/api/v1/shifts/cm*` trên tab `/shift` (Chủ quán), mở chi tiết ca (ảnh `.local-db/uat-v3/kiem3-r2-bug077-error.png`): hiện cảnh báo `Mất kết nối máy chủ khi tải chi tiết ca.`, dòng phụ ghi đúng `Chưa tải được thông tin ca`, `hasDangTai = false`, `hasAnyCuid = false`. Gỡ chặn và bấm `Tải lại`: tải lại thành công và đổi dòng phụ về `Mở lúc 23/12/2026 06:08`.

### Lệnh đã chạy ở lần 2 và kết quả

| Lệnh | Mã thoát | Kết quả |
|---|---|---|
| `git diff -- src/components/pos/open-shift-modal.tsx src/components/kds/kds-board.tsx src/components/shift/shift-detail-modal.tsx` | 0 | Đối chiếu đúng 3 tệp Claude vừa sửa bổ sung |
| `node .local-db/uat-v3/kiem3-r2-pos-shift.mjs` | 0 | BUG-078 (`0 đ` = 44×44 px ở 1280 và 390) và BUG-077 (lỗi tải chi tiết ca + hồi phục) đều đạt; mở ca `cmxzbf2u8004dfoud9kptj6bq` với `500.000 đ` |
| `node .local-db/uat-v3/kiem3-r2-kds.mjs` | 1 | Đạt toàn bộ tiêu chí BUG-074 (1 lượt ở 390×844) và BUG-075 (hộp lỗi 56 px, phiếu giữa/cuối thoáng, nhảy phiếu mới và Xem phiếu không che nút, lỗi mạng + thông báo xếp chồng hở 7 px); mã thoát 1 chỉ do điều kiện tự động `clearFirst` kiểm ở đúng `scrollY = 0` khi nút cuối của phiếu 3 món dài 510 px nằm dưới mép dưới màn hình (`y = 830..878`, không phải bị hộp dính che). Đã hủy sạch 3/3 đơn tạm (`ORD-20261223-0766..0768`) và chốt ca đúng `500.000 đ` (`variance = 0`) |

### Phần chưa thử ở lần 2

- Chưa kiểm lại tự động phiếu đầu sau khi cuộn thêm 150 px bằng script (đã xác nhận qua ảnh `kiem3-r2-bug075-clear-first-390.png` và số đo tọa độ rằng ở `scrollY = 0` phiếu đầu nằm ở `y = 381..891` hoàn toàn dưới khung dính và vừa trọn trong `781 px` khoảng thoáng dưới thanh dính `56 px`).
- Chưa đo lại hai hộp xếp chồng trên màn hình desktop 1280×800 (chỉ đo ở khung hẹp 390×844 là trường hợp chặt nhất).
- Chưa chạy lại `npm run typecheck`, `npm test`, `npm run build`.

### Kết luận cuối sau lần 2

Cả 5 lỗi **BUG-074, BUG-075, BUG-076, BUG-077, BUG-078** đều **đạt** tiêu chí kiểm tra độc lập trên trình duyệt thật.
