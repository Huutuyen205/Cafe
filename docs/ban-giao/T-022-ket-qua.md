# Phiếu bàn giao T-022 ngày 22/12/2026

**Task** T-022 | **Từ** Codex | **Đến** Claude review và Antigravity kiểm tra độc lập

## Đã làm

- API-21 nhận giảm giá khi trả trước. API-24 đến 29 hỗ trợ giảm và gỡ giảm, hủy dòng hoặc đơn, chuyển bàn, tách và gộp. Trả về `{ order }`, khi tách có thêm `newOrder`, khi gộp trả đơn đích.
- Dùng lại kiểm phiên và khóa gửi trước khi kiểm PIN. Người đủ quyền tự duyệt được ghi là người duyệt. Xác thực PIN trong giao dịch riêng, kiểm lại người duyệt trong giao dịch ghi trước khi khóa ca. Tính lại mức duyệt trên giá đã khóa. Kiểm thử đã quan sát giao dịch chờ khóa món, sau khi giá giảm máy chủ từ chối quản lý với 403.
- Khóa khu, bàn rồi đơn theo thứ tự mã tăng dần trong từng nhóm. Khóa dòng trước khi đọc tiến độ để tách. Phần tách giữ gốc, giá, topping và các mốc pha. Khi chuyển bàn giữ giảm giá. Đổi món gỡ giảm và ghi nhật ký. Sự kiện chỉ phát sau khi giao dịch thành công.
- Ghi số tiền trước hủy và trước gộp. Hủy toàn đơn chỉ cập nhật dòng còn hiệu lực. Giữ nguyên schema, CHECK và trigger BUG-016.

## File đã sửa

- `src/app/api/v1/pos.ts` và các `route.ts` trong `src/app/api/v1/orders/[id]/` tại `discount`, `items/[itemId]/void`, `void`, `transfer`, `split`, `merge`.
- `src/modules/floor/service.ts`, `src/modules/orders/{changes,discount,locks,pricing,schemas,seating,service}.ts`.
- `tests/integration/{pos,edits,discount.test,edit-races.test,seating.test}.ts`.
- Hai cột cuối TC-018 đến 024 và TC-042 trong [kế hoạch kiểm thử](../thiet-ke/KE-HOACH-TEST.md) và phiếu này.

## Lệnh đã chạy và kết quả

- `npm run typecheck` tạo kiểu thành công. Lần đầu `node .local-db/check-nhanh.mjs` trả mã 1, 49 kiểm thử đơn vị và 68 tích hợp qua. `npm run lint` báo thừa import AppError. Đã bỏ import và bổ sung hai kiểm thử.
- Lần cuối `node .local-db/check-nhanh.mjs` trả mã 0. Generate, lint, typecheck và build đều mã 0. Qua 49/49 kiểm thử đơn vị trong 6 tệp và 70/70 kiểm thử tích hợp trong 16 tệp. Tổng 119/119. Dùng PostgreSQL thử nghiệm cục bộ.
- `git diff --check` không phát hiện lỗi khoảng trắng. Git có cảnh báo chuyển LF sang CRLF.

## Chưa làm / rủi ro

- TC-042 mới thử tranh chấp giữa các thao tác đơn. Cần T-040 để thử chốt ca đồng thời và báo cáo API-57. Chưa kiểm giao diện, màn hình pha chế hoặc hoàn tiền.
- **Assumption về giảm 100%**. Giữ công thức mục 4 của task và CHECK hiện tại. Khi số giảm bằng tạm tính, mảng thanh toán rỗng, đơn PAID có ca thu như đã thử ở 120.000 đ. Nếu phần lẻ của tạm tính từ 1 đến 499 đ, công thức làm tròn xuống ngay cả khi nhập 100%. Ví dụ 1.200 đ chỉ giảm 1.000 đ và còn 200 đ. Yêu cầu luôn về 0 trong trường hợp này xung đột với CHECK. Cần Claude đối chiếu trước khi chốt.

## Cần người nhận chú ý

- **Assumption cho API-57**. Dòng đã hủy ở lại đơn nguồn MERGED với mã dòng và thời điểm cũ. Chỉ chuyển dòng còn hiệu lực và đánh số lượt sau lượt cuối đích. Đọc nhật ký ORDER_ITEM_VOID cho mỗi lần hủy lẻ kể cả nguồn MERGED, ORDER_VOID cho lần hủy cả đơn hoặc dòng cuối. Không đếm thêm các dòng hủy cùng lần hủy đơn. Trường amount lấy giá trị dòng hoặc tạm tính còn lại trước hủy, total lưu cả tổng sau giảm trước thao tác.
- **Assumption khi tách**. Dòng chuyển hết giữ mã. Dòng tách một phần lấy originItemId cũ nếu có, nếu chưa có thì lấy mã dòng gốc.
- Chờ Claude review và Antigravity kiểm tra độc lập. Chưa tự duyệt, chưa commit.
