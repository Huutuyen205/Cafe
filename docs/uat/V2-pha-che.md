# UAT vòng 2: Pha chế (Claude)

Ngày 23/12/2026, từ 04:35 đến 04:56, tài khoản `barista`, trình duyệt thật qua Orca, khung 1024×768 và 390×844. Ảnh nằm trong `.local-db/uat-v2/`. Quán đang có sẵn 295 phiếu cũ.

| Vòng | Bước | Actor | AI đóng vai | Thao tác | Mong đợi | Thực tế | Kết quả | Ảnh |
|---|---|---|---|---|---|---|---|---|
| 2 | 1 | Pha chế | Claude | Mở /kds, bật âm báo | Có nhắc bật âm, không có giá tiền | Thanh nhắc hiện, bật xong nút báo Bật và phát thử, không thấy giá tiền | Đạt | 01-mo-kds.png |
| 2 | 2 | Pha chế | Claude | Chờ 5 phiếu mới đầu tiên | Hiện trong 2 giây, dễ nhận ra | Hiện sau 264 đến 732 ms, có âm, nút "Có N phiếu mới" nhảy đúng phiếu sớm nhất | Đạt | 03-nhay-toi-phieu.png |
| 2 | 3 | Pha chế | Claude | Bấm đúp Bắt đầu một món và Làm cả phiếu | Chỉ nhảy một bước | Đúng một bước, 2/2 | Đạt | |
| 2 | 4 | Pha chế | Claude | Hai màn hình cùng chạm một món | Chỉ một bước, hai bên giống nhau | Cả hai cùng thành Đang pha | Đạt | |
| 2 | 5 | Pha chế | Claude | Báo hết TR01 rồi mở lại | Đổi trạng thái ngay, nền tối đều | Đúng, không còn dải sáng | Đạt | 05-bao-het.png |
| 2 | 6 | Pha chế | Claude | Đang ở đầu trang, thu ngân hủy một món đang pha và hai món chưa pha | Cảnh báo dù phiếu ngoài tầm nhìn | 3/3 có cảnh báo nổi và âm riêng, ghi rõ bàn, mã đơn, món đang pha hay chưa. Nút Xem phiếu tới đúng phiếu, đóng rồi không hiện lại | Đạt | 07-canh-bao-huy.png |
| 2 | 7 | Pha chế | Claude | Chuyển V01 sang V04, tách sang V05 | Phiếu đổi tên bàn, không mất hay trùng món | Đúng, không báo hủy nhầm | Đạt | |
| 2 | 8 | Pha chế | Claude | Ngắt mạng màn hình thứ hai, chờ đơn mới, nối lại | Báo mất mạng, nối lại thì đủ phiếu | Báo rõ, đơn 0734 hiện sau 0,7 giây khi nối lại | Đạt | 10-mat-mang.png |
| 2 | 9 | Pha chế | Claude | Giữ phiếu đã hủy đủ 10 phút thật | Tự rời màn hình đúng lúc | Hủy 04:45:55, rời màn hình 04:55:55 | Đạt | |
| 2 | 10 | Pha chế | Claude | Gõ thẳng /pos, /tables, /shift và các trang quản trị, gọi thử API | Không vào được | Đều về /kds, 7 API trả 403 | Đạt | |
| 2 | 11 | Pha chế | Claude | Dùng ở 390×844 | Không tràn ngang, nút đủ lớn | Không tràn, không nút nào thấp hơn 44 px | Đạt | 04-dien-thoai.png |

Số đo ở bước 2 so giờ máy chủ với giờ trình duyệt trên cùng một máy. API chỉ dùng ở bước 2 và 10.

## Lỗi

1. **Màn hình bán hàng hỏng khi hết phiên hoặc bị đổi vai** (Cao). Không thuộc vai Pha chế, thấy trong nhật ký máy chủ: 2 lần "Rendered fewer hooks than expected", ngay sau khi /pos nhận 401. Đọc mã: `useMemo` ở `src/app/pos/page.tsx:2508` nằm sau lệnh trả về sớm ở dòng 2446.
2. **Thỉnh thoảng hiện "Quá thời gian kết nối máy chủ"** (chưa rõ mức, chưa rõ nguyên nhân). Hiện 6 lần từ 04:49 đến 04:53 trên màn hình chính, mỗi lần tự hết sau 3 đến 58 giây. Máy chủ không chậm: 1.164 lượt tải hàng đợi, lâu nhất 277 ms. Trùng lúc đang thử ngắt mạng và mở tab khác, nên có thể do cách thử. Theo dõi thêm ở vòng 3.

## Chỗ khó hiểu

Không có.

## Thao tác thừa

Phiếu một món có cả Bắt đầu và Làm cả phiếu (1), trùng góp ý số 3 ở UAT.md.

## Điều làm nhân viên bực mình

Ba cảnh báo hủy cùng lúc che khoảng hai phần ba màn hình điện thoại, phải bấm Đóng tất cả mới làm tiếp được.

## Chưa chạy

Loa thật, tự tay chặn luồng sự kiện khi vẫn còn mạng, phiếu bàn giao sau khi chốt ca (chờ Thu ngân chốt ca).
