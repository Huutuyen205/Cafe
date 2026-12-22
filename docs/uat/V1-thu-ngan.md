# UAT vòng 1 · Thu ngân · 23/12/2026

Ca thử từ 03:43 đến 03:51 giờ Việt Nam tại http://127.0.0.1:3217. Dùng Orca CLI trên hai hồ sơ riêng cùng vai cashier. Lệnh chính gồm `orca tab create`, `orca eval`, `orca screenshot` và `orca tab close --page`. Script tạm `.local-db/uat-v1/tn.mjs` điều khiển nút và ô nhập trên trình duyệt. Không chạy bộ test hay sửa mã ứng dụng.

Các mã bốn chữ số trong báo cáo có tiền tố `ORD-20261223-`. Đơn vị tiền là đồng. Mỗi ảnh ở cột cuối nằm trong `.local-db/uat-v1/`.

| Vòng | Bước | Actor | AI đóng vai | Thao tác | Mong đợi | Thực tế | Kết quả | Ảnh |
|---|---|---|---|---|---|---|---|---|
| 1 | 1 | Thu ngân | Codex | Mở ca 200.000 | Cho bán hàng | Ca mở, đúng tiền đầu két, tạo 01-ca-da-mo | Đạt | tnca.png |
| 1 | 2 | Thu ngân | Codex | B16 trả sau, Latte L kem muối ít ngọt, Trà vải L thạch đá riêng, Cà phê sữa M thêm shot không đường | Gửi trong 30 giây, đúng giá | 0676, 55.000 + 45.000 + 35.000 = 135.000. Máy bấm từ chọn B16 tới sau gửi mất 3,740 giây, tạo 02-da-goi-mon | Đạt khi tự động hóa | tn16.png |
| 1 | 3a | Thu ngân | Codex | Mang đi Bánh chuối, đưa 100.000 | Thối 75.000 | 0677 thu 25.000, thối đúng | Đạt | tn677.png |
| 1 | 3b | Thu ngân | Codex | Bánh ngọt, VietQR | Đúng số tiền và mã | 0678, 20.000, xác nhận thủ công trong môi trường thử | Đạt | tnso.png |
| 1 | 3c | Thu ngân | Codex | Bánh phô mai, chia tiền mặt và thẻ | Tổng 35.000 | 0679, mặt 15.000 và thẻ 20.000 mã TN679 | Đạt | tnso.png |
| 1 | 4 | Thu ngân | Codex | Giữ TR01 và Bánh ngọt B17, tạo 03-cho-het-mon, chờ 04-da-bao-het rồi bấm gửi | Báo tên món hết, giữ giỏ | Hiện Trà đào vừa hết hoặc ngừng bán, còn cả 2 dòng. Bỏ Trà đào, gửi 0680 còn 20.000, tạo 05-xong-het-mon | Đạt | tnhet.png |
| 1 | 5a | Thu ngân | Codex | B16 thêm Bánh chuối, hủy Trà vải đang làm vì khách đổi ý | Cần duyệt, trừ đúng 45.000 | Lượt 2 lên 160.000. Sai PIN một lần báo còn 4 lần, PIN quản lý đúng còn 115.000 | Đạt | tn16.png |
| 1 | 5b | Thu ngân | Codex | Giảm 10% rồi đổi thành 25% | Làm tròn nghìn, trên 20% chỉ Chủ quán duyệt | Quản lý duyệt 10% giảm 12.000 còn 103.000. Mức 25% chỉ có Chủ quán, duyệt giảm 29.000 còn 86.000 | Đạt | — |
| 1 | 6 | Thu ngân | Codex | Chuyển B16 qua B18, tách cà phê và bánh qua B19, gộp B18 vào B19 | Chuyển giữ giảm, tách gỡ giảm theo BR-05 | B18 ban đầu 86.000, sau tách 55.000 và B19 0681 là 60.000. Gộp còn 115.000 đúng giá trước giảm | Đạt | — |
| 1 | 7a | Thu ngân | Codex | Hai hồ sơ mở 0681, thêm Bánh ngọt rồi Bánh chuối ở hồ sơ kia | Tránh thu theo giá cũ | Lần đầu tự cập nhật 115.000 lên 135.000. Lần sau giữ phản hồi đọc API để màn hình đứng ở 135.000, bấm thu khi tổng thật 160.000. Hệ thống báo đã đổi và tải lại, chưa thu | Đạt | tncu.png |
| 1 | 7b | Thu ngân | Codex | Hai bên cùng bấm xác nhận 160.000 | Chỉ thu một lần | Hai lần bấm cùng dấu thời gian tính đến mili giây. Một bên ra hóa đơn, bên kia thấy đơn đã thu. Lịch sử có một 0681, đối soát khớp | Đạt | tnso.png |
| 1 | 8a | Thu ngân | Codex | Mang đi một Bánh chuối, gọi click hai lần liền trên cùng nút xác nhận | Một lần thu 25.000 | Hai hóa đơn 0682 và 0683, tiền sổ tính cả hai | Lỗi nghiêm trọng | tndoi.png, tn682.png, tn683.png |
| 1 | 8b | Thu ngân | Codex | Mang đi Bánh ngọt, bấm hai lần cách 62 mili giây | Khóa nút lần hai | Nút đã khóa, một 0685 giá 20.000 | Đạt | tnso.png |
| 1 | 9a | Thu ngân | Codex | B20 gửi Bánh phô mai, bỏ phản hồi API POST orders sau HTTP 201, tải lại trang, gửi lại cùng khóa | Giữ giỏ, không trùng | Khóa thao tác, còn một món, khôi phục 0684 giá 35.000 | Đạt | tnmat.png |
| 1 | 9b | Thu ngân | Codex | Bỏ phản hồi API POST pay sau HTTP 200, tải lại, gửi lại cùng khóa | Thu đúng một lần | Khôi phục hóa đơn 0684, một lần 35.000 trong lịch sử và sổ | Đạt | tnso.png |
| 1 | 10 | Thu ngân | Codex | Gõ /admin/menu, /admin/reports và /kds | Không vào được | Cả ba đưa về /pos | Đạt | — |
| 1 | 11 | Thu ngân | Codex | Xem hóa đơn 80mm và bấm In lại từ lịch sử | Chữ rõ, đúng tiền, phân biệt bản sao | 0677 đọc rõ tiếng Việt, bản sao có chữ Bản in lại, tổng 25.000, đưa 100.000, thối 75.000 | Đạt trên trình duyệt | tn677.png, tnin.png |
| 1 | 12 | Thu ngân | Codex | Xem POS, sơ đồ, lịch sử, trang ca và hộp xác nhận trước chốt | Ẩn tổng sổ và doanh thu mặt | Chỉ thấy đầu két và thông tin từng đơn, không thấy tổng sổ. Có thể mở từng bản in lại để tự cộng | Đạt trong phạm vi đã xem | tnca.png, tnmu.png |
| 1 | 13 | Thu ngân | Codex | Nhập 520.000, chốt mù, không giải trình | Thừa 15.000, bàn mở được bàn giao | Đã đóng, sổ 505.000, thừa 15.000, yêu cầu giải trình. B17 cùng 15 bàn cũ chuyển ca. Tạo 06-da-chot-ca | Đạt | tnchot.png |

## Danh sách lỗi

### TN-01 · Nghiêm trọng · Thu trùng khi xác nhận hai lần trong cùng lượt xử lý

- Mở đơn mang đi mới, chọn một Bánh chuối 25.000, bấm Thu tiền & Gửi pha chế, giữ tiền mặt đủ. Trong Orca eval lấy nút xác nhận đang hiện và gọi `e.click(); e.click()` liên tiếp trong cùng lượt JavaScript. Mở Đơn đã thu hôm nay và xem từng bản in lại.
- Mong đợi một hóa đơn và tiền mặt tăng 25.000.
- Thực tế có 0682 và 0683 cùng lúc 03:49, mỗi đơn một Bánh chuối, mỗi đơn thu mặt 25.000. Sổ tăng 50.000. Không gọi API trực tiếp để tạo hai đơn.
- Tái hiện 1/1 lần với hai lần bấm đồng bộ bằng máy. Thử cách 62 mili giây trên Bánh ngọt thì 0/1 lần lỗi. Chưa kết luận thao tác đúp bằng tay gây trùng. Chưa xác định nguyên nhân trong mã.

## Chỗ khó hiểu

Khi bỏ phản hồi thanh toán B20, cùng màn hình vừa báo chưa rõ kết quả vừa báo đã thanh toán ở thiết bị khác dù chỉ một máy thu B20. Sau tải lại và gửi lại cùng khóa mới có biên nhận rõ ràng.

## Thao tác thừa

Ở cửa sổ hẹp, sau mỗi lần hủy, giảm hoặc chuyển bàn, phải mở lại Xem đơn / Thanh toán để tiếp tục thao tác trên cùng đơn.

## Điều làm nhân viên bực mình

Khi thu trùng, quầy có thể hụt 25.000 so với máy dù nhân viên chỉ nhận tiền một lần. Phải dò từng bản in lại vì danh sách đơn đã thu chỉ hiện mã, giờ và số món.

## Chưa chạy

Chưa đo tốc độ người thật, thử bấm đúp bằng chuột vật lý, in giấy, chuyển khoản hay quẹt thẻ thật. Mất mạng được giả lập bằng cách bỏ phản hồi thành công trong trình duyệt, không ngắt mạng máy chủ. Không thử khóa PIN. Phần giải trình và đối chiếu báo cáo quản lý dành cho Quản lý.

## Sổ tay và bàn giao

| Mã đơn | Tiền mặt | VietQR | Thẻ | Tổng thu | Ghi chú |
|---|---:|---:|---:|---:|---|
| 0677 | 25.000 | 0 | 0 | 25.000 | Đưa 100.000, trả 75.000 |
| 0678 | 0 | 20.000 | 0 | 20.000 | Mang đi |
| 0679 | 15.000 | 0 | 20.000 | 35.000 | Kết hợp |
| 0681 | 160.000 | 0 | 0 | 160.000 | B19 gồm đơn gộp 0676 và hai lượt thêm |
| 0682 | 25.000 | 0 | 0 | 25.000 | Bánh chuối |
| 0683 | 25.000 | 0 | 0 | 25.000 | Khoản trùng tính riêng |
| 0684 | 35.000 | 0 | 0 | 35.000 | B20 |
| 0685 | 20.000 | 0 | 0 | 20.000 | Bánh ngọt |
| Cộng theo 8 hóa đơn | 305.000 | 20.000 | 20.000 | 345.000 | Có khoản trùng |

Tiền đầu két 200.000 cộng 305.000 mặt theo hóa đơn thành 505.000 tự tính, trùng tiền sổ máy sau chốt. Số đếm giả lập 520.000 được chọn theo cả 8 hóa đơn để tạo đúng mức thừa 15.000. Nếu mỗi khách chỉ trả một lần thì mặt là 280.000, tổng bán 320.000 và két đúng phải là 480.000.

Bàn mới bàn giao là B17, ORD-20261223-0680 còn 20.000 chưa thu. Biên bản có 16 bàn kể cả B01 đến B15 từ trước. Đơn 0676 đã gộp, không cộng riêng.
