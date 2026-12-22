báo cáo UAT vòng 2 — Chủ quán và Quản lý
========================================

Ngày 23/12/2026, giờ Việt Nam. Dùng Orca trên máy thử cục bộ, hồ sơ riêng cho từng tài khoản. Các lệnh chính gồm `orca tab create`, `orca eval`, `orca dblclick`, `orca screenshot` và `orca set device --name "iPhone 12"`. Ảnh trong bảng tính từ `.local-db/uat-v2/`. Dấu — ở cột ảnh nghĩa là không chụp riêng.

| Vòng | Bước | Actor | AI đóng vai | Thao tác | Mong đợi | Thực tế | Kết quả | Ảnh |
|---|---|---|---|---|---|---|---|---|
| 2 | 01 | Chủ quán | Codex | Tạo Sân UAT2 và V01–V05, bấm đúp tạo khu và V01 | Một khu, năm bàn | 5/5 bàn trống, đã phát 00-ban-moi | Đạt | O-ban.png |
| 2 | 02 | Chủ quán | Codex | Đổi V05 thành V05 thử, thứ tự 6 rồi trả về V05 số 5. Bấm đúp lưu, tạm ngưng, bật lại và lưu thứ tự khu | Mỗi lần đổi đúng một lần | V05 trống, đang dùng. Khu đổi từ 4 sang 5. Lưu khi chưa sửa có thông báo | Đạt | O-ban.png |
| 2 | 03 | Chủ quán | Codex | Tạo bàn để trống tên, rồi nhập V01 | Không tạo thêm | Ô trống giữ nguyên hộp. Tên trùng báo “Tên này đã tồn tại. Vui lòng đặt tên khác.” | Đạt | — |
| 2 | 04 | Chủ quán | Codex | Bấm Tạm ngưng V05 lúc có đơn | Giữ bàn | Nút vẫn bấm được. Báo “Bàn đang phục vụ khách. Vui lòng thu tiền hoặc chuyển bàn trước.” | Đạt | O-busy2.png |
| 2 | 05 | Chủ quán | Codex | Bấm đúp tạo và sửa danh mục, món, topping | Mỗi loại một dòng, lưu xong dùng tiếp được | Trà UAT2 thứ tự 7, Trà mơ UAT2 cỡ M và L, Mơ UAT2 từ 3.000 lên 4.000 đ. Bấm đúp báo hết rồi mở lại món đổi đúng trạng thái | Đạt | O-price.png |
| 2 | 06 | Chủ quán | Codex | Hai tab cùng mở giá 27.000 đ, hẹn bấm lưu 28.000 và 29.000 đ cùng thời điểm qua eval | Tránh ghi đè | 28.000 đ được lưu. Tab kia báo “Giá hoặc kích cỡ đã thay đổi. Vui lòng tải lại món trước khi sửa.” | Đạt | O-conflict.png |
| 2 | 07 | Thu ngân thử | Codex | Sau 01-ca-da-mo gửi V05 cỡ L, theo dõi khi chủ sửa giá hai lần | Đơn cũ giữ nguyên | Giá gốc trên POS từ 27.000 lên 28.000 rồi 30.000 đ. Đơn ORD-20261223-0729 giữ 32.000 đ gồm phụ thu 5.000 đ | Đạt | O-price.png |
| 2 | 08 | Chủ quán | Codex | Kiểm BUG-067, bấm đúp tạo uat2_a và uat2_ql, sửa vai và lưu PIN riêng sau thử khóa | Nhãn rõ, không trùng | Có nhãn tên đăng nhập, họ tên, vai trò, mật khẩu, PIN. Mỗi tài khoản một dòng, có xác nhận lưu PIN | Đạt | O-staff.png |
| 2 | 09 | Chủ quán | Codex | Đổi uat2_a từ thu ngân sang pha chế khi đang mở POS | Dừng quyền cũ, đăng nhập lại được | Mất POS, đến /login nhưng hiện lỗi tải trang tiếng Anh. Mở lại /login đăng nhập được vào KDS | Lỗi hiển thị | O-role.png |
| 2 | 10 | Chủ quán | Codex | Khóa uat2_a đang ở KDS, thử đăng nhập lại | Không dùng tiếp | Về đăng nhập, báo “Tài khoản đã bị khóa.” khi thử lại | Đạt | O-locked.png |
| 2 | 11 | Thu ngân thử | Codex | Hủy đơn V05, chọn UAT2 ql, sai PIN 5 lần rồi nhập đúng ngay | Khóa 5 phút | Đếm 4, 3, 2, 1 lần còn lại. Lần 5 báo “Xác thực PIN đang bị khóa do nhập sai 5 lần. Vui lòng thử lại sau 4 phút 59 giây.” PIN đúng vẫn bị từ chối ở 4 phút 55 giây | Đạt | O-pin.png |
| 2 | 12 | Thu ngân thử | Codex | Sau 302 giây thực nhập đúng lại | Hủy được, trả bàn | “Đã hủy toàn bộ đơn ORD-20261223-0729 (Bàn V05 đã trả trống).” POS còn 0 đ lúc 04:45:56 | Đạt | O-cancel.png |
| 2 | 13 | Chủ quán | Codex | Đăng xuất tab khác cùng hồ sơ khi hộp sửa khu, món, nhân sự đang mở rồi lưu ở từng trang | Chặn lưu, không kẹt | Khu và món về đăng nhập. Nhân sự báo “Vui lòng đăng nhập để tiếp tục.” Nút lưu hoạt động lại | Đạt | O-expTables.png, O-expMenu.png, O-expStaff.png |
| 2 | 14 | Quản lý | Codex | Gõ /admin/staff rồi mở thêm nhân sự | Theo SCR-08 chỉ quản lý thu ngân và pha chế | Có quyền vào, chỉ hai vai được chọn, không có ô PIN. Cả bốn trang quản trị đều cho quản lý vào theo ma trận | Đạt | O-manager.png |
| 2 | 15 | Chủ quán, Quản lý | Codex | Lọc nhật ký PIN, giảm giá, hủy, thu tiền | Dễ đọc, số có phân cách, không mã nội bộ | Có 4 dòng sai và 1 dòng khóa. Tiền có dấu chấm. Hủy V05 và hủy món V01 còn ID nội bộ | Lỗi hiển thị | O-id.png, O-idMob.png, O-voidNew.png |
| 2 | 16 | Quản lý | Codex | Xem doanh thu, món bán chạy, hủy và nhật ký ở 390 × 844 | Không tràn trang | Cả 4 có chiều rộng tài liệu 390 px. Bảng ca 484 px trong khung 361 px, vuốt ngang riêng được khoảng 123 px. Nhật ký dạng thẻ | Đạt về chiều rộng trang | O-mobile.png, O-mobCa.png, O-mobRight.png, O-mobAudit.png |
| 2 | 17 | Quản lý | Codex | Lịch sử ca khi máy chủ chậm, bấm Tải lại | Phân biệt lỗi tải với danh sách rỗng | Cùng lúc báo quá thời gian và chưa có ca. Tải lại thấy 91 ca, ca 04:38 ẩn sổ sách đúng | Lỗi hiển thị | O-history.png, O-historyOk.png |
| 2 | 18 | Chủ quán | Codex | Xem dòng đổi vai trong nhật ký | Tên vai tiếng Việt | “Cập nhật nhân sự @uat2_a: vai trò CASHIER thành BARISTA.” | Lỗi hiển thị | O-auditRole.png |
| 2 | 19 | Chủ quán | Codex | Bấm đúp báo hết và mở lại topping Mơ UAT2 | Đổi đúng một lần mỗi lượt | Hết hàng rồi Còn hàng, không kẹt | Đạt | — |
| 2 | 20 | Quản lý, Chủ quán | Codex | Đối chiếu tạm lúc 04:53 khi ca còn mở | Tổng từng hóa đơn bằng doanh thu ca, tổng ngày bằng các ca | 3 đơn 155.000 đ, ngày 681 đơn 16.149.000 đ | Khớp tạm thời | O-tempCa.png |
| 2 | 21 | Quản lý | Codex | Sau 08-da-chot-ca mở Ca hiện tại | Hiện thiếu két, yêu cầu giải trình trước khi mở tiếp | Ca 04:38–05:03, sổ 725.000 đ, đếm 705.000 đ, thiếu 20.000 đ. Chưa có biểu mẫu mở ca | Đạt | O-lech.png |
| 2 | 22 | Quản lý | Codex | Thử BUG-060 bằng cách giả lập lỗi ghi bộ nhớ trình duyệt rồi nhấn Gửi giải trình | Báo chưa gửi, giữ nội dung và cho thử lại | Cảnh báo chưa gửi yêu cầu, giữ 130 ký tự, nút dùng lại được | Đạt trên màn hình | O-storage.png |
| 2 | 23 | Quản lý | Codex | Khôi phục ghi bộ nhớ, bấm Gửi giải trình rồi mở Lịch sử ca và Xem | Lưu một lần, đọc lại được | “Đã lưu giải trình chênh lệch. Bạn có thể mở ca mới.” Chi tiết ca có nguyên văn giải trình, 19 bàn bàn giao. Không mở thêm ca | Đạt | O-sent.png, O-closed.png |
| 2 | 24 | Quản lý | Codex | Đối chiếu hóa đơn, báo cáo ca và ngày 23/12 | Doanh thu bằng các khoản thu, tiền két theo BR-14 | 12 đơn thu 590.000 đ trong ca, 690 đơn thu 16.584.000 đ trong ngày. Không lệch doanh thu | Đạt | O-caFinal.png, O-dayFinal.png |
| 2 | 25 | Quản lý | Codex | Mở Nhật ký, kiểm BUG-066 ở hai dòng mới | Đúng người, tiền có phân cách, không mã ca nội bộ | Thu ngân chốt 05:03, Quản lý giải trình 05:04. Cả hai hiện Thiếu (-20.000 đ), không lộ mã ca | Đạt cho hai dòng này | O-auditFinal.png |
| 2 | 26 | Quản lý | Codex | Xem lại báo cáo và nhật ký sau chốt ở 390 × 844 | Không tràn ngang toàn trang | Chiều rộng tài liệu 390 px ở cả hai tab, nhật ký dạng thẻ đủ nội dung | Đạt | O-mobileFinal.png, O-mobileAuditFinal.png |

## Đối chiếu tiền sau chốt

Sau tín hiệu 08-da-chot-ca, dùng trình duyệt quản lý đối chiếu lại toàn bộ hóa đơn đã thu. Các mã dưới đây cùng có tiền tố ORD-20261223-.

| Khoản thu | Đơn và số tiền (đ) | Tổng (đ) |
|---|---|---:|
| Tiền mặt | 0732 20.000, 0733 60.000, 0734 100.000, 0737 35.000, 0739 80.000, 0741 25.000, 0742 65.000, 0743 20.000, 0744 20.000 | 425.000 |
| VietQR | 0736 55.000, 0737 50.000, 0740 20.000 | 125.000 |
| Thẻ | 0735 40.000 | 40.000 |

- Đơn 0737 trả kết hợp 85.000 đ, tính một hóa đơn. Tổng 12 hóa đơn bằng 13 khoản thu và báo cáo ca, cùng là 590.000 đ.
- Két theo sổ bằng 300.000 đ đầu ca cộng 425.000 đ tiền mặt, được 725.000 đ. Thực đếm 705.000 đ, thiếu 20.000 đ đúng như biên bản. Không có đơn lệch tiền. Chưa có bằng chứng quy khoản thiếu cho đơn cụ thể.
- Lúc kiểm sau chốt, 690 hóa đơn khác nhau trong ngày có tổng 16.584.000 đ, bằng tổng 46 dòng theo ca và tổng 15.219.000 đ tiền mặt + 1.235.000 đ VietQR + 130.000 đ thẻ. Đơn 0731 ở V02 trị giá 65.000 đ thuộc 19 bàn bàn giao, chưa tính doanh thu.
- Riêng thử BUG-060, dùng orca eval cho Storage.prototype.setItem tạm báo QuotaExceededError trong tab thử rồi khôi phục trước khi gửi thật. Không dùng API để gửi giải trình. Kiểm qua thông báo, lịch sử và một dòng nhật ký giải trình, không đo lưu lượng mạng.

## Đối chiếu tiền tạm thời trước chốt

Tín hiệu 07-da-huy lúc 04:48:07. Đến 04:53:07 chưa có 08-da-chot-ca nên tiếp tục theo giới hạn 5 phút. Chỉ dùng API đọc số liệu qua phiên trình duyệt quản lý, không dùng API để thay đổi dữ liệu. Đã gọi GET /api/v1/orders với status=PAID và date=2026-12-23 theo từng trang, GET /api/v1/orders/{id}, GET /api/v1/shifts và GET /api/v1/reports/revenue. Chọn đơn theo giờ thu kể từ 04:38:03, không chọn theo giờ tạo.

- Mốc 04:53, cộng 680 hóa đơn khác nhau được 16.094.000 đ. Khi tải lại báo cáo có thêm ORD-20261223-0736 thu VietQR 55.000 đ. Kiểm tra lại trang mới nhất và từng đơn ca này. Tổng mới 16.149.000 đ bằng tổng các ca và bằng 14.854.000 đ tiền mặt + 1.165.000 đ VietQR + 130.000 đ thẻ.
- Trong ca đang mở, ORD-20261223-0733 tiền mặt 60.000 đ, ORD-20261223-0735 thẻ 40.000 đ và ORD-20261223-0736 VietQR 55.000 đ. Cộng 155.000 đ. Két dự kiến tạm thời 300.000 + 60.000 = 360.000 đ. Không tính V05 đã hủy.
- Lúc 04:54 có thêm ORD-20261223-0737 thu 85.000 đ gồm tiền mặt 35.000 đ và VietQR 50.000 đ. Ca đạt 240.000 đ, két dự tính 395.000 đ. Cộng lại đủ 682 hóa đơn khác nhau được 16.234.000 đ, trùng tổng theo ca và tổng phương thức 14.889.000 + 1.215.000 + 130.000 đ. Ảnh O-ca4.png.
## Danh sách lỗi

1. **Trung bình — Đổi vai làm tab POS chuyển đến trang lỗi.** Đăng nhập uat2_a vai thu ngân, giữ /pos mở. Từ hồ sơ chủ quán đổi sang pha chế, lưu rồi quan sát tab cũ. Mong đợi đến màn hình đăng nhập dùng được. Thực tế đường dẫn /login hiện “This page couldn’t load” và “Reload to try again, or go back.” Tái hiện 2/2 lần trong Orca (O-role.png, O-role2.png). Lần đầu điều hướng lại /login thì đăng nhập được vào KDS. Chưa xác định lỗi thuộc ứng dụng hay trình duyệt. Tài khoản thử đã được khóa lại.
2. **Thấp — Nhật ký hủy còn mã nội bộ, liên quan BUG-066.** Vào Báo cáo, Nhật ký, xem hủy cả đơn V05 và lọc Hủy món lẻ ở V01. Mong đợi chỉ cần mã đơn dễ tra và nội dung nghiệp vụ. Cả 2/2 bản ghi mới đều hiện thêm “ID đơn hàng”, dòng hủy món còn có “ID dòng món”. Kiểm tra lại V05 trên điện thoại cũng thấy. Đây là hai loại bản ghi hủy, cần phân biệt với lỗi mã ca ở vòng trước.

3. **Thấp — Nhật ký đổi vai có mã tiếng Anh.** Trong nhật ký xem hai dòng cập nhật uat2_a lúc 04:49 và 04:50. Mong đợi Thu ngân và Pha chế. Thực tế cả 2/2 dòng dùng CASHIER và BARISTA.
4. **Trung bình — Lỗi tải bị hiểu thành không có ca.** Vào Lịch sử ca lúc máy chủ phản hồi chậm. Mong đợi chỉ hiện cảnh báo và cách thử lại. Thực tế cùng hiện “Quá thời gian chờ tải lịch sử ca. Vui lòng thử lại.” và “Chưa có ca làm việc nào được ghi nhận trong khoảng thời gian đã chọn.” Gặp 1/1 lần hết thời gian chờ tự nhiên, không giả lập. Bấm Tải lại thấy 91 ca.

## Trích nguyên văn nhật ký mới

- 04:40, Thu ngân, UAT2 ql — “Nhập sai PIN.” và “Khóa PIN 5 phút.”
- 04:45, Thu ngân — “Thu 60.000 đ”
- 04:48, Thu ngân, Chủ quán — “Giảm 25% ưu đãi Chủ quán UAT2”, “10.000 đ”
- 04:48, Thu ngân, Quản lý — “Khách hủy món chưa pha UAT2”, “55.000 đ”
- 05:03, Thu ngân — “Chốt ca mù”, “Thiếu (-20.000 đ)”, “Số bàn bàn giao:” 19
- 05:04, Quản lý — “Giải trình lệch két”, “UAT vòng 2 thử ca lệch két. Đếm 705.000 đ, thiếu 20.000 đ so với sổ 725.000 đ. Đã đối chiếu đủ 12 hóa đơn, tiền mặt thu 425.000 đ.”

## Chỗ khó hiểu

- “Kích cỡ (SizeOption)”, “Nhật ký AuditLog” và “INV-6” lẫn thuật ngữ kỹ thuật vào luồng sử dụng.
- Sau khi nhập đúng trong thời gian khóa, ô PIN vẫn báo đã nhập 6/6. Cần nói rõ có phải nhập lại khi hết khóa.

## Thao tác thừa

- V05 có dòng “Không thể tắt khi đang có khách” nhưng vẫn bấm được Tạm ngưng rồi mới báo không cho tắt.
- Khi hết phiên ở Nhân sự phải tự tìm đường về đăng nhập.

## Điều làm nhân viên bực mình

- Đổi vai xong gặp lỗi tiếng Anh, không có hướng dẫn đăng nhập lại bằng tiếng Việt.
- Trên điện thoại cần vuốt ngang riêng thanh tab và bảng ca để tìm Nhật ký và Xem ca.

## Chưa chạy

- Không có đường dẫn quản trị chỉ dành cho chủ quán trong ma trận. Đã thử giới hạn chức năng tại /admin/staff. Báo cáo chỉ đọc, không có hộp lưu để thử hết phiên.
- Chưa thử gửi giao dịch trong vài giây trước khi POS tự thoát lúc đổi vai. Các tình huống BUG-061 đến 065 và 068 thuộc luồng thu ngân hoặc pha chế, không kết luận trong phiếu này.
