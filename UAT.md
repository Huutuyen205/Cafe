# UAT Cafe POS

Ba vòng, mỗi vòng ba AI đổi vai theo docs/doi-du-an/DOI-DU-AN.md mục 5. Bảng chi tiết từng bước nằm trong docs/uat/.

| Vòng | Chủ quán, Quản lý | Thu ngân | Pha chế | Kết quả |
|---|---|---|---|---|
| 1 | Claude | Codex | Antigravity | Đã chạy ngày 23/12/2026, có 2 lỗi Cao, đã sửa và kiểm lại |
| 2 | Codex | Antigravity | Claude | Chưa chạy |
| 3 | Antigravity | Claude | Codex | Chưa chạy |

## Họp sau vòng 1

Mỗi AI nộp báo cáo riêng trước khi Claude tổng hợp.

- **Tiền:** ca thử 8 hóa đơn, 345.000 đ, bằng báo cáo ca. Tiền sổ 505.000 đ bằng 200.000 đ đầu két cộng 305.000 đ tiền mặt. Số này gồm cả khoản thu trùng của BUG-061 nên khớp sổ không chứng minh thu đúng.
- **Sửa ngay:** BUG-060 đến BUG-068 và BUG-018.
- **Sau khi sửa:** Antigravity tái hiện và thử lại trên trình duyệt, Claude đọc mã và chạy lại đủ bộ kiểm tra. BUG-060 đến 065, 067, 068 đã đóng. BUG-018 và BUG-066 chờ kiểm nốt.
- **Mức lỗi:** Codex xếp BUG-061 là Nghiêm trọng. Claude xếp Cao vì mới xảy ra khi máy bấm hai lần trong cùng một lượt, cách 62 ms thì không trùng. Dù mức nào cũng phải sửa trước vòng 2.
- **Đạt:** món hết hàng, hủy và giảm giá có PIN, chuyển, tách, gộp, hai máy cùng thu, mất phản hồi khi gửi và thu, sai quyền, chốt mù và giải trình. Phiếu mới hiện sau 163 đến 293 ms. Phiếu hủy tự ẩn sau đủ 10 phút thật.

## Góp ý chưa làm, chờ Hoàng chọn

Đây là ý cải tiến, không phải yêu cầu đã duyệt.

1. Danh sách đơn đã thu hiện thêm số tiền và cách trả.
2. Màn hình pha chế có bộ lọc, đầu trang gọn hơn trên điện thoại.
3. Phiếu chỉ có một món thì bỏ nút Làm cả phiếu.
4. Báo cáo theo ca hiện luôn chênh lệch và chia trang.
5. Sau mỗi lần hủy, giảm giá, chuyển bàn ở cửa sổ hẹp thì tự mở lại đơn.

## Chưa chạy ở vòng 1

Bấm đúp bằng chuột thật, khóa PIN 5 phút, in giấy 80mm, loa thật, phiếu mới sinh ra đúng lúc màn hình pha chế mất mạng, đo tốc độ người thật, báo cáo nhiều tháng.
