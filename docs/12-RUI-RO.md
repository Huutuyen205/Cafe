# Giả định, câu hỏi mở và rủi ro
> Vị trí viết: PM · Cập nhật: 2026-12-12 · Phụ thuộc: YEU-CAU-GOC, 01

## 1. Giả định
| ID | Giả định | Căn cứ | Nếu sai thì ảnh hưởng |
|---|---|---|---|
| GD-01 | Quán sử dụng 1 điểm bán duy nhất với tối đa 20 bàn mặc định và có thể tạo thêm bàn trong màn hình quản lý bàn | Mô tả bối cảnh trong YEU-CAU-GOC | Nếu số bàn vượt 50, giao diện lưới cần thêm phân nhóm theo khu vực |
| GD-02 | Quán mở cửa trong ngày từ 06:30 đến 22:30, không bán xuyên đêm qua mốc 00:00; ngày kinh doanh tính từ 00:00 đến 23:59 giờ Việt Nam | Khung giờ cao điểm 07:00–09:00 và 17:00–20:00 trong YEU-CAU-GOC | Nếu quán mở qua 00:00, cần tham số cấu hình giờ đóng ngày kinh doanh ở bản sau |
| GD-03 | Stack công nghệ kế thừa định hướng TypeScript + Next.js + PostgreSQL từ tài liệu tham khảo cũ (`docs-cu/07-ARCHITECTURE.md`) để phổ biến và dễ bảo trì | YEU-CAU-GOC giao Tech Lead chọn stack phổ biến, dễ tìm người sửa | Đổi stack làm phải cập nhật lại `06-KIEN-TRUC.md` và `13-DEPLOYMENT.md` |
| GD-04 | Tông màu giao diện kế thừa bảng màu nâu espresso và kem ấm từ tài liệu tham khảo thiết kế cũ (`docs-cu/04-UI-SPEC.md`) để giữ phong cách đồng bộ cho quán | YEU-CAU-GOC cũ nêu tông nâu và kem ấm áp, tối giản | Thay đổi màu sắc chỉ cần cập nhật token CSS trong `04-UI-UX.md` |
| GD-05 | Bảng kích cỡ món dùng tối đa 3 cỡ chuẩn cho mỗi món (ví dụ M, L hoặc mặc định 1 cỡ); topping chọn nhiều tùy chọn độc lập theo từng dòng món | Thực tế vận hành quán cafe tại TP.HCM | Nếu cần nhiều nhóm tùy chọn phức tạp (mức đường/đá tách thành trường cấu trúc riêng), hiện tại nhập vào ghi chú món hoặc bổ sung sau |
| GD-06 | Máy tính bảng ở quầy thu ngân và quầy pha chế kết nối Wi-Fi nội bộ ổn định; máy in nhiệt 80mm kết nối trực tiếp máy thu ngân qua USB hoặc mạng LAN và hỗ trợ hộp thoại in trình duyệt | Thiết bị nêu trong YEU-CAU-GOC | Nếu máy in nhiệt chỉ nhận lệnh ESC/POS thô không qua trình duyệt, cần thêm cầu nối in cục bộ ở giai đoạn sau |

## 2. Câu hỏi cho sếp
| ID | Câu hỏi | Phương án mặc định đang áp dụng | Ảnh hưởng nếu sếp chọn khác | Trạng thái |
|---|---|---|---|---|
| Q-01 | Giá bán các món trong menu đã bao gồm thuế VAT chưa hay cần cộng thêm dòng VAT khi thanh toán? | Giá menu đã bao gồm thuế (VAT cộng thêm = 0 đ), hóa đơn chỉ hiển thị Tạm tính, Giảm giá và Tổng thanh toán | Nếu cộng thêm 8% hoặc 10% VAT, phải sửa công thức BR-01, thêm cột thuế trong `05-DATABASE.md` và mẫu in `SCR-04` | Chờ sếp |
| Q-02 | Khi giảm giá theo phần trăm (ví dụ 10% trên 45.000 đ = 4.500 đ hoặc 15% trên 35.000 đ = 5.250 đ), làm tròn tiền thế nào? | Làm tròn số tiền giảm giá đến hàng nghìn đồng (`1.000 đ`) theo quy tắc nửa lên (`5.250 đ` thành `5.000 đ`, `5.500 đ` thành `6.000 đ`) để dễ thối tiền mặt | Nếu giữ lẻ đến 100 đ hoặc làm tròn xuống, cần sửa BR-01 và unit test công thức tính tiền | Chờ sếp |
| Q-03 | Khi Thu ngân áp dụng giảm giá hoặc hủy đơn đã gửi pha chế trên máy thu ngân, Quản lý duyệt bằng cách nào để không phải đổi phiên đăng nhập? | Quản lý hoặc Chủ quán nhập mã PIN 6 số cá nhân trực tiếp trên hộp thoại duyệt tại màn hình của Thu ngân, hệ thống lưu lại ID người duyệt | Nếu muốn Quản lý duyệt từ xa trên thiết bị riêng, cần thêm màn hình hàng đợi chờ duyệt và thông báo realtime ở bản sau | Chờ sếp |
| Q-04 | Tài khoản ngân hàng nhận chuyển khoản QR của quán được cấu hình qua biến môi trường hay màn hình cài đặt? | Cấu hình mã ngân hàng (BIN), số tài khoản và tên chủ tài khoản qua biến môi trường (`ENV-06`, `ENV-07`, `ENV-08`) để sinh mã VietQR động đúng số tiền đơn | Nếu muốn đổi tài khoản ngay trên giao diện admin, cần bổ sung bảng cấu hình cửa hàng ở bản sau | Chờ sếp |
| Q-05 | Có cho phép chốt ca làm việc khi vẫn còn bàn đang có đơn chưa thanh toán không? | Không cho phép chốt ca khi vẫn còn đơn trạng thái `open` trong ca; phải thanh toán hoặc hủy có lý do toàn bộ đơn mở trước khi chốt | Nếu cho phép bàn giao bàn mở sang ca kế tiếp, phải thêm nghiệp vụ chuyển ca đơn hàng ở `03-NGHIEP-VU.md` | Chờ sếp |
| Q-06 | Máy in nhiệt 80mm tại quầy thu ngân sẽ in qua trình duyệt web hay qua phần mềm driver ESC/POS riêng? | In qua hộp thoại in chuẩn của trình duyệt với định dạng trang CSS `@media print` khổ rộng 80mm (`SCR-04`) | Nếu dùng máy in mạng không có driver trình duyệt, cần thêm dịch vụ print-proxy chạy trên máy tính quầy | Chờ sếp |

## 3. Rủi ro
| ID | Rủi ro | Khả năng | Tác động | Cách giảm | Theo dõi |
|---|---|---|---|---|---|
| R-01 | Mạng Wi-Fi quán chập chờn giờ cao điểm 07:00–09:00 và 17:00–20:00 làm mất đơn đang chọn hoặc gửi trùng đơn | Trung bình | Cao | Lưu nháp giỏ chọn vào `localStorage`, bắt buộc header `Idempotency-Key` cho mọi thao tác tạo đơn và thanh toán (BR-10), tự đồng bộ lại SSE mỗi 5 giây | Kiểm thử bằng TC-043 và NFR-05 |
| R-02 | Gian lận nội bộ: thu ngân tự giảm giá hoặc hủy món sau khi đã thu tiền mặt của khách | Trung bình | Cao | Giảm giá bắt buộc duyệt bằng PIN Quản lý/Chủ quán (BR-05); hủy món đã gửi pha chế hoặc hủy toàn đơn bắt buộc ghi lý do, lưu `audit_logs` và hiển thị báo cáo đơn đã hủy (US-08, US-16) | Kiểm tra nhật ký `audit_logs` và đối soát cuối ca |
| R-03 | Hai nhân viên cùng mở một bàn và sửa hoặc thanh toán đồng thời dẫn đến sai lệch số lượng món hoặc thu tiền 2 lần | Trung bình | Cao | Dùng khóa dòng `SELECT ... FOR UPDATE` trong transaction kết hợp cột `version` (optimistic locking) cho `orders` (BR-10), trả lỗi `ERR-409` rõ ràng | Kiểm thử bằng TC-039 |
| R-04 | Đổi giá menu giữa ngày làm thay đổi tổng tiền các hóa đơn đã thanh toán hoặc báo cáo ngày cũ bị sai | Thấp | Cao | Bảng `order_items` và `order_item_toppings` lưu bản sao tên và đơn giá tại thời điểm tạo đơn (snapshot, BR-08), tách biệt hoàn toàn bảng giá menu hiện hành | Kiểm thử bằng TC-026 |
| R-05 | Trình duyệt tự chèn tiêu đề/chân trang hoặc cắt lề khi in hóa đơn nhiệt 80mm | Trung bình | Trung bình | Cấu hình `@page { size: 80mm auto; margin: 2mm; }` trong `SCR-04` và ghi chú cấu hình trình duyệt tắt "Headers and footers" lần đầu trên máy quầy | Kiểm tra thực tế máy in trước khi khai trương |
| R-06 | Sự cố ổ đĩa hoặc xóa nhầm dữ liệu trên máy chủ tự thuê | Thấp | Cao | Thiết lập cronjob `pg_dump` nén chạy tự động lúc 03:00 hằng ngày, lưu bản sao ra ngoài ổ chính 30 ngày và kiểm thử khôi phục định kỳ (OD-03) | Giám sát log sao lưu hằng ngày tại `13-DEPLOYMENT.md` |
