# Phiếu bàn giao T-011 · API thực đơn

**Task** T-011 · **Từ** Codex · **Đến** Antigravity · 22/12/2026

## Đã làm

API-10 đến API-13 cho danh mục, món, kích cỡ, topping và báo còn hoặc hết hàng. Giao dịch ghi kiểm tra lại phiên, giữ dữ liệu cũ nếu có lỗi và phát `catalog.changed` trong tiến trình sau khi lưu. Đã cập nhật bảng truy vết và ghi giả định DEC-015 đến DEC-017.

## File đã sửa

- `src/app/api/v1/catalog/**`, `src/modules/catalog/{schemas,service}.ts`, `src/server/events.ts`.
- `tests/integration/catalog.test.ts`, `docs/yeu-cau/YEU-CAU-V1.md`, `DECISIONS.md`, `TASKS.md`, `TIEN-DO.md` và phiếu này.

## Lệnh đã chạy và kết quả

`npm run check` trả mã 0. Lint và typecheck thành công. 8/8 kiểm thử đơn vị và 21/21 kiểm thử tích hợp qua trên PostgreSQL cục bộ, gồm 4 ca thực đơn. Next build tạo 18/18 trang tĩnh và liệt kê 9 đường dẫn thực đơn. Vitest báo đóng tiến trình catalog.test.ts chậm sau khi kết thúc kiểm thử. Không thấy postmaster.pid trong các cụm thử sau lượt chạy.

## Chưa làm và rủi ro

TC-006, TC-008 đến TC-010 và TC-033 mới kiểm phần API thực đơn. T-012 kiểm màn hình SCR-06 ở 390px và 1280px. T-020 kiểm từ chối đơn khi hết hàng và ảnh chụp hóa đơn. T-030 nối API-43 và đo độ trễ đồng bộ. Chưa xác minh đồng bộ giữa các tiến trình. Claude đã duyệt phân quyền và giá.

## Cần người nhận chú ý

Dùng kiểu CatalogDto trong schemas.ts. Quản trị tải GET /api/v1/catalog?includeArchived=1. POST trả 201, PATCH trả 200. Khi gửi sizes hãy giữ id cũ, kể cả lúc mở lại kích cỡ đã ngừng. Nút đổi trạng thái chỉ gửi available kiểu boolean, món ngừng bán trả 409 ITEM_ARCHIVED.

## Kết quả kiểm tra chéo ngày 22/12/2026

Antigravity đồng ý commit cục bộ. Chạy độc lập `npm run lint` không lỗi, `npm run test:unit` qua 8/8 và `npm run test:integration` qua 21/21 với 3 migration. Vitest vẫn cảnh báo đóng tiến trình chậm, mã thoát 0. Khi mở lại kích cỡ ở T-012 phải gửi rõ `status: ACTIVE` cùng id cũ. Nếu bỏ trường này, API giữ nguyên trạng thái. Các điểm còn lại gồm thông báo lỗi theo trường, giới hạn độ dài dữ liệu, kiểm tra ký tự rỗng trong đường dẫn và bổ sung ca JSON hỏng.

## Sửa BUG-015 sau review của Claude

Codex cập nhật src/modules/catalog/schemas.ts, service.ts, tests/integration/catalog.test.ts và hợp đồng API theo DEC-021. Trước sửa, npm run test:integration -- catalog -t BUG-015 nhận 200 thay vì 409. Sau sửa, npm run lint, npm run typecheck và npm test trả mã 0, qua 8/8 đơn vị và 23/23 tích hợp. Đã giữ nguyên các tiêu chí kiểm thử cũ, bổ sung mã phiên bản vào đầu vào theo hợp đồng mới. Antigravity đã gửi priceVersion khi sửa giá hoặc kích cỡ. Claude xác nhận đóng BUG-015 sau review lại.
