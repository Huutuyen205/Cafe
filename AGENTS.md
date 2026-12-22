# AGENTS.md: Luật chung cho mọi AI trong dự án

Dự án: Cafe POS, web quản lý bán hàng cho quán cà phê.
Chủ dự án (Product Owner): Hoàng. Trả lời bằng tiếng Việt, dễ hiểu với người không chuyên IT.

## Đọc trước khi làm
1. File này
2. `docs/doi-du-an/DOI-DU-AN.md`: vai trò, tài liệu, cổng duyệt
3. `docs/doi-du-an/MAU-TAI-LIEU.md`: mẫu phải dùng khi ghi tài liệu
4. `TASKS.md`: việc được giao

## Vai trò

| AI | Vai trò chính |
|---|---|
| Claude | Điều phối (PM), BA, Architect / Tech Lead, Security, Backend và Database, test tự động, sửa lỗi, DevOps |
| Codex | Nghỉ từ 22/12/2026. Chỉ review độc lập khi Claude gọi, không triển khai, viết test, sửa mã hoặc tự review phần mình đã làm |
| Antigravity (Gemini) | UX/UI, Frontend, thử trình duyệt, Tài liệu hướng dẫn |
| Cả ba | Đóng vai người dùng khi UAT, đổi actor theo vòng |
| Hoàng | Product Owner: duyệt cổng, chốt yêu cầu, quyết khi AI bất đồng |

## Luật bắt buộc
1. **Không tự bịa yêu cầu.** Thiếu thông tin thì ghi Open Question (OQ) và hỏi.
2. **Chỉ làm task được giao**, chỉ sửa file trong phạm vi task.
3. **Mỗi lúc chỉ một AI sửa code** trong cùng một workspace.
4. **Người làm không tự duyệt.** Review và đóng lỗi phải do AI khác.
5. **Dừng ở mỗi cổng duyệt** (G0 đến G5) và chờ Hoàng đồng ý.
6. **Không sửa hoặc xóa test chỉ để test chạy qua.**
7. **Không báo "Đạt" nếu chưa thực sự chạy.** Phải kèm lệnh đã chạy và kết quả.
8. **Chỉ Backend được đổi schema database**, và phải có task ghi rõ.
9. **Không dùng database thật, dữ liệu khách thật.** Chỉ dùng môi trường thử nghiệm.
10. **Không ghi mật khẩu, key vào code hoặc tài liệu.** Không đọc hay in nội dung file `.env`.

## Phải hỏi Hoàng trước khi
- `git push`, merge vào `main`, deploy
- Xóa file, reset hoặc xóa dữ liệu, chạy migration có xóa cột hoặc bảng
- `git reset --hard`, `git clean`, `git restore`, mọi lệnh có `--force`
- Thêm thư viện mới hoặc dịch vụ trả phí
- Đổi yêu cầu đã duyệt

## Khi làm xong một task
1. Chạy test liên quan
2. Cập nhật trạng thái trong `TASKS.md`
3. Ghi phiếu bàn giao theo mẫu
4. Commit: `<loại>(<mã task>): <mô tả ngắn>`, ví dụ `feat(T-012): them man hinh goi mon`

## Lệnh của dự án
Điền ở Giai đoạn 0, lấy từ `package.json`, không đoán.
- Cài đặt: `npm install`
- Chạy thử: `npm run dev`
- Chạy test: `npm test`
- Kiểm tra code (lint, type check): `npm run lint` và `npm run typecheck`
