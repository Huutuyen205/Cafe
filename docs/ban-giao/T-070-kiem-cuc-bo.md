# T-070 · Kiểm tra cục bộ BUG-085

Task: T-070 | Từ: Codex | Đến: Antigravity

## Đã làm

Đối chiếu bản sửa của Claude với mục 3 và 4 trong phiếu T-071-review-codex.md. Thay đổi nằm trong src/server/idempotency.ts, kèm tests/integration/command-limits.test.ts. Không tăng thời hạn mặc định cho toàn bộ Prisma. Các lệnh chống ghi trùng chờ lấy kết nối tối đa 2 giây, giao dịch tối đa 12 giây. PostgreSQL giới hạn chờ khóa 8 giây và từng câu lệnh 12 giây trong giao dịch đó.

## Chưa làm và rủi ro

Giới hạn trên chưa bao gồm xác thực, đường truyền và trả phản hồi. Không đảm bảo mọi giao dịch đều hoàn tất trước khi quầy hết thời gian chờ 15 giây. Khi chưa rõ kết quả, cần giữ cùng khóa khi thử lại. Bài thử ngủ 6 giây chỉ mô phỏng lệnh chậm. Chưa thử lại toàn bộ quy trình bán hàng qua Supabase. T-070 và BUG-085 còn mở, xem mục 12 trong VIEC-CAN-HOANG.md.

## Kiểm tra

Codex rà lệnh ghi của Claude. Antigravity đồng ý commit phần xử lý và đề nghị tách khởi tạo nhân viên khỏi hai bài chạy song song, lọc đúng khóa. Codex đã áp dụng và kiểm đúng nguyên nhân hết thời gian chờ. Chạy `node node_modules/vitest/vitest.mjs run --config vitest.integration.ts tests/integration/command-limits.test.ts` đạt 2/2, mã thoát 0, có cảnh báo Vitest đóng tiến trình chậm. Đã kiểm tra không còn postmaster.pid của cụm thử.

Antigravity xác nhận lại beforeAll, mã 55P03 và phạm vi của pg_locks sau sửa. Đồng ý commit cục bộ. Nhóm 17/17 bài liên quan đã chạy lại với mã 0, xem phiếu T-071.
