# Bàn giao T-030: API pha chế và sự kiện

- Người làm: Claude. Ngày 23/12/2026.
- Phục vụ: E03-REQ-01 đến 07, BR-16, INV-3, DEC-013, DEC-036.

## Đã làm

- API-40 trả hàng đợi theo lượt gọi, phiếu cũ trước. Đọc bằng một câu lệnh nên tách hoặc gộp cùng lúc không làm mất hay nhân đôi phiếu. Đơn đã thu vẫn hiện tới khi pha xong. Không trả tiền.
- Món hủy hiện đủ 10 phút, kể cả món cuối của phiếu và món hủy còn nằm ở đơn nguồn đã gộp.
- API-41 chỉ cho đi tới từng bước, tất cả hoặc không gì. API-42 chỉ ghi giờ nhận lần đầu.
- API-43 gửi loại sự kiện, tự dọn khi trình duyệt ngắt hoặc treo, kiểm lại phiên mỗi 12 giây, chờ tối đa 3 giây.
- API-13 báo hết món đã có từ T-011, chỉ bổ sung kiểm thử sự kiện.
- Không đổi schema, không thêm thư viện.

## File

- Mới: `src/modules/kds/{schemas,service}.ts`, `src/server/event-stream.ts`, `src/app/api/v1/kds/{queue,items,ack}/route.ts`, `src/app/api/v1/events/stream/route.ts`, `tests/integration/{kds,event-stream}.test.ts`.
- Sửa: `src/app/api/v1/pos.ts` (nhận danh sách vai trò, mặc định như cũ), `tests/integration/pos.ts`, `docs/thiet-ke/HOP-DONG-API.md`.

## Lệnh đã chạy và kết quả

- `npx vitest run --config vitest.integration.ts tests/integration/kds.test.ts tests/integration/event-stream.test.ts`: mã 0, 12/12.
- `node .local-db/check-nhanh.mjs`: mã 0. Generate, lint, typecheck, build đều mã 0. Đơn vị 81/81, tích hợp 82/82.
- `git diff --check`: mã 0.

## Vòng sửa 1 sau review của Codex

- BUG-045: không kiểm được phiên thì đóng kết nối.
- BUG-046: mỗi luồng chỉ một lần kiểm đang chạy, có thời hạn 3 giây ở cả ứng dụng và database (`statement_timeout`).
- BUG-047: thêm ca tách và thu tiền cùng lúc với pha chế, đủ bốn vai trò, thu hồi, hết hạn, khóa tài khoản, đổi vai trò.
- Giờ của phiếu lấy thẳng giá trị nhỏ nhất từ SQL.
- `node .local-db/check-nhanh.mjs`: mã 0, đơn vị 81/81, tích hợp 85/85. Tạm bỏ cách sửa BUG-045, 046 thì đúng hai ca mới báo lỗi, sau đó đã trả lại mã.

## Vòng sửa 2

- BUG-046: `src/server/db.ts` giới hạn chờ kết nối 5 giây cho cả nhóm. Áp dụng cho mọi API: khi database quá tải, yêu cầu báo lỗi sau 5 giây thay vì chờ mãi. Thêm ca giữ đủ 10 kết nối, luồng vẫn đóng và lượt chờ rời hàng đợi. Bỏ giới hạn thì ca này báo lỗi.
- BUG-047: sửa tên ca cũ, kiểm thêm mã trả về của ACK khi tách.
- `node .local-db/check-nhanh.mjs`: mã 0, đơn vị 81/81, tích hợp 86/86. Sau đó chỉ thêm kiểm tra mã ACK và chạy lại kds.test.ts.

## Chưa làm / rủi ro

- Antigravity đã đo 200 lượt mỗi chế độ, thử hai tiến trình và SSE trên trình duyệt trước vòng sửa 1, xem docs/ban-giao/T-030-kiem-antigravity.md.
- Sự kiện chỉ truyền trong một tiến trình máy chủ. Nhiều tiến trình thì dựa vào tải lại định kỳ.

## Người nhận chú ý (T-031)

- KDS tải lại mỗi 1,5 giây (DEC-013), POS 2 giây, kể cả khi SSE đang mở.
- Chỉ báo nhận các món `acked: false` đang hiện. Mỗi lần tối đa 50 món, chia nhỏ nếu nhiều hơn.
- Bước "Xong cả phiếu" chỉ gửi món IN_PROGRESS. Bấm lặp sẽ nhận 409 INVALID_TRANSITION, khi đó tải lại hàng đợi.
