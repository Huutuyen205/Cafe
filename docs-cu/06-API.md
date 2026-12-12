# 06 — Đặc tả API (API Specification)

- **Phiên bản:** v1.0
- **Trạng thái:** Đã chốt
- **Vai trò phụ trách:** `[TL]` `[BE]`
- **Cập nhật lần cuối:** 2026-12-12

---

## 1. Quy ước chung

- **Base URL:** `/api` (Next.js App Router Route Handlers).
- **Xác thực:** Sử dụng cookie phiên Supabase (`@supabase/ssr`). Mọi endpoint yêu cầu đăng nhập hoặc quyền quản trị đều gọi `supabase.auth.getUser()` ở máy chủ để xác minh danh tính.
- **Định dạng phản hồi thành công:**
  ```json
  {
    "data": {},
    "meta": { "page": 1, "limit": 12, "total": 24, "total_pages": 2 }
  }
  ```
  *(Trường `meta` chỉ xuất hiện ở các endpoint có phân trang.)*
- **Định dạng phản hồi lỗi:**
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Thông báo tiếng Việt rõ ràng cho người dùng.",
      "details": { "field": ["Chi tiết lỗi trường"] }
    }
  }
  ```
- **Bảng mã lỗi HTTP chuẩn:**
  - `400 Bad Request` (`INVALID_JSON`, `INVALID_QUERY`)
  - `401 Unauthorized` (`UNAUTHORIZED`) — chưa đăng nhập hoặc cookie hết hạn
  - `403 Forbidden` (`FORBIDDEN`) — đã đăng nhập nhưng không đủ quyền (ví dụ `customer` gọi route `admin`)
  - `404 Not Found` (`NOT_FOUND`) — tài nguyên không tồn tại hoặc không thuộc quyền xem
  - `409 Conflict` (`CONFLICT`, `DUPLICATE_EMAIL`, `DUPLICATE_SLUG`, `DUPLICATE_SKU`, `OUT_OF_STOCK`, `INVALID_STATUS_TRANSITION`)
  - `422 Unprocessable Entity` (`VALIDATION_ERROR`) — dữ liệu đầu vào sai định dạng Zod
  - `500 Internal Server Error` (`INTERNAL_ERROR`) — lỗi hệ thống ngoài dự kiến

---

## 2. Nhóm API Công khai & Giỏ hàng

### API-01 — Lấy danh sách danh mục
- **Method & Path:** `GET /api/categories`
- **Quyền truy cập:** Công khai (`guest`, `customer`, `admin`)
- **Input:** Không có
- **Output (`200 OK`):** `{ data: Array<{ id, name, slug, description, sort_order }> }`
- **Mã lỗi:** `500 INTERNAL_ERROR`
- **Bảng & cột đọc/ghi:** Đọc `categories` (`id`, `name`, `slug`, `description`, `sort_order`), sắp xếp theo `sort_order ASC`.
- **US liên quan:** `US-02`

### API-02 — Lấy danh sách sản phẩm công khai
- **Method & Path:** `GET /api/products`
- **Quyền truy cập:** Công khai (`guest`, `customer`, `admin`)
- **Input (Query params — Zod):**
  - `category`: string (slug danh mục, optional)
  - `roast`: `'light' | 'medium' | 'medium_dark' | 'dark'` (optional)
  - `q`: string (`1..100` ký tự, tìm theo `name`, `tasting_notes`, `origin`, optional)
  - `featured`: `'true' | 'false'` (optional)
  - `sort`: `'newest' | 'price_asc' | 'price_desc'` (mặc định `'newest'`)
  - `page`: integer `>= 1` (mặc định `1`)
  - `limit`: integer `1..24` (mặc định `12`)
- **Output (`200 OK`):** `{ data: Array<{ id, category_id, category_name, category_slug, name, slug, sku, origin, roast_level, tasting_notes, weight_grams, price_vnd, stock_quantity, short_description, image_url, is_featured }>, meta: { page, limit, total, total_pages } }`
- **Mã lỗi:** `422 VALIDATION_ERROR`, `500 INTERNAL_ERROR`
- **Bảng & cột đọc/ghi:** Đọc `products` (lọc `is_active = true`, `deleted_at IS NULL`) kết hợp `categories` (`name`, `slug`).
- **US liên quan:** `US-01`, `US-02`

### API-03 — Lấy chi tiết sản phẩm theo slug
- **Method & Path:** `GET /api/products/[slug]`
- **Quyền truy cập:** Công khai (`guest`, `customer`, `admin`)
- **Input (Route param):** `slug` (regex `^[a-z0-9]+(?:-[a-z0-9]+)*$`)
- **Output (`200 OK`):** `{ data: { id, category_id, category_name, category_slug, name, slug, sku, origin, roast_level, tasting_notes, weight_grams, price_vnd, stock_quantity, short_description, description, brew_guide, image_url, is_featured } }`
- **Mã lỗi:** `404 NOT_FOUND`, `422 VALIDATION_ERROR`, `500 INTERNAL_ERROR`
- **Bảng & cột đọc/ghi:** Đọc `products` (`is_active = true`, `deleted_at IS NULL`) và `categories` (`name`, `slug`).
- **US liên quan:** `US-03`

### API-04 — Đối chiếu giỏ hàng với giá và tồn kho thực tế
- **Method & Path:** `POST /api/cart/validate`
- **Quyền truy cập:** Công khai (`guest`, `customer`, `admin`)
- **Input (JSON Body — Zod):**
  ```ts
  {
    items: Array<{
      product_id: string (uuid),
      grind_option: 'whole_bean' | 'phin' | 'espresso' | 'pour_over' | 'cold_brew',
      quantity: number (int, 1..50)
    }> // 0..20 phần tử
  }
  ```
- **Output (`200 OK`):**
  ```ts
  {
    data: {
      items: Array<{
        product_id: string,
        name: string,
        slug: string,
        weight_grams: number,
        image_url: string,
        grind_option: string,
        unit_price_vnd: number,
        requested_quantity: number,
        available_quantity: number,
        is_available: boolean,
        line_total_vnd: number,
        issue_message: string | null
      }>,
      subtotal_vnd: number,
      shipping_fee_vnd: number,
      total_vnd: number,
      free_shipping_threshold_vnd: 300000,
      has_issues: boolean
    }
  }
  ```
- **Mã lỗi:** `400 INVALID_JSON`, `422 VALIDATION_ERROR`, `500 INTERNAL_ERROR`
- **Bảng & cột đọc/ghi:** Đọc `products` (`id`, `name`, `slug`, `weight_grams`, `image_url`, `price_vnd`, `stock_quantity`, `is_active`, `deleted_at`). Không ghi DB.
- **US liên quan:** `US-04`, `US-06`

---

## 3. Nhóm API Xác thực & Hồ sơ cá nhân

### API-05 — Đăng ký tài khoản mới
- **Method & Path:** `POST /api/auth/register`
- **Quyền truy cập:** Công khai (`guest`)
- **Input (JSON Body — Zod, khớp Form 1 trong `02-SPEC.md`):**
  ```ts
  {
    full_name: string (trim, 2..100),
    email: string (email, 5..255, lowercase),
    phone: string (regex ^0[35789][0-9]{8}$),
    password: string (8..72),
    confirm_password: string (phải bằng password)
  }
  ```
- **Output (`201 Created`):** `{ data: { user: { id, email, full_name, phone, role: "customer" } } }`
- **Mã lỗi:** `400 INVALID_JSON`, `409 DUPLICATE_EMAIL`, `422 VALIDATION_ERROR`, `500 INTERNAL_ERROR`
- **Bảng & cột đọc/ghi:** Tạo user qua Supabase Auth `signUp` kèm metadata (`full_name`, `phone`); trigger `handle_new_user()` ghi vào `profiles` (`id`, `email`, `full_name`, `phone`, `role = 'customer'`).
- **US liên quan:** `US-05`

### API-06 — Đăng nhập
- **Method & Path:** `POST /api/auth/login`
- **Quyền truy cập:** Công khai (`guest`)
- **Input (JSON Body — Zod, khớp Form 2 trong `02-SPEC.md`):**
  ```ts
  {
    email: string (email, 5..255),
    password: string (1..72)
  }
  ```
- **Output (`200 OK`):** `{ data: { user: { id, email, full_name, role } } }`
- **Mã lỗi:** `400 INVALID_JSON`, `401 UNAUTHORIZED` (`"Email hoặc mật khẩu không chính xác."`), `422 VALIDATION_ERROR`, `500 INTERNAL_ERROR`
- **Bảng & cột đọc/ghi:** Xác thực qua Supabase Auth `signInWithPassword` (ghi cookie phiên), đọc `profiles` (`id`, `email`, `full_name`, `role`).
- **US liên quan:** `US-05`

### API-07 — Đăng xuất
- **Method & Path:** `POST /api/auth/logout`
- **Quyền truy cập:** `customer`, `admin` (hoặc an toàn nếu cookie đã hết hạn)
- **Input:** Không có
- **Output (`200 OK`):** `{ data: { success: true } }`
- **Mã lỗi:** `500 INTERNAL_ERROR`
- **Bảng & cột đọc/ghi:** Gọi `supabase.auth.signOut()` để xóa cookie phiên. Không ghi bảng DB.
- **US liên quan:** `US-05`

### API-08 — Xem hồ sơ cá nhân
- **Method & Path:** `GET /api/profile`
- **Quyền truy cập:** `customer`, `admin` (`401` nếu chưa đăng nhập)
- **Input:** Không có
- **Output (`200 OK`):** `{ data: { id, email, full_name, phone, role, default_address, default_ward, default_district } }`
- **Mã lỗi:** `401 UNAUTHORIZED`, `404 NOT_FOUND`, `500 INTERNAL_ERROR`
- **Bảng & cột đọc/ghi:** Đọc `profiles` theo `id = user.id`.
- **US liên quan:** `US-06`, `US-08`

### API-09 — Cập nhật hồ sơ cá nhân
- **Method & Path:** `PATCH /api/profile`
- **Quyền truy cập:** `customer`, `admin` (`401` nếu chưa đăng nhập)
- **Input (JSON Body — Zod, khớp Form 3 trong `02-SPEC.md`):**
  ```ts
  {
    full_name: string (trim, 2..100),
    phone: string (regex ^0[35789][0-9]{8}$),
    default_address: string | null (null hoặc trim 5..255),
    default_ward: string | null (null hoặc trim 2..100),
    default_district: string | null (null hoặc trim 2..100)
  }
  ```
- **Output (`200 OK`):** `{ data: { id, email, full_name, phone, role, default_address, default_ward, default_district } }`
- **Mã lỗi:** `400 INVALID_JSON`, `401 UNAUTHORIZED`, `422 VALIDATION_ERROR`, `500 INTERNAL_ERROR`
- **Bảng & cột đọc/ghi:** Cập nhật `profiles` (`full_name`, `phone`, `default_address`, `default_ward`, `default_district`) theo `id = user.id` (tuyệt đối không cho truyền `role` hay `email`).
- **US liên quan:** `US-08`

---

## 4. Nhóm API Đơn hàng của Khách hàng

### API-10 — Tạo đơn hàng mới
- **Method & Path:** `POST /api/orders`
- **Quyền truy cập:** `customer`, `admin` (`401` nếu chưa đăng nhập)
- **Input (JSON Body — Zod, khớp Form 4 trong `02-SPEC.md`):**
  ```ts
  {
    shipping_name: string (trim, 2..100),
    shipping_phone: string (regex ^0[35789][0-9]{8}$),
    shipping_address: string (trim, 5..255),
    shipping_ward: string (trim, 2..100),
    shipping_district: string (trim, 2..100),
    payment_method: 'cod' | 'bank_transfer',
    customer_note: string | null (optional, 0..500),
    items: Array<{
      product_id: string (uuid),
      grind_option: 'whole_bean' | 'phin' | 'espresso' | 'pour_over' | 'cold_brew',
      quantity: number (int, 1..50)
    }> // 1..20 phần tử
  }
  ```
- **Output (`201 Created`):** `{ data: { id, order_number, status, payment_method, subtotal_vnd, shipping_fee_vnd, total_vnd, created_at } }`
- **Mã lỗi:** `400 INVALID_JSON`, `401 UNAUTHORIZED`, `409 OUT_OF_STOCK` / `PRODUCT_UNAVAILABLE`, `422 VALIDATION_ERROR`, `500 INTERNAL_ERROR`
- **Bảng & cột đọc/ghi:** Gọi RPC `place_order(...)` — đọc và trừ `products.stock_quantity`, ghi `orders` và `order_items`.
- **US liên quan:** `US-06`

### API-11 — Lấy danh sách đơn hàng của tôi
- **Method & Path:** `GET /api/orders`
- **Quyền truy cập:** `customer`, `admin` (`401` nếu chưa đăng nhập)
- **Input (Query params — Zod):** `page` (`>= 1`, mặc định `1`), `limit` (`1..20`, mặc định `10`)
- **Output (`200 OK`):** `{ data: Array<{ id, order_number, status, payment_method, subtotal_vnd, shipping_fee_vnd, total_vnd, created_at, item_count }>, meta: { page, limit, total, total_pages } }`
- **Mã lỗi:** `401 UNAUTHORIZED`, `422 VALIDATION_ERROR`, `500 INTERNAL_ERROR`
- **Bảng & cột đọc/ghi:** Đọc `orders` theo `user_id = user.id` (`created_at DESC`) và đếm `order_items`.
- **US liên quan:** `US-07`

### API-12 — Lấy chi tiết đơn hàng của tôi
- **Method & Path:** `GET /api/orders/[id]`
- **Quyền truy cập:** Chủ sở hữu đơn hàng (`orders.user_id = user.id`) hoặc `admin`
- **Input (Route param):** `id` (uuid)
- **Output (`200 OK`):** `{ data: { id, order_number, status, payment_method, shipping_name, shipping_phone, shipping_address, shipping_ward, shipping_district, customer_note, cancel_reason, subtotal_vnd, shipping_fee_vnd, total_vnd, confirmed_at, delivered_at, cancelled_at, created_at, items: Array<{ id, product_id, product_name, product_sku, grind_option, unit_price_vnd, quantity, line_total_vnd }> } }`
- **Mã lỗi:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`, `500 INTERNAL_ERROR`
- **Bảng & cột đọc/ghi:** Đọc `orders` và `order_items` theo `order_id = id`.
- **US liên quan:** `US-06`, `US-07`

### API-13 — Khách tự hủy đơn hàng chờ xác nhận
- **Method & Path:** `POST /api/orders/[id]/cancel`
- **Quyền truy cập:** Chủ sở hữu đơn hàng (`orders.user_id = user.id`, chỉ khi `status = 'pending'`) hoặc `admin`
- **Input:** Route param `id` (uuid) + JSON Body (Zod, khớp Form 5 trong `02-SPEC.md`): `{ cancel_reason: string (trim, 5..255) }`
- **Output (`200 OK`):** `{ data: { id, order_number, status: "cancelled", cancel_reason, cancelled_at } }`
- **Mã lỗi:** `400 INVALID_JSON`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT` (không ở trạng thái `pending`), `422 VALIDATION_ERROR`, `500 INTERNAL_ERROR`
- **Bảng & cột đọc/ghi:** Gọi RPC `cancel_order(p_order_id, p_cancel_reason)` — cập nhật `orders` và hoàn lại `products.stock_quantity`.
- **US liên quan:** `US-07`

---

## 5. Nhóm API Quản trị (Admin)

> Mọi endpoint dưới `/api/admin/*` bắt buộc trả `401` nếu chưa đăng nhập và **`403 FORBIDDEN`** nếu `profiles.role !== 'admin'`.

### API-14 — Lấy số liệu tổng quan vận hành
- **Method & Path:** `GET /api/admin/dashboard`
- **Quyền truy cập:** Chỉ `admin`
- **Input:** Không có
- **Output (`200 OK`):**
  ```ts
  {
    data: {
      pending_orders_count: number,
      monthly_orders_count: number,
      monthly_revenue_vnd: number,
      low_stock_products_count: number,
      recent_orders: Array<{ id, order_number, shipping_name, total_vnd, status, created_at }>,
      low_stock_products: Array<{ id, name, sku, stock_quantity }>
    }
  }
  ```
- **Mã lỗi:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `500 INTERNAL_ERROR`
- **Bảng & cột đọc/ghi:** Đọc `orders` (`status`, `total_vnd`, `created_at`, `order_number`, `shipping_name`) theo tháng hiện tại múi giờ `Asia/Ho_Chi_Minh`, và `products` (`is_active = true`, `deleted_at IS NULL`, `stock_quantity <= 5`).
- **US liên quan:** `US-09`

### API-15 — Lấy danh sách sản phẩm cho Admin
- **Method & Path:** `GET /api/admin/products`
- **Quyền truy cập:** Chỉ `admin`
- **Input (Query params — Zod):** `category` (slug, optional), `status` (`'all' | 'active' | 'inactive'`, mặc định `'all'`), `q` (1..100, optional), `page` (mặc định `1`), `limit` (`1..50`, mặc định `20`)
- **Output (`200 OK`):** `{ data: Array<{ id, category_id, category_name, name, slug, sku, roast_level, weight_grams, price_vnd, stock_quantity, image_url, is_featured, is_active, updated_at }>, meta: { page, limit, total, total_pages } }`
- **Mã lỗi:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `422 VALIDATION_ERROR`, `500 INTERNAL_ERROR`
- **Bảng & cột đọc/ghi:** Đọc `products` (`deleted_at IS NULL`) và `categories` (`name`, `slug`).
- **US liên quan:** `US-10`, `US-11`

### API-16 — Tạo sản phẩm mới
- **Method & Path:** `POST /api/admin/products`
- **Quyền truy cập:** Chỉ `admin`
- **Input (JSON Body — Zod, khớp Form 6 trong `02-SPEC.md`):**
  `{ category_id, name, slug, sku, origin, roast_level, tasting_notes, weight_grams, price_vnd, stock_quantity, short_description, description, brew_guide, image_url, is_featured, is_active }`
- **Output (`201 Created`):** `{ data: { id, slug, sku, name, ... } }`
- **Mã lỗi:** `400 INVALID_JSON`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `409 DUPLICATE_SLUG` / `DUPLICATE_SKU`, `422 VALIDATION_ERROR`, `500 INTERNAL_ERROR`
- **Bảng & cột đọc/ghi:** Kiểm tra `categories.id` tồn tại; ghi dòng mới vào `products`.
- **US liên quan:** `US-10`

### API-17 — Lấy chi tiết sản phẩm cho Admin theo ID
- **Method & Path:** `GET /api/admin/products/[id]`
- **Quyền truy cập:** Chỉ `admin`
- **Input (Route param):** `id` (uuid)
- **Output (`200 OK`):** `{ data: { id, category_id, name, slug, sku, origin, roast_level, tasting_notes, weight_grams, price_vnd, stock_quantity, short_description, description, brew_guide, image_url, is_featured, is_active, deleted_at, created_at, updated_at } }`
- **Mã lỗi:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`, `500 INTERNAL_ERROR`
- **Bảng & cột đọc/ghi:** Đọc `products` theo `id` (`deleted_at IS NULL`).
- **US liên quan:** `US-11`

### API-18 — Cập nhật thông tin sản phẩm
- **Method & Path:** `PATCH /api/admin/products/[id]`
- **Quyền truy cập:** Chỉ `admin`
- **Input:** Route param `id` (uuid) + JSON Body (Zod, khớp Form 6 — hỗ trợ cập nhật đầy đủ hoặc từng phần gồm `is_active`, `stock_quantity`, `price_vnd`, v.v.)
- **Output (`200 OK`):** `{ data: { id, category_id, name, slug, sku, ... } }`
- **Mã lỗi:** `400 INVALID_JSON`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 DUPLICATE_SLUG` / `DUPLICATE_SKU`, `422 VALIDATION_ERROR`, `500 INTERNAL_ERROR`
- **Bảng & cột đọc/ghi:** Cập nhật `products` theo `id` (chỉ khi `deleted_at IS NULL`).
- **US liên quan:** `US-11`

### API-19 — Xóa mềm sản phẩm
- **Method & Path:** `DELETE /api/admin/products/[id]`
- **Quyền truy cập:** Chỉ `admin`
- **Input (Route param):** `id` (uuid)
- **Output (`200 OK`):** `{ data: { id, is_active: false, deleted_at } }`
- **Mã lỗi:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`, `500 INTERNAL_ERROR`
- **Bảng & cột đọc/ghi:** Cập nhật `products` gán `is_active = false`, `deleted_at = now()` theo `id`.
- **US liên quan:** `US-11`

### API-20 — Tải lên ảnh sản phẩm
- **Method & Path:** `POST /api/admin/uploads/product-image`
- **Quyền truy cập:** Chỉ `admin`
- **Input (`multipart/form-data`):** Trường `file` — MIME `image/jpeg | image/png | image/webp`, dung lượng `<= 5.242.880` bytes (5 MB).
- **Output (`201 Created`):** `{ data: { path: "products/<uuid>.<ext>", public_url: "https://..." } }`
- **Mã lỗi:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `422 VALIDATION_ERROR` (sai định dạng hoặc quá 5 MB), `500 INTERNAL_ERROR`
- **Bảng & cột đọc/ghi:** Đọc `profiles.role`; upload lên Supabase Storage bucket `product-images`.
- **US liên quan:** `US-10`, `US-11`

### API-21 — Lấy danh sách đơn hàng cho Admin
- **Method & Path:** `GET /api/admin/orders`
- **Quyền truy cập:** Chỉ `admin`
- **Input (Query params — Zod):** `status` (enum `order_status` hoặc `'all'`, mặc định `'all'`), `q` (1..100, tìm theo `order_number` hoặc `shipping_phone`, optional), `page` (mặc định `1`), `limit` (`1..50`, mặc định `20`)
- **Output (`200 OK`):** `{ data: Array<{ id, order_number, status, payment_method, shipping_name, shipping_phone, subtotal_vnd, shipping_fee_vnd, total_vnd, created_at, item_count }>, meta: { page, limit, total, total_pages } }`
- **Mã lỗi:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `422 VALIDATION_ERROR`, `500 INTERNAL_ERROR`
- **Bảng & cột đọc/ghi:** Đọc `orders` (`created_at DESC`) và đếm `order_items`.
- **US liên quan:** `US-12`

### API-22 — Lấy chi tiết đơn hàng cho Admin
- **Method & Path:** `GET /api/admin/orders/[id]`
- **Quyền truy cập:** Chỉ `admin`
- **Input (Route param):** `id` (uuid)
- **Output (`200 OK`):** `{ data: { id, order_number, user_id, customer_email, status, payment_method, shipping_name, shipping_phone, shipping_address, shipping_ward, shipping_district, customer_note, cancel_reason, subtotal_vnd, shipping_fee_vnd, total_vnd, confirmed_at, delivered_at, cancelled_at, created_at, updated_at, items: Array<...> } }`
- **Mã lỗi:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`, `500 INTERNAL_ERROR`
- **Bảng & cột đọc/ghi:** Đọc `orders`, `profiles` (`email`), và `order_items` theo `order_id = id`.
- **US liên quan:** `US-12`

### API-23 — Cập nhật trạng thái đơn hàng (Admin)
- **Method & Path:** `PATCH /api/admin/orders/[id]/status`
- **Quyền truy cập:** Chỉ `admin`
- **Input:** Route param `id` (uuid) + JSON Body (Zod):
  ```ts
  {
    status: 'confirmed' | 'roasting' | 'shipping' | 'delivered' | 'cancelled',
    cancel_reason?: string (bắt buộc 5..255 ký tự khi status === 'cancelled')
  }
  ```
- **Output (`200 OK`):** `{ data: { id, order_number, status, cancel_reason, confirmed_at, delivered_at, cancelled_at, updated_at } }`
- **Mã lỗi:** `400 INVALID_JSON`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 INVALID_STATUS_TRANSITION`, `422 VALIDATION_ERROR`, `500 INTERNAL_ERROR`
- **Bảng & cột đọc/ghi:** Gọi RPC `admin_update_order_status(p_order_id, p_new_status, p_cancel_reason)` — cập nhật `orders` và hoàn kho `products.stock_quantity` nếu hủy.
- **US liên quan:** `US-12`
