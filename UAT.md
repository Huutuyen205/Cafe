# UAT Cafe POS

Ba vòng, mỗi vòng ba AI đổi vai theo docs/doi-du-an/DOI-DU-AN.md mục 5. Bảng chi tiết từng bước nằm trong docs/uat/.

| Vòng | Chủ quán, Quản lý | Thu ngân | Pha chế | Kết quả |
|---|---|---|---|---|
| 1 | Claude | Codex | Antigravity | Đã chạy ngày 23/12/2026, có 2 lỗi Cao, đã sửa và kiểm lại |
| 2 | Codex | Antigravity | Claude | Đã chạy ngày 23/12/2026, có 1 lỗi Cao, đã sửa và kiểm lại |
| 3 | Antigravity | Claude | Codex | Đã chạy ngày 23/12/2026, không có lỗi Nghiêm trọng hay Cao, có 5 lỗi nhỏ hơn, đã sửa và kiểm lại |

## Họp sau vòng 1

Mỗi AI nộp báo cáo riêng trước khi Claude tổng hợp.

- **Tiền:** ca thử 8 hóa đơn, 345.000 đ, bằng báo cáo ca. Tiền sổ 505.000 đ bằng 200.000 đ đầu két cộng 305.000 đ tiền mặt. Số này gồm cả khoản thu trùng của BUG-061 nên khớp sổ không chứng minh thu đúng.
- **Sửa ngay:** BUG-060 đến BUG-068 và BUG-018.
- **Sau khi sửa:** Antigravity tái hiện và thử lại trên trình duyệt, Claude đọc mã và chạy lại đủ bộ kiểm tra. BUG-060 đến 065, 067, 068 đã đóng. BUG-018 đã đóng sau khi Codex chạy test mới 3 lượt đều 13/13. BUG-066 đã đóng sau khi xem dòng nhật ký mới ở vòng 2.
- **Mức lỗi:** Codex xếp BUG-061 là Nghiêm trọng. Claude xếp Cao vì mới xảy ra khi máy bấm hai lần trong cùng một lượt, cách 62 ms thì không trùng. Dù mức nào cũng phải sửa trước vòng 2.
- **Đạt:** món hết hàng, hủy và giảm giá có PIN, chuyển, tách, gộp, hai máy cùng thu, mất phản hồi khi gửi và thu, sai quyền, chốt mù và giải trình. Phiếu mới hiện sau 163 đến 293 ms. Phiếu hủy tự ẩn sau đủ 10 phút thật.

## Họp sau vòng 2

- **Tiền:** ca thử 12 hóa đơn, 590.000 đ, gồm 425.000 đ tiền mặt, 125.000 đ VietQR, 40.000 đ thẻ. Sổ tay Thu ngân, biên bản chốt ca và báo cáo khớp nhau. Tiền sổ 725.000 đ, đếm 705.000 đ, thiếu 20.000 đ đúng như cố ý, Quản lý đã giải trình. Cả ngày 690 hóa đơn, 16.584.000 đ, khớp.
- **Lỗi vòng 1:** thử lại đều đạt. Bấm đúp 11/11 lần chỉ ghi một lần. Cảnh báo hủy món 3/3 có âm và thông báo nổi.
- **Đạt mới:** khóa PIN đủ 5 phút thật, đổi giá không ảnh hưởng đơn cũ, phiếu mới lúc màn hình pha chế mất mạng.
- **Sửa ngay:** BUG-069 đến BUG-073. Codex xếp BUG-069 Trung bình, Claude xếp Cao vì Thu ngân đang bán bị hỏng màn hình.
- **Cần theo dõi:** đôi lúc màn hình báo quá thời gian kết nối rồi tự hết. Trong 1.811 lượt đo thẳng máy chủ không lượt nào quá 1 giây, chỗ chờ nằm ở khâu trình duyệt mở kết nối, chưa rõ nguyên nhân gốc. Đo lại ở vòng 3, và xét giao thức HTTP/2 khi làm T-061 vì mỗi tab đang mở giữ một kết nối.

## Họp sau vòng 3

- **Tiền:** ca thử 7 hóa đơn, 370.000 đ, gồm 235.000 đ tiền mặt, 80.000 đ VietQR, 55.000 đ thẻ. Tiền sổ 485.000 đ, đếm 515.000 đ, thừa 30.000 đ đúng như cố ý, Quản lý đã giải trình. Cả ngày 697 hóa đơn, 16.954.000 đ, khớp.
- **Lỗi vòng 2:** thử lại đều đạt, gồm cả gộp bàn cập nhật sơ đồ ngay.
- **Sửa ngay:** BUG-074 đến BUG-078. Antigravity thử lại, BUG-075 và 078 phải sửa hai lượt, nay cả năm đã đóng.
- **Báo cáo nhiều tháng:** với khoảng 110.000 đơn trong 365 ngày, báo cáo doanh thu 12 tháng mất 246 ms, món bán chạy 153 ms, tổng tiền khớp số đã nạp. Đo thẳng ở máy chủ trên database thử, chưa tính trình duyệt. Báo cáo hủy và nhật ký chưa đo với dữ liệu lớn.
- **Nhiều máy cùng thu:** từ 5 đến 80 lượt cùng lúc đều thành công, chậm nhất khoảng 1 giây. Dồn 300 lượt, một trong hai lần đo có 84 lượt báo lỗi hệ thống. Gửi lại cùng khóa thì đủ đơn, không thu trùng. Mức này vượt xa một quán nên không sửa, ghi vào T-061.
- **Nhiều máy cùng duyệt PIN:** 36 lượt trên 12 đơn, mỗi đơn chỉ nhận một lần.
- **Báo quá thời gian kết nối:** mọi lần dài đều trùng lúc có tab khác bị giả lập mất mạng, nên nhiều khả năng do cách thử. Chưa chứng minh hẳn, xem lại ở T-061.

## Góp ý chưa làm, chờ Hoàng chọn

Đây là ý cải tiến, không phải yêu cầu đã duyệt.

1. Danh sách đơn đã thu hiện thêm số tiền và cách trả.
2. Màn hình pha chế có bộ lọc, đầu trang gọn hơn trên điện thoại.
3. Phiếu chỉ có một món thì bỏ nút Làm cả phiếu.
4. Báo cáo theo ca hiện luôn chênh lệch và chia trang.
5. Sau mỗi lần hủy, giảm giá, chuyển bàn ở cửa sổ hẹp thì tự mở lại đơn.
6. Nút bỏ hẳn món vừa báo hết trong giỏ, khỏi bấm trừ nhiều lần.
7. Đưa ô giải trình lên trên bảng bàn giao dài.
8. Lọc theo khu hoặc tìm tên bàn trong hộp chuyển, tách, gộp.
9. Thu gọn cảnh báo hủy trên điện thoại khi có nhiều cảnh báo.
10. Thêm nhân sự thì vai chọn sẵn không nên là Chủ quán.
11. Báo cáo theo ca xếp ca mới nhất lên đầu.
12. Trang đăng nhập giải thích vì sao vừa bị thoát.
13. Chi tiết ca hiện người và giờ giải trình.
14. Khóa sẵn nút Tạm ngưng khi bàn đang có khách.
15. Tự điền thứ tự khi thêm bàn.
16. Trang nhân sự của Quản lý bớt phần PIN không dùng tới.
17. Sửa chữ "món VND" và "+ Thêm size" cho dễ hiểu.
18. Cân nhắc có cần chuông kêu lại khi tách hoặc gộp bàn.

## Chưa chạy ở vòng 1

Bấm đúp bằng chuột thật, khóa PIN 5 phút, in giấy 80mm, loa thật, phiếu mới sinh ra đúng lúc màn hình pha chế mất mạng, đo tốc độ người thật, báo cáo nhiều tháng.
