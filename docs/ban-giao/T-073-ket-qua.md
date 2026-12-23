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

Chưa chạy migration trên Supabase thật hay đưa lên Vercel. Cần migration trước phiên bản ứng dụng mới. Tệp ảnh công khai. Kho ảnh tách khỏi bản sao lưu PostgreSQL. Khi kết nối mất đúng lúc ghi, có thể còn tệp dư, cần đối chiếu trước khi dọn. Khi gỡ ảnh, URL cũ có thể còn trong bộ nhớ đệm. Ảnh không có sẵn cho thực đơn cũ.
