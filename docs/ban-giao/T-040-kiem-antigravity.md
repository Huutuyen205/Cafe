# Phiếu kiểm tra độc lập T-040 và thử lại BUG-049 (T-031) ngày 23/12/2026

**Task:** T-040 (kiểm tra độc lập API chốt ca, giải trình, báo cáo, nhật ký) và thử lại một phần T-031 (`/kds` — `BUG-049`)
**Từ:** Antigravity | **Đến:** Claude
**Phạm vi:** chỉ kiểm tra độc lập qua HTTP thật và trình duyệt thật, **không** sửa `src/`, `tests/`, `prisma/` hay bất kỳ hồ sơ nào khác; chỉ tạo phiếu này và lưu kịch bản tạm trong `.local-db/` (`.local-db/qa-t040-inspect.mjs`, `.local-db/qa-t040-1-perms.mjs`, `.local-db/qa-t040-2-3-shifts.mjs`, `.local-db/qa-t040-3-handover.mjs`, `.local-db/qa-t040-4-race.mjs`, `.local-db/qa-t040-4-race-mixed.mjs`, `.local-db/qa-t040-5-6-reports-audit.mjs`, `.local-db/qa-t040-5d-6.mjs`, `.local-db/qa-t040-6-audit.mjs`, `.local-db/qa-t040-7-kds-bug049.mjs`).
**Môi trường:** `npm run dev:local -- --port 3217` trên PostgreSQL cục bộ `.local-db/dev` (`cafe_local`), dùng tài khoản thử từ `.local-db/tai-khoan-thu.json` (không in mật khẩu hay mã PIN). Trình duyệt thật: trình duyệt nhúng Orca (`1024×768`). Đã đóng sạch tab trình duyệt (`tabs: []`), dừng máy chủ và PostgreSQL cục bộ sau khi hoàn tất (`PG_COUNT=0`, `LISTEN3217=0`).

---

## Kết quả từng mục (1..7)

### 1. Phân quyền đủ 4 vai cho API-52..58 và mù chốt ca — **Đạt**

Ma trận mã HTTP thu được qua HTTP thật khi đang có ca mở (`cmxyiingh002b1oudmjutjx06`):

| API | OWNER | MANAGER | CASHIER | BARISTA | Chưa đăng nhập |
|---|---:|---:|---:|---:|---:|
| API-50 `GET /shifts/current` | `200` | `200` | `200` | `403` | `401` |
| API-52 `POST /shifts/current/close` | `200` | `200` | `200` | `403` | `401` |
| API-53 `POST /shifts/:id/explanation` | `200` | `200` | `200` | `403` | `401` |
| API-54 `GET /shifts` | `200` | `200` | `403` | `403` | `401` |
| API-54 `GET /shifts/:id` | `200` | `200` | `403` | `403` | `401` |
| API-55 `GET /reports/revenue` | `200` | `200` | `403` | `403` | `401` |
| API-56 `GET /reports/top-items` | `200` | `200` | `403` | `403` | `401` |
| API-57 `GET /reports/voids` | `200` | `200` | `403` | `403` | `401` |
| API-58 `GET /audit-logs` | `200` | `200` | `403` | `403` | `401` |

- **Kiểm tra mù chốt ca:**
  - `GET /shifts/current` (O, M, C): đối tượng `shift` không có các trường `expectedCash`, `countedCash`, `variance`.
  - `GET /shifts` và `GET /shifts/:id` (O, M): ca đang mở trả `null` ở toàn bộ 6 ô đối soát (`closedByName`, `closedAt`, `expectedCash`, `countedCash`, `variance`, `explanation`).
  - Quét đệ quy toàn bộ JSON ở mọi API Thu ngân gọi được khi ca đang mở (`GET /shifts/current`, `GET /floor`, `GET /catalog`, `GET /store`, `GET /auth/me`, `GET /auth/approvers`, `GET /orders`, `GET /orders/:id` và các nhánh lỗi API-52/53): **`0` trường rò rỉ** tiền sổ hay chênh lệch của ca đang mở.
- **Chốt ca mở sẵn trong dữ liệu thử:** Thu ngân chốt thành công ca `cmxyiingh002b1oudmjutjx06` (`openingCash=500.000`, `expectedCash=15.751.999`, `countedCash=0`, `variance=-15.751.999`, `handover=14` bàn) và gửi giải trình (`200`). Quản lý và Chủ quán cũng đã mở, chốt lệch và gửi giải trình thành công (`200`).

### 2. Tiền sổ nhiều phương thức, ngưỡng lệch ±10.000 / ±10.001, sửa số đếm, giải trình và chặn mở ca — **Đạt**

- **Ca đa phương thức + tự cộng tay (Ca 1, `openingCash = 200.000 đ`):**
  - Đơn 1 (Tiền mặt có thối): `70.000 đ` (khách đưa `100.000`, thối `30.000`) → góp tiền mặt `+70.000`.
  - Đơn 2 (VietQR): `60.000 đ` → góp tiền mặt `+0`.
  - Đơn 3 (Thẻ `CARD-T040-01`): `40.000 đ` → góp tiền mặt `+0`.
  - Đơn 4 (Trả kết hợp `120.000 đ`): Tiền mặt `50.000` (đưa `100.000`) + VietQR `40.000` + Thẻ `30.000` → góp tiền mặt `+50.000`.
  - Đơn 5 (Giảm giá `15.000 đ`, Quản lý duyệt PIN): `105.000 - 15.000 = 90.000 đ` tiền mặt → góp tiền mặt `+90.000`.
  - Đơn 6 (Đơn `0 đ`, giảm `100%`, Chủ quán duyệt PIN): `20.000 - 20.000 = 0 đ`, `payments: []`, trạng thái `PAID` → góp tiền mặt `+0`.
  - **Đối chiếu cộng tay:** `200.000 + 70.000 + 50.000 + 90.000 = 410.000 đ`, khớp chính xác `expectedCash = 410.000 đ` từ máy chủ.
- **Chốt lệch `+10.000 đ` (`countedCash = 420.000 đ`):** `variance = +10.000`, `explanationRequired = false`; thử gửi giải trình trả `409 EXPLANATION_NOT_REQUIRED`; `GET /shifts/current` trả `pendingExplanation: null`; mở ca tiếp theo thành công (`200`). Kiểm thêm biên đối xứng `-10.000 đ` (`100.000` vs `90.000`): `variance = -10.000`, `explanationRequired = false`, mở ca tiếp thành công.
- **Sửa số đếm sau khi chốt:**
  - Gọi lại `POST /shifts/current/close` với khóa mới và `countedCash = 410.000` → `409 SHIFT_NOT_OPEN`.
  - Gọi lại cùng khóa cũ với `countedCash = 410.000` → `409 IDEMPOTENCY_CONFLICT`.
  - Gọi lại cùng khóa cũ và cùng nội dung → `200`, giữ nguyên `countedCash = 420.000`.
  - `PATCH /shifts/:id` → `405`.
- **Chốt lệch `+10.001 đ` (`expectedCash = 220.000`, `countedCash = 230.001`):**
  - `variance = +10.001`, `explanationRequired = true`.
  - `GET /shifts/current` trả đủ `pendingExplanation` (`shiftId`, `openedAt`, `closedAt`, `openingCash=200.000`, `expectedCash=220.000`, `countedCash=230.001`, `variance=10.001`).
  - Mở ca khi còn nợ giải trình → **`409 EXPLANATION_REQUIRED`**.
  - Kiểm tra dữ liệu: lý do 2 ký tự / 501 ký tự trả `400`; ca không tồn tại trả `404`.
  - Giải trình lần 1 → `200`; gửi lại cùng khóa → `200` (idempotent); giải trình lần 2 với khóa mới → **`409 EXPLANATION_ALREADY_SUBMITTED`**; `GET /shifts/:id` giữ nguyên nội dung lần 1; sau đó mở ca mới thành công (`200`).
- **Chốt lệch `-10.001 đ` (`expectedCash = 220.000`, `countedCash = 209.999`):**
  - `variance = -10.001`, `explanationRequired = true`; mở ca khi còn nợ giải trình → **`409 EXPLANATION_REQUIRED`**.
  - Gửi **2 giải trình đồng thời** bằng 2 phiên khác khóa → trả đúng **`[200, 409 EXPLANATION_ALREADY_SUBMITTED]`**; lần 3 trả `409 EXPLANATION_ALREADY_SUBMITTED`; sau đó mở ca mới thành công.

### 3. Chốt ca khi còn bàn mở và bàn giao sang ca sau — **Đạt**

- Mở ca A (`openingCash = 300.000 đ`), tạo thêm 2 đơn trả sau: `ORD-20261223-0554` trên `B16` (`100.000 đ`) và `ORD-20261223-0555` trên `B17` (`60.000` giảm `10.000` = `50.000 đ`), nâng tổng bàn đang mở trên sơ đồ bàn lên **`17` bàn** (`GET /shifts/current` báo `openTableCount = 17`).
- Chốt ca A (`countedCash = 300.000`): `expectedCash = 300.000`, `variance = 0`, ảnh bàn giao `handover` ghi đủ **`17/17` bàn** khớp `100%` `orderCode`, `tableName`, `total` (gồm `B16: 100.000`, `B17: 50.000`).
- Giữa hai ca (chưa mở ca B): gọi `POST /orders/:id/pay` cho đơn `B16` bị chặn **`409 SHIFT_REQUIRED`**.
- Mở ca B (`openingCash = 150.000 đ`): thu đơn `B16` (`100.000` tiền mặt) và `B17` (`30.000` tiền mặt + `20.000` VietQR) thành công (`200`), hai bàn giải phóng về `EMPTY`.
- Kiểm lại `GET /shifts/<ca A>`: ảnh bàn giao `17` bàn và `expectedCash = 300.000` **bất biến**.
- Chốt ca B (`countedCash = 280.000`): `expectedCash = 280.000 đ` (`150.000 + 100.000 + 30.000`), `variance = 0`, `handover` còn `15` bàn (không còn `B16`, `B17`).
- `GET /reports/revenue`: ca A không nằm trong `byShift` (0 đơn thu), ca B ghi nhận đúng `orderCount = 2`, `total = 150.000 đ`.

### 4. Đua đồng thời thu tiền và chốt ca (32 lượt, 32 ca độc lập) — **Đạt**

Chạy 2 đợt nối tiếp (mỗi lượt mở 1 ca mới và bắn đồng thời **5 yêu cầu**: 3 lệnh thu tiền mặt cho đơn trả sau + 1 lệnh tạo đơn trả trước tiền mặt + 1 lệnh chốt ca):

| Đợt chạy | Số lượt (ca) | Tổng yêu cầu | Đồng thời tối đa | Thời gian | Lỗi 500 | Toàn bộ thu thắng | Chốt thắng chặn hết | Xen kẽ thắng & bị chặn trong cùng ca | Lệch tiền sổ |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Đợt 1 (`qa-t040-4-race.mjs`) | 16 | 80 | 5 | `7,41 giây` | **0** | 16 | 0 | 0 | **0** |
| Đợt 2 đảo thứ tự (`qa-t040-4-race-mixed.mjs`) | 16 | 80 | 5 | `4,21 giây` | **0** | 5 | 10 | **1** (`M16`: 2 thắng `45.000 đ`, 2 bị `409`) | **0** |
| **Tổng cộng** | **32** | **160** | **5** | **`11,62 giây`** (< 1 phút) | **0** | **21** | **10** | **1** | **0** |

- Ở mọi lượt (**32/32 ca**): `expectedCash` luôn bằng đúng `openingCash + tổng tiền mặt các đơn thu thành công trong ca`; mọi đơn bị chốt ca chặn đều trả `409 SHIFT_REQUIRED` và nằm trong `handover`; mọi đơn thu thành công đều không nằm trong `handover` và khớp chính xác với `revenue.byShift`.
- Đối chiếu 4 chiều sau khi chạy đua (611 đơn `PAID` trong ngày): `total = byDay = byMethod = byShift = 13.870.000 đ`.

### 5. Báo cáo hôm nay (API-55, API-56, API-57) — **Đạt**

- **Kịch bản nghiệp vụ có kiểm soát (tạo mới trong 1 ca riêng):**
  - *Hủy món lẻ trong đơn giảm giá rồi thu (`ORD-20261223-0556`, bàn `B16`):* hủy `Bánh ngọt ×2` (`40.000`, Quản lý duyệt), giữ `Cà phê sữa L + Trân châu ×2` (`70.000`), giảm `10.000`, thu `60.000` tiền mặt.
  - *Hủy cả đơn có giảm giá (`ORD-20261223-0557`, bàn `B17`):* `Trà đào M ×2` (`60.000`) + `Bánh ngọt ×1` (`20.000`) = `80.000`, giảm `10.000`, sau đó hủy cả đơn (Chủ quán duyệt).
  - *Gộp đơn có món hủy (`ORD-20261223-0558` `B18` → `ORD-20261223-0559` `B19`):* hủy `Trà đào L ×1` (`35.000`, Quản lý duyệt) trên đơn nguồn, gộp phần còn lại (`Cà phê sữa M ×1 = 25.000`) vào đơn đích (`Bánh ngọt ×1 = 20.000`), thu `45.000` VietQR.
- **Sai phân báo cáo khớp chính xác 100%:**
  - `revenue`: `total +105.000` (`60.000 + 45.000`), `orderCount +2`, `discountTotal +10.000` (không cộng giảm giá của đơn bị hủy).
  - `top-items`: `Cà phê sữa +3 / +95.000 đ` (đúng doanh thu **trước giảm giá**), `Bánh ngọt +1 / +20.000 đ`, `Trà đào +0 / +0 đ` (không tính món hủy).
  - `voids` tăng đúng **`+3` dòng**:
    1. `kind: ITEM`, `ORD-20261223-0556`, `B16`, `Bánh ngọt ×2`, `amount: 40.000`, `voidedByName: Thu ngân`, `approvedByName: Quản lý`.
    2. `kind: ORDER`, `ORD-20261223-0557`, `B17`, `itemName: null`, `quantity: null`, `amount: 80.000` (đúng giá trị **trước giảm giá**, chỉ `1` dòng duy nhất, không tách từng món), `voidedByName: Thu ngân`, `approvedByName: Chủ quán`.
    3. `kind: ITEM`, `ORD-20261223-0558`, `B18`, `Trà đào ×1`, `amount: 35.000`, `voidedByName: Thu ngân`, `approvedByName: Quản lý`; đơn `MERGED` không bị liệt kê thành `ORDER` hủy và không nhân đôi dòng món hủy.
- **Đối chiếu 4 chiều trên toàn bộ ngày `2026-12-23` (`524` hóa đơn `PAID`, đọc từng chi tiết đơn qua `GET /orders/:id` rồi tự cộng độc lập):**
  - Tổng hóa đơn (`11.800.000`) = Tổng khoản thu (`11.800.000`) = `revenue.total` (`11.800.000`) = Tổng `byDay` (`11.800.000`) = Tổng `byMethod` (`11.800.000`) = Tổng `byShift` (`11.800.000`).
  - Số đơn: `524` hóa đơn = `524` (`revenue`) = `524` (`byDay`) = `524` (`byShift`); tổng giảm giá `55.000 = 55.000`.
  - Cả 4 món trong `top-items` khớp chính xác cả số lượng lẫn doanh thu trước giảm giá và xếp giảm dần theo số lượng (`Bánh ngọt: 520 / 10.400.000`, `Cà phê sữa: 21 / 765.000`, `Trà đào: 20 / 615.000`, `Bánh chuối: 3 / 75.000`).
- **Biên truy vấn:** thiếu `to` hoặc `from > to` trả `400`; ngày trống (`2099-01-01`) trả `0` và mảng rỗng.

### 6. Nhật ký (API-58) — **Đạt**

- **Đổi giá (`PRICE_UPDATE`):** thử đổi rồi khôi phục giá món `BN01` (`20.000 → 22.000 → 20.000`), phụ phí cỡ `L` của `CF01` (`5.000 → 6.000 → 5.000`) và topping `Thạch` (`5.000 → 6.000 → 5.000`). Lọc `action=PRICE_UPDATE` trả đủ các dòng với đầy đủ `before` và `after`.
- **Đổi nhân sự (`USER_CREATED`, `USER_UPDATED`, `USER_PIN_SET`, `USER_LOCKED`):** tạo tài khoản thử tạm `qa_t040_104324`, đổi tên + đặt lại mật khẩu (`PATCH /users/:id`), đặt PIN (`PUT /users/:id/pin`) và khóa tài khoản (`PATCH /users/:id`). Nhật ký ghi rõ đúng phần thay đổi (`tên "..." thành "...", đặt lại mật khẩu`; `trạng thái ACTIVE thành LOCKED, xóa PIN duyệt`), không ghi mật khẩu hay PIN.
- **Lọc và chuyển trang:**
  - Ghép 3 trang (`page=1..3, pageSize=10`) khớp `100%` thứ tự và `30` mã duy nhất với `page=1, pageSize=30` (`total = 1.182`), không trùng lặp và không sót dòng.
  - Ngày tương lai (`2099-01-01`) trả rỗng (`total=0`); `from > to` trả `400`.
  - Chỉ đọc: `POST`, `PATCH`, `DELETE /api/v1/audit-logs` đều trả `405`.
- **Quét bí mật:** kiểm tra `300` dòng nhật ký gần nhất (gồm toàn bộ dòng nhân sự và duyệt PIN) đối chiếu với mật khẩu và PIN của cả 4 tài khoản thử lẫn tài khoản tạm, cùng chuỗi `passwordHash`, `pinHash`, `scrypt`, `postgresql://`, `SESSION_SECRET` → **`0` rò rỉ**.

### 7. Trình duyệt `/kds` (`BUG-049`) — **Đạt**

Chạy trên trình duyệt nhúng Orca thật ở `1024×768`, đăng nhập `BARISTA` qua biểu mẫu `/login` (`--value-stdin`), **`0` lỗi console**:

- **Chặn phản hồi `PATCH /api/v1/kds/items` sau khi máy chủ đã lưu — nút từng món (`ORD-20261223-0667`):**
  - Chạm `"Bắt đầu"` → máy chủ lưu `IN_PROGRESS` (`200`) rồi phía trình duyệt bị ngắt phản hồi (`TypeError: Failed to fetch`).
  - Giao diện hiện cảnh báo mất kết nối và tự tải lại hàng đợi thật, nút đổi sang `"Xong"` (`IN_PROGRESS`) nhưng giữ **`disabled = true`** ngay sau khi tải lại (kiểm tại `+0 ms`, `+100 ms`, `+250 ms`). Chạm liên tiếp không gửi thêm `PATCH` nào (`patchCount = 1`), máy chủ giữ nguyên `IN_PROGRESS`.
  - Sau khoảng **`1 giây`**, nút tự mở lại (`disabled = false`, `"Xong"`), bấm thật chuyển đúng sang **`DONE`** trên máy chủ.
- **Chặn phản hồi `PATCH` sau khi máy chủ đã lưu — nút cả phiếu 2 món (`ORD-20261223-0668`):**
  - Chạm `"Làm cả phiếu (2)"` → máy chủ lưu `200` rồi phản hồi bị chặn → tải lại thành `"Xong cả phiếu (2)"`; cả nút cả phiếu lẫn nút từng món bên trong đều `disabled = true`, chạm ngay không nhảy sang `DONE` (`patchCount = 1`, cả 2 món vẫn `IN_PROGRESS` trên máy chủ).
  - Sau khoảng **`1 giây`**, nút cả phiếu mở lại (`disabled = false`), bấm thật chuyển cả 2 món sang **`DONE`**.
- **Chạm đôi bình thường (không chặn mạng):**
  - Nút từng món (`ORD-20261223-0669`): 5 chạm dồn trong `300 ms` (`0, 0, 50, 150, 300 ms`) chỉ gửi **`1` `PATCH` (`IN_PROGRESS`)**, không nhảy sang `DONE`; sau ~1 giây bấm hoàn thành `DONE`.
  - Nút cả phiếu (`ORD-20261223-0670`): chạm đôi nút cả phiếu + chạm chéo nút từng món trong `230 ms` chỉ gửi **`1` `PATCH` (`IN_PROGRESS`)**; sau ~1 giây bấm hoàn thành `DONE`.
  - Nhấp đúp gốc trình duyệt (`dblclick` trên `@e751`, đơn `k5`): chỉ gửi **`1` `PATCH` (`IN_PROGRESS`)**, máy chủ giữ `IN_PROGRESS`; sau ~1 giây bấm hoàn thành `DONE`.

---

## Lệnh đã chạy và kết quả

1. `npm run dev:local -- --port 3217` — khởi động thành công `http://127.0.0.1:3217` (PostgreSQL cục bộ `.local-db/dev`); đã dừng sạch cuối phiên (`PG_COUNT=0`, `LISTEN3217=0`).
2. `node .local-db/qa-t040-inspect.mjs` — mã thoát `0` (kiểm tra trạng thái đầu vào cục bộ).
3. `node .local-db/qa-t040-1-perms.mjs` — mã thoát `0` (`10s`), đạt mục 1.
4. `node .local-db/qa-t040-2-3-shifts.mjs` — đạt toàn bộ mục 2 (dừng ở mục 3 do kịch bản truyền `discount` vào đơn trả sau lúc tạo thay vì gọi API-24; đã tách mục 3 chạy lại độc lập).
5. `node .local-db/qa-t040-3-handover.mjs` — mã thoát `0`, đạt mục 3.
6. `node .local-db/qa-t040-5-6-reports-audit.mjs` — đạt mục 5A/5B/5C (sai phân báo cáo, top món, danh sách hủy 3 kịch bản; phần đối chiếu đủ ngày và mục 6 tách chạy lại ở lệnh 7 & 8 sau khi sửa phân trang kịch bản và đường dẫn `PUT /users/:id/pin`).
7. `node .local-db/qa-t040-5d-6.mjs` — đạt mục 5D (đối chiếu 4 chiều trên đủ 524 hóa đơn `PAID` trong ngày).
8. `node .local-db/qa-t040-6-audit.mjs` — mã thoát `0`, đạt mục 6.
9. `node .local-db/qa-t040-4-race.mjs` — mã thoát `0` (`7,41s`), 16 lượt đua đầu, `0` lỗi 500, `0` lệch tiền sổ.
10. `node .local-db/qa-t040-4-race-mixed.mjs` — mã thoát `0` (`4,21s`), 16 lượt đua đảo thứ tự, `0` lỗi 500, `0` lệch tiền sổ.
11. `node .local-db/qa-t040-7-kds-bug049.mjs` — mã thoát `0` (`37s`), đạt mục 7 trên trình duyệt nhúng Orca (`0` lỗi console).
12. Kiểm tra dọn dẹp: `PG_COUNT=0 LISTEN3217=0`, `orca tab list --json` trả `tabs: []`, không sửa bất kỳ tệp mã nguồn hay cấu hình nào.

---

## Lỗi phát hiện

- **Không phát hiện lỗi nào** ở cả 7 mục kiểm tra độc lập T-040 và `BUG-049` (T-031).

## Phần chưa thử

- Chưa thử ranh giới nửa đêm Việt Nam `23:59:59.999` / `00:00:00.000` theo đồng hồ thật (mục này đã có trong kiểm thử tích hợp của T-040 với đồng hồ kiểm soát được).
- Chưa đo tốc độ truy vấn báo cáo với bộ dữ liệu lớn nhiều tháng (chỉ kiểm trên dữ liệu thực chạy trong ngày gồm ~611 hóa đơn và ~1.182 dòng nhật ký).
- Chưa thử chặn phản hồi `PATCH` ở cấp proxy mạng ngoài trình duyệt; việc chặn phản hồi sau khi máy chủ đã lưu trong mục 7 được thực hiện bằng cách bọc `window.fetch` trực tiếp trên trang `/kds` (cho yêu cầu đi tới máy chủ thật, đợi máy chủ trả `200` xong mới ném `TypeError` mô phỏng rớt kết nối trước khi trình duyệt nhận phản hồi).
- Trong `.local-db/dev`, còn giữ lại 1 tài khoản thử đã khóa `qa_t040_104324` (dùng để kiểm tra nhật ký nhân sự mà không làm thay đổi 4 tài khoản chính).

## Kết luận

- **Đạt** — Cả **7/7 mục** kiểm tra độc lập T-040 và thử lại `BUG-049` (T-031) đều đạt qua HTTP thật và trình duyệt thật, không phát hiện lỗi.
