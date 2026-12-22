# Phiếu bàn giao T-013 · API khu vực và bàn

**Task** T-013 · **Từ** Codex · **Đến** Claude review và Antigravity thử giao diện tại T-014 · 22/12/2026

## Đã làm

- API-14 trả sơ đồ theo thứ tự, trạng thái bàn dựa trên đơn trả sau đang mở. O, M và C xem được sơ đồ đang dùng. Chỉ O và M được xem cả mục đã tắt với includeInactive=1.
- API-15 và API-16 chỉ cho O, M tạo và sửa. Giữ cấu hình bàn khi tắt khu. Chặn tắt khu, tắt bàn hay chuyển bàn đang có khách sang khu khác. Phát floor.changed trong tiến trình sau khi lưu thành công.
- Kiểm tra lại phiên khi ghi. Khóa khu trước bàn và đọc lại trạng thái sau khi chờ. Hàm lockAvailableTable dùng trong giao dịch tạo đơn trả sau ở T-020.

## File đã sửa

- `src/app/api/v1/{floor,areas,tables}/`, `src/modules/floor/{schemas,service}.ts`, `src/server/events.ts`, `tests/integration/floor.test.ts`.
- TASKS.md, TIEN-DO.md, DECISIONS.md, docs/thiet-ke/HOP-DONG-API.md, docs/yeu-cau/YEU-CAU-V1.md và phiếu này.

## Lệnh đã chạy và kết quả

- `npm run test:integration -- floor` qua 3/3 ca ban đầu.
- Sau khi bổ sung kiểm tra chờ khóa thật ở PostgreSQL và đơn trả trước, `npm run check` trả mã 0. Lint và typecheck thành công, 8/8 kiểm thử đơn vị, 28/28 tích hợp gồm 5 ca sơ đồ, build 22/22 trang. Chạy trên DB thử mới trong .local-db.

## Chưa làm và rủi ro

TC-012 thử nhận khách qua hàm khóa và đơn mẫu trong giao dịch thật. Cần thử lại qua API-21 tại T-020. TC-011 chưa kiểm tra trình duyệt ở 390px và 1280px. Phát sự kiện tới trình duyệt thuộc T-030. Không thay schema.

## Cần người nhận chú ý

Dùng FloorDto trong schemas.ts. Khi sửa chỉ gửi trường thay đổi. POST trả 201, PATCH trả 200. Trùng tên trả 409 NAME_TAKEN. Khi gặp TABLE_OCCUPIED hoặc TABLE_CHANGED hãy báo lỗi và tải lại sơ đồ. Tiến độ pha và tắt khu theo DEC-022, DEC-023.

## Review chéo ngày 22/12/2026

Claude đã đọc mã và đồng ý commit cục bộ. Kết quả kiểm thử trên do Codex chạy. T-014 xử lý cả TABLE_CHANGED khi bàn vừa đổi khu.

Ở T-020, kiểm tra lại phiên với khóa 1001 trước khi khóa khu và bàn để tránh chờ chéo. Đổi P2025 thành 404 khi bàn không tồn tại. Bổ sung kiểm thử nhận khách đồng thời với tắt khu qua API-15 hoặc chuyển khu qua API-16 và tình huống TABLE_CHANGED.
