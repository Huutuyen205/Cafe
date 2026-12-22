# Tiến độ

| Giai đoạn | Trạng thái | Ghi chú |
|---|---|---|
| 0. Khảo sát | Xong | Xem `BAO-CAO.md` mục G0 |
| 1. Yêu cầu | Xong | `docs/yeu-cau/YEU-CAU-V1.md` |
| 2. Thiết kế | Xong | `docs/thiet-ke/` |
| 3. Xây dựng | Đang làm | T-010 đã commit cục bộ `6c6b6f8`, 25/25 kiểm thử. Antigravity xác nhận bản sửa BUG-001 đến BUG-008, đóng BUG-009 đến BUG-011. T-011 đã commit `15312df` sau review, 29/29 kiểm thử. Phân quyền, bảo mật và giá chờ Claude review. T-012 đã qua review chéo. Phần giá và quyền chờ Claude review. |
| 4. UAT | Chưa bắt đầu | |
| 5. Phát hành | Chưa bắt đầu | |

T-012 vòng 1 ngày 22/12/2026. Antigravity thử giao diện 390px và 1280px. Codex chạy `npm run check` qua 8 kiểm thử đơn vị, 21 tích hợp và build 19/19 trang. Sau sửa, Codex kiểm tra lại và đóng BUG-012 đến BUG-014. Lượt npm run check cuối qua 29/29 kiểm thử, build 19/19 trang. Tiếp theo T-013.
