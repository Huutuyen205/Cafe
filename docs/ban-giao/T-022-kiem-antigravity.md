# Phiếu kiểm tra độc lập T-022 ngày 22/12/2026

**Task:** T-022 (kiểm tra độc lập backend giảm giá, hủy, chuyển, tách, gộp và đồng bộ giao diện hiện có)  
**Từ:** Antigravity | **Đến:** Claude, Codex  
**Phạm vi:** không sửa `src/*`, `tests/*`, `BUGS.md`, `TASKS.md`, `DECISIONS.md`, `TIEN-DO.md`; không commit; chỉ tạo phiếu này và dùng kịch bản tạm trong `.local-db/` (`.local-db/qa-t022-api.mjs`, `.local-db/qa-t022-verify-details.mjs`, `.local-db/qa-t022-ui.mjs`).  
**Môi trường:** `npm run dev:local -- --port 3217` (PostgreSQL cục bộ `.local-db/dev`), gọi HTTP thật bằng phiên đăng nhập thật của 4 vai (`owner`, `manager`, `cashier`, `barista`), kiểm tra giao diện trên trình duyệt Orca (`1280×800`). Không in mật khẩu hay PIN ra nhật ký hoặc phiếu. Đã trả bàn tắt thử (`B05`) về `active: true`, thu dọn toàn bộ đơn mở thử nghiệm, đăng xuất các phiên, đóng tab trình duyệt (`closed: true`), dừng `dev:local` và xác minh `PG_COUNT=0 LISTEN3217=0`.

---

## Kết quả từng mục (1..7)

### 1. Giảm giá trên 155.000 đ và phân quyền — **Đạt**
- Đơn mẫu tại bàn: `3 × BN03 (35.000) + 2 × BN02 (25.000) = 155.000 đ`.
- **Pha chế (`barista`) 403 ở cả 6 API 24..29:** `discount: 403`, `items/:itemId/void: 403`, `void: 403`, `transfer: 403`, `split: 403`, `merge: 403`.
- **Thu ngân (`cashier`) giảm 10% trên 155.000 đ:**
  - Không gửi PIN → `403 APPROVAL_REQUIRED`.
  - Gửi 1 lần PIN sai → `401 PIN_INVALID` (không gây khóa PIN).
  - Gửi PIN đúng của quản lý → `200`, `discountAmount = 16.000 đ`, `total = 139.000 đ` (khớp làm tròn `15.500 → 16.000` theo BR-02).
  - Gỡ giảm giá (`discount: null`) không cần PIN → `200`, `discountAmount = 0`, `total = 155.000 đ`.
- **Ngưỡng 20% và 31.000 đ — Quản lý (`manager`) tự duyệt (DEC-033):**
  - Quản lý tự gọi `PERCENT 20` (không gửi `approval`) → `200`, `discountAmount = 31.000 đ`, `total = 124.000 đ`.
  - Quản lý tự gọi `AMOUNT 31.000` (không gửi `approval`) → `200`, `discountAmount = 31.000 đ`, `total = 124.000 đ`.
- **Vượt ngưỡng 21% và 31.001 đ — Cần Chủ quán (`owner`):**
  - Quản lý tự gọi `21%` hoặc `31.001` (không gửi `approval`) → `403 APPROVAL_REQUIRED`.
  - Thu ngân gửi `21%` hoặc `31.001` kèm PIN quản lý → `403 APPROVER_ROLE_INSUFFICIENT`.
  - Thu ngân gửi `21%` kèm PIN chủ quán → `200`, `discountAmount = 33.000 đ` (`32.550 → 33.000`), `total = 122.000 đ`.
  - Chủ quán tự duyệt `31.001` (không gửi `approval`) → `200`, `discountAmount = 31.001 đ`, `total = 123.999 đ`.
  - Quản lý gọi `31.001` kèm PIN chủ quán → `200`, `discountAmount = 31.001 đ`, `total = 123.999 đ`.
- **Biên lý do:** 2 ký tự → `400`, 201 ký tự → `400`.

### 2. Idempotency cho cả 6 API 24..29 — **Đạt**
Thử gửi lần đầu, gửi lại đúng khóa & đúng nội dung (riêng API-24, 25, 26 cố tình đổi sang PIN sai ở lần gửi lại), và gửi lại cùng khóa nhưng khác nội dung:

| API | Lần đầu | Gửi lại cùng khóa | Nội dung JSON khớp sâu (`deepStrictEqual`) | Cùng khóa khác nội dung |
|---|---:|---:|---|---|
| API-24 `discount` | `200` | `200` (không cần PIN đúng) | `true` | `409 IDEMPOTENCY_CONFLICT` |
| API-25 `items/:itemId/void` | `200` | `200` (không cần PIN đúng) | `true` | `409 IDEMPOTENCY_CONFLICT` |
| API-26 `void` | `200` | `200` (không cần PIN đúng) | `true` | `409 IDEMPOTENCY_CONFLICT` |
| API-27 `transfer` | `200` | `200` | `true` | `409 IDEMPOTENCY_CONFLICT` |
| API-28 `split` | `200` | `200` (cùng `newOrder.id`, không tách 2 lần) | `true` | `409 IDEMPOTENCY_CONFLICT` |
| API-29 `merge` | `200` | `200` | `true` | `409 IDEMPOTENCY_CONFLICT` |

- Ghi chú: lần gửi lại bằng PIN sai trên API-24/25/26 không làm tăng bộ đếm sai PIN (`PIN_FAILED` trong nhật ký giữ nguyên đúng `1` từ lượt thử sai chủ đích ở mục 1). Chuỗi JSON thô của lần gửi lại chỉ khác thứ tự khóa do cột `jsonb` của PostgreSQL sắp xếp khóa theo chữ cái, còn đối tượng JSON khớp hoàn toàn (`deepEqual: true`).

### 3. Hủy dòng, hủy dòng cuối, hủy cả đơn — **Đạt**
- Đơn 2 dòng (`2 × BN01 = 40.000` + `1 × BN02 = 25.000`, tổng `65.000 đ`):
  - Thu ngân hủy dòng `BN02` không PIN → `403 APPROVAL_REQUIRED`.
  - Thu ngân hủy dòng `BN02` có PIN quản lý → `200`, `subtotal = 40.000`, `total = 40.000`, `status = SUBMITTED`, bàn vẫn `OCCUPIED`.
  - Hủy lại chính dòng đã hủy → `409 ITEM_ALREADY_VOIDED`.
  - Hủy dòng cuối (`BN01`) có PIN quản lý → `200`, đơn chuyển `VOIDED`, `subtotal = 0`, `total = 0`, sơ đồ bàn chuyển `EMPTY`.
- Hủy cả đơn (`API-26`, quản lý tự duyệt): `200`, đơn chuyển `VOIDED`, 100% dòng còn hiệu lực chuyển `VOIDED`, bàn chuyển `EMPTY`.
- Đơn đã thu (`PAID`): gọi hủy dòng (`API-25`) và hủy cả đơn (`API-26`) đều trả `409 ORDER_NOT_OPEN`.

### 4. Chuyển, tách, gộp và tranh chấp 10 lượt liên tiếp — **Đạt**
- **Chuyển bàn (`API-27`):** đơn `100.000 đ` giảm `10%` (`90.000 đ`) chuyển sang bàn trống → `200`, **giữ nguyên giảm giá** (`discountAmount = 10.000`, `total = 90.000`), bàn cũ `EMPTY`, bàn mới `OCCUPIED`. Sang bàn bận → `409 TABLE_OCCUPIED`; sang bàn tắt → `409 TABLE_INACTIVE` (đã bật lại bàn tắt ngay sau kiểm tra).
- **Tách đơn (`API-28`):** từ đơn `100.000 đ` đang giảm `10%` tách 2 món sang bàn trống → `200`, tạm tính trước = sau (`60.000 + 40.000 = 100.000 đ`), **gỡ giảm giá ở cả hai đơn** (`origDiscountAfterSplit = 0`, `newDiscountAfterSplit = 0`), cả hai bàn `OCCUPIED`. Tách sang bàn bận → `409 TABLE_OCCUPIED`, bàn tắt → `409 TABLE_INACTIVE`, tách hết toàn bộ món → `400 SPLIT_INVALID`.
- **Gộp đơn (`API-29`):** áp lại giảm `5.000 đ` lên đơn nguồn (`40.000 đ`), gộp vào đơn đích (`60.000 đ`) → `200`, đơn đích có `subtotal = 100.000 đ`, **gỡ giảm giá** (`discountAmount = 0`, `total = 100.000`), đơn nguồn thành `MERGED` với `mergedIntoOrderId` trỏ đơn đích, bàn nguồn `EMPTY`, bàn đích `OCCUPIED`.
- **Gộp chéo đồng thời (`A → B` và `B → A`) 10 lượt liên tiếp:** `10/10` lượt đúng 1 thắng (`200`) và 1 xung đột (`409`), `0` lỗi `500`, `0` treo, `0` lệch tạm tính (tổng luôn bằng `65.000 đ`).
- **2 người cùng tách 1 đơn đồng thời 10 lượt liên tiếp:** `10/10` lượt đúng 1 thắng (`200`) và 1 xung đột (`409`), `0` lỗi `500`, `0` treo, `0` lệch tạm tính (`80.000 đ`), `10/10` lượt bàn của yêu cầu thua giữ nguyên `EMPTY`.

### 5. Trả trước có giảm giá, giảm 100% và thu tiền sau khi giảm — **Đạt**
- **Trả trước (`API-21`) có giảm giá:** `70.000 đ` giảm `10%` (`7.000 đ`), `total = 63.000 đ`, khách đưa tiền mặt `100.000 đ` → `201`, `status = PAID`, `changeAmount = 37.000 đ`.
- **Trả trước giảm 100% (`payments: []`):** `40.000 đ` giảm `100%` (chủ quán) → `201`, `status = PAID`, `total = 0`, `payments.length = 0`.
- **Trả sau giảm 100% (`API-24` rồi `API-30` với `payments: []`):** `40.000 đ` giảm `100%` rồi thu mảng rỗng → `200`, `status = PAID`, `total = 0`, `payments.length = 0`. Xác minh trong DB: cả `2/2` đơn `PAID` tổng `0 đ` đều có `paid_shift_id` không rỗng.
- **Thu tiền sau khi giảm (`API-24` rồi `API-30`):** đơn `100.000 đ` giảm `15.000 đ` (`total = 85.000 đ`): gửi khoản thu theo tổng cũ `100.000 đ` → `400 PAYMENT_MISMATCH`; thu kết hợp `CASH 50.000 + VIETQR 35.000` → `200`, `status = PAID`, `paymentsSum = 85.000 đ`.
- **Đối soát toàn bộ đơn `PAID`:** riêng 4 đơn mục 5 có `sumTotals = sumPayments = 148.000 đ`; kiểm tra tổng toàn bộ đơn `PAID` tạo trong phiên kiểm thử trong PostgreSQL có `SUM(orders.total) = SUM(payments.amount) = 2.080.999 đ` (`equal: true`).

### 6. Giao diện hiện có (`/pos`, `/tables`, hóa đơn 80mm) — **Đạt**
Kiểm tra trên trình duyệt Orca (`1280×800`, 0 lỗi console) khi `/pos` đang mở đơn và đã soạn sẵn 1 món gọi thêm chưa gửi, máy khác (`manager`) thực hiện lần lượt 5 thao tác:
- **Máy khác giảm giá (`155.000 → 139.000 đ`, `-16.000 đ`):** sau polling 2 giây, `/pos` hiện tổng mới `139.000 đ`, dòng giảm `16.000 đ`, thông báo cập nhật từ máy khác và **giữ nguyên món gọi thêm `BN01`** (`Gọi thêm 1 món`); `/tables` hiện `B01 Có khách 139.000 đ`. Thu tiền mặt đơn đã giảm → **hóa đơn 80mm** in đủ `Tạm tính 155.000 đ`, `Giảm giá (10%) -16.000 đ`, `TỔNG CỘNG 139.000 đ`, `Tiền mặt 139.000 đ`, `Khách đưa 139.000 đ`.
- **Máy khác chuyển bàn (`B01 → B02`):** `/pos` cập nhật sang `Bàn B02`, không còn `Bàn B01`, **giữ nguyên món gọi thêm `BN02`**; `/tables` hiện `B01 Trống`, `B02 Có khách 40.000 đ`.
- **Máy khác tách đơn (`B02 60.000 → B02 40.000 + B03 20.000`):** `/pos` cập nhật tổng `40.000 đ` kèm thông báo thay đổi từ máy khác, **giữ nguyên món gọi thêm `BN03`**; `/tables` hiện `B02 Có khách 40.000 đ` và `B03 Có khách 20.000 đ`.
- **Máy khác hủy đơn (`B03 → VOIDED`):** `/pos` đổi trạng thái `Đã hủy`, **giữ nguyên 1 món gọi thêm chưa gửi** (chạm món mới bật hộp thoại `"Đơn liên kết đã kết thúc ... bạn vẫn còn 1 món gọi thêm chưa gửi"`); `/tables` hiện `B03 Trống`.
- **Máy khác gộp đơn (`B04` gộp vào `B05`):** `/pos` đang xem `B04` đổi trạng thái `Đã gộp`, **giữ nguyên 1 món gọi thêm chưa gửi** (chạm món mới bật hộp thoại xác nhận giữ/bỏ món gọi thêm); `/tables` hiện `B04 Trống`, `B05 Có khách 45.000 đ`.

### 7. Nhật ký (`audit_logs`) và phản hồi không lộ PIN — **Đạt**
- Kiểm tra toàn bộ `255` phản hồi HTTP (gồm cả lỗi `400/401/403/409`) và toàn bộ `139+` bản ghi `audit_logs` sinh trong phiên: **`responsePinLeaks = 0`, `auditPinLeaks = 0`** (không chứa PIN chủ quán, PIN quản lý hay PIN sai đã gửi).
- Các hành động ghi nhận đủ trong `audit_logs`: `DISCOUNT_APPLY (17)`, `DISCOUNT_REMOVE (5 — gồm gỡ tay và tự gỡ khi tách/gộp)`, `ORDER_ITEM_VOID (2)`, `ORDER_VOID (7)`, `ORDER_TRANSFER`, `ORDER_SPLIT`, `ORDER_MERGE`, `PIN_FAILED (1)`.
- 100% bản ghi `DISCOUNT_APPLY`, `ORDER_ITEM_VOID`, `ORDER_VOID` có đủ `actor_id` (người thao tác), `approver_id` (người duyệt, kể cả khi quản lý hoặc chủ quán tự duyệt thì `approver_id === actor_id` theo DEC-033) và `reason` trong `detail`.

---

## Lỗi mới phát hiện

- **Không phát hiện lỗi nào thuộc T-022.**
- *Ghi chú giao diện nhỏ (thuộc T-021/T-023, mức Thấp, không làm lỗi T-022):* ở mục 6e/6d, dòng thông báo `priceNotice` trên `/pos` khi máy khác hủy/gộp vẫn hiển thị chuỗi enum tiếng Anh (`(MERGED)` / `(VOIDED)`) trong khi nhãn trạng thái ngay phía trên đã hiển thị tiếng Việt (`Đã gộp` / `Đã hủy`). Có thể Việt hóa đồng bộ khi làm T-023.

## Phần chưa thử

- Không cố tình nhập sai PIN 5 lần để kích hoạt khóa tạm `429 PIN_LOCKED` (theo yêu cầu không cố khóa PIN tài khoản; phần này đã được kiểm ở bộ integration test của Codex).
- Giao diện mục 6 chỉ chạy ở màn hình máy tính `1280×800`, chưa chạy riêng ở khung `390px` và chưa kiểm tra hiển thị món hủy trên màn hình KDS (thuộc T-030).
- Trường hợp tạm tính lẻ dưới 500 đ khi giảm 100% (DEC-035) chưa dựng món giá lẻ trên dữ liệu mẫu hiện hành (các món mẫu đều bội số 5.000 đ).

## Kết luận

- **Đạt** — Cả 7/7 mục kiểm tra độc lập T-022 đều đạt với số liệu thực chạy, không có lỗi mới thuộc phạm vi T-022.
