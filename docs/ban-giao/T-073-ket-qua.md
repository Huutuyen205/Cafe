# T-073 · Ảnh sản phẩm

Task: T-073 | Từ: Codex | Đến: Antigravity và Hoàng

## Đã làm

- Chủ quán và quản lý có thể thêm, thay hoặc gỡ ảnh của món đã lưu. Máy chủ kiểm tra đúng loại tệp, kích thước, nén WebP và bỏ siêu dữ liệu. Khóa lưu trữ chỉ ở máy chủ.
- Sau khi tải ảnh lên, máy chủ kiểm tra lại quyền trong giao dịch và chỉ cập nhật nếu ảnh chưa đổi. Chỉ dọn ảnh cũ sau khi ghi thành công. Không thay đổi giá, cỡ hoặc đơn cũ.
- Claude đã review độc lập và đồng ý commit cục bộ. Hướng dẫn thiết lập và sao lưu ở docs/phat-hanh/TRIEN-KHAI.md.

## Tệp thay đổi

prisma/schema.prisma và migration 20261223000000_product_images, src/modules/catalog/{image-storage,service,schemas,public-menu}.ts, src/app/api/v1/catalog/items/[id]/image/route.ts, tests/integration/product-image.test.ts, .env.example, hợp đồng API, yêu cầu E05, hướng dẫn triển khai và sổ điều phối.

## Kiểm tra

- `node node_modules/prisma/build/index.js generate` thành công. `node node_modules/typescript/bin/tsc --noEmit --pretty false` mã 0.
- `node node_modules/vitest/vitest.mjs run` đạt 138/138. `node node_modules/vitest/vitest.mjs run --config vitest.integration.ts --maxWorkers=2` đạt 120/120, 24 tệp. Có cảnh báo đóng tiến trình product-image.test.ts chậm, mã thoát 0.
- HTTP cục bộ qua Node fetch trên cổng 3217 và dịch vụ mô phỏng Storage cổng 3218. Đăng nhập, tải PNG, thay ảnh, gỡ ảnh đều 200. Cả hai ảnh WebP 960 × 480, tệp cũ không còn truy cập được ở máy thử và priceVersion giữ nguyên.

## Chưa làm và lưu ý

Chưa chạy migration trên Supabase thật hay đưa lên Vercel. Tệp ảnh công khai. Kho ảnh tách khỏi bản sao lưu PostgreSQL. Khi kết nối mất đúng lúc ghi, có thể còn tệp dư, cần đối chiếu trước khi dọn. Khi gỡ ảnh, URL cũ có thể còn trong bộ nhớ đệm. Ảnh không có sẵn cho thực đơn cũ.

## Bổ sung tương thích trước migration (`fix(T-073)`)

- **Nội dung (Codex viết, Claude review tĩnh không có lỗi chặn):**
  - Thêm `hasImageColumn` trong `src/modules/catalog/service.ts` để thực đơn và tạo/sửa món không truy vấn cột `menu_items.image_key` khi chưa cấu hình `SUPABASE_URL` hoặc database chưa chạy migration `20261223000000_product_images`.
  - Cập nhật `src/modules/orders/pricing.ts` chọn tường minh các cột cần thiết (không kéo `image_key`) để tạo đơn và tính giá trên POS vẫn chạy bình thường trước migration.
  - Cập nhật `src/app/api/v1/catalog/items/[id]/image/route.ts` kiểm tra `requireStorage()` và `hasImageColumn` trước khi đọc cột `imageKey`, trả `503 IMAGE_STORAGE_UNAVAILABLE` nếu database chưa có cột.
  - Bổ sung ca test trong `tests/integration/product-image.test.ts` xác nhận thực đơn, tạo/sửa món, tính giá POS vẫn hoạt động và tải ảnh trả `503` khi cột `image_key` chưa tồn tại.
- **Góp ý không chặn từ review của Claude (ghi nhận để theo dõi sau):**
  - Test chưa phủ ca `DELETE` ảnh và ca `SUPABASE_URL` trống khi thiếu cột.
  - `hasImageColumn` trong `catalog()` chạy ngoài `statement_timeout` 3 giây của thực đơn khách, nên khi database treo kết nối có thể bị giữ lâu hơn.
- **Kiểm tra xác nhận (Antigravity / Gemini chạy trên máy cục bộ với PostgreSQL thử nghiệm):**
  - `npm run lint`: mã thoát `0` (`0` cảnh báo, `0` lỗi trên `213` tệp).
  - `npm run typecheck`: mã thoát `0` (`prisma generate`, `next typegen`, `tsc --noEmit`).
  - `npm run test:unit`: mã thoát `0` (`13/13` tệp, `140/140` bài đạt).
  - `npm run test:integration -- --maxWorkers=2`: mã thoát `0` (`24/24` tệp, `121/121` bài đạt, trong đó `tests/integration/product-image.test.ts` đạt `4/4`). *(Ghi chú: lần chạy đầu gặp 1 lỗi ngẫu nhiên có sẵn ở `tests/integration/auth.test.ts` do thứ tự thắng cuộc đua trong `TC-005 BUG-002` làm `ids.OWNER` thành `MANAGER` trước ca `BUG-017`; không liên quan đến `T-073` và không sửa file test, chạy lại toàn bộ bộ tích hợp đạt `121/121`, mã thoát `0`.)*
  - `npm run build`: mã thoát `0` (`41/41` trang tĩnh).
