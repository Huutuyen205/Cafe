# T-070 · Kiểm tra cục bộ BUG-085

Task: T-070 | Từ: Codex | Đến: Antigravity

## Đã làm

Đối chiếu bản sửa của Claude với mục 3 và 4 trong phiếu T-071-review-codex.md. Thay đổi nằm trong src/server/idempotency.ts, kèm tests/integration/command-limits.test.ts. Không tăng thời hạn mặc định cho toàn bộ Prisma. Các lệnh chống ghi trùng chờ lấy kết nối tối đa 2 giây, giao dịch tối đa 12 giây. PostgreSQL giới hạn chờ khóa 8 giây và từng câu lệnh 12 giây trong giao dịch đó.

## Chưa làm và rủi ro

Giới hạn trên chưa bao gồm xác thực, đường truyền và trả phản hồi. Không đảm bảo mọi giao dịch đều hoàn tất trước khi quầy hết thời gian chờ 15 giây. Khi chưa rõ kết quả, cần giữ cùng khóa khi thử lại. Bài thử ngủ 6 giây chỉ mô phỏng lệnh chậm. Chưa thử lại toàn bộ quy trình bán hàng qua Supabase. T-070 và BUG-085 còn mở, xem mục 12 trong VIEC-CAN-HOANG.md.

## Kiểm tra

Codex rà lệnh ghi của Claude. Antigravity đồng ý commit phần xử lý và đề nghị tách khởi tạo nhân viên khỏi hai bài chạy song song, lọc đúng khóa. Codex đã áp dụng và kiểm đúng nguyên nhân hết thời gian chờ. Chạy `node node_modules/vitest/vitest.mjs run --config vitest.integration.ts tests/integration/command-limits.test.ts` đạt 2/2, mã thoát 0, có cảnh báo Vitest đóng tiến trình chậm. Đã kiểm tra không còn postmaster.pid của cụm thử.

Antigravity xác nhận lại beforeAll, mã 55P03 và phạm vi của pg_locks sau sửa. Đồng ý commit cục bộ. Nhóm 17/17 bài liên quan đã chạy lại với mã 0, xem phiếu T-071.

## Kịch bản Claude đề xuất ngày 23/12/2026 · chưa chạy

Các ngưỡng dưới đây là đề xuất kiểm tra, chưa được duyệt thành yêu cầu. Chỉ được thử trên PostgreSQL cục bộ trong workspace. Độ trễ giả lập 205 ms mỗi lượt truy vấn giúp so với sự cố ban đầu. Chưa có phép đo mới ở Ireland hay Singapore.

1. Đo từ lúc gửi ở quầy đến khi nhận phản hồi qua HTTP. Ghi riêng số truy vấn và thời gian giao dịch. Thử 20 đơn mang đi có ba món kèm topping trả tiền mặt và 20 đơn tại bàn có giảm giá cần PIN. Đề xuất cả 40 lượt nhận 201, mỗi giao dịch dưới 12 giây và quầy chờ dưới 15 giây. Thử thêm một lượt chặn khóa ca 5 giây, kiểm tra giao dịch hoàn tất hoặc hoàn tác toàn bộ.
2. Giả lập mất phản hồi sau khi đã ghi đơn. Tải lại trang và gửi lại cùng khóa. Kiểm tra mã đơn cũ, phản hồi 201 và không phát sinh giao dịch mới.
3. Thử gửi lại cùng khóa khi lệnh đầu còn chạy. Nếu kết quả chưa rõ, kiểm tra quầy giữ khóa. Ở lượt riêng, làm lệnh đầu quá 12 giây, xác nhận đã hoàn tác trước khi thử lại và chỉ có một đơn sau khi thành công.
4. Đối chiếu trước và sau theo khóa, mã đơn, món, topping và mã giữ chỗ. Với đơn thu ngay, kiểm tra tổng khoản thu bằng tổng đơn, nhật ký tạo và thu mỗi loại một lần, tiền mặt ca tăng đúng một lần. Sau hoàn tác không có dữ liệu ghi dở, mã giữ chỗ có sẵn chưa gắn đơn.
5. Dừng nếu có đơn hoặc khoản thu trùng, lệch tiền, ghi dở, đổi khóa khi kết quả chưa rõ, khóa còn giữ quá 15 giây hoặc không xác minh được database thử. Ghi phiên bản mã, độ trễ, lệnh và kết quả, không ghi PIN hoặc chuỗi kết nối.

Claude chỉ đọc mã và tài liệu. Kiểm tra cục bộ không đủ đóng BUG-085 trên Supabase.
