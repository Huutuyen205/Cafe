# 09 — Kế hoạch triển khai theo Milestone (Implementation Plan)

- **Phiên bản:** v1.0
- **Trạng thái:** Đã chốt
- **Vai trò phụ trách:** `[PM]`
- **Cập nhật lần cuối:** 2026-12-12

---

## Nguyên tắc chia lát dọc (Vertical Slice)
Mỗi milestone hoàn chỉnh trọn vẹn từ cơ sở dữ liệu → API/Validate → Giao diện (đủ 5 trạng thái, responsive) → Unit Test → Kiểm thử E2E/QA độc lập trước khi chuyển sang milestone tiếp theo.

---

## Danh sách Milestone

| Milestone | Tên & Phạm vi | US / SCR / API / Bảng | Phụ thuộc | Tiêu chí xong (Exit Criteria) | Trạng thái |
|---|---|---|---|---|---|
| **M1** | **Khung dự án + Layout + Đăng nhập & Hồ sơ**<br>- Khởi tạo Next.js 16, Tailwind v4, shadcn/ui, Supabase project & migration đầu tiên + seed.<br>- `src/proxy.ts`, layout cửa hàng (`ShopHeader`, `ShopFooter`), `SCR-06` (`/dang-nhap`, `/dang-ky`), `SCR-09` (`/tai-khoan`), script `make-admin`. | **US:** US-05, US-08<br>**SCR:** SCR-06, SCR-09<br>**API:** API-05, API-06, API-07, API-08, API-09<br>**Bảng:** `profiles`, toàn bộ schema nền | Bước 1 Hạ tầng | - Migration & RLS khớp 100% `05-DATABASE.md`, đã seed 4 danh mục & 10 sản phẩm.<br>- `npm run check` xanh.<br>- Pass TC-11, TC-12, TC-13, TC-14, TC-15, TC-31, TC-34, TC-35, TC-37.<br>- Commit `chore: project setup` và `feat(US-05,US-08): add auth layout and profile`. | Chưa bắt đầu |
| **M2** | **Trang chủ, Giới thiệu, Danh sách & Chi tiết sản phẩm**<br>- Trang chủ (`SCR-01`), Giới thiệu (`SCR-02`), Danh sách & bộ lọc (`SCR-03`), Chi tiết sản phẩm (`SCR-04`), SEO (`sitemap.ts`, `robots.ts`, Open Graph). | **US:** US-01, US-02, US-03<br>**SCR:** SCR-01, SCR-02, SCR-03, SCR-04<br>**API:** API-01, API-02, API-03<br>**Bảng:** `categories`, `products` | M1 | - Đủ 5 trạng thái trên `SCR-01..04`, responsive `360/390/768/1280/1440px`.<br>- `npm run check` xanh.<br>- Pass TC-01..TC-08, TC-36, TC-37, TC-38.<br>- Commit `feat(US-01,US-02,US-03): add storefront catalog and product pages`. | Chưa bắt đầu |
| **M3** | **Giỏ hàng & Đặt hàng COD / Chuyển khoản**<br>- Giỏ hàng `localStorage` + đối chiếu tồn kho (`SCR-05`), Đặt hàng (`SCR-07`), Xác nhận đơn thành công (`SCR-08`), logic tính freeship 300.000 ₫ & RPC `place_order`. | **US:** US-04, US-06<br>**SCR:** SCR-05, SCR-07, SCR-08<br>**API:** API-04, API-10, API-12<br>**Bảng:** `products`, `orders`, `order_items`, `profiles` | M1, M2 | - Tính tiền & trừ kho nguyên tử ở máy chủ, giữ giỏ hàng khi chuyển qua đăng nhập.<br>- Unit test logic giỏ hàng, phí ship, Zod.<br>- Pass TC-09, TC-10, TC-16, TC-17, TC-18, TC-40.<br>- Commit `feat(US-04,US-06): add cart and COD checkout flow`. | Chưa bắt đầu |
| **M4** | **Lịch sử & Hủy đơn hàng của Khách hàng**<br>- Trang danh sách đơn hàng & chi tiết đơn hàng của tôi (`SCR-10`), luồng hủy đơn `pending` qua RPC `cancel_order` hoàn kho. | **US:** US-07<br>**SCR:** SCR-10<br>**API:** API-11, API-12, API-13<br>**Bảng:** `orders`, `order_items`, `products` | M3 | - Chỉ chủ đơn xem & hủy được đơn `pending`; hoàn kho chính xác.<br>- Pass TC-19, TC-20, TC-21, TC-33, TC-34.<br>- Commit `feat(US-07): add customer order history and cancel flow`. | Chưa bắt đầu |
| **M5** | **Trang Quản trị Admin (Tổng quan, Sản phẩm, Đơn hàng)**<br>- Layout `/admin` (`AdminSidebar`), Tổng quan (`SCR-11`), Quản lý sản phẩm + upload ảnh (`SCR-12`, `SCR-13`), Quản lý & cập nhật trạng thái đơn hàng (`SCR-14`). | **US:** US-09, US-10, US-11, US-12<br>**SCR:** SCR-11, SCR-12, SCR-13, SCR-14<br>**API:** API-14..API-23<br>**Bảng:** `profiles`, `categories`, `products`, `orders`, `order_items`, bucket `product-images` | M1, M4 | - Đầy đủ CRUD + xóa mềm sản phẩm, upload ảnh ≤ 5MB, máy trạng thái đơn hàng `BR-06`.<br>- Chặn `403` mọi truy cập không phải `admin`.<br>- Pass TC-22..TC-30, TC-32, TC-36, TC-37, và toàn bộ hồi quy + Lighthouse (`TC-39`).<br>- Commit `feat(US-09..US-12): add admin dashboard products and orders`. | Chưa bắt đầu |
