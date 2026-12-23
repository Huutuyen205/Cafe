# Việc cần Hoàng

| # | Việc | Vì sao AI không làm | Ảnh hưởng |
|---|---|---|---|
| 1 | Bật chế độ tự cho phép cho Codex và Antigravity trong Orca, hoặc bấm Allow khi được hỏi | Quyền do Hoàng quyết | Không bật thì công việc dừng mỗi lần hỏi |
| 2 | Hoàng đã tạo Supabase | Chưa xác minh kết nối của bản Vercel hoặc môi trường thử | T-070 vẫn chờ kiểm |
| 3 | Hoàng đã triển khai https://cafe-black-two.vercel.app/login | AI không push, merge hoặc deploy | /login trả 200, /menu trả 404. Chưa xác định bản triển khai có chứa T-072 hay không |
| 4 | Cung cấp tên quán, địa chỉ, số tài khoản ngân hàng | Thông tin thật của quán | VietQR và hóa đơn đang dùng dữ liệu giả |
| 5 | In thử trên máy in nhiệt 80mm | Cần thiết bị thật | Chỉ kiểm được bản in trên trình duyệt |
| 6 | Trả lời OQ-3 đến OQ-6 trong `docs/yeu-cau/YEU-CAU-V1.md` | Quyết định nghiệp vụ | Đang dùng giả định |
| 7 | Biết về 4 cảnh báo mức cao của `npm audit` | Bản sửa npm đề xuất cần `--force` | Đã phân tích ở docs/phat-hanh/BAO-MAT.md: chỉ nằm ở công cụ dòng lệnh, chờ Prisma ra bản vá |
| 8 | Tự chạy luồng chính một lần sau UAT | Quy trình yêu cầu người thật | Chốt G4 |
| 9 | Giữ việc dùng dịch vụ trả phí, thay đổi tệp ngoài workspace, dùng DB bên ngoài và các thao tác Git reset cứng, clean hoặc ép buộc ngoài phạm vi phiên này | Hoàng đã loại trừ | Chỉ kiểm thử với PostgreSQL trong workspace, không thực hiện mục 2 trong phiên này |
| 10 | Nếu từng dùng seed cũ ngoài máy thử, thay thông tin đăng nhập và PIN liên quan | Lịch sử Git có giá trị mặc định cũ, chưa xác minh đã sử dụng ở đâu | Không truy cập hệ thống ngoài workspace hoặc sửa lịch sử Git |
| 11 | Chọn gói Supabase, Vercel, và máy chạy sao lưu hằng ngày | Dịch vụ trả phí và thiết bị của quán | Hoàng đã triển khai Vercel, chưa xác nhận lịch sao lưu, xem docs/phat-hanh/TRIEN-KHAI.md |
| 12 | T-070 và BUG-085 còn thiếu kiểm chứng Supabase | Giới hạn hiện tại chỉ cho phép database trong workspace | Chưa xác nhận giao dịch ở độ trễ thực tế của Supabase. Không triển khai |
