# Tiến độ

| Giai đoạn | Trạng thái | Ghi chú |
|---|---|---|
| 0. Khảo sát | Xong | Xem `BAO-CAO.md` mục G0 |
| 1. Yêu cầu | Xong | `docs/yeu-cau/YEU-CAU-V1.md` |
| 2. Thiết kế | Xong | `docs/thiet-ke/` |
| 3. Xây dựng | Đang làm | T-010 đã commit cục bộ `6c6b6f8`, 25/25 kiểm thử. Antigravity xác nhận bản sửa BUG-001 đến BUG-008, đóng BUG-009 đến BUG-011. T-011 đã commit `15312df` sau review, 29/29 kiểm thử. T-012 đã commit d0aee6f. Claude đã duyệt quyền, bảo mật và giá sau sửa BUG-015. |
| 4. UAT | Chưa bắt đầu | |
| 5. Phát hành | Chưa bắt đầu | |

T-012 vòng 1 ngày 22/12/2026. Antigravity thử giao diện 390px và 1280px. Codex chạy `npm run check` qua 8 kiểm thử đơn vị, 21 tích hợp và build 19/19 trang. Sau sửa, Codex kiểm tra lại và đóng BUG-012 đến BUG-014. Lượt npm run check cuối qua 29/29 kiểm thử, build 19/19 trang. Tiếp theo T-013.

Claude đã review tại d0aee6f, đồng ý đóng BUG-001 đến BUG-008 và xác nhận phần quyền T-010 đến T-012. Mở lại phần giá T-011 và T-012 vì BUG-015. Đã ghi BUG-016 đến BUG-018 và đối chiếu giả định tại DECISIONS.md. Claude đã kiểm tra lại và đồng ý đóng BUG-015. npm run check qua 31/31 kiểm thử và build 19/19 trang.

BUG-015 đã commit cục bộ tại 4e9d582. T-013 đã có API-14 đến API-16. npm run check qua 36/36 kiểm thử và build 22/22 trang. Claude đã duyệt T-013. T-014 sẽ kiểm tra giao diện, T-020 thử lại việc nhận khách qua API tạo đơn.

T-013 đã commit cục bộ tại 198946b. T-014 đang làm sơ đồ /tables và quản trị /admin/tables.

T-014 đã thử trên trình duyệt ở 390px và 1280px với bốn vai. Codex đã review giao diện, npm run check qua 36/36 kiểm thử và build 24/24 trang. Claude đã duyệt quyền và bảo mật T-014. Bàn có khách và lỗi 409 trên trình duyệt cần kiểm tra lại ở T-020. Đã xử lý BUG-016 trước T-020.

T-014 đã commit tại b4df1ae. Claude đã đồng ý đóng BUG-016 sau khi rà mã, npm run check qua 43/43 kiểm thử và build 24/24 trang. BUG-019 đến BUG-021 cần sửa trước khi đưa đơn thật lên sơ đồ thử nghiệm.
