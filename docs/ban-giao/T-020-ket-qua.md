# Phiếu bàn giao T-020 ngày 22/12/2026

**Task** T-020 | **Từ** Codex | **Đến** Claude review và Antigravity kiểm tra độc lập

## Đã làm

- API-20, 21, 22, 23, 30, 31, 50 và 51. Kiểm quyền trước khi đọc đầu vào, kiểm lại phiên trong giao dịch trước khi nhận khóa hoặc trả kết quả cũ. Thu ngân chỉ xem đơn đang mở, đơn tạo hoặc thu trong ca đang mở. Chi tiết ngoài phạm vi trả 404. API-21 từ chối mọi trường `discount`.
- Đọc giá, tên, cỡ và topping sau khi khóa thực đơn. Cộng tiền bằng `bigint`, chặn vượt 2.147.483.647 đ. Lưu ảnh món theo lượt, ghi nhật ký trong giao dịch, chỉ phát sự kiện sau khi ghi thành công và không phát lại khi gửi trùng.
- Khóa ca mở bằng `FOR SHARE`, tiếp theo là khu, bàn, đơn, nhóm món, món, cỡ và topping. Tạo đơn trả trước ở trạng thái PAID rồi ghi món, topping và khoản thu trong cùng giao dịch. Đơn bàn giao giữ ca tạo, tiền thuộc ca thu. Giữ nguyên schema, migration và trigger BUG-016.
- Thử qua route với phiên riêng và PostgreSQL cục bộ. Kiểm hai thu ngân mở ca, tranh bàn, thu tiền, gửi trùng, đổi người, đổi nội dung hoặc đường dẫn, đổi giá, báo hết đồng thời, ẩn số sổ ca mở, tiền thối và trả kết hợp. Đã quan sát giao dịch tạo đơn chờ khóa món trong PostgreSQL.

## File đã sửa

- `src/app/api/v1/pos.ts` và các `route.ts` ở `orders`, `orders/reserve-code`, `orders/[id]`, `orders/[id]/items`, `orders/[id]/pay`, `shifts/current`, `shifts/open`, `store`.
- `src/modules/orders/{codes,money,pricing,read,schemas,service}.ts`, `src/modules/shifts/{schemas,service}.ts`, `src/modules/store/{schemas,service}.ts`, `src/modules/floor/service.ts`.
- `src/server/{events,idempotency,pos-command,staff}.ts`.
- `tests/pos-money.test.ts`, `tests/integration/pos.ts` và `tests/integration/pos-{payments,races,review,shifts,stock}.test.ts`.
- Vòng 1 cập nhật quy tắc giữ mã ở mục 5 dòng 64 trong [thiết kế dữ liệu](../thiet-ke/THIET-KE-DU-LIEU.md).
- Hai cột kết quả và trạng thái trong [kế hoạch kiểm thử](../thiet-ke/KE-HOACH-TEST.md) và phiếu này.

## Lệnh đã chạy và kết quả

| Lệnh | Mã thoát | Kết quả |
|---|---:|---|
| `npx next typegen` và `npx tsc --noEmit` | 0 | Sinh kiểu và kiểm tra mã ban đầu |
| `node .local-db/check-nhanh.mjs` lần đầu | 1 | Integration 36 qua, 7 lỗi, 7 bị bỏ qua do khởi tạo thất bại. Hàm dùng chung kiểm cả id rỗng do bộ thử truyền vào tuyến tĩnh. Đã tách tuyến có id và giữ nguyên kiểm tra đầu vào |
| `npm run test:integration -- pos-` | 0 | 15/15 sau sửa, trước khi bổ sung hai ca thử |
| `node .local-db/check-nhanh.mjs` trước review | 0 | Generate, lint, typecheck, unit, integration và build đều mã 0. Unit 10/10 trong 2 file, tích hợp 52/52 trong 12 file, không bỏ qua. Build sinh 29/29 trang |
| `npm run test:integration -- pos-payments --reporter=verbose` | 0 | 5/5. TC-047 có 10 lần mỗi kiểu thanh toán, trung vị 21 ms từ tạo yêu cầu đến nhận phản hồi tạo đơn, không lần nào vượt 30 giây hoặc lệch giờ ngược |

Log lần chạy đủ ở `.local-db/check-logs`. TC-010, 012–017, 025 và 037 đã qua phần API. TC-006, 009, 027, 038–040, 046 và 047 mới có bằng chứng một phần. Chưa tự duyệt.

### Sửa theo review vòng 1

`node .local-db/check-nhanh.mjs` trả mã 0. Generate, lint, typecheck, unit, integration và build đều trả 0. Có 10/10 kiểm thử đơn vị, 55/55 kiểm thử tích hợp trong 13 file và 29/29 trang được tạo. Ba kiểm thử mới nằm trong `tests/integration/pos-review.test.ts`.

- BUG-022 kiểm tại 00:00:01 giờ Việt Nam. Mã hôm nay và hôm qua tạo được đơn PAID, mã hôm kia, sai người và dùng lại đều bị từ chối với 409 ORDER_CODE_INVALID.
- BUG-023 kiểm giới hạn 100 ký tự cho mã định danh, mã tham chiếu, từ khóa tìm kiếm và 20 phần tử cho danh sách topping. Đúng giới hạn được xử lý, vượt một ký tự hoặc một phần tử trả 400.
- TC-017 bổ sung 5 vòng gọi thêm và thu đồng thời. Mỗi vòng đúng một 200 và một 409. Nếu gọi thêm thắng, kiểm chưa thu tiền rồi thu theo phiên bản mới. Cuối mỗi vòng có đúng một khoản thu, tổng dòng bằng tổng đơn và bằng khoản thu, 120.000 hoặc 140.000 đ.

Chờ Claude kiểm tra lại BUG-022, BUG-023 và quyết định đóng lỗi.

## Assumption

- API-20 trả 200 và cho giữ mã trước khi mở ca. Mã chỉ dùng cho trả trước. Theo DEC-026, API-21 nhận mã chưa dùng của đúng người trong hôm nay và hôm qua theo ngày Việt Nam. Mã cũ hơn, đã dùng, sai người hoặc hết dải trả 409 ORDER_CODE_INVALID. Doanh thu tính theo giờ thu. API-51 trả 200 cùng cấu trúc API-50.
- Tại bàn cần bàn trống đang dùng, kể cả trả trước. Trả trước lưu id và tên theo CHECK hiện có, bàn vẫn trống sau khi thu. Nhóm ẩn không nhận món mới. Mỗi phương thức chỉ có một khoản theo ràng buộc duy nhất của bảng thanh toán.
- API-22 lọc ngày theo giờ gửi đơn tại Việt Nam. Tìm theo mã đơn hoặc tên bàn. Đếm số lượng chưa hủy. Trang mặc định 20, tối đa 100. Đơn tạo ca trước và thu ca này vẫn in lại được theo DEC-009 và DEC-024.
- API-31 trả chuỗi rỗng nếu thiếu tên hoặc địa chỉ và trả `vietQr: null` nếu thiếu bất kỳ trường ngân hàng nào.

## Chưa làm / rủi ro

- TC-047 chỉ đo API trong tiến trình thử, chưa đo thao tác tại quầy. Chưa thử in, tạo QR, giao diện, SSE hoặc chốt ca thật. Đổi ca trong test dùng dữ liệu giả lập trực tiếp ở PostgreSQL. TC-046 chạy lại các thử nghiệm bảo vệ sổ hiện có, chưa thử riêng vai có quyền DML.
- Khóa cấp mã theo ngày giữ đến khi giao dịch kết thúc. Cần theo dõi khi thử tải nhiều quầy. Nếu khách đã chuyển khoản và mã quá hạn, cần đối soát trước khi thu lại.
- Không làm chức năng T-022, T-030, T-040. Không commit, không thay trạng thái TASKS hoặc tự đóng lỗi.

## Cần người nhận chú ý

- T-021 dùng kiểu và schema trong các mô-đun đơn, ca, quán. Khi gửi lại sau mất phản hồi, giữ nguyên khóa, mã và giờ bắt đầu. Khi nhận lỗi 409 do sửa đồng thời, tải lại đơn.
- T-040 dùng lại `lockShiftChange(tx)` với khóa tư vấn (1002, 1) trước khi khóa ca để chốt. T-022 dùng lại thứ tự khóa, tính lại tiền và ghi nhật ký khi thay đổi giảm giá.
- Claude rà phạm vi ca theo DEC-024 và các Assumption. Antigravity kiểm tra độc lập trước nghiệm thu.
