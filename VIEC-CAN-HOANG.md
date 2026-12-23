# Việc cần Hoàng

| # | Việc | Vì sao AI không làm | Ảnh hưởng |
|---|---|---|---|
| 1 | Bật chế độ tự cho phép cho Codex và Antigravity trong Orca, hoặc bấm Allow khi được hỏi | Quyền do Hoàng quyết | Không bật thì công việc dừng mỗi lần hỏi |
| 2 | Đã kiểm Supabase theo đồng ý của Hoàng | Có sẵn cấu trúc và dữ liệu | Không tạo lại hay nạp mẫu |
| 3 | Hoàng đã cho phép đẩy main đến 9294262 | Vercel đã cập nhật | /menu và API-60 đều trả 200 |
| 4 | Cung cấp tên quán, địa chỉ, số tài khoản ngân hàng | Thông tin thật của quán | VietQR và hóa đơn đang dùng dữ liệu giả |
| 5 | In thử trên máy in nhiệt 80mm | Cần thiết bị thật | Chỉ kiểm được bản in trên trình duyệt |
| 6 | Trả lời OQ-3 đến OQ-6 trong `docs/yeu-cau/YEU-CAU-V1.md` | Quyết định nghiệp vụ | Đang dùng giả định |
| 7 | Biết về 4 cảnh báo mức cao của `npm audit` | Bản sửa npm đề xuất cần `--force` | Đã phân tích ở docs/phat-hanh/BAO-MAT.md: chỉ nằm ở công cụ dòng lệnh, chờ Prisma ra bản vá |
| 8 | Tự chạy luồng chính một lần sau UAT | Quy trình yêu cầu người thật | Chốt G4 |
| 9 | Giữ giới hạn về phí, tệp ngoài workspace, Git reset cứng, clean và ép buộc | Hoàng cho phép riêng việc kiểm tra và khởi tạo Supabase đã cấu hình | Không ghi thêm dữ liệu vào dự án đã có sẵn đơn hàng |
| 10 | Nếu từng dùng seed cũ ngoài máy thử, thay thông tin đăng nhập và PIN liên quan | Lịch sử Git có giá trị mặc định cũ, chưa xác minh đã sử dụng ở đâu | Không truy cập hệ thống ngoài workspace hoặc sửa lịch sử Git |
| 11 | Chọn gói Supabase, Vercel, và máy chạy sao lưu hằng ngày | Dịch vụ trả phí và thiết bị của quán | Hoàng đã triển khai Vercel, chưa xác nhận lịch sao lưu, xem docs/phat-hanh/TRIEN-KHAI.md |
| 12 | T-070 và BUG-085 cần môi trường thử tách biệt | Supabase đã có dữ liệu bán hàng | Chỉ kiểm đọc, chưa tạo đơn thử hoặc ghi khoản thu |
| 13 | Bật ảnh món khi phát hành T-073 và T-074 | Cần cấu hình Supabase Storage và quyền triển khai | Áp dụng migration trước khi cập nhật web, tạo bucket công khai menu-images và đặt SUPABASE_URL, SUPABASE_SECRET_KEY ở máy chủ theo TRIEN-KHAI.md |
