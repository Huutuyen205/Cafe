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

Theo DEC-021, mỗi món trong GET /catalog?includeArchived=1 và phản hồi tạo, sửa món có thêm priceVersion. PATCH món phải gửi priceVersion cùng basePrice hoặc sizes khi sửa một trong hai trường này. Lấy giá trị từ bản đã mở để chỉnh sửa. Không gửi nếu chỉ đổi trường khác. Thiếu phiên bản khi sửa giá hoặc cỡ trả 400. Nếu giá hoặc danh sách cỡ đã thay đổi, trả 409 PRICE_VERSION_CONFLICT, không lưu bất kỳ trường nào. Giao diện báo xung đột, cho tải lại và sửa trên bản mới. Không tự gửi lại bản cũ.

| Mã | API | Quyền | Vào / ra / lỗi riêng |
|---|---|---|---|
| API-10 | `GET /catalog` (`?includeArchived=1` chỉ O, M) | O M C B | `{ categories: [{ id, name, status, sortOrder, items: [{ id, code, name, basePrice, status, sizes: [{ id, name, extraPrice, status }] }] }], modifiers: [{ id, name, price, status }] }` |
| API-11 | `POST /catalog/categories`, `PATCH /catalog/categories/:id` | O M | `name, sortOrder?, status?` |
| API-12 | `POST /catalog/items`, `PATCH /catalog/items/:id`; `POST /catalog/modifiers`, `PATCH /catalog/modifiers/:id` | O M | Món: `code, name, categoryId, basePrice, sizes[{ id?, name, extraPrice, status? }], status?`. Size bị bỏ thì `INACTIVE`. 409 `CODE_TAKEN` |
| API-13 | `PATCH /catalog/items/:id/availability`, `PATCH /catalog/modifiers/:id/availability` | O M B | `{ available }`. Món `ARCHIVED` thì 409. Phát `catalog.changed` |
| API-61 | `PUT` hoặc `DELETE /catalog/items/:id/image` | O M | Món đã lưu. Header `X-Current-Image` là imageUrl đang xem, hoặc `none`. PUT gửi tệp nhị phân JPEG, PNG hoặc WebP tĩnh và Content-Type tương ứng. Trả 200 `{imageUrl: string hoặc null, cleanupPending: boolean}`. Phát catalog.changed sau khi ghi thành công |
| API-14 | `GET /floor` | O M C | `{ areas: [{ id, name, sortOrder, active, tables: [{ id, name, sortOrder, active, status, order: { id, code, total, submittedAt, itemCount, doneCount } \| null }] }] }` |
| API-15 | `POST /areas`, `PATCH /areas/:id` | O M | `name, sortOrder?, active?`. Tắt khu có bàn đang có khách: 409 `TABLE_OCCUPIED` |
| API-16 | `POST /tables`, `PATCH /tables/:id` | O M | `name, areaId, sortOrder?, active?`. 409 `TABLE_OCCUPIED` khi ngưng hoặc đổi khu cho bàn có khách, `NAME_TAKEN` nếu trùng trong khu, `TABLE_CHANGED` nếu bàn vừa đổi khu trong lúc chờ khóa |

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

### Khách vãng lai

| Mã | API | Quyền | Ghi chú |
|---|---|---|---|
| API-60 | `GET /public/menu` | Không cần đăng nhập | `{ store: { name, address }, categories: [{ id, name, items: [{ id, name, basePrice, imageUrl?, available, sizes: [{ id, name, extraPrice }] }] }], toppings: [{ id, name, price, available }] }`. Dùng chung kết quả 5 giây để nhiều khách không làm chậm quầy bán. Màn hình: SCR-11 `/menu` |

## 5. Màn hình

| Mã | Đường dẫn | Mã | Đường dẫn |
|---|---|---|---|
| SCR-01 | `/login` | SCR-06 | `/admin/menu` |
| SCR-02 | `/tables` | SCR-07 | `/admin/tables` |
| SCR-03 | `/pos` | SCR-08 | `/admin/staff` |
| SCR-04 | Hóa đơn 80mm (thành phần in) | SCR-09 | `/shift` (Thu ngân cũng vào được) |
| SCR-05 | `/kds` | SCR-10 | `/admin/reports` |

## 6. Bổ sung sau review (2026-12-22)

Mục này **thắng** các mục trên khi khác nhau. Nguồn: review của Codex (`docs/ban-giao/T-002-003-review-codex-ket-qua.md`) và mục 6 của `DAC-TA-MAN-HINH.md`.

### 6.1 Mã lỗi

| API | Bổ sung |
|---|---|
| Mọi API | JSON hỏng: 400 `VALIDATION_ERROR`. Vi phạm unique không được thành 500 |
| `/auth/login` | 429 `LOGIN_LOCKED`, `details: { remainingSeconds, lockedUntil }`; 503 `LOGIN_BUSY` khi quá nhiều lượt đăng nhập cùng lúc |
| `GET /users` | MANAGER chỉ thấy CASHIER và BARISTA |
| API-11, 12, 15, 16 | 409 `NAME_TAKEN` khi trùng tên (tên món được trùng, mã món thì không) |
| API-13 | 409 `ITEM_ARCHIVED` |
| API-61 | 400 INVALID_IMAGE hoặc VALIDATION_ERROR, 401 hết phiên, 403 thiếu quyền, 404 NOT_FOUND, 409 IMAGE_CHANGED cần tải lại, 413 IMAGE_TOO_LARGE, 503 IMAGE_STORAGE_UNAVAILABLE |
| API-14 | `?includeInactive=1` chỉ O, M; mặc định chỉ trả khu và bàn đang dùng. EMPTY khi order là null, OCCUPIED khi có đơn SUBMITTED trả sau. Đếm số lượng theo DEC-022 |
| API-21, 24, 25, 26 | Nhóm lỗi duyệt: 403 `APPROVAL_REQUIRED`, `APPROVER_ROLE_INSUFFICIENT`, `APPROVER_LOCKED_OR_NO_PIN`; 401 `PIN_INVALID`; 429 `PIN_LOCKED` |
| API-21 | 409 `ORDER_CODE_INVALID` |
| API-23 đến 30 | Dùng chung khi phù hợp: 409 `SHIFT_REQUIRED`, `ORDER_NOT_OPEN`, `ORDER_VERSION_CONFLICT`, `TABLE_OCCUPIED`, `TABLE_INACTIVE`, `ITEM_UNAVAILABLE`, `ITEM_ALREADY_VOIDED` |
| API-52, 53 | 409 `SHIFT_NOT_OPEN`, `EXPLANATION_NOT_REQUIRED`, `EXPLANATION_ALREADY_SUBMITTED` . Ca không tồn tại: 404 `NOT_FOUND` |

### 6.2 Dữ liệu trả về

- `OrderDto` thêm `mergedIntoOrderId`, `paidByName`.
- `GET /orders`: `items[]` gồm `{ id, code, status, serviceType, tableName, total, submittedAt, paidAt, createdByName, itemCount }`, mới nhất trước.
- `GET /kds/queue`: món có thêm `acked: boolean`. Món đã hủy luôn là `true` vì không cần báo nhận. `sentAt` của phiếu là giờ gửi sớm nhất trong phiếu.
- `PATCH /kds/items`: trả `{ items: [{ id, status }] }`. Có mã món không tồn tại thì 404 và không ghi gì. `POST /kds/ack`: trả `{ acked: số món vừa ghi lần đầu }`, bỏ qua món đã nhận, đã hủy hoặc không tồn tại.
- `GET /events/stream`: mỗi sự kiện có dạng `event: kds.changed`, `data: {}`. Trình duyệt phải `addEventListener` theo từng tên. Máy chủ kiểm phiên mỗi 12 giây, chờ kết quả tối đa 3 giây, nên đóng kết nối trong khoảng 15 giây khi phiên bị thu hồi, hết hạn, tài khoản bị khóa, đổi vai trò hoặc không kiểm được phiên. Trình duyệt tự nối lại và vẫn tải lại định kỳ.
- `GET /shifts/current`: `pendingExplanation: { shiftId, openedAt, closedAt, openingCash, expectedCash, countedCash, variance }`.
- `ShiftDto`: `{ id, status, openedByName, openedAt, openingCash, closedByName, closedAt, expectedCash, countedCash, variance, explanation, explanationRequired }`. Ca đang mở trả `null` ở `closedByName` tới `explanation`. API-52, API-53 và `GET /shifts/:id` trả `{ shift: ShiftDto + handover[] }`.
- `GET /shifts?from&to&page&pageSize`: `{ items: ShiftDto[], total, page, pageSize }`, lọc theo giờ mở ca, mới nhất trước. `from`, `to` không bắt buộc, cả với API-58. API-55 đến 57 bắt buộc đủ hai ngày.
- API-55: `byDay[{ date, orderCount, total }]`, `byMethod[{ method, amount, count }]`, `byShift[{ shiftId, openedAt, closedAt, openedByName, total, orderCount }]`. Chỉ trả ngày, phương thức và ca có đơn đã thu. Ca đang mở có `closedAt: null`. Tính theo giờ thu của đơn.
- API-56: `{ items: [{ menuItemId, name, quantity, revenue }] }`.
- API-57: `{ items: [{ kind: ORDER|ITEM, orderCode, tableName, itemName, quantity, amount, reason, voidedByName, approvedByName, voidedAt }] }`. Hủy cả đơn là một dòng `ORDER`, không liệt kê lại từng món. Dòng `ORDER` có `itemName` và `quantity` là `null`. `amount` là giá trị trước giảm giá.
- API-58: `{ items: [{ id, createdAt, action, targetType, targetId, detail, actorName, approverName }], total, page, pageSize }`. `action`: `SHIFT_OPEN`, `SHIFT_CLOSE`, `SHIFT_EXPLAIN`, `ORDER_CREATE`, `ORDER_ADD_ITEMS`, `ORDER_PAY`, `ORDER_TRANSFER`, `ORDER_SPLIT`, `ORDER_MERGE`, `ORDER_VOID`, `ORDER_ITEM_VOID`, `DISCOUNT_APPLY`, `DISCOUNT_REMOVE`, `PRICE_CREATE`, `PRICE_UPDATE`, `USER_CREATED`, `USER_UPDATED`, `USER_LOCKED`, `USER_PIN_SET`, `PIN_FAILED`, `PIN_LOCKOUT`. `detail` là chữ hoặc JSON.
- Ngày trong query là `YYYY-MM-DD` giờ Việt Nam, tính cả hai đầu. Trang mặc định 20, tối đa 100.

### 6.3 Quy tắc nghiệp vụ và đồng thời

1. **Idempotency:** kiểm quyền → tra khóa cũ (đúng người, hành động, đường dẫn, nội dung) → trả kết quả cũ **trước khi** kiểm `version` hoặc PIN. API-20 và API-53 cũng nhận `idempotencyKey`. Hash không chứa PIN.
2. **Duyệt PIN:** máy chủ tự tính mức cần duyệt; không dùng kết quả `/auth/verify-pin` để cấp quyền; đọc lại vai trò, trạng thái người duyệt trong giao dịch ghi.
3. **Khóa ca:** mọi thay đổi đơn (API-21 đến 30, trừ đọc) giữ `FOR SHARE` ca `OPEN`. Mở và chốt ca dùng chung một advisory lock.
4. **Tách / gộp đơn đang giảm giá:** gỡ giảm giá cả hai đơn, bảo toàn **tạm tính** (không phải tổng sau giảm); giao diện báo trước khi xác nhận.
5. **Tổng 0 đ** (giảm 100%): `payments` rỗng, đơn vẫn `PAID`, có `paidShiftId`.
6. **Ngưỡng 20%:** loại `PERCENT` xét theo số % nhập, `AMOUNT` xét theo `số tiền × 100 > tạm tính × 20`.
7. **Tách một phần:** giữ `sentAt`, `kdsAckAt`, trạng thái; không báo pha lại. Gộp: lượt của đơn nguồn được đánh số tiếp sau lượt cuối của đơn đích.
8. **Món hủy trên KDS:** hiện đủ 10 phút kể cả khi là món cuối của phiếu. Món hủy lúc còn `QUEUED` cũng hiện.
9. **VietQR trả trước:** nếu đã chuyển khoản mà tạo đơn lỗi, giao diện giữ nguyên giỏ, mã đơn và khóa để gửi lại, kèm nhắc "kiểm tra khoản đã nhận trước khi thu lại".
10. **Đồng bộ:** SSE là chính. Client luôn chạy polling dự phòng 1,5 giây cho KDS (để đạt ≤ 2 giây khi mất SSE) và 2 giây cho POS / sơ đồ bàn, kể cả khi SSE báo đang mở.
11. **Phiên đăng nhập:** hạn cookie và hạn trong database phải trượt cùng nhau ở mọi API.
12. **Tiền:** cộng dồn bằng `bigint`; vượt 2.147.483.647 thì 400.

### 6.4 Chỉnh lại `THIET-KE-DU-LIEU.md`

Chấp nhận thiết kế của Codex, **trừ** các điểm sau để V1 đơn giản:

- Không tạo vai runtime riêng, không viết policy riêng. Giữ mô hình hiện có: RLS deny-all + REVOKE với `anon`, `authenticated`; máy chủ dùng vai chủ database.
- Không viết trigger hoãn để cộng lại tổng tiền liên bảng. Kiểm ở service và test. Vẫn giữ CHECK trong từng bảng và trigger INV-6.
- Seed cục bộ sinh mật khẩu và PIN ngẫu nhiên rồi ghi vào `.local-db/tai-khoan-thu.json` (nằm trong `.gitignore`) để UAT đăng nhập được. Không in ra log, không đưa vào code.
- Thực đơn mẫu đủ 5 nhóm trong PRD, khoảng 15 món, 5 topping. Bộ món dùng trong kế hoạch test (CF01, TR01, BN01) giữ nguyên giá.

API-10 và API-60 trả thêm imageUrl nếu món có ảnh và kho được cấu hình. Đường dẫn do máy chủ tạo. Không nhận imageUrl trong lệnh lưu thông tin món. API-61 giới hạn 4 MiB, 20 triệu điểm ảnh, chuẩn hóa thành WebP cạnh dài tối đa 960px. Khi cleanupPending là true, thay đổi đã lưu nhưng còn ảnh cũ cần kiểm tra trong kho.
