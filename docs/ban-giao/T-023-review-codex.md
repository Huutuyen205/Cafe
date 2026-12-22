# Phiếu review T-023 và BUG-036 ngày 22/12/2026

**Task** T-023 | **Từ** Codex | **Đến** Claude và Antigravity

**Kết luận — Cần sửa.** Ưu tiên ngăn dùng lại PIN cho mức giảm mới, ngăn gửi khi chưa lưu được khóa và tránh hiện mã chuyển khoản sai số tiền. BUG-036 qua kiểm tra độc lập ở cả ba trạng thái.

## Đã làm

Đọc đặc tả T-023, phiếu bàn giao, mục 3.6 và 3.7 của đặc tả màn hình, DEC-030, 033, 035 và mã gọi thực tế. Thử trên trình duyệt Orca với ứng dụng cục bộ cổng 3217. Dùng dữ liệu thử, không ghi PIN hay mật khẩu. Các vị trí dưới đây tính từ `src/`, tên tệp giao diện ngắn nằm trong `components/pos/`.

| Quy tắc | Kết quả | Đối chiếu nơi gọi và bằng chứng |
|---|---|---|
| 1. Lỗi duyệt | Cần sửa | `app/pos/page.tsx:1676–1729`, `modules/orders/pos-state.ts:95–150`, `use-pos-edit-actions.ts:487–522`. PIN sai thật trả 401, màn hình vẫn ở POS, còn 4 lượt, giữ giỏ, khoản thu và mã. Giả lập 429 trên hủy món theo lockedUntil thấy đếm từ 7 xuống 5 giây. Lỗi 403 sau tải lại bị mất thông báo, BUG-038. |
| 2. PIN và gửi lại | Cần sửa | `modules/orders/pos-utils.ts:794,818–823`, `modules/orders/pos-edit-rules.ts:510–589`, `page.tsx:2193–2229`. Không thấy PIN trong phiên lưu, URL hoặc lệnh ghi log của luồng này. Ô mật khẩu tắt tự điền. Đóng hẳn hộp giảm rồi mở lại thấy 0 số. Đổi mức hoặc ẩn ô rồi hiện lại vẫn có PIN cũ, BUG-037. |
| 3. Khóa gửi | Cần sửa | `use-pos-edit-actions.ts:276–484` chuyển giảm/gỡ, hủy dòng, hủy đơn, chuyển, tách, gộp vào `page.tsx:1635–1709,1799–1814,1969–1975`. Có lưu trước fetch, giữ khi mất phản hồi và 503. Bỏ khóa nếu thay nhãn 400 hoặc không lưu được khi hết dung lượng. |
| 4. Quyền và phép tính | Đạt | `discount-modal.tsx:118–160`, `use-pos-edit-actions.ts:279–311,348–401`, `page.tsx:2342–2346,2961–2966`. Đã đối chiếu 16.096 ca, không lệch tiền hoặc mức duyệt. Quản lý 20% không cần PIN, 21% chỉ thấy chủ quán. Chủ quán duyệt 100% không PIN. Thu ngân cần duyệt. |
| 5. Trả trước | Cần sửa | `page.tsx:727–742,1286–1298,2188–2229,2943–2983`, `payment-modal.tsx:147–180,958–988`. Một khoản VietQR cập nhật đúng, kiểm cả trường số tiền trong dữ liệu mã. Tăng số lượng gỡ giảm có báo. Giảm hết 20.000 đ gửi mảng rỗng, hóa đơn 0 đ hiện lý do. Còn lỗi PIN, QR kết hợp và lời xác nhận chuyển trả sau. |
| 6. Món chưa gửi | Đạt | `pos-order-panel.tsx:1063–1078`, `use-pos-edit-actions.ts:136–257,276,325,348,408,434,461`, `modules/orders/pos-state.ts:557–578`. Thêm bánh chuối vào đơn đã giảm, thấy khóa các nút kể cả gỡ và hủy dòng, giải thích phải gửi hoặc xóa nháp. |
| 7. Tác vụ bàn và cảnh báo | Cần sửa ở biên làm tròn 0 đ | `table-operation-modal.tsx:128–164,418–429,557–592,667–769`, `use-pos-edit-actions.ts:461–483`, `void-modal.tsx:313–346`. Tách 2/2 bị chặn, gợi ý chuyển. Gộp hiện 40.000 + 40.000 trước giảm dù phải thu nguồn chỉ 36.000. Đích vừa thêm món từ phiên bản 1 lên 2 trả 409, báo tải lại, không gộp nhầm. Có cảnh báo gỡ, hủy dòng cuối và giữ giảm khi chuyển. Xem ngoại lệ bên dưới. |
| 8. Phản hồi chậm, máy khác gộp | Đạt | `page.tsx:634–698,774–792,1642–1646,1812,2247–2249`, `pos-order-panel.tsx:671–692`. Kiểm thứ tự yêu cầu, ngữ cảnh, mã đơn và phiên bản. Trì hoãn chuyển 1,6 giây, bấm lần hai bị khóa, đúng một lệnh 200 chuyển B01 sang B05, vẫn 36.000. Gộp qua yêu cầu riêng khi còn nháp, đứng nguyên ở nguồn, hiện nút mở đích. |
| 9. Hộp thoại | Cần sửa | `discount-modal.tsx:100`, `void-modal.tsx:87`, `table-operation-modal.tsx:68`, `remove-discount-modal.tsx:34`, `payment-modal.tsx:144` dùng useModalFocus. Bấm nền không đóng hộp giảm. Không thấy tràn ngang trong các màn đã đo ở 390 px. Nút Gỡ hẹp và ô nhập lại trùng id. |

## Lỗi và cách tái hiện

1. **Cao — BUG-037, tái sử dụng PIN.** Thu ngân lấy bánh 20.000, giảm 10%, mở thu tiền, chọn VietQR và nhập PIN chủ quán. Giả lập phản hồi GET thực đơn đổi giá bánh thành 27.000. Giảm bị gỡ, khoản và mã từ 18.000 lên 27.000, ô PIN biến mất. Áp 20% ngay trong hộp thu, mã đúng 22.000 nhưng ô hiện lại đủ 6 số và cho xác nhận. Đổi tiếp sang 100%, chặn yêu cầu trước máy chủ và quan sát thân gửi vẫn có đủ 6 số. **Cũng xảy ra trên đơn mở** khi quản lý nhập PIN ở 21%, chọn 20% rồi 100%. `payment-modal.tsx:132–138,361–384,973–988`, `discount-modal.tsx:89–94,127–148,368–389` giữ giá trị theo bộ đếm lỗi. Cần xóa khi thay đổi điều kiện duyệt, người duyệt, mức, lý do, giá hoặc ẩn ô. Kiểm tương tự ở `void-modal.tsx:75–80,443–445`.
2. **Cao — có thể thu trùng khi không lưu được khóa.** `modules/orders/pos-utils.ts:818–824` bỏ qua lỗi ghi, `page.tsx:1655–1669` vẫn gửi. Tạo giỏ bánh 20.000, mở thu tiền, giả lập Storage.setItem ném QuotaExceededError, cho API-21 ghi thật rồi làm mất phản hồi. Đã thấy 201 trong khi khóa chưa nằm trong phiên. Tải lại thấy giỏ cũ với nút thu mới, không có Gửi lại cùng khóa. Không thu lần hai. Đây là rủi ro của cơ chế dùng chung, có từ trước T-023. Nên báo và chặn gửi khi không thể lưu yêu cầu.
3. **Cao — trả kết hợp hiện QR thừa tiền.** `payment-modal.tsx:147–180,554–564,704,721,958`. Giỏ 70.000, chọn trả kết hợp, nhập tiền mặt 25.000, VietQR gợi ý 45.000. Áp giảm 10% trong hộp, tổng 63.000 nhưng mã quét vẫn 45.000 thay vì 38.000. Đã thấy cảnh báo lệch và nút thu bị khóa, khách vẫn có thể quét trả thừa 7.000. Nên cập nhật khoản tự gợi ý, ẩn mã khi tổng khoản chưa khớp.
4. **Trung bình — BUG-038.** Mất mạng trước khi ghi API-21 hoặc 503 lúc hủy dòng, tải lại để không còn hộp mở. Gửi lại không PIN, nhập lại rồi giả lập lần lượt 403 APPROVER_LOCKED_OR_NO_PIN và APPROVER_ROLE_INSUFFICIENT. Cả hai lần khung biến mất, không còn khóa, không có lý do trên POS. `pos-state.ts:110–123` xóa yêu cầu, `use-pos-edit-actions.ts:505` chỉ đặt pinError trong khung đã mất. Cần báo lỗi ở bảng đơn khi không còn hộp.
5. **Thấp — BUG-039.** Với PIN rỗng, cả bốn API thật 21, 24, 25 và 26 trả 400 VALIDATION_ERROR có chữ PIN. Sau mất mạng trước khi ghi giảm, giả lập cùng lỗi với câu “Mã duyệt phải gồm 6 số”. `pos-state.ts:139–150` dựa vào /PIN/i nên mất khóa và không hiện nhập lại. Có hiện câu lỗi, không mất hoàn toàn thông báo. Nên dùng dấu hiệu có cấu trúc ổn định.
6. **Thấp — hồi quy lời xác nhận BUG-033.** Giữ VietQR, giỏ hai bánh có giảm 10%, chọn Tại bàn rồi Trả sau. `confirm-discard-modal.tsx:103–123` nói chỉ bỏ mã, `page.tsx:3208–3219` bỏ cả giảm. Đã thấy giữ 2 món nhưng từ 63.000 trở lại 70.000. Cần nói rõ phải duyệt lại.
7. **Thấp — giảm 0 đ sau làm tròn, phát hiện qua mã.** Đơn mở 40.000 giảm 1% hợp lệ, số giảm 0 theo BR-02. `pos-order-panel.tsx:997–1033,1063` ẩn nút Gỡ và cảnh báo gọi thêm. `table-operation-modal.tsx:418`, `void-modal.tsx:335` bỏ cảnh báo. Nên xét discountType khác null như khi gộp ở `pos-edit-rules.ts:371–372`. Chưa dựng riêng trên trình duyệt.
8. **Thấp — vùng chạm và nhãn nhập lại.** Giảm đơn rồi đo nút Gỡ, thấy 39 × 44 px tại `pos-order-panel.tsx:1038,1129`. Khi thăm dò giảm chưa ghi với hộp mở, có hai phần tử id uncertain-retry-pin ở bảng đơn và hộp (`pos-order-panel.tsx:566`, `discount-modal.tsx:236`, `uncertain-pin-retry-box.tsx:94–101`). Chọn theo id đi vào ô nền, ở 390 px ô nền có chiều rộng 0. Cần tối thiểu 44 × 44 và id riêng hoặc chỉ dựng một ô.

## Hồi quy và phạm vi đã thử

- **BUG-024, 026** — Sau mất phản hồi giảm, cảnh báo khi đăng xuất. 401 hết phiên giả lập khi gửi lại vẫn giữ khóa, đăng nhập lại cùng quản lý gửi đúng khóa, nhận 200. API-21 thật đã ghi, gửi lại cùng khóa và người duyệt không PIN nhận lại 201. API-24 chưa ghi, chuỗi mất mạng, 400 rồi nhập lại thành công 200 dùng cùng khóa và người duyệt.
- **BUG-025, 027, 028, 034, 035** — Máy khác mở B05, giữ giỏ và cảnh báo. Đổi sang B02 có khách hỏi trước khi bỏ giỏ và mã. Tải lại hai lần giữ món gọi thêm và mã đơn. Chọn món sau khi gộp hỏi trước khi bỏ nháp. Đóng chọn bàn giữ mode=dine-in. Nhánh GET 404 và GET chậm đối chiếu mã và test tự động.
- **BUG-029, 030, 031, 032, 033** — Đăng xuất từ sơ đồ hết bản nháp. Trì hoãn trả mã 1,8 giây, xóa giỏ và tạo giỏ mới, không nhận mã cũ. Nhấn Tab 5 lần ở từng hộp thu và hóa đơn, tiêu điểm vẫn trong hộp. Gợi ý khoản thứ hai đúng lúc sửa khoản đầu. Xem lỗi QR và BUG-033 phía trên.
- **BUG-036** — Yêu cầu riêng gộp, hủy, thu xong đơn đang xem đều hiện “Đã gộp”, “Đã hủy”, “Đã thanh toán”. Không thấy mã trạng thái tiếng Anh. Đã thử cả lời nhắc bỏ nháp sau khi gộp.

## File đã sửa

- `tests/pos-discount-parity.test.ts` và phiếu này. Không chỉnh src, BUGS.md hay dữ liệu ngoài cụm thử.

## Lệnh đã chạy và kết quả

- `npm run test:unit -- tests/pos-discount-parity.test.ts` qua 1/1. Mẫu giả ngẫu nhiên có hạt giống cố định, 2.012 tạm tính × 8 mức, gồm 20%, 21%, 31.000 và 31.001 trên 155.000, tiền lẻ DEC-035 và giới hạn số nguyên.
- `node --import tsx scripts/dev-local.ts --port 3217` chạy đúng chương trình của dev:local. Dừng bằng tín hiệu stop qua stdin trước khi kiểm tra đầy đủ, tiến trình kết thúc mã 1 khi ngắt. Đã xác minh cổng đóng.
- `node .local-db/check-nhanh.mjs` mã 0. Generate, lint, typecheck, build đều mã 0. 71/71 kiểm thử đơn vị trong 8 tệp và 70/70 tích hợp trong 16 tệp, tổng 141/141. Sau cùng thử kết nối 127.0.0.1 cổng 3217 và 52882 đều ECONNREFUSED, số tiến trình postgres bằng 0.

## Chưa làm / rủi ro và điều cần chú ý

Đã dùng cả O, M, C ở 1280 và 390 px, chia kịch bản theo vai, chưa lặp toàn bộ tổ hợp. Dùng yêu cầu API tách khỏi thao tác màn hình để mô phỏng máy khác, không có hai thiết bị vật lý. Giá đổi, hết phiên, 403, 429, 503, lỗi lưu và mất phản hồi được giả lập trong trình duyệt. Không chờ hết 5 phút khóa thật, không thử riêng hết giờ ghi, không chuyển khoản hoặc in vật lý. Chưa đo thời gian bán ba món độc lập. Đề nghị Antigravity sửa và kiểm lại trước khi duyệt T-023.
