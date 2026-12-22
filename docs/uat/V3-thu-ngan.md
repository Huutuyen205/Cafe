# UAT vòng 3: Thu ngân (Claude)

Ngày 23/12/2026, từ 05:24 đến 05:35, tài khoản `cashier`, hai trình duyệt riêng qua Orca, khung 1280×800 và một lượt 390×844. Ảnh `tn-*.png` nằm trong `.local-db/uat-v3/`.

| Vòng | Bước | Actor | AI đóng vai | Thao tác | Mong đợi | Thực tế | Kết quả | Ảnh |
|---|---|---|---|---|---|---|---|---|
| 3 | 1 | Thu ngân | Claude | Bấm đúp mở ca 250.000 đ | Một ca | Mở được một ca, không hiện tiền sổ | Đạt | |
| 3 | 2 | Thu ngân | Claude | Mang đi, tiền mặt 65.000 đ, khách đưa 100.000 đ, bấm đúp | Một đơn, thối 35.000 đ | Đơn 0752, hóa đơn đúng cỡ, topping, ghi chú, tiền thối | Đạt | tn-01-hoa-don.png |
| 3 | 3 | Thu ngân | Claude | VietQR 60.000 đ, trả kết hợp 15.000 tiền mặt và 20.000 VietQR | Mã QR theo đúng phần VietQR | Đơn 0753, 0754 đúng, mã ẩn khi số tiền chưa hợp lệ | Đạt | tn-02-vietqr.png |
| 3 | 4 | Thu ngân | Claude | W01 gọi 3 món có cỡ, topping, ghi chú, trả sau. W02 gọi 2 món | Gửi pha chế | Đơn 0755 và 0756, bấm đúp không trùng | Đạt | |
| 3 | 5 | Thu ngân | Claude | Pha chế báo hết Trà đào khi món nằm trong giỏ W03, bấm gửi | Báo rõ, không mất giỏ | Báo đúng tên món, giỏ còn nguyên, bỏ món rồi gửi được đơn 0757 | Đạt | tn-03-het-mon.png |
| 3 | 6 | Thu ngân | Claude | Giảm 20% W02, sai PIN một lần rồi đúng, sau đó gỡ | Có duyệt, tổng đúng | Báo còn 4 lần thử, 60.000 xuống 48.000 rồi về 60.000 đ | Đạt | |
| 3 | 7 | Thu ngân | Claude | Hủy Latte đang pha và Trà vải chờ pha ở W01 | Cần PIN, tổng giảm đúng | 115.000 xuống 60.000 rồi 20.000 đ | Đạt | |
| 3 | 8 | Thu ngân | Claude | Hai máy cùng thu W03 trong cùng một lúc | Một khoản thu | Máy A thu được, máy B báo đơn đã thanh toán | Đạt | |
| 3 | 9 | Thu ngân | Claude | Mất phản hồi khi thu thẻ, tải lại trang, gửi lại | Không trùng tiền | Khóa thao tác, gửi lại ra đúng đơn 0758 | Đạt | tn-04-mat-phan-hoi.png |
| 3 | 10 | Thu ngân | Claude | Chuyển W01 sang W04 rồi mở Tách trong 100 ms, tách sang W05, gộp rồi mở Chuyển trong 80 ms | Danh sách bàn đúng ngay | Cả hai lần đúng ngay, tổng 80.000 = 45.000 + 35.000 = 80.000 đ | Đạt | tn-05-gop.png |
| 3 | 11 | Thu ngân | Claude | Gõ thẳng /admin/menu, /admin/staff, /admin/tables, /admin/reports, /kds | Không vào được | Đều về /pos | Đạt | |
| 3 | 12 | Thu ngân | Claude | Gọi món và thu 50.000 đ ở 390×844 | Không tràn ngang | Rộng đúng 390 px, làm trọn luồng | Đạt | tn-07-thu-dien-thoai.png |
| 3 | 13 | Thu ngân | Claude | Đếm 515.000 đ, chốt ca mù, bấm đúp | Không lộ tiền sổ trước khi chốt | API trước khi chốt không có tiền sổ. Biên bản: sổ 485.000, thừa 30.000 đ, bàn giao 20 bàn gồm W02 | Đạt | tn-08-chot-ca.png |

Chỉ dùng API ở bước 13 để xem có lộ tiền sổ không. Bước 9 giả lập mất phản hồi bằng cách thay hàm gửi trong trang. Bước 8 hẹn giờ cho hai trang tự bấm cùng lúc.

## Sổ tay

| Đơn | Tiền mặt | VietQR | Thẻ |
|---|---:|---:|---:|
| 0752 mang đi | 65.000 | | |
| 0753 mang đi | | 60.000 | |
| 0754 mang đi | 15.000 | 20.000 | |
| 0757 W03 | 25.000 | | |
| 0758 mang đi | | | 55.000 |
| 0759 W05 | 80.000 | | |
| 0760 W03 | 50.000 | | |
| **Tổng** | **235.000** | **80.000** | **55.000** |

Bảy hóa đơn, tổng 370.000 đ. Tiền sổ tự tính 250.000 + 235.000 = 485.000 đ, trùng số máy. Đếm 515.000 đ, thừa 30.000 đ do cố ý. Để lại W02, đơn 0756, 60.000 đ.

## Lỗi

Không thấy lỗi mới.

## Chỗ khó hiểu

- Hộp chốt ca ghi các bàn "sẽ được chụp ảnh", dễ tưởng là chụp hình. Nên ghi "sẽ được ghi lại".

## Thao tác thừa

- Ở điện thoại, gửi món xong phải mở lại đơn mới thu tiền được, trùng góp ý số 5 ở UAT.md.

## Điều làm nhân viên bực mình

- Danh sách đơn đã thu không có số tiền, trùng góp ý số 1.

## Chưa chạy

Máy in 80mm thật, quét VietQR bằng ứng dụng ngân hàng thật.
