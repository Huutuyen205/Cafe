# API
> Vị trí viết: Backend · Cập nhật: 2026-12-12 · Phụ thuộc: 02, 03, 04, 05, 06, 11

## 1. Quy ước chung
- **Base URL:** `/api/v1` (Next.js App Router Route Handlers).
- **Quy ước trường JSON:** `snake_case` (thống nhất trực tiếp với tên cột ở `05-DATABASE.md` theo `06-KIEN-TRUC.md`).
- **Xác thực:** Cookie phiên `cafe_session` (`HttpOnly; SameSite=Lax`, bật cờ `Secure` khi `APP_URL` dùng `https://`). Mọi endpoint từ `API-03` trở đi kiểm tra phiên hợp lệ và vai trò nhân viên ở máy chủ trước khi xử lý.
- **Thời gian & Tiền tệ:** Thời gian JSON theo chuẩn ISO 8601 UTC (`"2026-12-12T10:15:00.000Z"`); tiền tệ là số nguyên `VND` (`BIGINT`).
- **Phân trang chuẩn (`CLV-07`):** Tham số `page` (mặc định `1`), `page_size` (mặc định `20`, tối đa `100`); kết quả trả `{ items, total, page, page_size }`.
- **Chống bấm hai lần (`CLV-03`):** Các endpoint ghi giao dịch (`API-05`, `API-06`, `API-09`, `API-11`..`API-17`) bắt buộc gửi header `Idempotency-Key` (chuẩn UUID v4) được lưu trong `idempotency_keys` kèm `request_hash` (SHA-256 body, hạn 24 giờ). Giao dịch luôn khóa bằng `pg_advisory_xact_lock`, dọn khóa đã hết hạn trước khi chèn; gửi lại cùng key với cùng payload trả nguyên kết quả `2xx` đã lưu (khác payload trả `ERR-409`, kết quả lỗi `4xx`/`5xx` không được lưu cache).

## 2. Định dạng lỗi chung
Mọi phản hồi lỗi có HTTP status `4xx` hoặc `5xx` tuân thủ cấu trúc duy nhất:
```json
{
  "error": {
    "code": "ERR-001",
    "message": "Dữ liệu không hợp lệ",
    "details": [
      { "field": "cancel_reason", "message": "Vui lòng nhập lý do hủy từ 3 đến 200 ký tự" }
    ],
    "requestId": "req_01JEV8A2K3M4"
  }
}
```

## 3. Mã lỗi
| Mã | HTTP | Khi nào | Thông báo (tiếng Việt, hiển thị cho người dùng) |
|---|---|---|---|
| ERR-001 | 400 | Dữ liệu đầu vào sai định dạng Zod hoặc thiếu trường bắt buộc | (Theo từng trường trong `details` khớp `02-SPEC.md` mục 4) |
| ERR-401 | 401 | Chưa đăng nhập, cookie không hợp lệ hoặc phiên đã hết hạn | Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại. |
| ERR-403 | 403 | Sai vai trò hoặc mã PIN duyệt của Quản lý/Chủ quán không hợp lệ | Bạn không có quyền thực hiện thao tác này. |
| ERR-404 | 404 | Không tìm thấy tài nguyên theo ID | Không tìm thấy dữ liệu yêu cầu. |
| ERR-409 | 409 | Xung đột phiên bản `version` do người khác vừa cập nhật hoặc trùng dữ liệu | Dữ liệu bàn hoặc đơn hàng vừa được nhân viên khác cập nhật. Đang tải lại trạng thái mới nhất. |
| ERR-429 | 429 | Nhập sai mật khẩu/PIN quá 5 lần trong 15 phút hoặc vượt giới hạn tần suất | Tài khoản tạm khóa 15 phút do nhập sai quá 5 lần. |
| ERR-500 | 500 | Lỗi hệ thống không lường trước | Có lỗi hệ thống xảy ra. Vui lòng thử lại. |
| ERR-601 | 422 | Chưa có ca làm việc đang mở khi thao tác đơn hàng (`BR-03`) | Chưa có ca làm việc đang mở. |
| ERR-602 | 422 | Đã tồn tại ca làm việc đang mở khi bấm mở ca mới (`BR-03`) | Đã có ca đang mở, vui lòng chốt ca hiện tại trước. |
| ERR-603 | 422 | Món hoặc topping đã bị đánh dấu hết hàng hoặc xóa mềm (`US-04`, `US-12`) | Món này hiện đã hết hàng. |
| ERR-604 | 422 | Còn đơn hàng trạng thái `open` khi chốt ca (`Q-05`, `BR-12`) | Còn đơn hàng chưa hoàn tất, vui lòng thanh toán hoặc hủy trước khi chốt ca. |
| ERR-605 | 409 | Thao tác trên đơn hàng đã `paid` hoặc `cancelled` | Đơn hàng đã hoàn tất hoặc đã hủy, không thể thay đổi. |
| ERR-606 | 422 | Bàn đích không hợp lệ khi tách hoặc gộp bàn (`BR-04`) | Bàn đích không hợp lệ cho thao tác này. |
| ERR-607 | 409 | Chuyển sai chiều trạng thái món pha chế (`BR-11`) | Không thể chuyển ngược trạng thái món đã hoàn thành hoặc đã hủy. |
| ERR-608 | 422 | Tiền khách đưa nhỏ hơn tổng thanh toán hoặc giá trị giảm giá vượt giới hạn (`BR-01`, `BR-06`) | Số tiền khách đưa phải lớn hơn hoặc bằng tổng thanh toán. |
| ERR-609 | 409 | Xóa bàn đã có đơn hoặc khóa Chủ quán cuối cùng (`BR-09`, `BR-13`) | Không thể xóa dữ liệu đã phát sinh giao dịch hoặc tài khoản Chủ quán cuối cùng. |
| ERR-610 | 422 | Thiếu `Idempotency-Key` ở endpoint bắt buộc | Thiếu mã chống gửi trùng giao dịch. |

## 4. Danh sách endpoint
| ID | Method | Đường dẫn | Vai trò được gọi | US | Màn hình |
|---|---|---|---|---|---|
| API-01 | GET | `/api/v1/health` | Công khai | — | — |
| API-02 | POST | `/api/v1/auth/login` | Công khai | US-01 | SCR-01 |
| API-03 | POST | `/api/v1/auth/logout` | Chủ quán, Quản lý, Thu ngân, Pha chế | US-01 | SCR-02, SCR-05 |
| API-04 | GET | `/api/v1/auth/me` | Chủ quán, Quản lý, Thu ngân, Pha chế | US-01 | SCR-01..SCR-12 |
| API-05 | POST | `/api/v1/shifts/open` | Chủ quán, Quản lý, Thu ngân | US-02 | SCR-06 |
| API-06 | POST | `/api/v1/shifts/current/close` | Chủ quán, Quản lý, Thu ngân | US-14 | SCR-06 |
| API-07 | GET | `/api/v1/shifts/current` | Chủ quán, Quản lý, Thu ngân | US-02, US-14 | SCR-02, SCR-03, SCR-06 |
| API-08 | GET | `/api/v1/tables` | Chủ quán, Quản lý, Thu ngân | US-03, US-12 | SCR-02, SCR-03, SCR-09 |
| API-09 | POST | `/api/v1/orders` | Chủ quán, Quản lý, Thu ngân | US-04 | SCR-03 |
| API-10 | GET | `/api/v1/orders/[id]` | Chủ quán, Quản lý, Thu ngân | US-05, US-07, US-10 | SCR-03, SCR-04 |
| API-11 | POST | `/api/v1/orders/[id]/items` | Chủ quán, Quản lý, Thu ngân | US-05 | SCR-03 |
| API-12 | POST | `/api/v1/orders/[id]/discount` | Chủ quán, Quản lý, Thu ngân | US-06 | SCR-03 |
| API-13 | POST | `/api/v1/orders/[id]/pay` | Chủ quán, Quản lý, Thu ngân | US-07 | SCR-03 |
| API-14 | POST | `/api/v1/orders/[id]/split` | Chủ quán, Quản lý, Thu ngân | US-05 | SCR-03 |
| API-15 | POST | `/api/v1/orders/[id]/merge` | Chủ quán, Quản lý, Thu ngân | US-05 | SCR-03 |
| API-16 | POST | `/api/v1/orders/[id]/cancel` | Chủ quán, Quản lý, Thu ngân | US-08 | SCR-03 |
| API-17 | POST | `/api/v1/orders/[id]/items/[itemId]/cancel` | Chủ quán, Quản lý, Thu ngân | US-08 | SCR-03 |
| API-18 | GET | `/api/v1/kitchen/queue` | Pha chế, Quản lý, Chủ quán | US-09 | SCR-05 |
| API-19 | PATCH | `/api/v1/kitchen/items/[itemId]/status` | Pha chế, Quản lý, Chủ quán | US-09, US-10 | SCR-05 |
| API-20 | PATCH | `/api/v1/menu/items/[id]/availability` | Chủ quán, Quản lý, Pha chế | US-12 | SCR-05, SCR-07 |
| API-21 | GET | `/api/v1/events/stream` | Chủ quán, Quản lý, Thu ngân, Pha chế | US-09, US-10, US-12 | SCR-02, SCR-03, SCR-05 |
| API-22 | GET | `/api/v1/menu` | Chủ quán, Quản lý, Thu ngân, Pha chế | US-04, US-11 | SCR-03, SCR-05, SCR-07, SCR-08 |
| API-23 | POST | `/api/v1/menu/categories` | Chủ quán, Quản lý | US-11 | SCR-08 |
| API-24 | PATCH | `/api/v1/menu/categories/[id]` | Chủ quán, Quản lý | US-11 | SCR-08 |
| API-25 | POST | `/api/v1/menu/items` | Chủ quán, Quản lý | US-11 | SCR-07 |
| API-26 | PATCH | `/api/v1/menu/items/[id]` | Chủ quán, Quản lý | US-11 | SCR-07 |
| API-27 | DELETE | `/api/v1/menu/items/[id]` | Chủ quán, Quản lý | US-11 | SCR-07 |
| API-28 | POST | `/api/v1/menu/toppings` | Chủ quán, Quản lý | US-11 | SCR-08 |
| API-29 | PATCH | `/api/v1/menu/toppings/[id]` | Chủ quán, Quản lý | US-11 | SCR-08 |
| API-30 | POST | `/api/v1/tables` | Chủ quán, Quản lý | US-12 | SCR-09 |
| API-31 | PATCH | `/api/v1/tables/[id]` | Chủ quán, Quản lý | US-12 | SCR-09 |
| API-32 | DELETE | `/api/v1/tables/[id]` | Chủ quán, Quản lý | US-12 | SCR-09 |
| API-33 | GET | `/api/v1/users` | Chủ quán, Quản lý | US-13 | SCR-10 |
| API-34 | POST | `/api/v1/users` | Chủ quán, Quản lý | US-13 | SCR-10 |
| API-35 | PATCH | `/api/v1/users/[id]` | Chủ quán, Quản lý | US-13 | SCR-10 |
| API-36 | GET | `/api/v1/reports/revenue` | Chủ quán, Quản lý | US-15 | SCR-11 |
| API-37 | GET | `/api/v1/reports/top-items` | Chủ quán, Quản lý | US-16 | SCR-11 |
| API-38 | GET | `/api/v1/reports/cancellations` | Chủ quán, Quản lý | US-16 | SCR-12 |
| API-39 | GET | `/api/v1/shifts` | Chủ quán, Quản lý, Thu ngân | US-14 | SCR-06 |

## 5. Chi tiết

### API-01: GET `/api/v1/health`
- **Quyền:** Công khai (`OD-01`) · **US:** — · **BR:** —
- **Request:** Không có.
- **Response 200:**
```json
{ "status": "ok", "db": "up", "timestamp": "2026-12-12T10:00:00.000Z" }
```
- **Lỗi có thể trả:** `ERR-500` (503/500 nếu mất kết nối PostgreSQL).
- **Ghi vào DB:** Chỉ chạy `SELECT 1`. · **Idempotent:** Có (GET).

### API-02: POST `/api/v1/auth/login`
- **Quyền:** Công khai · **US:** US-01 · **BR:** BR-14
- **Request:**
| Trường | Kiểu | Bắt buộc | Ràng buộc (khớp 02) |
|---|---|---|---|
| `username` | string | Có | `^[a-z0-9_]{3,30}$`, trim, lowercase |
| `password` | string | Có | `6..72` ký tự |
- **Response 200:** (Set-Cookie `cafe_session`)
```json
{ "user": { "id": "uuid", "username": "thungan01", "full_name": "Lê Minh Châu", "role": "cashier" } }
```
- **Lỗi có thể trả:** `ERR-001`, `ERR-401` (`"Tên đăng nhập hoặc mật khẩu không đúng"`), `ERR-429`, `ERR-500`.
- **Ghi vào DB:** Transaction kiểm tra và cập nhật `login_rate_limits` (`username:client_ip`) cùng `users` (`failed_login_attempts`, `first_failed_login_at`, `locked_until` — tự reset bộ đếm nếu quá 15 phút; lần sai thứ 5 khóa 15 phút trả `ERR-429`) và chèn `sessions`. · **Idempotent:** Không.

### API-03: POST `/api/v1/auth/logout`
- **Quyền:** Mọi vai trò đã đăng nhập · **US:** US-01
- **Request:** Không có.
- **Response 200:** `{ "success": true }` (Xóa cookie `cafe_session`).
- **Lỗi có thể trả:** `ERR-401`, `ERR-500`.
- **Ghi vào DB:** Xóa dòng tương ứng trong `sessions`. · **Idempotent:** Có.

### API-04: GET `/api/v1/auth/me`
- **Quyền:** Mọi vai trò đã đăng nhập · **US:** US-01
- **Request:** Không có.
- **Response 200:**
```json
{ "user": { "id": "uuid", "username": "thungan01", "full_name": "Lê Minh Châu", "role": "cashier" } }
```
- **Lỗi có thể trả:** `ERR-401`, `ERR-500`.
- **Ghi vào DB:** Cập nhật `sessions.last_activity_at` (chỉ cập nhật khi có thao tác mở trang hoặc tương tác chủ động, không gia hạn bằng polling nền 15 giây hay heartbeat SSE). · **Idempotent:** Có.

### API-05: POST `/api/v1/shifts/open`
- **Quyền:** Chủ quán, Quản lý, Thu ngân · **US:** US-02 · **BR:** BR-03, BR-10
- **Request:** Header `Idempotency-Key` bắt buộc.
| Trường | Kiểu | Bắt buộc | Ràng buộc (khớp 02) |
|---|---|---|---|
| `opening_cash_vnd` | integer | Có | `0..100000000` |
- **Response 201:**
```json
{ "shift": { "id": "uuid", "status": "open", "opening_cash_vnd": 500000, "opened_by_name": "Lê Minh Châu", "opened_at": "2026-12-12T00:00:00.000Z", "version": 1 } }
```
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-602`, `ERR-610`, `ERR-500`.
- **Ghi vào DB:** Transaction chèn `shifts` + `idempotency_keys`. · **Idempotent:** Có (qua `Idempotency-Key`).

### API-06: POST `/api/v1/shifts/current/close`
- **Quyền:** Chủ quán, Quản lý, Thu ngân · **US:** US-14 · **BR:** BR-10, BR-12
- **Request:** Header `Idempotency-Key` bắt buộc.
| Trường | Kiểu | Bắt buộc | Ràng buộc (khớp 02) |
|---|---|---|---|
| `actual_cash_vnd` | integer | Có | `0..500000000` |
| `note` | string | Không (bắt buộc ≥ 3 ký tự nếu chênh lệch ≠ 0) | Tối đa 300 ký tự |
| `version` | integer | Có | `>= 1` |
- **Response 200:**
```json
{ "shift": { "id": "uuid", "status": "closed", "opening_cash_vnd": 500000, "cash_sales_vnd": 1500000, "expected_cash_vnd": 2000000, "actual_cash_vnd": 1990000, "difference_vnd": -10000, "closed_at": "2026-12-12T07:00:00.000Z" } }
```
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-404`, `ERR-409`, `ERR-604`, `ERR-610`, `ERR-500`.
- **Ghi vào DB:** Transaction khóa dòng `shifts` `FOR UPDATE`, kiểm tra không còn `orders.status = 'open'`, tính `cash_sales_vnd` / `expected_cash_vnd` / `difference_vnd`, cập nhật `shifts`, chèn `audit_logs` + `idempotency_keys`. · **Idempotent:** Có.

### API-07: GET `/api/v1/shifts/current`
- **Quyền:** Chủ quán, Quản lý, Thu ngân · **US:** US-02, US-14
- **Request:** Không có.
- **Response 200:** `{ "shift": { "id": "uuid", "status": "open", "opening_cash_vnd": 500000, "cash_sales_vnd": 600000, "qr_sales_vnd": 300000, "card_sales_vnd": 100000, "paid_orders_count": 12, "open_orders_count": 2, "opened_by_name": "Lê Minh Châu", "opened_at": "2026-12-12T00:00:00.000Z", "version": 1 }, "approvers": [{ "id": "uuid", "full_name": "Trần Thị Bình (Quản lý)", "role": "manager" }] }` (hoặc `shift: null` kèm `approvers` nếu chưa mở ca).
- **Lỗi có thể trả:** `ERR-401`, `ERR-403`, `ERR-500`.
- **Ghi vào DB:** Không. · **Idempotent:** Có.

### API-08: GET `/api/v1/tables`
- **Quyền:** Chủ quán, Quản lý, Thu ngân · **US:** US-03, US-12
- **Request:** Query `include_inactive` (`true`/`false`, mặc định `false`, chỉ Quản lý/Chủ quán dùng `true`).
- **Response 200:**
```json
{
  "items": [
    {
      "id": "uuid",
      "name": "Bàn 01",
      "sort_order": 1,
      "is_active": true,
      "status": "occupied",
      "active_order_id": "uuid",
      "active_order_total_vnd": 95000,
      "items_total_count": 3,
      "items_done_count": 2
    }
  ],
  "takeaway_orders": [
    {
      "id": "uuid",
      "order_number": "CF-20261212-0003",
      "total_vnd": 45000,
      "items_total_count": 2,
      "items_done_count": 1,
      "created_at": "2026-12-12T08:25:00.000Z"
    }
  ]
}
```
- **Lỗi có thể trả:** `ERR-401`, `ERR-403`, `ERR-500`.
- **Ghi vào DB:** Không. · **Idempotent:** Có.

### API-09: POST `/api/v1/orders`
- **Quyền:** Chủ quán, Quản lý, Thu ngân · **US:** US-04 · **BR:** BR-01, BR-03, BR-08, BR-10, BR-15
- **Request:** Header `Idempotency-Key` bắt buộc.
| Trường | Kiểu | Bắt buộc | Ràng buộc (khớp 02) |
|---|---|---|---|
| `order_type` | enum | Có | `dine_in` hoặc `takeaway` |
| `table_id` | uuid | Có nếu `dine_in` | Bàn tồn tại và `is_active = true`; `null` nếu `takeaway` |
| `items` | array | Có | `1..30` phần tử, mỗi phần tử `{ menu_item_size_id: uuid, topping_ids: uuid[] (0..10), quantity: int (1..50), note?: string (<= 150) }` |
- **Response 201:** Trả đầy đủ `{ "order": <đối tượng order đầy đủ như API-10>, "qr_config": { "bank_bin": "970415", "account_no": "1122334455", "account_name": "QUAN CAFE MOC" }, "shop_info": { "name": "Xưởng Cafe Mộc", "address": "18/4 Nguyễn Văn Tráng, Q.1, TP.HCM" } }`.
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-409` (bàn vừa có đơn mở khác), `ERR-601`, `ERR-603`, `ERR-610`, `ERR-500`.
- **Ghi vào DB:** Transaction khóa ca `open` bằng `SELECT id FROM shifts WHERE status = 'open' FOR SHARE` (ngăn write skew với `API-06`), dùng `pg_advisory_xact_lock` theo ngày Việt Nam để sinh `order_number`, đọc snapshot giá từ `menu_items`/`menu_item_sizes`/`toppings`, chèn `orders`, `order_items`, `order_item_toppings`, `idempotency_keys`; phát SSE sự kiện `order_updated`. · **Idempotent:** Có (qua `Idempotency-Key`).

### API-10: GET `/api/v1/orders/[id]`
- **Quyền:** Chủ quán, Quản lý, Thu ngân · **US:** US-05, US-07, US-10
- **Request:** Param `id` (uuid).
- **Response 200:**
```json
{
  "order": {
    "id": "uuid",
    "order_number": "CF-20261212-0001",
    "order_type": "dine_in",
    "table_id": "uuid",
    "table_name": "Bàn 01",
    "status": "open",
    "subtotal_vnd": 95000,
    "discount_type": null,
    "discount_value": 0,
    "discount_vnd": 0,
    "discount_reason": null,
    "total_vnd": 95000,
    "payment_method": null,
    "cash_received_vnd": null,
    "change_vnd": null,
    "cashier_name": "Lê Minh Châu",
    "version": 1,
    "created_at": "2026-12-12T08:15:00.000Z",
    "paid_at": null,
    "items": [
      {
        "id": "uuid",
        "item_name_snapshot": "Cà phê sữa đá",
        "size_name_snapshot": "L",
        "unit_price_vnd": 35000,
        "toppings_total_vnd": 8000,
        "quantity": 2,
        "line_total_vnd": 86000,
        "note": "Ít đá",
        "kitchen_status": "done",
        "toppings": [{ "topping_name_snapshot": "Kem cheese", "topping_price_vnd": 8000 }]
      }
    ]
  },
  "qr_config": { "bank_bin": "970415", "account_no": "1122334455", "account_name": "QUAN CAFE MOC" },
  "shop_info": { "name": "Xưởng Cafe Mộc", "address": "18/4 Nguyễn Văn Tráng, Q.1, TP.HCM" }
}
```
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-404`, `ERR-500`.
- **Ghi vào DB:** Không. · **Idempotent:** Có.

### API-11: POST `/api/v1/orders/[id]/items`
- **Quyền:** Chủ quán, Quản lý, Thu ngân · **US:** US-05 · **BR:** BR-01, BR-05, BR-08, BR-10
- **Request:** Header `Idempotency-Key` bắt buộc.
| Trường | Kiểu | Bắt buộc | Ràng buộc (khớp 02) |
|---|---|---|---|
| `version` | integer | Có | `>= 1` |
| `items` | array | Có | `1..30` phần tử cấu trúc giống `API-09` |
- **Response 200:** Trả `{ "order": <đối tượng order đầy đủ như API-10> }` với `subtotal_vnd`, `discount_vnd`, `total_vnd`, `version` mới và danh sách `items`.
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-404`, `ERR-409`, `ERR-603`, `ERR-605`, `ERR-610`, `ERR-500`.
- **Ghi vào DB:** Transaction khóa `orders` `FOR UPDATE`, kiểm tra `status = 'open'` và `version`, chèn `order_items` & `order_item_toppings`; nếu đơn đang có `discount_vnd > 0` thì đặt lại 5 cột `discount_*` về `0`/`NULL` và ghi `audit_logs` (`reset_discount_on_modify`) theo `BR-05`; tính lại `subtotal_vnd` và `total_vnd`, lưu `idempotency_keys`; phát SSE. · **Idempotent:** Có.

### API-12: POST `/api/v1/orders/[id]/discount`
- **Quyền:** Chủ quán, Quản lý, Thu ngân (Thu ngân bắt buộc chọn `approver_id` và nhập `approver_pin` theo BR-05) · **US:** US-06 · **BR:** BR-01, BR-05, BR-14
- **Request:** Header `Idempotency-Key` bắt buộc.
| Trường | Kiểu | Bắt buộc | Ràng buộc (khớp 02) |
|---|---|---|---|
| `version` | integer | Có | `>= 1` |
| `discount_type` | enum | Có | `percent` hoặc `amount` |
| `discount_value` | integer | Có | `0` (để gỡ giảm giá) hoặc `percent`: `1..100`; `amount`: `1000..subtotal_vnd` |
| `discount_reason` | string | Có | `3..200` ký tự |
| `approver_id` | uuid | Có nếu vai trò `cashier` | Tài khoản `manager`/`owner` đang `is_active = true` |
| `approver_pin` | string | Có nếu vai trò `cashier` | `^[0-9]{6}$` khớp `pin_hash` của `approver_id` |
- **Response 200:** Trả `{ "order": <đối tượng order đầy đủ như API-10> }`.
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403` (`"Mã PIN duyệt của Quản lý không chính xác"`), `ERR-404`, `ERR-409`, `ERR-429`, `ERR-605`, `ERR-608`, `ERR-610`, `ERR-500`.
- **Ghi vào DB:** Nếu vai trò là `cashier`, xác minh `approver_pin` với `approver_id` (đếm và khóa theo cửa sổ 15 phút dùng `first_failed_pin_at`, `failed_pin_attempts`, `pin_locked_until` trên `users` với commit tách riêng để không mất bộ đếm khi rollback, lần sai thứ 5 trả `ERR-429`; khi `manager`/`owner` tự thực hiện thì `approved_by = current_user.id`). Sau đó khóa `orders`, tính `discount_vnd`/`total_vnd` (hoặc gỡ về `0`/`NULL` nếu `discount_value = 0`), ghi `audit_logs` (`action = 'apply_discount'`) và `idempotency_keys`. · **Idempotent:** Có.

### API-13: POST `/api/v1/orders/[id]/pay`
- **Quyền:** Chủ quán, Quản lý, Thu ngân · **US:** US-07 · **BR:** BR-06, BR-10
- **Request:** Header `Idempotency-Key` bắt buộc.
| Trường | Kiểu | Bắt buộc | Ràng buộc (khớp 02) |
|---|---|---|---|
| `version` | integer | Có | `>= 1` |
| `payment_method` | enum | Có | `cash`, `qr_transfer`, hoặc `card` |
| `cash_received_vnd` | integer | Có nếu `cash` | `>= total_vnd` và `<= 500000000` |
- **Response 200:** `{ "order": { "id": "uuid", "order_number": "CF-20261212-0001", "status": "paid", "payment_method": "cash", "total_vnd": 90000, "cash_received_vnd": 100000, "change_vnd": 10000, "paid_at": "2026-12-12T08:30:00.000Z" } }`
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-404`, `ERR-409`, `ERR-605`, `ERR-608`, `ERR-610`, `ERR-500`.
- **Ghi vào DB:** Transaction khóa `orders` `FOR UPDATE`, kiểm tra còn ≥ 1 món khác `cancelled`, cập nhật `status = 'paid'`, `paid_at = now()`, lưu `idempotency_keys`; phát SSE cập nhật sơ đồ bàn và KDS. · **Idempotent:** Có.

### API-14: POST `/api/v1/orders/[id]/split`
- **Quyền:** Chủ quán, Quản lý, Thu ngân · **US:** US-05 · **BR:** BR-04, BR-10
- **Request:** Header `Idempotency-Key` bắt buộc.
| Trường | Kiểu | Bắt buộc | Ràng buộc (khớp 02) |
|---|---|---|---|
| `version` | integer | Có | `>= 1` |
| `target_table_id` | uuid | Có | Bàn đang `available`, `is_active = true` |
| `items` | array | Có | `1..30` phần tử `{ order_item_id: uuid, quantity: int (>= 1) }`, không trùng `order_item_id` |
- **Response 200:** Trả `{ "source_order": <đối tượng order đầy đủ như API-10>, "target_order": <đối tượng order đầy đủ như API-10> }`.
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-404`, `ERR-409`, `ERR-605`, `ERR-606`, `ERR-610`, `ERR-500`.
- **Ghi vào DB:** Transaction khóa `orders` nguồn + `cafe_tables` đích, dùng `pg_advisory_xact_lock` sinh `order_number` mới tại bàn đích, di chuyển hoặc tách số lượng dòng `order_items` kèm sao chép đầy đủ `order_item_toppings` và giữ nguyên `kitchen_status`, đặt lại 5 cột `discount_*` về mặc định/NULL trên đơn nguồn, tính lại tổng tiền hai đơn, ghi `audit_logs` (`split_order`) và `idempotency_keys`; phát SSE. · **Idempotent:** Có.

### API-15: POST `/api/v1/orders/[id]/merge`
- **Quyền:** Chủ quán, Quản lý, Thu ngân · **US:** US-05 · **BR:** BR-04, BR-10
- **Request:** Header `Idempotency-Key` bắt buộc.
| Trường | Kiểu | Bắt buộc | Ràng buộc (khớp 02) |
|---|---|---|---|
| `version` | integer | Có | `>= 1` của đơn nguồn |
| `target_table_id` | uuid | Có | Khác bàn nguồn và đang có đơn `open` |
- **Response 200:** Trả `{ "target_order": <đối tượng order đầy đủ như API-10>, "merged_from_order_id": "uuid" }`.
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-404`, `ERR-409`, `ERR-605`, `ERR-606`, `ERR-610`, `ERR-500`.
- **Ghi vào DB:** Transaction khóa 2 đơn `open` theo thứ tự ID tăng dần, chuyển các `order_items` chưa hủy sang `target_order`, đóng đơn nguồn thành `status = 'merged'` kèm `merged_into_order_id = target_order.id` (không đặt `'cancelled'`), đặt lại 5 cột `discount_*` về `0`/`NULL` trên đơn đích, tính lại tổng tiền đơn đích, ghi `audit_logs` (`merge_orders`) + `idempotency_keys`; phát SSE. · **Idempotent:** Có.

### API-16: POST `/api/v1/orders/[id]/cancel`
- **Quyền:** Chủ quán, Quản lý, Thu ngân (Thu ngân bắt buộc chọn `approver_id` và nhập `approver_pin` theo BR-07) · **US:** US-08 · **BR:** BR-07, BR-14
- **Request:** Header `Idempotency-Key` bắt buộc.
| Trường | Kiểu | Bắt buộc | Ràng buộc (khớp 02) |
|---|---|---|---|
| `version` | integer | Có | `>= 1` |
| `cancel_reason` | string | Có | `3..200` ký tự |
| `approver_id` | uuid | Có nếu vai trò `cashier` | Tài khoản `manager`/`owner` đang `is_active = true` |
| `approver_pin` | string | Có nếu vai trò `cashier` | `^[0-9]{6}$` khớp `approver_id` |
- **Response 200:** Trả `{ "order": <đối tượng order đầy đủ như API-10> }` với `status = 'cancelled'`.
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-404`, `ERR-409`, `ERR-429`, `ERR-605`, `ERR-610`, `ERR-500`.
- **Ghi vào DB:** Xác minh PIN nếu là `cashier`, transaction khóa `orders`, cập nhật `orders.status = 'cancelled'` và mọi `order_items.kitchen_status = 'cancelled'`, ghi `audit_logs` (`cancel_order`) + `idempotency_keys`; phát SSE. · **Idempotent:** Có.

### API-17: POST `/api/v1/orders/[id]/items/[itemId]/cancel`
- **Quyền:** Chủ quán, Quản lý, Thu ngân (Thu ngân bắt buộc `approver_id` + `approver_pin` khi hủy món `making`/`done` hoặc hủy món `waiting` cuối cùng khác `cancelled` theo BR-07) · **US:** US-08 · **BR:** BR-05, BR-07
- **Request:** Header `Idempotency-Key` bắt buộc.
| Trường | Kiểu | Bắt buộc | Ràng buộc (khớp 02) |
|---|---|---|---|
| `version` | integer | Có | `>= 1` |
| `cancel_reason` | string | Có | `3..200` ký tự |
| `approver_id` | uuid | Có điều kiện | Bắt buộc nếu `cashier` hủy món `making`/`done` hoặc món `waiting` cuối cùng |
| `approver_pin` | string | Có điều kiện | `^[0-9]{6}$` khớp `approver_id` với cùng điều kiện trên |
- **Response 200:** Trả `{ "order": <đối tượng order đầy đủ như API-10> }` đã cập nhật tiền đơn và trạng thái món.
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-404`, `ERR-409`, `ERR-429`, `ERR-605`, `ERR-610`, `ERR-500`.
- **Ghi vào DB:** Transaction khóa `orders` & `order_items`, đếm số món còn lại khác `'cancelled'`; nếu bằng `1` (hoặc món ở `making`/`done`) và người thao tác là `cashier` thì bắt buộc xác minh `approver_id`/`approver_pin`; đặt `kitchen_status = 'cancelled'` (nếu là món cuối cùng thì chuyển `orders.status = 'cancelled'` và ghi `audit_logs` `cancel_order`, ngược lại ghi `cancel_item`); nếu đơn vẫn `open` và đang có `discount_vnd > 0` thì đặt lại 5 cột `discount_*` về `0`/`NULL` và ghi `audit_logs` (`reset_discount_on_modify`); tính lại tổng đơn và lưu `idempotency_keys`; phát SSE. · **Idempotent:** Có.

### API-18: GET `/api/v1/kitchen/queue`
- **Quyền:** Pha chế, Quản lý, Chủ quán · **US:** US-09
- **Request:** Không có (lấy tất cả món có `kitchen_status IN ('waiting', 'making')` thuộc đơn có `orders.status IN ('open', 'paid')`).
- **Response 200:**
```json
{
  "orders": [
    {
      "order_id": "uuid",
      "order_number": "CF-20261212-0001",
      "order_type": "dine_in",
      "table_name": "Bàn 05",
      "created_at": "2026-12-12T08:15:00.000Z",
      "items": [
        { "id": "uuid", "item_name": "Cà phê sữa đá", "size_name": "L", "toppings": ["Kem cheese"], "quantity": 2, "note": "Ít đá", "kitchen_status": "waiting" }
      ]
    }
  ]
}
```
- **Lỗi có thể trả:** `ERR-401`, `ERR-403`, `ERR-500`.
- **Ghi vào DB:** Không. · **Idempotent:** Có.

### API-19: PATCH `/api/v1/kitchen/items/[itemId]/status`
- **Quyền:** Pha chế, Quản lý, Chủ quán · **US:** US-09, US-10 · **BR:** BR-11
- **Request:**
| Trường | Kiểu | Bắt buộc | Ràng buộc |
|---|---|---|---|
| `kitchen_status` | enum | Có | `making` (từ `waiting`) hoặc `done` (từ `making`) |
- **Response 200:** `{ "item": { "id": "uuid", "order_id": "uuid", "kitchen_status": "done", "done_at": "2026-12-12T08:22:00.000Z" } }`
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-404`, `ERR-605` (đơn cha đã `cancelled` hoặc `merged`), `ERR-607` (sai bước chuyển hoặc lặp lại trạng thái), `ERR-500`.
- **Ghi vào DB:** Transaction khóa `order_items` `FOR UPDATE` và kiểm tra đơn cha có `status IN ('open', 'paid')`, kiểm tra chiều chuyển hợp lệ, cập nhật `kitchen_status` và `making_at`/`done_at`; phát SSE cập nhật quầy thu ngân và quầy pha chế. · **Idempotent:** Không (gọi sai bước hoặc lặp bước đã `done` trả `ERR-607`).

### API-20: PATCH `/api/v1/menu/items/[id]/availability`
- **Quyền:** Chủ quán, Quản lý, Pha chế · **US:** US-12
- **Request:** `{ "is_available": boolean }`
- **Response 200:** `{ "item": { "id": "uuid", "name": "Trà đào cam sả", "is_available": false } }`
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-404`, `ERR-500`.
- **Ghi vào DB:** Cập nhật `menu_items.is_available`; phát SSE `menu_updated` tới quầy thu ngân. · **Idempotent:** Có.

### API-21: GET `/api/v1/events/stream`
- **Quyền:** Tất cả vai trò đã đăng nhập · **US:** US-09, US-10, US-12 · **ADR:** ADR-02
- **Request:** Không có (kết nối `text/event-stream`).
- **Response 200:** Luồng SSE tách kênh lọc theo vai trò (với `barista` tuyệt đối không gửi các trường tiền `subtotal_vnd`, `discount_vnd`, `total_vnd`, `payment_method`), đóng kết nối ngay khi phiên bị thu hồi (`API-03` hoặc `API-35`), phát 4 sự kiện JSON chuẩn:
  - `order_updated`: `{ "order_id": "uuid", "table_id": "uuid", "order_type": "dine_in", "status": "open" }`
  - `kitchen_updated`: `{ "order_id": "uuid", "item_id": "uuid", "kitchen_status": "done" }`
  - `menu_updated`: `{ "item_id": "uuid", "is_available": false }`
  - `heartbeat`: `{ "ts": "2026-12-12T08:00:00.000Z" }` (mỗi 20 giây, không gia hạn `sessions.last_activity_at`).
- **Lỗi có thể trả:** `ERR-401`.
- **Ghi vào DB:** Không. · **Idempotent:** Có.

### API-22: GET `/api/v1/menu`
- **Quyền:** Tất cả vai trò đã đăng nhập · **US:** US-04, US-11
- **Request:** Query `include_inactive` (`true`/`false`, mặc định `false`), `q` (tối đa 100 ký tự tìm kiếm không dấu), `category_id` (uuid).
- **Response 200:**
```json
{
  "categories": [{ "id": "uuid", "name": "Cà phê", "sort_order": 1, "is_active": true }],
  "items": [
    {
      "id": "uuid",
      "category_id": "uuid",
      "name": "Cà phê sữa đá",
      "description": "...",
      "is_available": true,
      "sizes": [{ "id": "uuid", "size_name": "M", "price_vnd": 29000, "sort_order": 1 }]
    }
  ],
  "toppings": [{ "id": "uuid", "name": "Kem cheese", "price_vnd": 8000, "is_available": true }]
}
```
- **Lỗi có thể trả:** `ERR-401`, `ERR-500`.
- **Ghi vào DB:** Không. · **Idempotent:** Có.

### API-23: POST `/api/v1/menu/categories`
- **Quyền:** Chủ quán, Quản lý · **US:** US-11
- **Request:** `{ "name": string (2..60), "sort_order": int (0..999), "is_active": boolean }`
- **Response 201:** `{ "category": { "id": "uuid", "name": "Trà trái cây", "sort_order": 2, "is_active": true } }`
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-409` (trùng tên), `ERR-500`.
- **Ghi vào DB:** Chèn `categories`. · **Idempotent:** Không.

### API-24: PATCH `/api/v1/menu/categories/[id]`
- **Quyền:** Chủ quán, Quản lý · **US:** US-11
- **Request:** `{ "name"?: string (2..60), "sort_order"?: int (0..999), "is_active"?: boolean, "delete"?: boolean }`
- **Response 200:** `{ "category": { "id": "uuid", "name": "Trà trái cây", "sort_order": 2, "is_active": true, "deleted_at": null } }`
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-404`, `ERR-409` (trùng tên hoặc xóa danh mục đang còn món hoạt động), `ERR-500`.
- **Ghi vào DB:** Cập nhật hoặc xóa mềm `categories`. · **Idempotent:** Có.

### API-25: POST `/api/v1/menu/items`
- **Quyền:** Chủ quán, Quản lý · **US:** US-11 · **BR:** BR-08
- **Request:** `{ "category_id": uuid, "name": string (1..100), "description"?: string (<=300), "is_available": boolean, "sizes": [{ "size_name": string (1..20), "price_vnd": int (0..10000000) }] (1..5 phần tử) }`
- **Response 201:** `{ "item": { "id": "uuid", "category_id": "uuid", "name": "Cà phê muối", "is_available": true, "sizes": [] } }`
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-404`, `ERR-409` (trùng tên trong danh mục), `ERR-500`.
- **Ghi vào DB:** Transaction chèn `menu_items` (tự sinh `name_unaccent`) và `menu_item_sizes`; phát SSE `menu_updated`. · **Idempotent:** Không.

### API-26: PATCH `/api/v1/menu/items/[id]`
- **Quyền:** Chủ quán, Quản lý · **US:** US-11 · **BR:** BR-08
- **Request:** `{ "category_id"?: uuid, "name"?: string (1..100), "description"?: string (<=300), "is_available"?: boolean, "sizes"?: [{ "id"?: uuid, "size_name": string (1..20), "price_vnd": int (0..10000000) }] (1..5 phần tử khi truyền) }`
- **Response 200:** `{ "item": { "id": "uuid", "category_id": "uuid", "name": "Cà phê sữa đá", "is_available": true, "sizes": [] } }`
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-404`, `ERR-409`, `ERR-500`.
- **Ghi vào DB:** Transaction cập nhật `menu_items` & `menu_item_sizes` (kiểm tra `sizes` có `1..5` phần tử không trùng `size_name`; thực hiện `deleted_at = now()` cho các size bị gỡ **trước** khi cập nhật/chèn size mới để không đụng `uq_menu_item_sizes_item_name_active`), ghi `audit_logs` (`update_price`) nếu đổi giá; phát SSE `menu_updated`. · **Idempotent:** Có.

### API-27: DELETE `/api/v1/menu/items/[id]`
- **Quyền:** Chủ quán, Quản lý · **US:** US-11 · **BR:** BR-09
- **Request:** Param `id` (uuid).
- **Response 200:** `{ "deleted": true, "id": "uuid" }`
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-404`, `ERR-500`.
- **Ghi vào DB:** Transaction gán `deleted_at = now()` trên `menu_items` và các `menu_item_sizes` con; phát SSE `menu_updated`. · **Idempotent:** Có.

### API-28: POST `/api/v1/menu/toppings`
- **Quyền:** Chủ quán, Quản lý · **US:** US-11
- **Request:** `{ "name": string (1..60), "price_vnd": int (0..500000), "is_available": boolean }`
- **Response 201:** `{ "topping": { "id": "uuid", "name": "Kem cheese", "price_vnd": 8000, "is_available": true } }`
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-409`, `ERR-500`.
- **Ghi vào DB:** Chèn `toppings`; phát SSE `menu_updated`. · **Idempotent:** Không.

### API-29: PATCH `/api/v1/menu/toppings/[id]`
- **Quyền:** Chủ quán, Quản lý · **US:** US-11
- **Request:** `{ "name"?: string (1..60), "price_vnd"?: int (0..500000), "is_available"?: boolean, "delete"?: boolean }`
- **Response 200:** `{ "topping": { "id": "uuid", "name": "Kem cheese", "price_vnd": 8000, "is_available": true, "deleted_at": null } }`
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-404`, `ERR-409`, `ERR-500`.
- **Ghi vào DB:** Cập nhật hoặc xóa mềm `toppings`; phát SSE `menu_updated`. · **Idempotent:** Có.

### API-30: POST `/api/v1/tables`
- **Quyền:** Chủ quán, Quản lý · **US:** US-12
- **Request:** `{ "name": string (1..30), "sort_order": int (0..999), "is_active": boolean }`
- **Response 201:** `{ "table": { "id": "uuid", "name": "Bàn 21", "sort_order": 21, "is_active": true } }`
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-409`, `ERR-500`.
- **Ghi vào DB:** Chèn `cafe_tables`; phát SSE `order_updated`. · **Idempotent:** Không.

### API-31: PATCH `/api/v1/tables/[id]`
- **Quyền:** Chủ quán, Quản lý · **US:** US-12
- **Request:** `{ "name"?: string (1..30), "sort_order"?: int (0..999), "is_active"?: boolean }`
- **Response 200:** `{ "table": { "id": "uuid", "name": "Bàn 21", "sort_order": 21, "is_active": true } }`
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-404`, `ERR-409` (tắt bàn đang có đơn `open` hoặc trùng tên), `ERR-500`.
- **Ghi vào DB:** Cập nhật `cafe_tables`. · **Idempotent:** Có.

### API-32: DELETE `/api/v1/tables/[id]`
- **Quyền:** Chủ quán, Quản lý · **US:** US-12 · **BR:** BR-09
- **Request:** Param `id` (uuid).
- **Response 200:** `{ "deleted": true, "id": "uuid" }`
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-404`, `ERR-609` (bàn đã có đơn trong `orders`), `ERR-500`.
- **Ghi vào DB:** Xóa cứng khỏi `cafe_tables` nếu chưa từng có đơn; ngược lại từ chối `ERR-609`. · **Idempotent:** Có.

### API-33: GET `/api/v1/users`
- **Quyền:** Chủ quán, Quản lý · **US:** US-13
- **Request:** Query `q` (tìm theo tên/username), `role` (`owner|manager|cashier|barista`), `page`, `page_size`.
- **Response 200:** `{ "items": [{ "id": "uuid", "username": "thungan01", "full_name": "Lê Minh Châu", "role": "cashier", "has_pin": false, "is_active": true, "created_at": "2026-12-12T00:00:00.000Z" }], "total": 4, "page": 1, "page_size": 20 }`
- **Lỗi có thể trả:** `ERR-401`, `ERR-403`, `ERR-500`.
- **Ghi vào DB:** Không. · **Idempotent:** Có.

### API-34: POST `/api/v1/users`
- **Quyền:** Chủ quán, Quản lý (Quản lý chỉ được tạo `cashier`/`barista`) · **US:** US-13 · **BR:** BR-13
- **Request:** `{ "username": string, "full_name": string (2..80), "role": enum, "password": string (6..72), "approval_pin"?: string (6 digits if owner/manager), "is_active": boolean }`
- **Response 201:** `{ "user": { "id": "uuid", "username": "thungan02", "full_name": "Nguyễn Minh Anh", "role": "cashier", "is_active": true } }`
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-409` (trùng `username`), `ERR-500`.
- **Ghi vào DB:** Băm `password` và `approval_pin`, chèn `users` + `audit_logs`. · **Idempotent:** Không.

### API-35: PATCH `/api/v1/users/[id]`
- **Quyền:** Chủ quán, Quản lý (Quản lý không được sửa `owner`/`manager` hoặc nâng quyền lên `owner`/`manager`) · **US:** US-13 · **BR:** BR-13
- **Request:** `{ "full_name"?: string (2..80), "role"?: enum, "password"?: string (6..72), "approval_pin"?: string | null (6 digits khi là owner/manager, null khi hạ về cashier/barista), "is_active"?: boolean }`
- **Response 200:** `{ "user": { "id": "uuid", "username": "thungan02", "full_name": "Nguyễn Minh Anh", "role": "cashier", "is_active": true } }`
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-404`, `ERR-609` (khóa hoặc hạ quyền `owner` hoạt động cuối cùng), `ERR-500`.
- **Ghi vào DB:** Transaction khóa các bản ghi `owner` `FOR UPDATE` để chặn khóa hoặc hạ `role` của `owner` hoạt động cuối cùng (`ERR-609`), ép gửi `approval_pin` 6 số (`ERR-001`) nếu nâng cấp lên `manager`/`owner`, đặt `pin_hash = NULL` nếu hạ về `cashier`/`barista`, reset `failed_pin_attempts = 0, pin_locked_until = NULL, first_failed_pin_at = NULL` khi đổi PIN; nếu bật lại `is_active = true` thì reset thêm bộ đếm đăng nhập và xóa dòng liên quan trong `login_rate_limits`; nếu đặt `is_active = false`, đổi mật khẩu hoặc đổi `role` thì xóa `sessions` của user đó, ghi `audit_logs` (`update_user`). · **Idempotent:** Có.

### API-36: GET `/api/v1/reports/revenue`
- **Quyền:** Chủ quán, Quản lý · **US:** US-15 · **BR:** BR-01, BR-02
- **Request:** Query `from_date` (`YYYY-MM-DD`, mặc định hôm nay giờ Việt Nam), `to_date` (`YYYY-MM-DD`, mặc định hôm nay giờ Việt Nam, `from_date <= to_date`). Lọc các đơn `status = 'paid'` theo `paid_at` chuyển sang múi giờ `Asia/Ho_Chi_Minh`.
- **Response 200:**
```json
{
  "summary": { "total_revenue_vnd": 3500000, "paid_orders_count": 48, "total_discount_vnd": 120000, "average_order_vnd": 72917 },
  "by_payment_method": { "cash_vnd": 2100000, "qr_transfer_vnd": 1100000, "card_vnd": 300000 },
  "by_day": [{ "date": "2026-12-12", "revenue_vnd": 3500000, "orders_count": 48 }],
  "by_shift": [{ "shift_id": "uuid", "opened_at": "...", "closed_at": "...", "opened_by_name": "Lê Minh Châu", "revenue_vnd": 1800000, "difference_vnd": 0 }]
}
```
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-500`.
- **Ghi vào DB:** Không. · **Idempotent:** Có.

### API-37: GET `/api/v1/reports/top-items`
- **Quyền:** Chủ quán, Quản lý · **US:** US-16 · **BR:** BR-02
- **Request:** Query `from_date` (`YYYY-MM-DD`, mặc định hôm nay giờ Việt Nam), `to_date` (`YYYY-MM-DD`, mặc định hôm nay giờ Việt Nam), `limit` (`1..50`, mặc định `10`). Tính các `order_items` khác `'cancelled'` thuộc đơn `status = 'paid'` theo `paid_at`.
- **Response 200:** `{ "items": [{ "menu_item_id": "uuid", "item_name": "Cà phê sữa đá", "total_quantity": 85, "total_revenue_vnd": 2740000 }] }`
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-500`.
- **Ghi vào DB:** Không. · **Idempotent:** Có.

### API-38: GET `/api/v1/reports/cancellations`
- **Quyền:** Chủ quán, Quản lý · **US:** US-16 · **BR:** BR-07
- **Request:** Query `from_date`, `to_date` (mặc định hôm nay giờ Việt Nam), `type` (`all|order|item`), `actor_id` (uuid), `page`, `page_size`. Nguồn truy vấn xuất phát từ `audit_logs` với `action IN ('cancel_order', 'cancel_item')` kết hợp `orders`/`order_items`/`users` để vừa loại bỏ hoàn toàn các đơn đóng do gộp bàn (`status = 'merged'`), vừa không đếm trùng các món con khi hủy toàn đơn (`cancel_order`).
- **Response 200:** `{ "items": [{ "id": "uuid", "type": "item", "order_number": "CF-20261212-0005", "table_name": "Bàn 02", "item_summary": "Trà đào cam sả (M) x1", "amount_vnd": 39000, "reason": "Khách đổi món", "actor_name": "Lê Minh Châu", "approved_by_name": "Trần Thị Bình", "cancelled_at": "2026-12-12T08:40:00.000Z" }], "total": 3, "page": 1, "page_size": 20 }`
- **Lỗi có thể trả:** `ERR-001`, `ERR-401`, `ERR-403`, `ERR-500`.
- **Ghi vào DB:** Không. · **Idempotent:** Có.

### API-39: GET `/api/v1/shifts`
- **Quyền:** Chủ quán, Quản lý, Thu ngân (Thu ngân chỉ xem ca của mình) · **US:** US-14
- **Request:** Query `page`, `page_size`.
- **Response 200:** `{ "items": [{ "id": "uuid", "status": "closed", "opened_by_name": "Lê Minh Châu", "closed_by_name": "Lê Minh Châu", "opening_cash_vnd": 500000, "expected_cash_vnd": 2000000, "actual_cash_vnd": 1990000, "difference_vnd": -10000, "note": "Thiếu tiền lẻ", "opened_at": "2026-12-12T00:00:00.000Z", "closed_at": "2026-12-12T07:00:00.000Z" }], "total": 5, "page": 1, "page_size": 20 }`
- **Lỗi có thể trả:** `ERR-401`, `ERR-403`, `ERR-500`.
- **Ghi vào DB:** Không. · **Idempotent:** Có.
