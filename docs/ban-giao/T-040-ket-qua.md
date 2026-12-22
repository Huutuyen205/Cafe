# Bàn giao T-040: API chốt ca, giải trình, báo cáo, nhật ký

- Người làm: Claude. Ngày 23/12/2026.
- Phục vụ: E04-REQ-01 đến 07, BR-13 đến 15, BR-21, DEC-012, DEC-036, BUG-017.

## Đã làm

- API-52 chốt ca mù. Chờ mọi lượt bán đang dở, tính tiền sổ, chụp bàn đang mở, đóng ca trong một giao dịch. Số sổ chỉ trả sau khi đóng, không sửa được số đếm.
- API-53 giải trình một lần, chỉ khi lệch trên 10.000 đ.
- API-54 lịch sử và chi tiết ca. Ca đang mở trả `null` ở các ô đối soát.
- API-55 đến 57 báo cáo doanh thu, món bán chạy, đơn và món hủy. API-58 nhật ký chỉ đọc. Bốn API này và API-54 chỉ cho chủ quán, quản lý.
- BUG-017: nhật ký ghi giá cũ, giá mới của món, cỡ, topping và đúng phần nhân sự đã đổi. Không ghi mật khẩu, PIN.
- Không đổi schema, không thêm thư viện. Giả định ở DEC-039 đến 042.

## File

- Mới: `src/modules/reports/{schemas,service}.ts`, `src/app/api/v1/shifts/{route.ts,current/close,[id],[id]/explanation}`, `src/app/api/v1/reports/{revenue,top-items,voids}`, `src/app/api/v1/audit-logs`, `tests/integration/{shift-close,reports}.test.ts`.
- Sửa: `src/modules/shifts/*`, `src/modules/catalog/service.ts`, `src/modules/orders/schemas.ts`, `src/app/api/v1/{pos.ts,catalog/handlers.ts,users/[id]/route.ts}`, `tests/integration/{pos,auth,catalog}`, hợp đồng API, kế hoạch test.

## Lệnh đã chạy và kết quả

- `node .local-db/check-nhanh.mjs`: mã 0. Generate, lint, typecheck, build 38/38 đều đạt. Đơn vị 99/99, tích hợp 100/100.
- `git diff --check`: mã 0.
- Tạm bỏ khóa ca khi chốt, đổi mốc nửa đêm, tính cả món hủy vào món bán chạy: test tương ứng đều báo lỗi. Đã trả lại mã và chạy lại đủ.

## Chưa làm / rủi ro

- Antigravity đã thử trên ứng dụng thật trước vòng sửa 1, xem docs/ban-giao/T-040-kiem-antigravity.md. Chưa đo tốc độ báo cáo với dữ liệu nhiều tháng.
- Quản lý xem báo cáo trong ca có thể tự cộng ra tiền sổ (DEC-039).
- Chốt ca chờ quá 5 giây vì giao dịch khác bị treo thì báo lỗi, ca vẫn mở, gửi lại cùng khóa được.
- Tổng báo cáo trên khoảng 9 triệu tỷ đồng có thể lệch 1 đ. Không xử lý vì ngoài quy mô quán.

## Vòng sửa 1 sau review của Codex

- BUG-052: mỗi khoản tiền mặt phải qua một khóa chung của ca và kiểm tổng trước khi ghi. Vượt giới hạn thì trả 400, không nêu số sổ, vẫn thu được bằng cách khác. Ca luôn chốt được.
- BUG-053: nhật ký hủy dùng đúng giờ hủy của đơn. Đo thực tế: Prisma lấy giờ lúc ghi nhật ký chứ không phải đầu giao dịch, nên trước khi sửa chỉ lệch vài chục mili giây, hiếm khi sai ngày.
- BUG-054: ca không tồn tại trả 404, ca đã đóng trả 409.
- BUG-017: nhật ký giá gồm mọi cỡ kèm trạng thái, kể cả cỡ ngừng bán. Thêm ca hai người cùng sửa giá.
- BUG-055: TC-044 tự tạo dữ liệu, chạy riêng đạt.
- Bổ sung theo góp ý: chốt gửi lặp cùng lúc, chốt đua đơn trả trước và gọi thêm món, mốc nửa đêm của lịch sử ca.
- `node .local-db/check-nhanh.mjs`: mã 0, đơn vị 99/99, tích hợp 103/103, build 38/38. Tạm bỏ khóa tiền mặt và giờ hủy thì đúng hai ca liên quan báo lỗi, đã trả lại mã.
