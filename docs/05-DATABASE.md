# 05 — Thiết kế Cơ sở dữ liệu (Database)

- **Phiên bản:** v1.0
- **Trạng thái:** Đã chốt
- **Vai trò phụ trách:** `[TL]` `[BE]`
- **Cập nhật lần cuối:** 2026-12-12

> **Lưu ý:** Đây là **nguồn sự thật duy nhất (Single Source of Truth)** về cấu trúc cơ sở dữ liệu, RLS, hàm/trigger, Storage và dữ liệu seed. Các tài liệu khác chỉ được nhắc tên bảng, tên cột hoặc tên hàm RPC.

---

## 1. Quy ước thiết kế

- **Đặt tên:** Toàn bộ tên bảng, cột, enum, index, hàm và trigger viết bằng tiếng Anh theo chuẩn `snake_case`. Tên bảng ở dạng số nhiều (`profiles`, `categories`, `products`, `orders`, `order_items`).
- **Khóa chính:** Kiểu `uuid`, sinh mặc định bằng `gen_random_uuid()` (riêng `profiles.id` tham chiếu trực tiếp `auth.users(id)`).
- **Dấu thời gian:** Mọi bảng đều có cột `created_at` và `updated_at` kiểu `timestamptz`, mặc định `now()`. Cột `updated_at` tự động cập nhật qua trigger `set_updated_at()`.
- **Tiền tệ:** Lưu số nguyên `integer` theo đơn vị `VND` (`price_vnd`, `unit_price_vnd`, `line_total_vnd`, `subtotal_vnd`, `shipping_fee_vnd`, `total_vnd`).
- **Chính sách xóa:**
  - `products`: **Xóa mềm (Soft Delete)** bằng `is_active = false` và `deleted_at = now()`.
  - `categories`, `orders`, `order_items`: Không xóa cứng khi đã phát sinh dữ liệu liên kết (`ON DELETE RESTRICT`).
  - `profiles`: Tự động xóa theo tài khoản Supabase Auth (`ON DELETE CASCADE` với `auth.users(id)`).

---

## 2. Sơ đồ thực thể liên kết (ERD)

```mermaid
erDiagram
    profiles {
        uuid id PK
        text email
        text full_name
        text phone
        user_role role
        text default_address
        text default_ward
        text default_district
        timestamptz created_at
        timestamptz updated_at
    }

    categories {
        uuid id PK
        text name
        text slug UK
        text description
        integer sort_order
        timestamptz created_at
        timestamptz updated_at
    }

    products {
        uuid id PK
        uuid category_id FK
        text name
        text slug UK
        text sku UK
        text origin
        roast_level roast_level
        text tasting_notes
        integer weight_grams
        integer price_vnd
        integer stock_quantity
        text short_description
        text description
        text brew_guide
        text image_url
        boolean is_featured
        boolean is_active
        timestamptz deleted_at
        timestamptz created_at
        timestamptz updated_at
    }

    orders {
        uuid id PK
        text order_number UK
        uuid user_id FK
        order_status status
        payment_method payment_method
        text shipping_name
        text shipping_phone
        text shipping_address
        text shipping_ward
        text shipping_district
        text customer_note
        text cancel_reason
        integer subtotal_vnd
        integer shipping_fee_vnd
        integer total_vnd
        timestamptz confirmed_at
        timestamptz delivered_at
        timestamptz cancelled_at
        timestamptz created_at
        timestamptz updated_at
    }

    order_items {
        uuid id PK
        uuid order_id FK
        uuid product_id FK
        text product_name
        text product_sku
        grind_option grind_option
        integer unit_price_vnd
        integer quantity
        integer line_total_vnd
        timestamptz created_at
        timestamptz updated_at
    }

    categories ||--o{ products : "has"
    profiles ||--o{ orders : "places"
    orders ||--|{ order_items : "contains"
    products ||--o{ order_items : "referenced_in"
```

---

## 3. Enum và kiểu dữ liệu tự định nghĩa

| Tên Enum | Giá trị hợp lệ | Ý nghĩa hiển thị |
|---|---|---|
| `public.user_role` | `'customer'`, `'admin'` | Vai trò người dùng (`customer`: Khách hàng, `admin`: Quản trị viên) |
| `public.roast_level` | `'light'`, `'medium'`, `'medium_dark'`, `'dark'` | Mức độ rang (`Rang sáng`, `Rang vừa`, `Rang vừa đậm`, `Rang đậm`) |
| `public.grind_option` | `'whole_bean'`, `'phin'`, `'espresso'`, `'pour_over'`, `'cold_brew'` | Mức xay (`Nguyên hạt`, `Pha Phin`, `Pha Espresso`, `Pha Pour Over`, `Ủ lạnh Cold Brew`) |
| `public.order_status` | `'pending'`, `'confirmed'`, `'roasting'`, `'shipping'`, `'delivered'`, `'cancelled'` | Trạng thái đơn hàng |
| `public.payment_method` | `'cod'`, `'bank_transfer'` | Phương thức thanh toán (`COD`, `Chuyển khoản ngân hàng`) |

---

## 4. Từ điển dữ liệu

### 4.1. Bảng `profiles`
| Cột | Kiểu | Null | Mặc định | Ràng buộc | Index | Mô tả | US liên quan |
|---|---|---|---|---|---|---|---|
| `id` | `uuid` | NOT NULL | — | PK, FK → `auth.users(id)` | PK | Mã định danh người dùng | US-05, US-08 |
| `email` | `text` | NOT NULL | — | `char_length(email) BETWEEN 5 AND 255` | `idx_profiles_email` | Email đăng nhập | US-05, US-08 |
| `full_name` | `text` | NOT NULL | `''` | `char_length(full_name) <= 100` | — | Họ và tên | US-05, US-08 |
| `phone` | `text` | NULL | `NULL` | `phone IS NULL OR phone ~ '^0[35789][0-9]{8}$'` | — | Số điện thoại 10 số Việt Nam | US-05, US-08 |
| `role` | `public.user_role` | NOT NULL | `'customer'` | Enum `user_role` | `idx_profiles_role` | Phân quyền hệ thống | US-05, US-09..12 |
| `default_address` | `text` | NULL | `NULL` | `default_address IS NULL OR char_length(default_address) BETWEEN 5 AND 255` | — | Số nhà, tên đường mặc định | US-06, US-08 |
| `default_ward` | `text` | NULL | `NULL` | `default_ward IS NULL OR char_length(default_ward) BETWEEN 2 AND 100` | — | Phường/xã mặc định | US-06, US-08 |
| `default_district` | `text` | NULL | `NULL` | `default_district IS NULL OR char_length(default_district) BETWEEN 2 AND 100` | — | Quận/huyện mặc định tại TP.HCM | US-06, US-08 |
| `created_at` | `timestamptz` | NOT NULL | `now()` | — | — | Thời điểm tạo | US-05 |
| `updated_at` | `timestamptz` | NOT NULL | `now()` | Trigger `set_updated_at` | — | Thời điểm cập nhật | US-08 |

### 4.2. Bảng `categories`
| Cột | Kiểu | Null | Mặc định | Ràng buộc | Index | Mô tả | US liên quan |
|---|---|---|---|---|---|---|---|
| `id` | `uuid` | NOT NULL | `gen_random_uuid()` | PK | PK | Mã danh mục | US-02, US-10 |
| `name` | `text` | NOT NULL | — | `char_length(name) BETWEEN 2 AND 100` | — | Tên danh mục tiếng Việt | US-02, US-10 |
| `slug` | `text` | NOT NULL | — | UNIQUE, `slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' AND char_length(slug) BETWEEN 2 AND 100` | UNIQUE | Đường dẫn URL danh mục | US-02 |
| `description` | `text` | NULL | `NULL` | `description IS NULL OR char_length(description) <= 500` | — | Mô tả ngắn danh mục | US-02 |
| `sort_order` | `integer` | NOT NULL | `0` | `sort_order >= 0` | `idx_categories_sort_order` | Thứ tự sắp xếp hiển thị | US-02 |
| `created_at` | `timestamptz` | NOT NULL | `now()` | — | — | Thời điểm tạo | US-02 |
| `updated_at` | `timestamptz` | NOT NULL | `now()` | Trigger `set_updated_at` | — | Thời điểm cập nhật | US-02 |

### 4.3. Bảng `products`
| Cột | Kiểu | Null | Mặc định | Ràng buộc | Index | Mô tả | US liên quan |
|---|---|---|---|---|---|---|---|
| `id` | `uuid` | NOT NULL | `gen_random_uuid()` | PK | PK | Mã sản phẩm | US-01..04, US-10..11 |
| `category_id` | `uuid` | NOT NULL | — | FK → `categories(id)` | `idx_products_category_id` | Danh mục sản phẩm | US-02, US-10..11 |
| `name` | `text` | NOT NULL | — | `char_length(name) BETWEEN 3 AND 150` | — | Tên sản phẩm | US-01..04, US-10..11 |
| `slug` | `text` | NOT NULL | — | UNIQUE, `slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' AND char_length(slug) BETWEEN 3 AND 120` | UNIQUE | Slug URL chi tiết sản phẩm | US-03, US-10..11 |
| `sku` | `text` | NOT NULL | — | UNIQUE, `sku ~ '^[A-Z0-9-]+$' AND char_length(sku) BETWEEN 3 AND 40` | UNIQUE | Mã SKU sản phẩm | US-10..11 |
| `origin` | `text` | NOT NULL | — | `char_length(origin) BETWEEN 2 AND 120` | — | Vùng trồng / xuất xứ hạt | US-02, US-03, US-10..11 |
| `roast_level` | `public.roast_level` | NOT NULL | `'medium'` | Enum `roast_level` | `idx_products_roast_level` | Mức độ rang | US-02, US-03, US-10..11 |
| `tasting_notes` | `text` | NOT NULL | — | `char_length(tasting_notes) BETWEEN 3 AND 200` | — | Ghi chú hương vị | US-01..03, US-10..11 |
| `weight_grams` | `integer` | NOT NULL | `250` | `weight_grams BETWEEN 50 AND 5000` | — | Trọng lượng gói (gram) | US-02..04, US-10..11 |
| `price_vnd` | `integer` | NOT NULL | — | `price_vnd BETWEEN 10000 AND 50000000` | `idx_products_price_vnd` | Đơn giá bán (VND) | US-01..06, US-10..11 |
| `stock_quantity` | `integer` | NOT NULL | `0` | `stock_quantity BETWEEN 0 AND 100000` | — | Số lượng gói còn trong kho | US-03..06, US-09..11 |
| `short_description` | `text` | NOT NULL | — | `char_length(short_description) BETWEEN 10 AND 300` | — | Mô tả ngắn cho thẻ & meta | US-01..03, US-10..11 |
| `description` | `text` | NOT NULL | — | `char_length(description) BETWEEN 20 AND 3000` | — | Mô tả chi tiết sản phẩm | US-03, US-10..11 |
| `brew_guide` | `text` | NULL | `NULL` | `brew_guide IS NULL OR char_length(brew_guide) <= 1000` | — | Gợi ý pha chế | US-03, US-10..11 |
| `image_url` | `text` | NOT NULL | — | `char_length(image_url) BETWEEN 10 AND 500` | — | Đường dẫn ảnh sản phẩm | US-01..04, US-10..11 |
| `is_featured` | `boolean` | NOT NULL | `false` | Boolean | `idx_products_featured` | Hiển thị ở trang chủ | US-01, US-10..11 |
| `is_active` | `boolean` | NOT NULL | `true` | Boolean | `idx_products_active_listing` | Trạng thái đang bán | US-01..03, US-10..11 |
| `deleted_at` | `timestamptz` | NULL | `NULL` | — | `idx_products_active_listing` | Thời điểm xóa mềm | US-11 |
| `created_at` | `timestamptz` | NOT NULL | `now()` | — | `idx_products_created_at` | Thời điểm tạo | US-02, US-10 |
| `updated_at` | `timestamptz` | NOT NULL | `now()` | Trigger `set_updated_at` | — | Thời điểm cập nhật | US-11 |

### 4.4. Bảng `orders`
| Cột | Kiểu | Null | Mặc định | Ràng buộc | Index | Mô tả | US liên quan |
|---|---|---|---|---|---|---|---|
| `id` | `uuid` | NOT NULL | `gen_random_uuid()` | PK | PK | Mã định danh đơn hàng | US-06..07, US-09, US-12 |
| `order_number` | `text` | NOT NULL | — | UNIQUE, `order_number ~ '^MOC-[0-9]{8}-[A-Z0-9]{4}$'` | UNIQUE | Mã đơn hiển thị cho khách | US-06..07, US-12 |
| `user_id` | `uuid` | NOT NULL | — | FK → `profiles(id)` | `idx_orders_user_id_created` | Khách hàng đặt đơn | US-06..07, US-12 |
| `status` | `public.order_status` | NOT NULL | `'pending'` | Enum `order_status` | `idx_orders_status_created` | Trạng thái xử lý đơn | US-06..07, US-09, US-12 |
| `payment_method` | `public.payment_method` | NOT NULL | `'cod'` | Enum `payment_method` | — | Hình thức thanh toán | US-06, US-07, US-12 |
| `shipping_name` | `text` | NOT NULL | — | `char_length(shipping_name) BETWEEN 2 AND 100` | — | Tên người nhận hàng | US-06, US-07, US-12 |
| `shipping_phone` | `text` | NOT NULL | — | `shipping_phone ~ '^0[35789][0-9]{8}$'` | `idx_orders_shipping_phone` | SĐT người nhận | US-06, US-07, US-12 |
| `shipping_address` | `text` | NOT NULL | — | `char_length(shipping_address) BETWEEN 5 AND 255` | — | Địa chỉ chi tiết | US-06, US-07, US-12 |
| `shipping_ward` | `text` | NOT NULL | — | `char_length(shipping_ward) BETWEEN 2 AND 100` | — | Phường/Xã | US-06, US-07, US-12 |
| `shipping_district` | `text` | NOT NULL | — | `char_length(shipping_district) BETWEEN 2 AND 100` | — | Quận/Huyện tại TP.HCM | US-06, US-07, US-12 |
| `customer_note` | `text` | NULL | `NULL` | `customer_note IS NULL OR char_length(customer_note) <= 500` | — | Ghi chú của khách | US-06, US-07, US-12 |
| `cancel_reason` | `text` | NULL | `NULL` | `cancel_reason IS NULL OR char_length(cancel_reason) BETWEEN 5 AND 255` | — | Lý do hủy đơn | US-07, US-12 |
| `subtotal_vnd` | `integer` | NOT NULL | — | `subtotal_vnd >= 0` | — | Tổng tiền hàng (VND) | US-06, US-07, US-09, US-12 |
| `shipping_fee_vnd` | `integer` | NOT NULL | — | `shipping_fee_vnd >= 0` | — | Phí giao hàng (VND) | US-06, US-07, US-12 |
| `total_vnd` | `integer` | NOT NULL | — | `total_vnd = subtotal_vnd + shipping_fee_vnd` | — | Tổng thanh toán (VND) | US-06, US-07, US-09, US-12 |
| `confirmed_at` | `timestamptz` | NULL | `NULL` | — | — | Thời điểm xác nhận | US-07, US-12 |
| `delivered_at` | `timestamptz` | NULL | `NULL` | — | — | Thời điểm giao thành công | US-07, US-12 |
| `cancelled_at` | `timestamptz` | NULL | `NULL` | — | — | Thời điểm hủy đơn | US-07, US-12 |
| `created_at` | `timestamptz` | NOT NULL | `now()` | — | `idx_orders_created_at` | Thời điểm đặt hàng | US-06, US-07, US-09, US-12 |
| `updated_at` | `timestamptz` | NOT NULL | `now()` | Trigger `set_updated_at` | — | Thời điểm cập nhật | US-07, US-12 |

### 4.5. Bảng `order_items`
| Cột | Kiểu | Null | Mặc định | Ràng buộc | Index | Mô tả | US liên quan |
|---|---|---|---|---|---|---|---|
| `id` | `uuid` | NOT NULL | `gen_random_uuid()` | PK | PK | Mã dòng sản phẩm | US-06, US-07, US-12 |
| `order_id` | `uuid` | NOT NULL | — | FK → `orders(id)` | `idx_order_items_order_id` | Thuộc đơn hàng | US-06, US-07, US-12 |
| `product_id` | `uuid` | NOT NULL | — | FK → `products(id)` | `idx_order_items_product_id` | Tham chiếu sản phẩm gốc | US-06, US-07, US-12 |
| `product_name` | `text` | NOT NULL | — | `char_length(product_name) BETWEEN 3 AND 150` | — | Snapshot tên sản phẩm | US-06, US-07, US-12 |
| `product_sku` | `text` | NOT NULL | — | `char_length(product_sku) BETWEEN 3 AND 40` | — | Snapshot SKU sản phẩm | US-06, US-07, US-12 |
| `grind_option` | `public.grind_option` | NOT NULL | — | Enum `grind_option` | — | Mức xay khách đã chọn | US-06, US-07, US-12 |
| `unit_price_vnd` | `integer` | NOT NULL | — | `unit_price_vnd >= 10000` | — | Snapshot đơn giá (VND) | US-06, US-07, US-12 |
| `quantity` | `integer` | NOT NULL | — | `quantity BETWEEN 1 AND 50` | — | Số lượng đặt | US-06, US-07, US-12 |
| `line_total_vnd` | `integer` | NOT NULL | — | `line_total_vnd = unit_price_vnd * quantity` | — | Thành tiền dòng | US-06, US-07, US-12 |
| `created_at` | `timestamptz` | NOT NULL | `now()` | — | — | Thời điểm tạo | US-06 |
| `updated_at` | `timestamptz` | NOT NULL | `now()` | Trigger `set_updated_at` | — | Thời điểm cập nhật | US-06 |
| *(Composite)* | `(order_id, product_id, grind_option)` | — | — | UNIQUE | UNIQUE | Không trùng sản phẩm cùng mức xay trong 1 đơn | US-06 |

---

## 5. Quan hệ và hành vi khi xóa

| Quan hệ (Bảng con → Bảng cha) | Khóa ngoại | Hành vi `ON DELETE` | Lý do |
|---|---|---|---|
| `profiles.id → auth.users.id` | `id` | `CASCADE` | Khi xóa tài khoản test hoặc xóa user trên Supabase Auth, hồ sơ tự động dọn sạch. |
| `products.category_id → categories.id` | `category_id` | `RESTRICT` | Không cho phép xóa danh mục đang chứa sản phẩm. |
| `orders.user_id → profiles.id` | `user_id` | `RESTRICT` | Giữ nguyên chứng từ đơn hàng; không cho xóa hồ sơ đã có đơn phát sinh. |
| `order_items.order_id → orders.id` | `order_id` | `RESTRICT` | Đơn hàng không được xóa cứng khỏi DB (chỉ chuyển sang `cancelled`). |
| `order_items.product_id → products.id` | `product_id` | `RESTRICT` | Bảo toàn lịch sử đơn; sản phẩm ngừng bán phải dùng xóa mềm (`deleted_at`). |

---

## 6. Ma trận RLS (Row Level Security)

Tất cả 5 bảng đều bật RLS (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`).

| Bảng | Vai trò | `SELECT` | `INSERT` | `UPDATE` | `DELETE` |
|---|---|---|---|---|---|
| `profiles` | `anon` (`guest`) | Từ chối | Từ chối | Từ chối | Từ chối |
| `profiles` | `customer` | Cho phép nếu `id = auth.uid()` | Từ chối (tạo qua trigger `handle_new_user`) | Cho phép nếu `id = auth.uid()` *(trigger chặn đổi `role` & `email`)* | Từ chối |
| `profiles` | `admin` | Cho phép tất cả (`public.is_admin()`) | Từ chối | Cho phép nếu `id = auth.uid()` *(cấp admin qua script `SUPABASE_SECRET_KEY`)* | Từ chối |
| `categories` | `anon` (`guest`) | Cho phép tất cả (`true`) | Từ chối | Từ chối | Từ chối |
| `categories` | `customer` | Cho phép tất cả (`true`) | Từ chối | Từ chối | Từ chối |
| `categories` | `admin` | Cho phép tất cả (`true`) | Cho phép (`public.is_admin()`) | Cho phép (`public.is_admin()`) | Cho phép (`public.is_admin()`) |
| `products` | `anon` (`guest`) | Chỉ `is_active = true AND deleted_at IS NULL` | Từ chối | Từ chối | Từ chối |
| `products` | `customer` | Chỉ `is_active = true AND deleted_at IS NULL` | Từ chối | Từ chối | Từ chối |
| `products` | `admin` | Cho phép tất cả (`public.is_admin()`) | Cho phép (`public.is_admin()`) | Cho phép (`public.is_admin()`) | Từ chối *(dùng xóa mềm qua `UPDATE`)* |
| `orders` | `anon` (`guest`) | Từ chối | Từ chối | Từ chối | Từ chối |
| `orders` | `customer` | Cho phép nếu `user_id = auth.uid()` | Từ chối trực tiếp *(bắt buộc qua RPC `place_order`)* | Từ chối trực tiếp *(hủy qua RPC `cancel_order`)* | Từ chối |
| `orders` | `admin` | Cho phép tất cả (`public.is_admin()`) | Từ chối trực tiếp *(qua RPC `place_order`)* | Từ chối trực tiếp *(đổi trạng thái qua RPC `admin_update_order_status`)* | Từ chối |
| `order_items` | `anon` (`guest`) | Từ chối | Từ chối | Từ chối | Từ chối |
| `order_items` | `customer` | Cho phép nếu đơn cha có `orders.user_id = auth.uid()` | Từ chối trực tiếp *(tạo qua RPC `place_order`)* | Từ chối | Từ chối |
| `order_items` | `admin` | Cho phép tất cả (`public.is_admin()`) | Từ chối trực tiếp *(tạo qua RPC `place_order`)* | Từ chối | Từ chối |

> **Cơ chế bảo vệ giao dịch đơn hàng:** Vì không cho `INSERT`/`UPDATE` trực tiếp trên `orders` và `order_items`, khách hàng không thể gọi REST API của Supabase để tự tạo đơn giá `0 ₫` hay tự đổi trạng thái sang `delivered`. Mọi thao tác tạo/hủy/cập nhật trạng thái đơn đều đi qua các hàm `SECURITY DEFINER` có khóa dòng (`FOR UPDATE`) và kiểm tra quyền nghiêm ngặt.

---

## 7. Hàm và Trigger

| Tên hàm / trigger | Kiểu | Mô tả nhiệm vụ & bảo mật |
|---|---|---|
| `public.set_updated_at()` | Trigger function | Tự động gán `NEW.updated_at = now()` trước mỗi thao tác `UPDATE` trên cả 5 bảng. |
| `public.is_admin()` | Helper SQL (`SECURITY DEFINER`, `STABLE`) | Trả về `true` nếu `auth.uid()` tồn tại trong `public.profiles` với `role = 'admin'`. Đặt `SET search_path = ''` và `REVOKE` mặc định cho `public`? Không cần revoke vì dùng trong RLS policy cho mọi session, chỉ trả boolean theo `auth.uid()`. |
| `public.handle_new_user()` | Trigger function (`SECURITY DEFINER`) | Gắn `AFTER INSERT ON auth.users`; tự động tạo dòng tương ứng trong `public.profiles` với `role = 'customer'`, lấy `full_name` và `phone` từ `raw_user_meta_data` (kiểm tra hợp lệ trước khi gán). |
| `public.prevent_role_escalation()` | Trigger function (`BEFORE UPDATE ON public.profiles`) | Nếu `current_user` không phải `service_role`/`postgres` (`auth.role() <> 'service_role'`), ngăn chặn thay đổi cột `role` và cột `email` trên `profiles` (`RAISE EXCEPTION 'FORBIDDEN: ...'`). |
| `public.place_order(...)` | RPC (`SECURITY DEFINER`, `authenticated` only) | Kiểm tra `auth.uid()`, kiểm tra 1–20 sản phẩm (gộp hoặc sắp thứ tự `product_id` để chống deadlock), khóa dòng `products FOR UPDATE`, xác minh `is_active = true`, `deleted_at IS NULL` và đủ tồn kho, tính `subtotal_vnd` / `shipping_fee_vnd` (freeship `>= 300.000 ₫`, ngược lại `25.000 ₫`) / `total_vnd`, sinh `order_number`, tạo `orders` + `order_items` và trừ `stock_quantity`. |
| `public.cancel_order(...)` | RPC (`SECURITY DEFINER`, `authenticated` only) | Kiểm tra quyền sở hữu (`orders.user_id = auth.uid()`) hoặc `is_admin()`, kiểm tra trạng thái hợp lệ (`customer`: chỉ `pending`; `admin`: `pending`/`confirmed`/`roasting`/`shipping`), kiểm tra `cancel_reason` (5–255 ký tự), hoàn trả tồn kho theo thứ tự `product_id` và cập nhật trạng thái sang `cancelled`. |
| `public.admin_update_order_status(...)` | RPC (`SECURITY DEFINER`, `authenticated` only) | Bắt buộc `public.is_admin()`; kiểm tra chuyển đổi đúng máy trạng thái `BR-06`; nếu chuyển sang `cancelled` thì gọi `public.cancel_order()`, ngược lại cập nhật `status`, `confirmed_at` hoặc `delivered_at`. |

---

## 8. Storage (`product-images`)

| Thuộc tính | Cấu hình |
|---|---|
| Tên bucket | `product-images` |
| Trạng thái công khai (`public`) | `true` (ai cũng xem được ảnh qua URL công khai) |
| Giới hạn dung lượng mỗi tệp | `5.242.880` bytes (5 MB) |
| Định dạng MIME cho phép | `image/jpeg`, `image/png`, `image/webp` |
| Quyền `SELECT` trên `storage.objects` | Công khai cho `bucket_id = 'product-images'` |
| Quyền `INSERT` / `UPDATE` / `DELETE` trên `storage.objects` | Chỉ tài khoản `authenticated` thỏa `public.is_admin()` cho `bucket_id = 'product-images'` |

---

## 9. Dữ liệu Seed (`supabase/seed.sql`)

Để mọi màn hình (Trang chủ, Bộ lọc, Chi tiết hết hàng, Trang Admin cảnh báo tồn kho thấp) đều có dữ liệu demo chân thực ngay sau khi cài đặt:

- **Danh mục (`categories` — 4 bản ghi):**
  1. `Cà phê Phin Truyền Thống` (`ca-phe-phin-truyen-thong`, `sort_order = 1`)
  2. `Single Origin Arabica` (`single-origin-arabica`, `sort_order = 2`)
  3. `Espresso Blend` (`espresso-blend`, `sort_order = 3`)
  4. `Cold Brew & Ủ Lạnh` (`cold-brew-u-lanh`, `sort_order = 4`)

- **Sản phẩm (`products` — 10 bản ghi):**
  1. `Mộc Phin Đậm Đà` (`moc-phin-dam-da`, `MOC-PHIN-01`, `135.000 ₫`, 250g, `dark`, `stock = 35`, `is_featured = true`)
  2. `Sài Gòn Sáng Sớm Blend` (`sai-gon-sang-som-blend`, `MOC-PHIN-02`, `145.000 ₫`, 250g, `medium_dark`, `stock = 28`, `is_featured = false`)
  3. `Robusta Sẻ Buôn Ma Thuột` (`robusta-se-buon-ma-thuot`, `MOC-PHIN-03`, `155.000 ₫`, 500g, `dark`, `stock = 20`, `is_featured = false`)
  4. `Arabica Cầu Đất Washed` (`arabica-cau-dat-washed`, `MOC-ARAB-01`, `195.000 ₫`, 250g, `light`, `stock = 24`, `is_featured = true`)
  5. `Arabica Sơn La Natural` (`arabica-son-la-natural`, `MOC-ARAB-02`, `210.000 ₫`, 250g, `medium`, `stock = 4`, `is_featured = true`) *(tồn kho thấp ≤ 5 để demo cảnh báo Admin)*
  6. `Cầu Đất Honey Limited` (`cau-dat-honey-limited`, `MOC-ARAB-03`, `245.000 ₫`, 250g, `light`, `stock = 0`, `is_featured = false`) *(hết hàng để demo `AC-03.2`)*
  7. `Mộc House Espresso 70/30` (`moc-house-espresso-70-30`, `MOC-ESPR-01`, `175.000 ₫`, 250g, `medium_dark`, `stock = 40`, `is_featured = true`)
  8. `Sài Gòn Velvet Espresso` (`sai-gon-velvet-espresso`, `MOC-ESPR-02`, `320.000 ₫`, 500g, `medium`, `stock = 15`, `is_featured = false`)
  9. `Mộc Cold Brew Citrus` (`moc-cold-brew-citrus`, `MOC-COLD-01`, `185.000 ₫`, 250g, `light`, `stock = 18`, `is_featured = false`)
  10. `Cold Brew Hương Thảo Mộc` (`cold-brew-huong-thao-moc`, `MOC-COLD-02`, `190.000 ₫`, 250g, `medium`, `stock = 3`, `is_featured = false`) *(tồn kho thấp ≤ 5)*

> Lưu ý: Tài khoản `admin` không chèn mật khẩu cố định vào file `seed.sql` công khai; khi cài đặt sẽ tạo qua Auth và gán quyền bằng `scripts/make-admin.ts`.

---

## 10. SQL đầy đủ (Migration đầu tiên)

Khối SQL dưới đây chạy được trực tiếp từ trên xuống trên PostgreSQL 17 của Supabase:

```sql
-- ============================================================================
-- Xưởng Rang Mộc — Initial Database Schema, RLS, Functions & Storage Policies
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Enums
CREATE TYPE public.user_role AS ENUM ('customer', 'admin');
CREATE TYPE public.roast_level AS ENUM ('light', 'medium', 'medium_dark', 'dark');
CREATE TYPE public.grind_option AS ENUM ('whole_bean', 'phin', 'espresso', 'pour_over', 'cold_brew');
CREATE TYPE public.order_status AS ENUM ('pending', 'confirmed', 'roasting', 'shipping', 'delivered', 'cancelled');
CREATE TYPE public.payment_method AS ENUM ('cod', 'bank_transfer');

-- 2. Tables
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL CHECK (char_length(email) BETWEEN 5 AND 255),
  full_name text NOT NULL DEFAULT '' CHECK (char_length(full_name) <= 100),
  phone text NULL CHECK (phone IS NULL OR phone ~ '^0[35789][0-9]{8}$'),
  role public.user_role NOT NULL DEFAULT 'customer',
  default_address text NULL CHECK (default_address IS NULL OR char_length(default_address) BETWEEN 5 AND 255),
  default_ward text NULL CHECK (default_ward IS NULL OR char_length(default_ward) BETWEEN 2 AND 100),
  default_district text NULL CHECK (default_district IS NULL OR char_length(default_district) BETWEEN 2 AND 100),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 100),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' AND char_length(slug) BETWEEN 2 AND 100),
  description text NULL CHECK (description IS NULL OR char_length(description) <= 500),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (char_length(name) BETWEEN 3 AND 150),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' AND char_length(slug) BETWEEN 3 AND 120),
  sku text NOT NULL UNIQUE CHECK (sku ~ '^[A-Z0-9-]+$' AND char_length(sku) BETWEEN 3 AND 40),
  origin text NOT NULL CHECK (char_length(origin) BETWEEN 2 AND 120),
  roast_level public.roast_level NOT NULL DEFAULT 'medium',
  tasting_notes text NOT NULL CHECK (char_length(tasting_notes) BETWEEN 3 AND 200),
  weight_grams integer NOT NULL DEFAULT 250 CHECK (weight_grams BETWEEN 50 AND 5000),
  price_vnd integer NOT NULL CHECK (price_vnd BETWEEN 10000 AND 50000000),
  stock_quantity integer NOT NULL DEFAULT 0 CHECK (stock_quantity BETWEEN 0 AND 100000),
  short_description text NOT NULL CHECK (char_length(short_description) BETWEEN 10 AND 300),
  description text NOT NULL CHECK (char_length(description) BETWEEN 20 AND 3000),
  brew_guide text NULL CHECK (brew_guide IS NULL OR char_length(brew_guide) <= 1000),
  image_url text NOT NULL CHECK (char_length(image_url) BETWEEN 10 AND 500),
  is_featured boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  deleted_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE CHECK (order_number ~ '^MOC-[0-9]{8}-[A-Z0-9]{4}$'),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  status public.order_status NOT NULL DEFAULT 'pending',
  payment_method public.payment_method NOT NULL DEFAULT 'cod',
  shipping_name text NOT NULL CHECK (char_length(shipping_name) BETWEEN 2 AND 100),
  shipping_phone text NOT NULL CHECK (shipping_phone ~ '^0[35789][0-9]{8}$'),
  shipping_address text NOT NULL CHECK (char_length(shipping_address) BETWEEN 5 AND 255),
  shipping_ward text NOT NULL CHECK (char_length(shipping_ward) BETWEEN 2 AND 100),
  shipping_district text NOT NULL CHECK (char_length(shipping_district) BETWEEN 2 AND 100),
  customer_note text NULL CHECK (customer_note IS NULL OR char_length(customer_note) <= 500),
  cancel_reason text NULL CHECK (cancel_reason IS NULL OR char_length(cancel_reason) BETWEEN 5 AND 255),
  subtotal_vnd integer NOT NULL CHECK (subtotal_vnd >= 0),
  shipping_fee_vnd integer NOT NULL CHECK (shipping_fee_vnd >= 0),
  total_vnd integer NOT NULL CHECK (total_vnd = subtotal_vnd + shipping_fee_vnd),
  confirmed_at timestamptz NULL,
  delivered_at timestamptz NULL,
  cancelled_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  product_name text NOT NULL CHECK (char_length(product_name) BETWEEN 3 AND 150),
  product_sku text NOT NULL CHECK (char_length(product_sku) BETWEEN 3 AND 40),
  grind_option public.grind_option NOT NULL,
  unit_price_vnd integer NOT NULL CHECK (unit_price_vnd >= 10000),
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 50),
  line_total_vnd integer NOT NULL CHECK (line_total_vnd = unit_price_vnd * quantity),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_order_items_order_product_grind UNIQUE (order_id, product_id, grind_option)
);

-- 3. Indexes
CREATE INDEX idx_profiles_email ON public.profiles(email);
CREATE INDEX idx_profiles_role ON public.profiles(role);

CREATE INDEX idx_categories_sort_order ON public.categories(sort_order);

CREATE INDEX idx_products_category_id ON public.products(category_id);
CREATE INDEX idx_products_roast_level ON public.products(roast_level);
CREATE INDEX idx_products_price_vnd ON public.products(price_vnd);
CREATE INDEX idx_products_created_at ON public.products(created_at DESC);
CREATE INDEX idx_products_featured ON public.products(is_featured) WHERE is_active = true AND deleted_at IS NULL;
CREATE INDEX idx_products_active_listing ON public.products(is_active, deleted_at, category_id);

CREATE INDEX idx_orders_user_id_created ON public.orders(user_id, created_at DESC);
CREATE INDEX idx_orders_status_created ON public.orders(status, created_at DESC);
CREATE INDEX idx_orders_shipping_phone ON public.orders(shipping_phone);
CREATE INDEX idx_orders_created_at ON public.orders(created_at DESC);

CREATE INDEX idx_order_items_order_id ON public.order_items(order_id);
CREATE INDEX idx_order_items_product_id ON public.order_items(product_id);

-- 4. Functions & Triggers
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'::public.user_role
  );
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_full_name text;
  v_phone text;
BEGIN
  v_full_name := btrim(COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''));
  IF char_length(v_full_name) > 100 THEN
    v_full_name := left(v_full_name, 100);
  END IF;

  v_phone := NULLIF(btrim(COALESCE(NEW.raw_user_meta_data ->> 'phone', '')), '');
  IF v_phone IS NOT NULL AND v_phone !~ '^0[35789][0-9]{8}$' THEN
    v_phone := NULL;
  END IF;

  INSERT INTO public.profiles (id, email, full_name, phone, role)
  VALUES (
    NEW.id,
    lower(COALESCE(NEW.email, '')),
    v_full_name,
    v_phone,
    'customer'::public.user_role
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_role_escalation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role' AND current_user NOT IN ('postgres', 'supabase_admin') THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'FORBIDDEN: Không được phép thay đổi vai trò người dùng.';
    END IF;
    IF NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'FORBIDDEN: Không được phép thay đổi email trực tiếp.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.place_order(
  p_shipping_name text,
  p_shipping_phone text,
  p_shipping_address text,
  p_shipping_ward text,
  p_shipping_district text,
  p_payment_method public.payment_method,
  p_customer_note text,
  p_items jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid;
  v_item record;
  v_product public.products%ROWTYPE;
  v_subtotal integer := 0;
  v_shipping_fee integer := 0;
  v_total integer := 0;
  v_order_id uuid;
  v_order_number text;
  v_date_part text;
  v_attempt integer := 0;
  v_item_count integer := 0;
  v_note text;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Vui lòng đăng nhập để đặt hàng.';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
    RAISE EXCEPTION 'INVALID_INPUT: Danh sách sản phẩm không hợp lệ.';
  END IF;

  v_item_count := jsonb_array_length(p_items);
  IF v_item_count < 1 OR v_item_count > 20 THEN
    RAISE EXCEPTION 'INVALID_INPUT: Đơn hàng phải có từ 1 đến 20 dòng sản phẩm.';
  END IF;

  v_note := NULLIF(btrim(COALESCE(p_customer_note, '')), '');

  -- Khóa và kiểm tra tổng tồn kho theo từng product_id tăng dần (tránh deadlock và tránh đặt vượt kho khi cùng 1 sản phẩm chọn nhiều mức xay)
  FOR v_item IN
    SELECT
      (elem ->> 'product_id')::uuid AS product_id,
      SUM((elem ->> 'quantity')::integer)::integer AS quantity
    FROM jsonb_array_elements(p_items) AS elem
    GROUP BY (elem ->> 'product_id')::uuid
    ORDER BY (elem ->> 'product_id')::uuid
  LOOP
    SELECT *
    INTO v_product
    FROM public.products
    WHERE id = v_item.product_id
    FOR UPDATE;

    IF NOT FOUND OR v_product.is_active = false OR v_product.deleted_at IS NOT NULL THEN
      RAISE EXCEPTION 'PRODUCT_UNAVAILABLE: Một hoặc nhiều sản phẩm không còn kinh doanh.';
    END IF;

    IF v_product.stock_quantity < v_item.quantity THEN
      RAISE EXCEPTION 'OUT_OF_STOCK: Sản phẩm "%" chỉ còn % gói trong kho.', v_product.name, v_product.stock_quantity;
    END IF;
  END LOOP;

  -- Kiểm tra số lượng từng dòng (product_id, grind_option) và tính tạm tính
  FOR v_item IN
    SELECT
      (elem ->> 'product_id')::uuid AS product_id,
      (elem ->> 'grind_option')::public.grind_option AS grind_option,
      SUM((elem ->> 'quantity')::integer)::integer AS quantity
    FROM jsonb_array_elements(p_items) AS elem
    GROUP BY (elem ->> 'product_id')::uuid, (elem ->> 'grind_option')::public.grind_option
    ORDER BY (elem ->> 'product_id')::uuid, (elem ->> 'grind_option')::public.grind_option
  LOOP
    IF v_item.quantity < 1 OR v_item.quantity > 50 THEN
      RAISE EXCEPTION 'INVALID_INPUT: Số lượng mỗi sản phẩm phải từ 1 đến 50.';
    END IF;

    SELECT *
    INTO v_product
    FROM public.products
    WHERE id = v_item.product_id;

    v_subtotal := v_subtotal + (v_product.price_vnd * v_item.quantity);
  END LOOP;

  v_shipping_fee := CASE WHEN v_subtotal >= 300000 THEN 0 ELSE 25000 END;
  v_total := v_subtotal + v_shipping_fee;
  v_date_part := to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYYMMDD');

  LOOP
    v_attempt := v_attempt + 1;
    v_order_number := 'MOC-' || v_date_part || '-' || upper(substring(replace(gen_random_uuid()::text, '-', ''), 1, 4));
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.orders WHERE order_number = v_order_number);
    IF v_attempt >= 10 THEN
      RAISE EXCEPTION 'INTERNAL_ERROR: Không thể sinh mã đơn hàng duy nhất.';
    END IF;
  END LOOP;

  INSERT INTO public.orders (
    order_number,
    user_id,
    status,
    payment_method,
    shipping_name,
    shipping_phone,
    shipping_address,
    shipping_ward,
    shipping_district,
    customer_note,
    subtotal_vnd,
    shipping_fee_vnd,
    total_vnd
  )
  VALUES (
    v_order_number,
    v_user_id,
    'pending'::public.order_status,
    p_payment_method,
    btrim(p_shipping_name),
    btrim(p_shipping_phone),
    btrim(p_shipping_address),
    btrim(p_shipping_ward),
    btrim(p_shipping_district),
    v_note,
    v_subtotal,
    v_shipping_fee,
    v_total
  )
  RETURNING id INTO v_order_id;

  FOR v_item IN
    SELECT
      (elem ->> 'product_id')::uuid AS product_id,
      (elem ->> 'grind_option')::public.grind_option AS grind_option,
      SUM((elem ->> 'quantity')::integer)::integer AS quantity
    FROM jsonb_array_elements(p_items) AS elem
    GROUP BY (elem ->> 'product_id')::uuid, (elem ->> 'grind_option')::public.grind_option
    ORDER BY (elem ->> 'product_id')::uuid, (elem ->> 'grind_option')::public.grind_option
  LOOP
    SELECT *
    INTO v_product
    FROM public.products
    WHERE id = v_item.product_id;

    INSERT INTO public.order_items (
      order_id,
      product_id,
      product_name,
      product_sku,
      grind_option,
      unit_price_vnd,
      quantity,
      line_total_vnd
    )
    VALUES (
      v_order_id,
      v_product.id,
      v_product.name,
      v_product.sku,
      v_item.grind_option,
      v_product.price_vnd,
      v_item.quantity,
      v_product.price_vnd * v_item.quantity
    );

    UPDATE public.products
    SET stock_quantity = stock_quantity - v_item.quantity
    WHERE id = v_product.id;
  END LOOP;

  RETURN v_order_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_order(
  p_order_id uuid,
  p_cancel_reason text
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_is_admin boolean;
  v_order public.orders%ROWTYPE;
  v_item record;
  v_reason text;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Vui lòng đăng nhập.';
  END IF;

  v_reason := btrim(COALESCE(p_cancel_reason, ''));
  IF char_length(v_reason) < 5 OR char_length(v_reason) > 255 THEN
    RAISE EXCEPTION 'INVALID_INPUT: Lý do hủy đơn phải từ 5 đến 255 ký tự.';
  END IF;

  v_is_admin := public.is_admin();

  SELECT *
  INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Không tìm thấy đơn hàng.';
  END IF;

  IF NOT v_is_admin AND v_order.user_id <> v_uid THEN
    RAISE EXCEPTION 'FORBIDDEN: Bạn không có quyền hủy đơn hàng này.';
  END IF;

  IF v_order.status IN ('delivered', 'cancelled') THEN
    RAISE EXCEPTION 'CONFLICT: Đơn hàng đã hoàn tất hoặc đã hủy trước đó.';
  END IF;

  IF NOT v_is_admin AND v_order.status <> 'pending' THEN
    RAISE EXCEPTION 'CONFLICT: Chỉ có thể hủy đơn hàng đang ở trạng thái chờ xác nhận.';
  END IF;

  FOR v_item IN
    SELECT product_id, SUM(quantity)::integer AS total_qty
    FROM public.order_items
    WHERE order_id = v_order.id
    GROUP BY product_id
    ORDER BY product_id
  LOOP
    UPDATE public.products
    SET stock_quantity = stock_quantity + v_item.total_qty
    WHERE id = v_item.product_id;
  END LOOP;

  UPDATE public.orders
  SET
    status = 'cancelled'::public.order_status,
    cancel_reason = v_reason,
    cancelled_at = now()
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  RETURN v_order;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_order_status(
  p_order_id uuid,
  p_new_status public.order_status,
  p_cancel_reason text DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Vui lòng đăng nhập.';
  END IF;

  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN: Chỉ quản trị viên mới có quyền cập nhật trạng thái đơn hàng.';
  END IF;

  IF p_new_status = 'cancelled'::public.order_status THEN
    RETURN public.cancel_order(p_order_id, COALESCE(p_cancel_reason, ''));
  END IF;

  SELECT *
  INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Không tìm thấy đơn hàng.';
  END IF;

  IF NOT (
    (v_order.status = 'pending'::public.order_status AND p_new_status = 'confirmed'::public.order_status) OR
    (v_order.status = 'confirmed'::public.order_status AND p_new_status = 'roasting'::public.order_status) OR
    (v_order.status = 'roasting'::public.order_status AND p_new_status = 'shipping'::public.order_status) OR
    (v_order.status = 'shipping'::public.order_status AND p_new_status = 'delivered'::public.order_status)
  ) THEN
    RAISE EXCEPTION 'CONFLICT: Không thể chuyển trạng thái từ "%" sang "%".', v_order.status, p_new_status;
  END IF;

  UPDATE public.orders
  SET
    status = p_new_status,
    confirmed_at = CASE WHEN p_new_status = 'confirmed'::public.order_status THEN COALESCE(confirmed_at, now()) ELSE confirmed_at END,
    delivered_at = CASE WHEN p_new_status = 'delivered'::public.order_status THEN COALESCE(delivered_at, now()) ELSE delivered_at END
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  RETURN v_order;
END;
$$;

-- Trigger bindings
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_profiles_prevent_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_role_escalation();

CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_order_items_updated_at
  BEFORE UPDATE ON public.order_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 5. Enable Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- 6. RLS Policies
-- profiles
CREATE POLICY "profiles_select_own_or_admin"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR public.is_admin());

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- categories
CREATE POLICY "categories_select_public"
  ON public.categories FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "categories_insert_admin"
  ON public.categories FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "categories_update_admin"
  ON public.categories FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "categories_delete_admin"
  ON public.categories FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- products
CREATE POLICY "products_select_public_active"
  ON public.products FOR SELECT
  TO anon, authenticated
  USING (is_active = true AND deleted_at IS NULL);

CREATE POLICY "products_select_admin_all"
  ON public.products FOR SELECT
  TO authenticated
  USING (public.is_admin());

CREATE POLICY "products_insert_admin"
  ON public.products FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "products_update_admin"
  ON public.products FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- orders
CREATE POLICY "orders_select_own_or_admin"
  ON public.orders FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

-- order_items
CREATE POLICY "order_items_select_own_or_admin"
  ON public.order_items FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.orders
      WHERE orders.id = order_items.order_id
        AND orders.user_id = auth.uid()
    )
  );

-- 7. RPC Permissions
REVOKE ALL ON FUNCTION public.place_order(text, text, text, text, text, public.payment_method, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_order(text, text, text, text, text, public.payment_method, text, jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.cancel_order(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_order(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_update_order_status(uuid, public.order_status, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_order_status(uuid, public.order_status, text) TO authenticated;

-- 8. Storage Bucket & Policies
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-images',
  'product-images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "product_images_select_public"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'product-images');

CREATE POLICY "product_images_insert_admin"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'product-images' AND public.is_admin());

CREATE POLICY "product_images_update_admin"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'product-images' AND public.is_admin())
  WITH CHECK (bucket_id = 'product-images' AND public.is_admin());

CREATE POLICY "product_images_delete_admin"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'product-images' AND public.is_admin());
```

---

## 11. Lịch sử thay đổi

| Phiên bản | Ngày | Mô tả thay đổi |
|---|---|---|
| v1.0 | 2026-12-12 | Khởi tạo thiết kế cơ sở dữ liệu đầu tiên gồm 5 bảng, 5 enum, 7 hàm/trigger, RLS đầy đủ và bucket `product-images`. |
