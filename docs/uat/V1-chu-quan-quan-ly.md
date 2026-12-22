# UAT vòng 1: Chủ quán và Quản lý (Claude)

Ngày 23/12/2026, ứng dụng cục bộ http://127.0.0.1:3217, khung 1280×800, hai hồ sơ trình duyệt riêng. Chữ trong ô được điền bằng script rồi bấm nút trên trang.

| Vòng | Bước | Actor | AI đóng vai | Thao tác | Mong đợi | Thực tế | Kết quả | Ảnh |
|---|---|---|---|---|---|---|---|---|
| 1 | 1 | Chủ quán | Claude | Thêm món thiếu mã, tên, giá | Không tạo | Hộp giữ nguyên, không tạo | Đạt | |
| 1 | 2 | Chủ quán | Claude | Thêm món trùng mã CF01 | Báo trùng | Báo "Mã món này đã tồn tại", giữ nội dung | Đạt | |
| 1 | 3 | Chủ quán | Claude | Tạo món 22.500 đ, đổi giá 24.000 đ khi quán đang bán | Lưu, nhật ký có giá cũ và mới | Đúng, nhật ký hiện 22.500 đ sang 24.000 đ | Đạt | .local-db/uat-v1/chu-03-nhat-ky.png |
| 1 | 4 | Quản lý | Claude | Thêm thu ngân trùng tên đăng nhập, rồi tạo tên mới | Báo trùng, rồi tạo được | Đúng cả hai, chỉ chọn được Thu ngân và Pha chế | Đạt | .local-db/uat-v1/chu-02-nhan-su.png |
| 1 | 5 | Quản lý | Claude | Xem ca đang mở và lịch sử ca | Ca đang mở không hiện tiền sổ | Hiện "Chờ chốt ca" | Đạt | |
| 1 | 6 | Quản lý | Claude | Mở sơ đồ bàn sau khi thu ngân chốt lệch | Nhắc còn nợ giải trình | Báo thừa 15.000 đ, chưa mở ca được, có nút Giải trình ngay | Đạt | |
| 1 | 7 | Quản lý | Claude | Giải trình 2 ký tự, rồi nội dung đủ | Chặn, rồi lưu | Nút khóa khi 2 ký tự, lần sau lưu và hiện biên bản | Đạt | .local-db/uat-v1/chu-04-giai-trinh.png |
| 1 | 8 | Quản lý | Claude | Đối chiếu tiền bằng API báo cáo và sổ tay thu ngân | Khớp | Ca 8 hóa đơn 345.000 đ, báo cáo ca 345.000 đ. Tiền mặt 200.000 + 305.000 = 505.000 đ đúng tiền sổ. Cả ngày tổng 15.140.000 đ, bằng nhau theo cách trả, theo ca, theo ngày | Đạt | |
| 1 | 9 | Quản lý | Claude | Xem danh sách hủy | Đủ lý do, người hủy, người duyệt | Trà vải 45.000 đ, bàn B16, "Khách đổi ý", Thu ngân hủy, Quản lý duyệt | Đạt | |

Số khớp ở bước 8 gồm cả khoản thu trùng ORD-20261223-0683 (lỗi TN-01), nên đối chiếu khớp không chứng minh thu đúng.

## Lỗi

- CQ-01, Thấp, tái hiện 1/1: nhật ký hiện mã nội bộ và số không ngăn hàng nghìn, ví dụ "Thu 20000 đ trong ca cmxz...". Mong đợi mã đơn và số tiền dễ đọc.
- CQ-02, Thấp, tái hiện 1/1: hộp thêm nhân sự chỉ có chữ gợi ý mờ trong ô, không có tên ô. Gõ xong không còn biết ô nào là gì, trình đọc màn hình cũng khó đọc.

## Chỗ khó hiểu

Báo cáo theo ca chỉ hiện người mở ca, muốn biết ca nào lệch phải bấm từng ca.

## Thao tác thừa

Không thấy thêm trong phần đã thử.

## Điều làm nhân viên bực mình

Ca đêm dài nhiều dòng, bảng theo ca không có phân trang.

## Chưa chạy

Đổi vai giữa chừng, 390px, sửa bàn và khu, khóa PIN 5 phút, báo cáo nhiều tháng.
