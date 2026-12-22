# Kiến trúc chi tiết và hợp đồng API V1

Người viết: Claude (Architect). Review: Codex. Nền: [Architecture Spine](../../_bmad-output/initiative-cafe-pos/arch-spine-cafe-pos/arch-spine-cafe-pos.md) (AD-1 đến AD-8 giữ nguyên).
Yêu cầu: [YEU-CAU-V1.md](../yeu-cau/YEU-CAU-V1.md).

## 1. Cấu trúc code

- `src/app/api/v1/**/route.ts`: chỉ kiểm quyền, parse Zod, gọi service, trả JSON.
- `src/modules/<domain>/`: `schemas.ts` (Zod + kiểu DTO, dùng chung cho giao diện), `service.ts` (nghiệp vụ, chỉ chạy ở máy chủ), `policy.ts` hoặc `money.ts` (hàm thuần, có unit test).
- `src/server/`: `idempotency.ts`, `approval.ts` (kiểm PIN dùng chung, tách từ `verify-pin`), `events.ts` (SSE hub), `time.ts` (ngày Việt Nam).
- Client Component không import `src/server` hay `service.ts`.

## 2. Quy ước chung

- JSON camelCase. Lỗi: `{ "error": { "code", "message", "details?" } }`, message tiếng Việt cho người dùng.
- Mọi lệnh ghi về ca, đơn, tiền có `idempotencyKey` (UUID) trong body. Khóa, kết quả và nghiệp vụ nằm trong **cùng transaction**: chèn khóa trước; trùng khóa thì trả kết quả đã lưu; khác nội dung thì 409 `IDEMPOTENCY_CONFLICT`. Lỗi thì rollback, không lưu khóa.
- Sửa đơn có sẵn phải gửi `version`. Khóa dòng đơn `FOR UPDATE`; lệch thì 409 `ORDER_VERSION_CONFLICT`. Thao tác trên hai đơn khóa theo thứ tự id để tránh deadlock.
- Tạo đơn, thêm món, thu tiền khóa dòng ca `OPEN` bằng `FOR SHARE`; chốt ca khóa `FOR UPDATE`.
- `approval`: `{ approverId, pin }`. Bắt buộc khi người gọi không đủ quyền tự duyệt. Bộ đếm sai PIN phải lưu lại **kể cả khi nghiệp vụ rollback**, và đếm nguyên tử khi gửi song song.
- Lỗi chung: 400 `VALIDATION_ERROR`, 401 `AUTH_REQUIRED`, 403 `FORBIDDEN`, 404 `NOT_FOUND`, 409 theo từng API, 429 `PIN_LOCKED`.

## 3. Mô hình dữ liệu tối thiểu

Codex chốt kiểu cột, chỉ mục ở `THIET-KE-DU-LIEU.md`. Các ràng buộc bắt buộc:

- `Area(name, sortOrder, active)`, `Table(name, areaId, sortOrder, active)`: trạng thái bàn **suy ra** từ đơn, không lưu cột riêng.
- `Category`, `MenuItem(code, basePrice, status)`, `SizeOption(menuItemId, name, extraPrice, status)`, `Modifier(name, price, status)`.
- `Shift`: unique một phần, chỉ một dòng `OPEN`. Có `openingCash, countedCash, expectedCash, variance, explanation, openedBy, closedBy`.
- `Order(code unique, shiftId, tableId?, tableName?, serviceType, paymentMode, status, subtotal, discount*, total, version, draftStartedAt, submittedAt, paidAt, void*, mergedIntoOrderId?)`: unique một phần trên `tableId` khi `status = SUBMITTED` và `paymentMode = PAY_LATER`.
- `OrderItem(batchNo, menuItemId, snapshot tên/giá/size, quantity, note, status, sentAt, kdsAckAt?, startedAt?, doneAt?, void*)`, `OrderItemModifier(snapshot tên/giá)`.
- `Payment(orderId, shiftId, method, amount, receivedAmount?, changeAmount, reference?)`.
- `ShiftHandoverSnapshot`, `IdempotencyKey(key unique, userId, action, requestHash, response)`, `OrderCodeReservation(code unique, userId, orderId?)`.
- CHECK tiền không âm. Trigger chặn xóa đơn `PAID`, ca `CLOSED`; chặn sửa ca `CLOSED` trừ một lần điền `explanation` từ null; chặn sửa / xóa `payments`. RLS deny-all + REVOKE cho mọi bảng mới.

## 4. API

O = OWNER, M = MANAGER, C = CASHIER, B = BARISTA.

### Đã có (API-01 đến 07)
`/health`, `/auth/login`, `/auth/logout`, `/auth/me`, `/auth/approvers`, `/auth/verify-pin`, `/users*`.

### Thực đơn và bàn

| Mã | API | Quyền | Vào / ra / lỗi riêng |
|---|---|---|---|
| API-10 | `GET /catalog` (`?includeArchived=1` chỉ O, M) | O M C B | `{ categories: [{ id, name, status, sortOrder, items: [{ id, code, name, basePrice, status, sizes: [{ id, name, extraPrice, status }] }] }], modifiers: [{ id, name, price, status }] }` |
| API-11 | `POST /catalog/categories`, `PATCH /catalog/categories/:id` | O M | `name, sortOrder?, status?` |
| API-12 | `POST /catalog/items`, `PATCH /catalog/items/:id`; `POST /catalog/modifiers`, `PATCH /catalog/modifiers/:id` | O M | Món: `code, name, categoryId, basePrice, sizes[{ id?, name, extraPrice, status? }], status?`. Size bị bỏ thì `INACTIVE`. 409 `CODE_TAKEN` |
| API-13 | `PATCH /catalog/items/:id/availability`, `PATCH /catalog/modifiers/:id/availability` | O M B | `{ available }`. Món `ARCHIVED` thì 409. Phát `catalog.changed` |
| API-14 | `GET /floor` | O M C | `{ areas: [{ id, name, sortOrder, active, tables: [{ id, name, sortOrder, active, status, order: { id, code, total, submittedAt, itemCount, doneCount } \| null }] }] }` |
| API-15 | `POST /areas`, `PATCH /areas/:id` | O M | `name, sortOrder?, active?`. Tắt khu có bàn đang có khách: 409 `TABLE_OCCUPIED` |
| API-16 | `POST /tables`, `PATCH /tables/:id` | O M | `name, areaId, sortOrder?, active?`. 409 `TABLE_OCCUPIED`, `NAME_TAKEN` |

### Đơn hàng

`OrderDto`: `{ id, code, status, serviceType, paymentMode, tableId, tableName, version, subtotal, discountType, discountValue, discountAmount, discountReason, total, createdByName, submittedAt, paidAt, voidReason, items: [{ id, batchNo, name, sizeName, unitPrice, modifiers: [{ name, price }], quantity, note, lineTotal, status, voidReason }], payments: [{ method, amount, receivedAmount, changeAmount, reference }] }`. `unitPrice` đã gồm phụ phí size.

`ItemInput`: `{ menuItemId, sizeOptionId?, modifierIds: [], quantity 1..50, note? tối đa 150 }`. Món có size `ACTIVE` thì phải chọn size.
`PaymentInput`: `{ method: CASH|VIETQR|CARD, amount, receivedAmount?, reference? }`.
`DiscountInput`: `{ type: PERCENT|AMOUNT, value, reason 3..200, approval? }`.

| Mã | API | Vào / ra / lỗi riêng |
|---|---|---|
| API-20 | `POST /orders/reserve-code` | `{ code }` để hiện VietQR trước khi tạo đơn trả trước |
| API-21 | `POST /orders` | `{ idempotencyKey, serviceType: DINE_IN\|TAKEAWAY, paymentMode: PAY_FIRST\|PAY_LATER, tableId?, orderCode?, draftStartedAt, items[1..30], discount?, payments? }` → 201 `{ order }`. TAKEAWAY phải PAY_FIRST; PAY_LATER phải có bàn và không có `payments`. 409 `SHIFT_REQUIRED`, `TABLE_OCCUPIED`, `TABLE_INACTIVE`, `ITEM_UNAVAILABLE` (`details.names`); 400 `PAYMENT_MISMATCH` |
| API-22 | `GET /orders?status&date&q&page`, `GET /orders/:id` | `{ items, total, page, pageSize }`; `{ order }` |
| API-23 | `POST /orders/:id/items` | `{ idempotencyKey, version, items }`. 409 `ORDER_NOT_OPEN` |
| API-24 | `POST /orders/:id/discount` | `{ idempotencyKey, version, discount \| null }`; `null` là gỡ, không cần PIN. 403 `APPROVAL_REQUIRED`, `APPROVER_ROLE_INSUFFICIENT` |
| API-25 | `POST /orders/:id/items/:itemId/void` | `{ idempotencyKey, version, reason, approval? }`, hủy cả dòng |
| API-26 | `POST /orders/:id/void` | như trên |
| API-27 | `POST /orders/:id/transfer` | `{ idempotencyKey, version, tableId }`. 409 `TABLE_OCCUPIED` |
| API-28 | `POST /orders/:id/split` | `{ idempotencyKey, version, tableId, items: [{ orderItemId, quantity }] }` → `{ order, newOrder }`. 400 `SPLIT_INVALID` |
| API-29 | `POST /orders/:id/merge` | `{ idempotencyKey, version, targetOrderId, targetVersion }` → `{ order }` là đơn đích |
| API-30 | `POST /orders/:id/pay` | `{ idempotencyKey, version, payments }` → `{ order }`. 400 `PAYMENT_MISMATCH`, 409 `ORDER_NOT_OPEN`, `SHIFT_REQUIRED` |
| API-31 | `GET /store` | `{ name, address, vietQr: { bankBin, accountNo, accountName } \| null }`, lấy từ biến môi trường |

Tất cả API-20 đến 31: O M C.

### KDS và sự kiện

| Mã | API | Quyền | Vào / ra |
|---|---|---|---|
| API-40 | `GET /kds/queue?since=<cursor>` | O M B | `{ changed, cursor, serverTime, tickets: [{ orderId, orderCode, batchNo, serviceType, tableName, sentAt, items: [{ id, name, sizeName, modifiers: [tên], quantity, note, status, voidedAt }] }] }`. `cursor` là mã băm ảnh chụp; không đổi thì `changed: false, tickets: []`. Không trả tiền |
| API-41 | `PATCH /kds/items` | O M B | `{ itemIds[1..50], status: IN_PROGRESS\|DONE }`, tất cả hoặc không gì. 409 `INVALID_TRANSITION` |
| API-42 | `POST /kds/ack` | O M B | `{ itemIds }`, chỉ ghi lần đầu |
| API-43 | `GET /events/stream` | O M C B | SSE, chỉ gửi loại sự kiện để client tải lại: `order.changed`, `kds.changed`, `catalog.changed`, `floor.changed`, `shift.changed`. Phát **sau** commit |

Phiếu ra khỏi hàng đợi khi mọi món `DONE` hoặc `VOIDED`; riêng món hủy còn hiện 10 phút sau khi hủy. Món đơn `MERGED` theo đơn đích.

### Ca và báo cáo

| Mã | API | Quyền | Vào / ra |
|---|---|---|---|
| API-50 | `GET /shifts/current` | O M C | `{ shift: { id, openedByName, openedAt, openingCash, openTableCount } \| null, pendingExplanation: { shiftId, variance } \| null }`. **Không** trả tiền sổ sách của ca đang mở |
| API-51 | `POST /shifts/open` | O M C | `{ idempotencyKey, openingCash }`. 409 `SHIFT_ALREADY_OPEN`, `EXPLANATION_REQUIRED` |
| API-52 | `POST /shifts/current/close` | O M C | `{ idempotencyKey, shiftId, countedCash }` → `{ shift: { ..., expectedCash, countedCash, variance, explanationRequired, handover: [{ orderCode, tableName, total }] } }` |
| API-53 | `POST /shifts/:id/explanation` | O M C | `{ explanation 3..500 }`, một lần |
| API-54 | `GET /shifts`, `GET /shifts/:id` | O M | Ca đang mở không có `expectedCash` |
| API-55 | `GET /reports/revenue?from&to` | O M | `{ total, orderCount, discountTotal, byDay[], byMethod[], byShift[] }` |
| API-56 | `GET /reports/top-items?from&to` | O M | `[{ name, quantity, revenue }]` theo số lượng; doanh thu trước giảm giá |
| API-57 | `GET /reports/voids?from&to` | O M | Đơn hủy và món hủy lẻ: mã, bàn, giá trị, lý do, người hủy, người duyệt, giờ |
| API-58 | `GET /audit-logs?from&to&action&page` | O M | Phân trang, chỉ đọc |

## 5. Màn hình

| Mã | Đường dẫn | Mã | Đường dẫn |
|---|---|---|---|
| SCR-01 | `/login` | SCR-06 | `/admin/menu` |
| SCR-02 | `/tables` | SCR-07 | `/admin/tables` |
| SCR-03 | `/pos` | SCR-08 | `/admin/staff` |
| SCR-04 | Hóa đơn 80mm (thành phần in) | SCR-09 | `/shift` (Thu ngân cũng vào được) |
| SCR-05 | `/kds` | SCR-10 | `/admin/reports` |
