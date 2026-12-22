# Báo cáo tại các cổng

## G0: Khảo sát (2026-12-22)

**Đã xong**
- Codex và Antigravity đều gọi được qua Orca, đọc được file và chạy được lệnh.
- `npm install` chạy xong. `npm run lint` đạt, `npm test` đạt 8/8, kiểm tra kiểu đạt, `next build` đạt.
- Tài liệu mới nhất: PRD và Architecture Spine ngày 15/12 trong `_bmad-output`. Yêu cầu gốc và 15 tài liệu cũ nằm ở commit `0b6427c`.

**Hiện trạng chức năng**

| Chức năng | Mức | Bằng chứng |
|---|---|---|
| Đăng nhập, phiên, 4 vai trò | Có code, chưa chạy với database | `src/app/api/v1/auth/`, `src/server/session.ts` |
| Nhân sự, PIN duyệt | Có code, chưa chạy với database | `src/app/admin/staff/page.tsx`, `src/app/api/v1/users/` |
| Thực đơn, bàn | Chưa làm | Không có bảng, API, màn hình |
| POS, thanh toán, in hóa đơn | Chưa làm | `src/app/pos/page.tsx` chỉ là trang chờ |
| KDS | Chưa làm | `src/app/kds/page.tsx` chỉ là trang chờ |
| Ca, báo cáo | Chưa làm | Không có code |

**Database:** cấu hình mẫu trỏ tới Supabase (Singapore). Workspace không có `.env`. Theo DEC-003, dùng PostgreSQL cục bộ với dữ liệu giả.

**Rủi ro:** cả 8 test hiện có đều là test hàm thuần, chưa có test nào chạm database. `npm audit` báo 4 lỗ hổng mức cao, chưa phân tích.

**Cần Hoàng:** xem `VIEC-CAN-HOANG.md`.

## G1: Yêu cầu (2026-12-22)

- **Đã xong:** 4 actor, ma trận quyền, 22 quy tắc, 37 yêu cầu có tiêu chí nghiệm thu, RTM. Codex đã review độc lập.
- **Kết quả review:** 21 điểm. Tôi đối chiếu code và tài liệu, đưa vào `HOP-DONG-API.md` mục 6 hoặc `BUGS.md`.
- **Rủi ro:** 4 Open Question đang dùng giả định (OQ-3 đến OQ-6).

## G2: Thiết kế (2026-12-22)

- **Đã xong:** hợp đồng API, thiết kế dữ liệu, đặc tả 10 màn hình, 50 test case.
- **Họp thiết kế:** Codex đề xuất vai database riêng và trigger cộng tổng tiền; tôi không nhận để V1 đơn giản (DEC-014, mục 6.4). Antigravity nêu 12 chỗ thiếu trong API, nhận cả 12.
- **Kết quả test:** 0 đạt / 0 lỗi / 50 chưa chạy.
- **Rủi ro:** chưa kiểm trên Supabase thật.
