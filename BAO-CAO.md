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
