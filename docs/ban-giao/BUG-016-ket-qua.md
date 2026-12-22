# Phiếu bàn giao BUG-016 · Bảo vệ đơn đã thu

**Task** BUG-016 · **Từ** Codex · **Đến** Claude review · 22/12/2026

## Đã làm

Bổ sung dấu giao dịch nội bộ do PostgreSQL ghi khi chốt đơn. Khóa đơn trước khi kiểm trạng thái để không chèn muộn vào đơn vừa thanh toán. Bảo vệ cả đơn đích khi chuyển món, topping và khoản thu. Không sửa các migration đã áp dụng.

## File đã sửa

- prisma/schema.prisma, prisma/migrations/20261222020000_paid_order_guard/migration.sql.
- tests/integration/paid-order.test.ts và tests/integration/ledger.test.ts. Ca TC-046 giữ các yêu cầu kiểm tra cũ, đưa thao tác chốt đơn và tạo khoản thu vào cùng giao dịch theo quy tắc mới.
- docs/thiet-ke/THIET-KE-DU-LIEU.md, phiếu này, TASKS.md, BUGS.md, TIEN-DO.md, HAN-MUC.md.

## Lệnh đã chạy và kết quả

Trước sửa, `npm run test:integration -- paid-order` lỗi cả 5 ca vì DB cho phép ghi. Sau sửa `npm run test:integration -- ledger paid-order` qua 8/8. Bổ sung hai ca về thanh toán nhiều phương thức, sai ca và tranh chấp lúc chốt. `npm run check` mã 0, lint và typecheck thành công, 8/8 đơn vị, 35/35 tích hợp và build 24/24 trang. Có cảnh báo Vitest đóng tiến trình chậm ở cả hai lượt sau sửa. Không thấy postmaster.pid ở các cụm test sau lượt cuối.

## Chưa làm và rủi ro

Thử với 4 migration trên cụm PostgreSQL mới trong .local-db. Chưa thử phục hồi dữ liệu cũ. Không cộng tổng các khoản thu bằng trigger theo hợp đồng API mục 6.4.

## Cần người nhận chú ý

T-020 kiểm tổng tiền trong service. Đặt trạng thái PAID trước khi thêm các khoản thu trong cùng giao dịch. PAY_FIRST cho chèn các dòng và topping ban đầu trong giao dịch tạo đơn. PAY_LATER ghi đủ món trước khi thu. Không trả settlement_tx qua API.

## Kết quả review chéo

Claude đã rà mã và đồng ý đóng BUG-016, không chạy lại kiểm thử. Khi tách vai database cần bảo đảm truy vấn khóa nhìn thấy đơn và từ chối thao tác nếu thiếu đơn. Khi thử khôi phục TC-049, kiểm tra trường hợp nhập riêng dữ liệu vì trigger có thể từ chối khoản thu cũ.

## Ca kiểm thử bổ sung cho T-020

| Mã | FR | Actor | Điều kiện trước | Các bước | Dữ liệu | Mong đợi | Thực tế | Kết quả |
|---|---|---|---|---|---|---|---|---|
| TC-046a | INV-6 | C, DB | Đơn mở | Chèn món trước, giữ giao dịch rồi cho API thu tiền chạy và chờ | Một dòng mới | Khóa đơn FOR UPDATE trước khi đọc lại dòng, tổng tiền gồm dòng mới hoặc từ chối bản cũ, không thu thiếu | — | Chưa chạy |
| TC-046b | INV-6 | C, DB | Đơn mở | Đồng thời chốt đơn và thử chuyển hoặc xóa dòng trong giao dịch thử | Hai kết nối | Không thể đổi nội dung sau chốt, không thu sai tiền | — | Chưa chạy |
| TC-046c | INV-6 | DB | Cụm thử trước migration BUG-016 | Tạo đơn đã thu bằng dữ liệu giả, áp migration rồi thử thêm dòng và khoản thu | PAID có settlement_tx NULL | Từ chối cả hai, không làm thay đổi đơn cũ | — | Chưa chạy |
