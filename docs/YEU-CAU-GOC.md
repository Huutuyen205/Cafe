# YÊU CẦU GỐC

## Ngày 2026-12-12
- Website: website bán cà phê rang xay cho một quán cà phê nhỏ ở TP.HCM
- Dành cho: khách mua lẻ 20–45 tuổi, chủ yếu dùng điện thoại; chủ quán dùng trang admin để quản lý
- Chức năng chính: giới thiệu quán, danh sách sản phẩm có lọc theo loại, trang chi tiết sản phẩm, giỏ hàng, đặt hàng COD, tài khoản khách xem lại đơn hàng, trang admin quản lý sản phẩm và đơn hàng
- Phong cách: ấm áp, tối giản, tông nâu và kem, ảnh lớn
- Ngôn ngữ / framework: (để trống để tự chọn)

## Ngày 2026-12-12 (Bổ sung dự án mới — Hệ thống quản lý quán cafe tại quầy)
Tên: Hệ thống quản lý quán cafe chạy trên web.

Bối cảnh:
- 1 quán, khoảng 20 bàn, có khách mang đi. Giờ cao điểm 7h–9h và 17h–20h, có lúc 3–4 khách chờ gọi món cùng lúc.
- Vai trò: Chủ quán, Quản lý, Thu ngân, Pha chế.
- Thiết bị: máy tính bảng hoặc laptop ở quầy thu ngân; máy tính bảng ở quầy pha chế; máy in nhiệt 80mm để in hóa đơn.
- Toàn bộ giao diện tiếng Việt, tiền VND, giờ Việt Nam.

Bản đầu tiên phải có:
1. Bán hàng tại quầy: chọn món, size, topping, ghi chú; chọn bàn hoặc mang đi; tách/gộp bàn; giảm giá theo % hoặc số tiền (chỉ Quản lý trở lên được duyệt); thanh toán tiền mặt (tính tiền thối), chuyển khoản QR, thẻ; in hóa đơn.
2. Gửi order cho pha chế: đơn hiện ngay trên màn hình quầy pha chế, trạng thái Chờ / Đang làm / Xong; thu ngân thấy món nào đã xong.
3. Quản lý menu: danh mục, món, giá theo size, topping, bật/tắt món hết hàng. Đổi giá không làm sai hóa đơn cũ.
4. Sơ đồ bàn: trạng thái trống / có khách, xem nhanh tổng tiền đang có của bàn.
5. Nhân viên và phân quyền theo vai trò; mở ca, chốt ca, đối soát tiền mặt cuối ca. Hủy món/hủy đơn phải có lý do và lưu lại ai hủy.
6. Báo cáo: doanh thu theo ngày, theo ca, theo phương thức thanh toán; món bán chạy; danh sách đơn đã hủy.

Chưa làm ở bản này (giai đoạn sau): kho nguyên liệu và định lượng, khách hàng thành viên/tích điểm, nhiều chi nhánh, kết nối GrabFood/ShopeeFood, khách tự order bằng QR, hóa đơn điện tử.

Yêu cầu chất lượng:
- Thu ngân lên một đơn 3 món và thanh toán trong không quá 30 giây.
- Không được sai tiền, không mất đơn khi mạng chập chờn hoặc bấm nhầm hai lần.
- Chạy ổn định cả ngày, có sao lưu dữ liệu mỗi ngày.
- Công nghệ: để Tech Lead đề xuất, ưu tiên thứ phổ biến, dễ tìm người sửa, chi phí hosting thấp. Tôi tự deploy sau theo hướng dẫn.
