# Review độc lập BUG-018 và BUG-066 tại ee588ea

Task: T-050 | Từ: Codex | Đến: Claude | 23/12/2026

## Đã làm

**BUG-018 chưa đạt đầy đủ.** Mức thấp. Trong `src/modules/auth/schemas.ts:23-27`, bước `.trim()` chạy trước khi kiểm tra nhóm ký tự điều khiển Cc. Đã tái hiện bằng biểu thức Node bên dưới, tab đầu tên và xuống dòng cuối tên bị bỏ và tên còn lại hợp lệ. Theo mã, yêu cầu sẽ đi tiếp đến xác thực và có thể tính một lần sai thay vì trả 400. Chưa gọi API cho hai trường hợp này. Đề nghị kiểm tra Cc trên chuỗi gốc trước khi cắt khoảng trắng.

| Hạng mục | Kết quả và bằng chứng |
|---|---|
| Lỗi 500 | Đạt với NUL giữa tên và BEL cuối tên, cả hai trả 400 trong hai lượt chạy trọn vẹn. LoginSchema chạy trước truy vấn. Không thấy đường 500 khác do Cc. Chưa thể bảo đảm mọi lỗi đều khác 500 vì src/server/errors.ts vẫn trả 500 cho ngoại lệ bất ngờ, chẳng hạn lỗi kết nối hoặc hết hạn giao dịch. Chưa tái hiện 500. |
| Tên lạ và tên thật sai mật khẩu | Đạt trong phạm vi đo. Cùng trả 401 AUTH_INVALID_CREDENTIALS, cùng thông báo trong src/app/api/v1/auth/login/route.ts:28–45. Test kiểm trạng thái và mã lỗi. Hai lượt qua ngưỡng thời gian. Truy vấn và ghi dữ liệu vẫn có thể tốn thời gian khác nhau. |
| Mã băm giả | Đạt qua đối chiếu route.ts:15,31 và src/server/crypto.ts:13–28. Phần đầu có 32 ký tự, phần sau có 128 ký tự hex tương ứng 64 byte. Qua các điều kiện trả sớm, chạy scrypt và so sánh đủ 64 byte. Không đo riêng số lần gọi. |
| Tài khoản bị quản lý khóa | Theo mã, sai mật khẩu vẫn đi cùng nhánh 401 và cùng chạy scrypt. Đúng mật khẩu mới trả 403 ACCOUNT_LOCKED, xác nhận trạng thái khi đã biết thông tin đúng. Chưa đo thời gian riêng cho nhóm này. |
| Khóa tạm | Đạt với TC-004. Năm lần sai đồng thời cho bốn 401 và một 429, đăng nhập đúng khi còn khóa vẫn 429, sau khi giả lập hết hạn trả 200. src/modules/auth/policy.ts:3–4,78–81 đặt ngưỡng 5 lần và 5 phút. Theo mã, tên lạ cũng ghi số lần sai. Khi đã khóa, checkLock trả 429 trước scrypt, kèm thời điểm hết khóa. Có thể nhận biết tên đang bị khóa tạm, chưa đủ kết luận tên có tài khoản. |

**Test thời gian chỉ đạt một phần, rủi ro thấp.** `tests/integration/auth.test.ts:218–233` so thời gian nhỏ nhất của bốn lượt mỗi nhóm, yêu cầu tên lạ vượt 60% tên thật. Có thể phát hiện việc bỏ hẳn scrypt khi nó chiếm phần lớn thời gian. Chưa chạy với mã cũ để chứng minh. Tên thật lặp lại, tên lạ luôn mới nên thao tác cập nhật và tạo bản ghi khác nhau. Tải máy lệch giữa hai nhóm có thể gây báo sai. Chi phí chung lớn hoặc tên lạ chậm hơn nhiều vẫn có thể qua. Nên kiểm tra trực tiếp cả hai nhánh đều thực hiện scrypt và giữ phép đo như kiểm tra bổ sung.

**BUG-066 đạt qua kiểm tra mã và định dạng số.** `src/modules/orders/service.ts:17,31,56,73`, `orders/changes.ts:19,34` và `shifts/service.ts:77` định dạng tiền theo vi-VN khi thu tiền, tạo đơn, thêm món, gỡ giảm giá và mở ca. Dòng mới có dạng “Thu 1.234.567 đ”. Mã ca chỉ lưu trong dữ liệu thanh toán, không ghép vào câu. Nhật ký cũ giữ nguyên. Trong src, parseAuditDetail ở modules/reports/report-client-rules.ts trả nguyên văn các câu này cho AuditDetailView. modules/reports/service.ts:51–62 chỉ đọc JSON cho ORDER_VOID và ORDER_ITEM_VOID. Không thấy nghiệp vụ phụ thuộc vào các câu đã đổi.

## File đã sửa

Chỉ tạo `docs/ban-giao/T-050-review-codex.md`.

## Lệnh đã chạy và kết quả

- `git show ee588ea -- src tests`, `git show ee588ea:<file>` cho các tệp nêu trên, `git grep -n -E 'vnd\(|\.detail\b' ee588ea -- src` và `git grep -A14 'function parseAuditDetail' ee588ea -- src` trả 0. HEAD là ee588ea. `git diff --name-only ee588ea -- src/modules/auth src/server src/app/api/v1/auth tests/integration/auth.test.ts` trả 0, không liệt kê tệp.
- `node -e "for(const s of ['\tabc','abc\n','a\tb','a\0b'])console.log(/^\P{Cc}+$/u.test(s.trim())); console.log((1234567).toLocaleString('vi-VN'))"` trả 0, lần lượt true, true, false, false và 1.234.567.
- `npx vitest run --config vitest.integration.ts tests/integration/auth.test.ts` trên cụm thử riêng. Lần 1 mã 1, qua 12/13 trong 14,82 giây. Lần 2 mã 0, qua 13/13 trong 14,97 giây. Lần 3 mã 0, qua 13/13 trong 14,11 giây.

## Chưa làm / rủi ro

Bộ lọc đầu ra lần đầu chỉ giữ tổng số, không xác định được ca lỗi. Hai lần sau không tái hiện nên chưa thể quy lỗi cho phép đo thời gian. Chưa thử giao diện hoặc chạy kiểm thử đơn hàng và ca.

## Cần người nhận chú ý

Giữ BUG-018 mở để xử lý ký tự điều khiển ở hai đầu tên. BUG-066 có thể chuyển sang xác nhận trên dòng nhật ký mới khi UAT.

## Kiểm lại

**Đạt trong phạm vi test băm của BUG-018** tại `456a75a`.

**Đã chạy** 3 lượt nối tiếp bằng `npx vitest run --config vitest.integration.ts tests/integration/auth.test.ts`.

| Lượt | Mã thoát | Số ca đạt |
|---|---|---|
| 1 | 0 | 13/13 |
| 2 | 0 | 13/13 |
| 3 | 0 | 13/13 |

**Đọc mã** cho thấy test xóa lịch sử gọi trước mỗi yêu cầu, kiểm tra HTTP 401 và `AUTH_INVALID_CREDENTIALS`, rồi yêu cầu đúng một lần gọi `scrypt` với đầu vào đã gửi và độ dài khóa 64 byte cho cả tên có và không có tài khoản. Test không đo thời gian và không chứng minh hai phản hồi nhanh như nhau.

Mock `node:crypto` giữ các hàm khác và chuyển tiếp cho `scrypt` thật với đủ bốn đối số mà `src/server/crypto.ts` đang dùng. Không thấy ca khác bị yếu đi. Nếu sau này thêm đối số tùy chọn cho `scrypt`, cần cập nhật hàm chuyển tiếp.

**Suy luận, chưa thử sửa mã**. Nếu luồng đăng nhập bỏ qua xác minh bằng mã băm giả khi không tìm thấy tài khoản và vẫn trả cùng lỗi, bộ đếm sẽ ghi 0 lần thay vì 1 nên test sẽ trượt.
