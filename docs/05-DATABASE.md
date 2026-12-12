# Cơ sở dữ liệu
> Vị trí viết: Backend · Cập nhật: 2026-12-12 · Phụ thuộc: 02, 03, 06, 11

## 1. Quy ước
- Hệ quản trị: **PostgreSQL 17** (theo `06-KIEN-TRUC.md`).
- Tên bảng và tên cột viết `snake_case`, tên bảng ở dạng số nhiều.
- Khóa chính là `id` kiểu `uuid` sinh mặc định bằng `gen_random_uuid()`.
- Thời gian lưu UTC kiểu `timestamptz` (`created_at`, `updated_at` tự động cập nhật bằng trigger `set_updated_at()`); hiển thị theo `Asia/Ho_Chi_Minh` (`BR-02`, `CLV-06`).
- Tiền lưu số nguyên `BIGINT` đơn vị đồng (`VND`), tuyệt đối không dùng số thực (`BR-01`, `CLV-05`).
- Dữ liệu danh mục/cấu hình dùng xóa mềm (`deleted_at` kiểu `timestamptz`); dữ liệu giao dịch (`orders`, `order_items`, `order_item_toppings`, `shifts`, `audit_logs`) không được xóa cứng (`BR-09`, `CLV-08`).
- Chống sửa đồng thời bằng cột `version` (optimistic locking) trên `orders` và `shifts` kết hợp khóa dòng `FOR UPDATE` trong transaction (`BR-10`, `CLV-09`).

## 2. Sơ đồ
```mermaid
erDiagram
    users ||--o{ sessions : "has"
    users ||--o{ shifts : "opens_closes"
    users ||--o{ orders : "creates_approves"
    users ||--o{ audit_logs : "performs"
    categories ||--o{ menu_items : "contains"
    menu_items ||--o{ menu_item_sizes : "has_sizes"
    cafe_tables ||--o{ orders : "assigned_to"
    shifts ||--o{ orders : "belongs_to"
    orders ||--|{ order_items : "contains"
    menu_items ||--o{ order_items : "referenced_in"
    menu_item_sizes ||--o{ order_items : "sized_as"
    order_items ||--o{ order_item_toppings : "has_toppings"
    toppings ||--o{ order_item_toppings : "referenced_in"
    users ||--o{ idempotency_keys : "owns"
```
*(Bảng độc lập `login_rate_limits` lưu giới hạn đăng nhập sai theo khóa `username:client_ip`.)*

## 3. Mô tả bảng

### `users` — Nhân viên
| Cột | Kiểu | Null | Mặc định | Ràng buộc | Ý nghĩa | Thuật ngữ |
|---|---|---|---|---|---|---|
| `id` | `uuid` | NOT NULL | `gen_random_uuid()` | PK | Mã nhân viên | — |
| `username` | `text` | NOT NULL | — | UNIQUE, `^[a-z0-9_]{3,30}$` | Tên đăng nhập | — |
| `full_name` | `text` | NOT NULL | — | `char_length(full_name) BETWEEN 2 AND 80` | Họ tên đầy đủ | — |
| `role` | `text` | NOT NULL | — | CHECK IN (`owner`, `manager`, `cashier`, `barista`) | Vai trò phân quyền | Chủ quán / Quản lý / Thu ngân / Pha chế |
| `password_hash` | `text` | NOT NULL | — | Băm bcrypt | Mật khẩu đã băm | — |
| `pin_hash` | `text` | NULL | `NULL` | Bắt buộc NOT NULL nếu `role IN ('owner','manager')` | Mã PIN 6 số đã băm | — |
| `failed_login_attempts` | `integer` | NOT NULL | `0` | `>= 0` | Số lần đăng nhập sai | — |
| `locked_until` | `timestamptz` | NULL | `NULL` | — | Thời điểm hết khóa đăng nhập | — |
| `first_failed_login_at` | `timestamptz` | NULL | `NULL` | — | Mốc đầu cửa sổ 15 phút đăng nhập sai | — |
| `failed_pin_attempts` | `integer` | NOT NULL | `0` | `>= 0` | Số lần nhập PIN sai | — |
| `pin_locked_until` | `timestamptz` | NULL | `NULL` | — | Thời điểm hết khóa PIN | — |
| `first_failed_pin_at` | `timestamptz` | NULL | `NULL` | — | Mốc đầu cửa sổ 15 phút nhập PIN sai | — |
| `is_active` | `boolean` | NOT NULL | `true` | — | Trạng thái hoạt động | — |
| `created_at` | `timestamptz` | NOT NULL | `now()` | — | Ngày tạo | — |
| `updated_at` | `timestamptz` | NOT NULL | `now()` | Trigger | Ngày cập nhật | — |

### `sessions` — Phiên đăng nhập
| Cột | Kiểu | Null | Mặc định | Ràng buộc | Ý nghĩa | Thuật ngữ |
|---|---|---|---|---|---|---|
| `id` | `uuid` | NOT NULL | `gen_random_uuid()` | PK | Mã phiên | — |
| `user_id` | `uuid` | NOT NULL | — | FK → `users(id)` ON DELETE CASCADE | Nhân viên sở hữu | — |
| `token_hash` | `text` | NOT NULL | — | UNIQUE | Mã băm SHA-256 của cookie phiên | — |
| `expires_at` | `timestamptz` | NOT NULL | — | — | Hạn tối đa 12 giờ | — |
| `last_activity_at` | `timestamptz` | NOT NULL | `now()` | — | Lần thao tác gần nhất | — |
| `created_at` | `timestamptz` | NOT NULL | `now()` | — | Thời điểm đăng nhập | — |

### `categories` — Danh mục món
| Cột | Kiểu | Null | Mặc định | Ràng buộc | Ý nghĩa | Thuật ngữ |
|---|---|---|---|---|---|---|
| `id` | `uuid` | NOT NULL | `gen_random_uuid()` | PK | Mã danh mục | Danh mục |
| `name` | `text` | NOT NULL | — | `char_length(name) BETWEEN 2 AND 60`, UNIQUE active | Tên danh mục | Danh mục |
| `sort_order` | `integer` | NOT NULL | `0` | `BETWEEN 0 AND 999` | Thứ tự hiển thị | — |
| `is_active` | `boolean` | NOT NULL | `true` | — | Đang hiển thị | — |
| `deleted_at` | `timestamptz` | NULL | `NULL` | — | Thời điểm xóa mềm | — |
| `created_at` | `timestamptz` | NOT NULL | `now()` | — | Ngày tạo | — |
| `updated_at` | `timestamptz` | NOT NULL | `now()` | Trigger | Ngày cập nhật | — |

### `menu_items` — Món uống
| Cột | Kiểu | Null | Mặc định | Ràng buộc | Ý nghĩa | Thuật ngữ |
|---|---|---|---|---|---|---|
| `id` | `uuid` | NOT NULL | `gen_random_uuid()` | PK | Mã món | Món |
| `category_id` | `uuid` | NOT NULL | — | FK → `categories(id)` ON DELETE RESTRICT | Thuộc danh mục | Danh mục |
| `name` | `text` | NOT NULL | — | `char_length(name) BETWEEN 1 AND 100`, UNIQUE theo danh mục | Tên món | Món |
| `name_unaccent` | `text` | NOT NULL | — | Chữ thường bỏ dấu tiếng Việt | Phục vụ tìm kiếm không dấu | — |
| `description` | `text` | NOT NULL | `''` | `char_length(description) <= 300` | Mô tả ngắn | — |
| `is_available` | `boolean` | NOT NULL | `true` | — | Còn hàng / Hết hàng | — |
| `deleted_at` | `timestamptz` | NULL | `NULL` | — | Thời điểm xóa mềm | — |
| `created_at` | `timestamptz` | NOT NULL | `now()` | — | Ngày tạo | — |
| `updated_at` | `timestamptz` | NOT NULL | `now()` | Trigger | Ngày cập nhật | — |

### `menu_item_sizes` — Kích cỡ và giá bán
| Cột | Kiểu | Null | Mặc định | Ràng buộc | Ý nghĩa | Thuật ngữ |
|---|---|---|---|---|---|---|
| `id` | `uuid` | NOT NULL | `gen_random_uuid()` | PK | Mã kích cỡ | Kích cỡ |
| `menu_item_id` | `uuid` | NOT NULL | — | FK → `menu_items(id)` ON DELETE RESTRICT | Thuộc món | Món |
| `size_name` | `text` | NOT NULL | — | `char_length(size_name) BETWEEN 1 AND 20`, UNIQUE theo món | Tên size (S, M, L) | Kích cỡ |
| `price_vnd` | `bigint` | NOT NULL | — | `BETWEEN 0 AND 10000000` | Đơn giá hiện hành (VND) | — |
| `sort_order` | `integer` | NOT NULL | `0` | `BETWEEN 0 AND 99` | Thứ tự hiển thị | — |
| `is_active` | `boolean` | NOT NULL | `true` | — | Đang áp dụng | — |
| `deleted_at` | `timestamptz` | NULL | `NULL` | — | Thời điểm xóa mềm | — |
| `created_at` | `timestamptz` | NOT NULL | `now()` | — | Ngày tạo | — |
| `updated_at` | `timestamptz` | NOT NULL | `now()` | Trigger | Ngày cập nhật | — |

### `toppings` — Topping
| Cột | Kiểu | Null | Mặc định | Ràng buộc | Ý nghĩa | Thuật ngữ |
|---|---|---|---|---|---|---|
| `id` | `uuid` | NOT NULL | `gen_random_uuid()` | PK | Mã topping | Topping |
| `name` | `text` | NOT NULL | — | `char_length(name) BETWEEN 1 AND 60`, UNIQUE active | Tên topping | Topping |
| `price_vnd` | `bigint` | NOT NULL | — | `BETWEEN 0 AND 500000` | Giá cộng thêm (VND) | — |
| `is_available` | `boolean` | NOT NULL | `true` | — | Còn hàng / Hết hàng | — |
| `deleted_at` | `timestamptz` | NULL | `NULL` | — | Thời điểm xóa mềm | — |
| `created_at` | `timestamptz` | NOT NULL | `now()` | — | Ngày tạo | — |
| `updated_at` | `timestamptz` | NOT NULL | `now()` | Trigger | Ngày cập nhật | — |

### `cafe_tables` — Bàn phục vụ
| Cột | Kiểu | Null | Mặc định | Ràng buộc | Ý nghĩa | Thuật ngữ |
|---|---|---|---|---|---|---|
| `id` | `uuid` | NOT NULL | `gen_random_uuid()` | PK | Mã bàn | Bàn |
| `name` | `text` | NOT NULL | — | `char_length(name) BETWEEN 1 AND 30`, UNIQUE active | Tên bàn | Bàn |
| `sort_order` | `integer` | NOT NULL | `0` | `BETWEEN 0 AND 999` | Thứ tự trên sơ đồ | — |
| `is_active` | `boolean` | NOT NULL | `true` | — | Đang sử dụng | — |
| `deleted_at` | `timestamptz` | NULL | `NULL` | — | Thời điểm xóa mềm | — |
| `created_at` | `timestamptz` | NOT NULL | `now()` | — | Ngày tạo | — |
| `updated_at` | `timestamptz` | NOT NULL | `now()` | Trigger | Ngày cập nhật | — |

### `shifts` — Ca làm việc
| Cột | Kiểu | Null | Mặc định | Ràng buộc | Ý nghĩa | Thuật ngữ |
|---|---|---|---|---|---|---|
| `id` | `uuid` | NOT NULL | `gen_random_uuid()` | PK | Mã ca | Ca làm việc |
| `opened_by` | `uuid` | NOT NULL | — | FK → `users(id)` ON DELETE RESTRICT | Nhân viên mở ca | — |
| `closed_by` | `uuid` | NULL | `NULL` | FK → `users(id)` ON DELETE RESTRICT | Nhân viên chốt ca | — |
| `status` | `text` | NOT NULL | `'open'` | CHECK IN (`open`, `closed`), tối đa 1 dòng `open` | Trạng thái ca | Đang mở / Đã chốt |
| `opening_cash_vnd` | `bigint` | NOT NULL | `0` | `BETWEEN 0 AND 100000000` | Tiền mặt đầu ca | — |
| `cash_sales_vnd` | `bigint` | NOT NULL | `0` | `>= 0` | Tổng thu tiền mặt trong ca | — |
| `expected_cash_vnd` | `bigint` | NOT NULL | `0` | `>= 0` | Tiền mặt lý thuyết | — |
| `actual_cash_vnd` | `bigint` | NULL | `NULL` | `actual_cash_vnd IS NULL OR actual_cash_vnd BETWEEN 0 AND 500000000` | Tiền mặt kiểm đếm thực tế | — |
| `difference_vnd` | `bigint` | NULL | `NULL` | — | Chênh lệch (`actual - expected`) | — |
| `note` | `text` | NULL | `NULL` | `note IS NULL OR char_length(note) <= 300` | Ghi chú chốt ca | — |
| `version` | `integer` | NOT NULL | `1` | `>= 1` | Kiểm soát sửa đồng thời | — |
| `opened_at` | `timestamptz` | NOT NULL | `now()` | — | Giờ mở ca | — |
| `closed_at` | `timestamptz` | NULL | `NULL` | — | Giờ chốt ca | — |
| `created_at` | `timestamptz` | NOT NULL | `now()` | — | Ngày tạo | — |
| `updated_at` | `timestamptz` | NOT NULL | `now()` | Trigger | Ngày cập nhật | — |

### `orders` — Đơn hàng
| Cột | Kiểu | Null | Mặc định | Ràng buộc | Ý nghĩa | Thuật ngữ |
|---|---|---|---|---|---|---|
| `id` | `uuid` | NOT NULL | `gen_random_uuid()` | PK | Mã định danh đơn | Đơn hàng |
| `order_number` | `text` | NOT NULL | — | UNIQUE, `^CF-[0-9]{8}-[0-9]{4}$` | Mã hóa đơn hiển thị | — |
| `shift_id` | `uuid` | NOT NULL | — | FK → `shifts(id)` ON DELETE RESTRICT | Ca làm việc phát sinh đơn | Ca làm việc |
| `order_type` | `text` | NOT NULL | — | CHECK IN (`dine_in`, `takeaway`) | Loại đơn | Tại bàn / Mang đi |
| `table_id` | `uuid` | NULL | `NULL` | FK → `cafe_tables(id)` ON DELETE RESTRICT, bắt buộc khi `dine_in` | Bàn phục vụ | Bàn |
| `status` | `text` | NOT NULL | `'open'` | CHECK IN (`open`, `paid`, `merged`, `cancelled`) | Trạng thái đơn | Mở / Đã thanh toán / Đã gộp / Đã hủy |
| `merged_into_order_id` | `uuid` | NULL | `NULL` | FK → `orders(id)` ON DELETE RESTRICT | Đơn đích nếu đơn này đã gộp | — |
| `subtotal_vnd` | `bigint` | NOT NULL | `0` | `>= 0` | Tổng tiền món chưa giảm | — |
| `discount_type` | `text` | NULL | `NULL` | CHECK IN (`percent`, `amount`) | Loại giảm giá | Giảm giá |
| `discount_value` | `bigint` | NOT NULL | `0` | `>= 0` | Giá trị nhập (% hoặc đồng) | Giảm giá |
| `discount_vnd` | `bigint` | NOT NULL | `0` | `>= 0` | Số tiền đã giảm thực tế | Giảm giá |
| `discount_reason` | `text` | NULL | `NULL` | `discount_reason IS NULL OR char_length(discount_reason) BETWEEN 3 AND 200` | Lý do giảm giá | — |
| `discount_approved_by` | `uuid` | NULL | `NULL` | FK → `users(id)` ON DELETE RESTRICT | Quản lý/Chủ quán duyệt giảm | — |
| `total_vnd` | `bigint` | NOT NULL | `0` | `>= 0` | Tổng thanh toán cuối cùng | — |
| `payment_method` | `text` | NULL | `NULL` | CHECK IN (`cash`, `qr_transfer`, `card`) | Hình thức thanh toán | Tiền mặt / Chuyển khoản QR / Thẻ |
| `cash_received_vnd` | `bigint` | NULL | `NULL` | `cash_received_vnd IS NULL OR cash_received_vnd >= total_vnd` | Tiền khách đưa | — |
| `change_vnd` | `bigint` | NULL | `NULL` | `change_vnd IS NULL OR change_vnd >= 0` | Tiền thối lại | — |
| `cancel_reason` | `text` | NULL | `NULL` | `cancel_reason IS NULL OR char_length(cancel_reason) BETWEEN 3 AND 200` | Lý do hủy đơn | — |
| `cancelled_by` | `uuid` | NULL | `NULL` | FK → `users(id)` ON DELETE RESTRICT | Người thực hiện hủy | — |
| `created_by` | `uuid` | NOT NULL | — | FK → `users(id)` ON DELETE RESTRICT | Thu ngân tạo đơn | — |
| `version` | `integer` | NOT NULL | `1` | `>= 1` | Kiểm soát sửa đồng thời | — |
| `paid_at` | `timestamptz` | NULL | `NULL` | — | Thời điểm thanh toán | — |
| `cancelled_at` | `timestamptz` | NULL | `NULL` | — | Thời điểm hủy | — |
| `created_at` | `timestamptz` | NOT NULL | `now()` | — | Thời điểm tạo đơn | — |
| `updated_at` | `timestamptz` | NOT NULL | `now()` | Trigger | Ngày cập nhật | — |

### `order_items` — Món trong đơn
| Cột | Kiểu | Null | Mặc định | Ràng buộc | Ý nghĩa | Thuật ngữ |
|---|---|---|---|---|---|---|
| `id` | `uuid` | NOT NULL | `gen_random_uuid()` | PK | Mã dòng món | Món trong đơn |
| `order_id` | `uuid` | NOT NULL | — | FK → `orders(id)` ON DELETE RESTRICT | Thuộc đơn hàng | Đơn hàng |
| `menu_item_id` | `uuid` | NOT NULL | — | FK → `menu_items(id)` ON DELETE RESTRICT | Món gốc | Món |
| `menu_item_size_id` | `uuid` | NOT NULL | — | FK → `menu_item_sizes(id)` ON DELETE RESTRICT | Size gốc | Kích cỡ |
| `item_name_snapshot` | `text` | NOT NULL | — | `char_length(item_name_snapshot) BETWEEN 1 AND 100` | Bản sao tên món lúc bán | — |
| `size_name_snapshot` | `text` | NOT NULL | — | `char_length(size_name_snapshot) BETWEEN 1 AND 20` | Bản sao tên size lúc bán | — |
| `unit_price_vnd` | `bigint` | NOT NULL | — | `>= 0` | Bản sao đơn giá size lúc bán | — |
| `toppings_total_vnd` | `bigint` | NOT NULL | `0` | `>= 0` | Tổng giá topping cho 1 ly | — |
| `quantity` | `integer` | NOT NULL | — | `BETWEEN 1 AND 50` | Số lượng | — |
| `line_total_vnd` | `bigint` | NOT NULL | — | `line_total_vnd = (unit_price_vnd + toppings_total_vnd) * quantity` | Thành tiền dòng | — |
| `note` | `text` | NULL | `NULL` | `note IS NULL OR char_length(note) <= 150` | Ghi chú của khách | — |
| `kitchen_status` | `text` | NOT NULL | `'waiting'` | CHECK IN (`waiting`, `making`, `done`, `cancelled`) | Trạng thái pha chế | Chờ / Đang làm / Xong / Đã hủy |
| `cancel_reason` | `text` | NULL | `NULL` | `cancel_reason IS NULL OR char_length(cancel_reason) BETWEEN 3 AND 200` | Lý do hủy món | — |
| `cancelled_by` | `uuid` | NULL | `NULL` | FK → `users(id)` ON DELETE RESTRICT | Người hủy món | — |
| `making_at` | `timestamptz` | NULL | `NULL` | — | Giờ bắt đầu pha | — |
| `done_at` | `timestamptz` | NULL | `NULL` | — | Giờ pha xong | — |
| `cancelled_at` | `timestamptz` | NULL | `NULL` | — | Giờ hủy món | — |
| `created_at` | `timestamptz` | NOT NULL | `now()` | — | Thời điểm gửi món | — |
| `updated_at` | `timestamptz` | NOT NULL | `now()` | Trigger | Ngày cập nhật | — |

### `order_item_toppings` — Topping của món trong đơn
| Cột | Kiểu | Null | Mặc định | Ràng buộc | Ý nghĩa | Thuật ngữ |
|---|---|---|---|---|---|---|
| `id` | `uuid` | NOT NULL | `gen_random_uuid()` | PK | Mã dòng topping | — |
| `order_item_id` | `uuid` | NOT NULL | — | FK → `order_items(id)` ON DELETE RESTRICT | Thuộc dòng món | Món trong đơn |
| `topping_id` | `uuid` | NOT NULL | — | FK → `toppings(id)` ON DELETE RESTRICT | Topping gốc | Topping |
| `topping_name_snapshot` | `text` | NOT NULL | — | `char_length(topping_name_snapshot) BETWEEN 1 AND 60` | Bản sao tên topping lúc bán | — |
| `topping_price_vnd` | `bigint` | NOT NULL | — | `>= 0` | Bản sao giá topping lúc bán | — |
| `created_at` | `timestamptz` | NOT NULL | `now()` | — | Ngày tạo | — |

### `audit_logs` — Nhật ký thao tác nhạy cảm
| Cột | Kiểu | Null | Mặc định | Ràng buộc | Ý nghĩa | Thuật ngữ |
|---|---|---|---|---|---|---|
| `id` | `uuid` | NOT NULL | `gen_random_uuid()` | PK | Mã nhật ký | Nhật ký thao tác |
| `entity_type` | `text` | NOT NULL | — | CHECK IN (`order`, `order_item`, `menu_item`, `user`, `shift`) | Loại đối tượng | — |
| `entity_id` | `uuid` | NOT NULL | — | — | Mã đối tượng | — |
| `action` | `text` | NOT NULL | — | `apply_discount`, `reset_discount_on_modify`, `cancel_order`, `cancel_item`, `split_order`, `merge_orders`, `update_price`, `create_user`, `update_user`, `close_shift` | Hành động kiểm toán | — |
| `actor_id` | `uuid` | NOT NULL | — | FK → `users(id)` ON DELETE RESTRICT | Người thực hiện | — |
| `approved_by` | `uuid` | NULL | `NULL` | FK → `users(id)` ON DELETE RESTRICT | Quản lý/Chủ quán duyệt PIN | — |
| `reason` | `text` | NULL | `NULL` | — | Lý do giải trình | — |
| `old_value` | `jsonb` | NULL | `NULL` | — | Giá trị trước khi đổi | — |
| `new_value` | `jsonb` | NULL | `NULL` | — | Giá trị sau khi đổi | — |
| `request_id` | `text` | NOT NULL | — | — | Mã truy vết yêu cầu API | — |
| `created_at` | `timestamptz` | NOT NULL | `now()` | — | Thời điểm ghi nhận | — |

### `idempotency_keys` — Khóa chống gửi trùng giao dịch
| Cột | Kiểu | Null | Mặc định | Ràng buộc | Ý nghĩa | Thuật ngữ |
|---|---|---|---|---|---|---|
| `id` | `uuid` | NOT NULL | `gen_random_uuid()` | PK | Mã bản ghi | — |
| `key` | `text` | NOT NULL | — | `char_length(key) BETWEEN 10 AND 100` | Header `Idempotency-Key` | — |
| `request_hash` | `text` | NOT NULL | — | SHA-256 của body yêu cầu | Chống dùng lại key cho payload khác | — |
| `user_id` | `uuid` | NOT NULL | — | FK → `users(id)` ON DELETE CASCADE | Nhân viên gửi | — |
| `method` | `text` | NOT NULL | — | — | HTTP Method | — |
| `path` | `text` | NOT NULL | — | — | Đường dẫn API | — |
| `status_code` | `integer` | NOT NULL | — | — | Mã HTTP đã trả | — |
| `response_body` | `jsonb` | NOT NULL | — | — | Kết quả JSON đã trả | — |
| `created_at` | `timestamptz` | NOT NULL | `now()` | — | Thời điểm tạo | — |
| `expires_at` | `timestamptz` | NOT NULL | `now() + interval '24 hours'` | — | Hết hạn dọn dẹp | — |

### `login_rate_limits` — Giới hạn đăng nhập sai theo tài khoản và IP
| Cột | Kiểu | Null | Mặc định | Ràng buộc | Ý nghĩa | Thuật ngữ |
|---|---|---|---|---|---|---|
| `rate_key` | `text` | NOT NULL | — | PK (`username:client_ip`) | Khóa kết hợp tên đăng nhập và IP | — |
| `attempts` | `integer` | NOT NULL | `0` | `>= 0` | Số lần sai trong cửa sổ 15 phút | — |
| `window_started_at` | `timestamptz` | NOT NULL | `now()` | — | Mốc đầu cửa sổ 15 phút | — |
| `locked_until` | `timestamptz` | NULL | `NULL` | — | Thời điểm hết khóa | — |
| `updated_at` | `timestamptz` | NOT NULL | `now()` | Trigger | Ngày cập nhật | — |

## 4. SQL tạo cơ sở dữ liệu (chép nguyên văn vào migration đầu tiên)

```sql
-- ============================================================================
-- Migration 0001_init.sql — Hệ thống quản lý quán cafe
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Trigger cập nhật updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 1. users
CREATE TABLE public.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9_]{3,30}$'),
  full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 80),
  role text NOT NULL CHECK (role IN ('owner', 'manager', 'cashier', 'barista')),
  password_hash text NOT NULL,
  pin_hash text NULL,
  failed_login_attempts integer NOT NULL DEFAULT 0 CHECK (failed_login_attempts >= 0),
  locked_until timestamptz NULL,
  first_failed_login_at timestamptz NULL,
  failed_pin_attempts integer NOT NULL DEFAULT 0 CHECK (failed_pin_attempts >= 0),
  pin_locked_until timestamptz NULL,
  first_failed_pin_at timestamptz NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_users_manager_pin CHECK (role NOT IN ('owner', 'manager') OR pin_hash IS NOT NULL)
);

-- 2. sessions
CREATE TABLE public.sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  last_activity_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. categories
CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 60),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN 0 AND 999),
  is_active boolean NOT NULL DEFAULT true,
  deleted_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. menu_items
CREATE TABLE public.menu_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  name_unaccent text NOT NULL,
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 300),
  is_available boolean NOT NULL DEFAULT true,
  deleted_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 5. menu_item_sizes
CREATE TABLE public.menu_item_sizes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_item_id uuid NOT NULL REFERENCES public.menu_items(id) ON DELETE RESTRICT,
  size_name text NOT NULL CHECK (char_length(size_name) BETWEEN 1 AND 20),
  price_vnd bigint NOT NULL CHECK (price_vnd BETWEEN 0 AND 10000000),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN 0 AND 99),
  is_active boolean NOT NULL DEFAULT true,
  deleted_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 6. toppings
CREATE TABLE public.toppings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  price_vnd bigint NOT NULL CHECK (price_vnd BETWEEN 0 AND 500000),
  is_available boolean NOT NULL DEFAULT true,
  deleted_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 7. cafe_tables
CREATE TABLE public.cafe_tables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 30),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN 0 AND 999),
  is_active boolean NOT NULL DEFAULT true,
  deleted_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 8. shifts
CREATE TABLE public.shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opened_by uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  closed_by uuid NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  opening_cash_vnd bigint NOT NULL DEFAULT 0 CHECK (opening_cash_vnd BETWEEN 0 AND 100000000),
  cash_sales_vnd bigint NOT NULL DEFAULT 0 CHECK (cash_sales_vnd >= 0),
  expected_cash_vnd bigint NOT NULL DEFAULT 0 CHECK (expected_cash_vnd >= 0),
  actual_cash_vnd bigint NULL CHECK (actual_cash_vnd IS NULL OR actual_cash_vnd BETWEEN 0 AND 500000000),
  difference_vnd bigint NULL,
  note text NULL CHECK (note IS NULL OR char_length(note) <= 300),
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  opened_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 9. orders
CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE CHECK (order_number ~ '^CF-[0-9]{8}-[0-9]{4}$'),
  shift_id uuid NOT NULL REFERENCES public.shifts(id) ON DELETE RESTRICT,
  order_type text NOT NULL CHECK (order_type IN ('dine_in', 'takeaway')),
  table_id uuid NULL REFERENCES public.cafe_tables(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'paid', 'merged', 'cancelled')),
  merged_into_order_id uuid NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  subtotal_vnd bigint NOT NULL DEFAULT 0 CHECK (subtotal_vnd >= 0),
  discount_type text NULL CHECK (discount_type IS NULL OR discount_type IN ('percent', 'amount')),
  discount_value bigint NOT NULL DEFAULT 0 CHECK (discount_value >= 0),
  discount_vnd bigint NOT NULL DEFAULT 0 CHECK (discount_vnd >= 0),
  discount_reason text NULL CHECK (discount_reason IS NULL OR char_length(discount_reason) BETWEEN 3 AND 200),
  discount_approved_by uuid NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  total_vnd bigint NOT NULL DEFAULT 0 CHECK (total_vnd >= 0),
  payment_method text NULL CHECK (payment_method IS NULL OR payment_method IN ('cash', 'qr_transfer', 'card')),
  cash_received_vnd bigint NULL CHECK (cash_received_vnd IS NULL OR cash_received_vnd >= total_vnd),
  change_vnd bigint NULL CHECK (change_vnd IS NULL OR change_vnd >= 0),
  cancel_reason text NULL CHECK (cancel_reason IS NULL OR char_length(cancel_reason) BETWEEN 3 AND 200),
  cancelled_by uuid NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  created_by uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  paid_at timestamptz NULL,
  cancelled_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_orders_table_type CHECK (
    (order_type = 'dine_in' AND table_id IS NOT NULL)
    OR (order_type = 'takeaway' AND table_id IS NULL)
  )
);

-- 10. order_items
CREATE TABLE public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  menu_item_id uuid NOT NULL REFERENCES public.menu_items(id) ON DELETE RESTRICT,
  menu_item_size_id uuid NOT NULL REFERENCES public.menu_item_sizes(id) ON DELETE RESTRICT,
  item_name_snapshot text NOT NULL CHECK (char_length(item_name_snapshot) BETWEEN 1 AND 100),
  size_name_snapshot text NOT NULL CHECK (char_length(size_name_snapshot) BETWEEN 1 AND 20),
  unit_price_vnd bigint NOT NULL CHECK (unit_price_vnd >= 0),
  toppings_total_vnd bigint NOT NULL DEFAULT 0 CHECK (toppings_total_vnd >= 0),
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 50),
  line_total_vnd bigint NOT NULL CHECK (line_total_vnd = (unit_price_vnd + toppings_total_vnd) * quantity),
  note text NULL CHECK (note IS NULL OR char_length(note) <= 150),
  kitchen_status text NOT NULL DEFAULT 'waiting' CHECK (kitchen_status IN ('waiting', 'making', 'done', 'cancelled')),
  cancel_reason text NULL CHECK (cancel_reason IS NULL OR char_length(cancel_reason) BETWEEN 3 AND 200),
  cancelled_by uuid NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  making_at timestamptz NULL,
  done_at timestamptz NULL,
  cancelled_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 11. order_item_toppings
CREATE TABLE public.order_item_toppings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_item_id uuid NOT NULL REFERENCES public.order_items(id) ON DELETE RESTRICT,
  topping_id uuid NOT NULL REFERENCES public.toppings(id) ON DELETE RESTRICT,
  topping_name_snapshot text NOT NULL CHECK (char_length(topping_name_snapshot) BETWEEN 1 AND 60),
  topping_price_vnd bigint NOT NULL CHECK (topping_price_vnd >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 12. audit_logs
CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL CHECK (entity_type IN ('order', 'order_item', 'menu_item', 'user', 'shift')),
  entity_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('apply_discount', 'reset_discount_on_modify', 'cancel_order', 'cancel_item', 'split_order', 'merge_orders', 'update_price', 'create_user', 'update_user', 'close_shift')),
  actor_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  approved_by uuid NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  reason text NULL,
  old_value jsonb NULL,
  new_value jsonb NULL,
  request_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 13. idempotency_keys
CREATE TABLE public.idempotency_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL CHECK (char_length(key) BETWEEN 10 AND 100),
  request_hash text NOT NULL,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  method text NOT NULL,
  path text NOT NULL,
  status_code integer NOT NULL,
  response_body jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours'),
  CONSTRAINT uq_idempotency_scope UNIQUE (key, user_id, method, path)
);

-- 14. login_rate_limits
CREATE TABLE public.login_rate_limits (
  rate_key text PRIMARY KEY,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  window_started_at timestamptz NOT NULL DEFAULT now(),
  locked_until timestamptz NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes & Unique Partial Indexes
CREATE INDEX idx_sessions_user_id ON public.sessions(user_id);
CREATE INDEX idx_sessions_expires_at ON public.sessions(expires_at);

CREATE UNIQUE INDEX uq_categories_name_active ON public.categories (lower(name)) WHERE deleted_at IS NULL;
CREATE INDEX idx_categories_sort ON public.categories(sort_order) WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX uq_menu_items_category_name_active ON public.menu_items (category_id, lower(name)) WHERE deleted_at IS NULL;
CREATE INDEX idx_menu_items_category_available ON public.menu_items(category_id, is_available) WHERE deleted_at IS NULL;
CREATE INDEX idx_menu_items_name_unaccent ON public.menu_items(name_unaccent) WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX uq_menu_item_sizes_item_name_active ON public.menu_item_sizes (menu_item_id, lower(size_name)) WHERE deleted_at IS NULL;
CREATE INDEX idx_menu_item_sizes_item ON public.menu_item_sizes(menu_item_id, sort_order) WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX uq_toppings_name_active ON public.toppings (lower(name)) WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX uq_cafe_tables_name_active ON public.cafe_tables (lower(name)) WHERE deleted_at IS NULL;
CREATE INDEX idx_cafe_tables_sort ON public.cafe_tables(sort_order) WHERE deleted_at IS NULL AND is_active = true;

CREATE UNIQUE INDEX uq_shifts_single_open ON public.shifts(status) WHERE status = 'open';
CREATE INDEX idx_shifts_opened_at ON public.shifts(opened_at DESC);

CREATE UNIQUE INDEX uq_orders_table_open ON public.orders(table_id) WHERE status = 'open' AND table_id IS NOT NULL;
CREATE INDEX idx_orders_shift_status ON public.orders(shift_id, status);
CREATE INDEX idx_orders_status_created ON public.orders(status, created_at DESC);
CREATE INDEX idx_orders_paid_at ON public.orders(paid_at DESC) WHERE status = 'paid';
CREATE INDEX idx_orders_cancelled_at ON public.orders(cancelled_at DESC) WHERE status = 'cancelled';

CREATE INDEX idx_order_items_order_id ON public.order_items(order_id);
CREATE INDEX idx_order_items_kitchen_queue ON public.order_items(kitchen_status, created_at ASC) WHERE kitchen_status IN ('waiting', 'making');
CREATE INDEX idx_order_items_menu_item_id ON public.order_items(menu_item_id);

CREATE INDEX idx_order_item_toppings_item_id ON public.order_item_toppings(order_item_id);
CREATE INDEX idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id, created_at DESC);
CREATE INDEX idx_audit_logs_created ON public.audit_logs(created_at DESC);
CREATE INDEX idx_idempotency_expires ON public.idempotency_keys(expires_at);

-- Bind updated_at triggers
CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_categories_updated_at BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_menu_items_updated_at BEFORE UPDATE ON public.menu_items FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_menu_item_sizes_updated_at BEFORE UPDATE ON public.menu_item_sizes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_toppings_updated_at BEFORE UPDATE ON public.toppings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_cafe_tables_updated_at BEFORE UPDATE ON public.cafe_tables FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_shifts_updated_at BEFORE UPDATE ON public.shifts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_orders_updated_at BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_order_items_updated_at BEFORE UPDATE ON public.order_items FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_login_rate_limits_updated_at BEFORE UPDATE ON public.login_rate_limits FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
```

## 5. Index
| Index | Bảng(cột) | Phục vụ truy vấn nào |
|---|---|---|
| `idx_sessions_user_id`, `idx_sessions_expires_at` | `sessions(user_id)`, `sessions(expires_at)` | API-02, API-03, API-04 |
| `uq_categories_name_active`, `idx_categories_sort` | `categories(name, sort_order)` | API-22, API-23, API-24 |
| `uq_menu_items_category_name_active`, `idx_menu_items_category_available`, `idx_menu_items_name_unaccent` | `menu_items(category_id, name, is_available, name_unaccent)` | API-20, API-22, API-25, API-26 |
| `uq_menu_item_sizes_item_name_active`, `idx_menu_item_sizes_item` | `menu_item_sizes(menu_item_id, size_name, sort_order)` | API-22, API-25, API-26 |
| `uq_toppings_name_active` | `toppings(name)` | API-22, API-28, API-29 |
| `uq_cafe_tables_name_active`, `idx_cafe_tables_sort` | `cafe_tables(name, sort_order)` | API-08, API-30, API-31 |
| `uq_shifts_single_open`, `idx_shifts_opened_at` | `shifts(status, opened_at)` | API-05, API-06, API-07, API-39 |
| `uq_orders_table_open`, `idx_orders_shift_status`, `idx_orders_status_created`, `idx_orders_paid_at`, `idx_orders_cancelled_at` | `orders(table_id, shift_id, status, paid_at, cancelled_at)` | API-08..API-17, API-36, API-38 |
| `idx_order_items_order_id`, `idx_order_items_kitchen_queue`, `idx_order_items_menu_item_id` | `order_items(order_id, kitchen_status, menu_item_id)` | API-10, API-18, API-19, API-37 |
| `idx_order_item_toppings_item_id` | `order_item_toppings(order_item_id)` | API-10, API-18 |
| `idx_audit_logs_entity`, `idx_audit_logs_created` | `audit_logs(entity_type, entity_id, created_at)` | API-38 |
| `uq_idempotency_scope`, `idx_idempotency_expires` | `idempotency_keys(key, user_id, method, path, expires_at)` | API-05, API-06, API-09..API-17 |
| PK `login_rate_limits(rate_key)` | `login_rate_limits(rate_key)` | API-02 |

## 6. Dữ liệu mẫu và tài khoản demo

> **Lưu ý:** Toàn bộ mật khẩu và mã PIN trong `seeds/0001_seed.sql` chỉ sử dụng cho môi trường `local` / `test` (`CLV-13`). Khi triển khai `production`, script khởi tạo bắt buộc đổi mật khẩu Chủ quán và xóa các tài khoản demo mẫu. Script seed dùng `ON CONFLICT DO NOTHING` nên chạy lặp lại nhiều lần an toàn.

```sql
-- ============================================================================
-- Seed 0001_seed.sql — Chỉ dùng cho môi trường dev/test
-- Mật khẩu demo chung: CafeDemo123! (băm động bằng pgcrypto bcrypt cost 12)
-- PIN duyệt demo: chuquan = 123456, quanly01 = 654321 (pgcrypto bcrypt cost 10)
-- ============================================================================

INSERT INTO public.users (id, username, full_name, role, password_hash, pin_hash)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'chuquan', 'Nguyễn Văn An (Chủ quán)', 'owner', crypt('CafeDemo123!', gen_salt('bf', 12)), crypt('123456', gen_salt('bf', 10))),
  ('11111111-1111-4111-8111-111111111102', 'quanly01', 'Trần Thị Bình (Quản lý)', 'manager', crypt('CafeDemo123!', gen_salt('bf', 12)), crypt('654321', gen_salt('bf', 10))),
  ('11111111-1111-4111-8111-111111111103', 'thungan01', 'Lê Minh Châu (Thu ngân)', 'cashier', crypt('CafeDemo123!', gen_salt('bf', 12)), NULL),
  ('11111111-1111-4111-8111-111111111104', 'phache01', 'Phạm Hoàng Dũng (Pha chế)', 'barista', crypt('CafeDemo123!', gen_salt('bf', 12)), NULL)
ON CONFLICT (username) DO NOTHING;

-- 20 bàn mặc định
INSERT INTO public.cafe_tables (name, sort_order)
SELECT 'Bàn ' || lpad(i::text, 2, '0'), i
FROM generate_series(1, 20) AS i
ON CONFLICT DO NOTHING;

-- 4 danh mục
INSERT INTO public.categories (id, name, sort_order)
VALUES
  ('22222222-2222-4222-8222-222222222201', 'Cà phê', 1),
  ('22222222-2222-4222-8222-222222222202', 'Trà trái cây', 2),
  ('22222222-2222-4222-8222-222222222203', 'Đá xay', 3),
  ('22222222-2222-4222-8222-222222222204', 'Bánh ngọt', 4)
ON CONFLICT DO NOTHING;

-- 10 món tiêu biểu
INSERT INTO public.menu_items (id, category_id, name, name_unaccent, description, is_available)
VALUES
  ('33333333-3333-4333-8333-333333333301', '22222222-2222-4222-8222-222222222201', 'Cà phê đen đá', 'ca phe den da', 'Phin truyền thống đậm vị', true),
  ('33333333-3333-4333-8333-333333333302', '22222222-2222-4222-8222-222222222201', 'Cà phê sữa đá', 'ca phe sua da', 'Cà phê phin hòa quyện sữa đặc', true),
  ('33333333-3333-4333-8333-333333333303', '22222222-2222-4222-8222-222222222201', 'Bạc xỉu', 'bac xiu', 'Nhiều sữa béo thơm nhẹ cà phê', true),
  ('33333333-3333-4333-8333-333333333304', '22222222-2222-4222-8222-222222222201', 'Latte nóng', 'latte nong', 'Espresso kết hợp sữa tươi đánh mịn', true),
  ('33333333-3333-4333-8333-333333333305', '22222222-2222-4222-8222-222222222202', 'Trà đào cam sả', 'tra dao cam sa', 'Trà đen ủ lạnh cùng đào miếng và sả', true),
  ('33333333-3333-4333-8333-333333333306', '22222222-2222-4222-8222-222222222202', 'Trà vải hoa hồng', 'tra vai hoa hong', 'Trà lài thanh mát cùng vải ngâm', true),
  ('33333333-3333-4333-8333-333333333307', '22222222-2222-4222-8222-222222222202', 'Trà ô long sữa', 'tra o long sua', 'Trà ô long rang thơm béo', true),
  ('33333333-3333-4333-8333-333333333308', '22222222-2222-4222-8222-222222222203', 'Cà phê cốt dừa đá xay', 'ca phe cot dua da xay', 'Cốt dừa béo mịn cùng cà phê phin', true),
  ('33333333-3333-4333-8333-333333333309', '22222222-2222-4222-8222-222222222203', 'Matcha đá xay', 'matcha da xay', 'Bột trà xanh Nhật Bản xay mịn', false),
  ('33333333-3333-4333-8333-333333333310', '22222222-2222-4222-8222-222222222204', 'Bánh sừng bò bơ tỏi', 'banh sung bo bo toi', 'Nướng giòn phục vụ nóng tại quầy', true)
ON CONFLICT DO NOTHING;

-- Size & giá
INSERT INTO public.menu_item_sizes (menu_item_id, size_name, price_vnd, sort_order)
VALUES
  ('33333333-3333-4333-8333-333333333301', 'M', 25000, 1),
  ('33333333-3333-4333-8333-333333333301', 'L', 32000, 2),
  ('33333333-3333-4333-8333-333333333302', 'M', 29000, 1),
  ('33333333-3333-4333-8333-333333333302', 'L', 35000, 2),
  ('33333333-3333-4333-8333-333333333303', 'M', 32000, 1),
  ('33333333-3333-4333-8333-333333333303', 'L', 39000, 2),
  ('33333333-3333-4333-8333-333333333304', 'M', 42000, 1),
  ('33333333-3333-4333-8333-333333333305', 'M', 39000, 1),
  ('33333333-3333-4333-8333-333333333305', 'L', 47000, 2),
  ('33333333-3333-4333-8333-333333333306', 'M', 39000, 1),
  ('33333333-3333-4333-8333-333333333306', 'L', 47000, 2),
  ('33333333-3333-4333-8333-333333333307', 'M', 35000, 1),
  ('33333333-3333-4333-8333-333333333307', 'L', 42000, 2),
  ('33333333-3333-4333-8333-333333333308', 'M', 45000, 1),
  ('33333333-3333-4333-8333-333333333309', 'M', 48000, 1),
  ('33333333-3333-4333-8333-333333333310', 'Phần', 30000, 1)
ON CONFLICT DO NOTHING;

-- 5 topping
INSERT INTO public.toppings (name, price_vnd)
VALUES
  ('Trân châu trắng', 6000),
  ('Kem cheese', 8000),
  ('Thạch cà phê', 6000),
  ('Đào miếng thêm', 10000),
  ('Thêm 1 shot Espresso', 12000)
ON CONFLICT DO NOTHING;
```

## 7. Xóa, lưu trữ, đồng thời
- **Xóa mềm và khóa ngoại (`BR-09`, `CLV-08`):** `categories`, `menu_items`, `menu_item_sizes`, `toppings`, `cafe_tables` hỗ trợ xóa mềm qua `deleted_at`. Mọi khóa ngoại từ `order_items` / `order_item_toppings` / `orders` đều đặt `ON DELETE RESTRICT` để hóa đơn cũ và báo cáo doanh thu không bị sai lệch khi đổi hoặc xóa menu. Riêng `cafe_tables` chỉ cho phép xóa mềm khi bàn không có đơn `open`, và chỉ cho xóa hẳn (`API-32`) khi chưa phát sinh bất kỳ dòng nào trong `orders`.
- **Đồng thời (`BR-10`, `CLV-09`):** Bảng `orders` và `shifts` có cột `version`. Mọi thao tác cập nhật/thanh toán/tách/gộp/hủy đơn đều mở transaction `BEGIN`, thực hiện khóa dòng `SELECT FOR UPDATE` trên bản ghi `orders` (và cả hai `orders` theo thứ tự ID tăng dần khi gộp bàn để chống deadlock), kiểm tra `version` khớp với giá trị client gửi (nếu lệch trả `ERR-409`), sau đó tăng `version = version + 1`. Khi tạo đơn `API-09`, giao dịch khóa dòng ca mở bằng `SELECT id FROM shifts WHERE status = 'open' FOR SHARE` để ngăn xung đột chốt ca đồng thời. Khi sinh `order_number` (`CF-YYYYMMDD-XXXX`) ở cả `API-09` và `API-14`, giao dịch dùng `pg_advisory_xact_lock(hashtext('order_number_' || current_vn_date))` để tuần tự hóa đếm số thứ tự trong ngày. Với `Idempotency-Key`, đầu giao dịch dùng `pg_advisory_xact_lock(hashtext(user_id || ':' || method || ':' || path || ':' || key))`, dọn khóa đã hết hạn (`expires_at <= now()`), kiểm tra `request_hash` (nếu khác trả `ERR-409`), và chỉ lưu kết quả thành công (`2xx`). Chỉ số duy nhất `uq_orders_table_open` và `uq_shifts_single_open` bảo vệ thêm ở cấp độ động cơ cơ sở dữ liệu.
- **Thời gian lưu trữ dữ liệu:** Toàn bộ đơn hàng, ca làm việc và nhật ký `audit_logs` được lưu giữ tối thiểu `5 năm`; dữ liệu `idempotency_keys` và `sessions` hết hạn được dọn định kỳ sau `24 giờ` và `7 ngày`.
