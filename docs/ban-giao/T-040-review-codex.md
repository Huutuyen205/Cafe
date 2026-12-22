# Review độc lập T-040 · Cần sửa

Task T-040 | Từ Codex | Đến Claude | 23/12/2026 | DEC-037

## Đã làm

Đối chiếu thay đổi so với HEAD và các tệp mới với API-50..58, mục 6 hợp đồng API, thiết kế dữ liệu mục 5, BR-13..15, BR-21 và DEC-012, 024, 036, 039..042. Chỉ tạo phiếu này.

## Lệnh đã chạy và kết quả

- `git status --short`, `git diff HEAD` theo nhóm tệp và đọc các tệp mới.
- `npx vitest run --config vitest.integration.ts tests/integration/shift-close.test.ts tests/integration/reports.test.ts tests/integration/auth.test.ts tests/integration/catalog.test.ts` qua 30/30 trên PostgreSQL thử nghiệm. Có cảnh báo của pg về gọi truy vấn khi truy vấn trước đang chạy.
- `npx vitest run --config vitest.integration.ts tests/integration/reports.test.ts -t TC-044` lỗi 1, bỏ qua 3. Dòng 76 nhận ba giá trị undefined.

## Cần người nhận chú ý

Các phát hiện 1–4 dựa trên đọc mã, chưa chạy các tình huống biên mô tả dưới đây. Phát hiện 5 đã tái hiện.

1. **Cao · Ca kẹt vĩnh viễn trong luồng API hiện có.** `src/modules/orders/service.ts:25-28,55,81`, `src/modules/shifts/service.ts:108-111`, `src/modules/orders/money.ts:4-6`. Mở với 2.147.480.000 đ rồi thu 10.000 đ tiền mặt. Cả hai số đều hợp lệ, nhưng sổ thành 2.147.490.000 đ. Mọi số đếm hợp lệ đều dẫn đến 400 khi tính sổ. Không thể hạ tiền đầu ca, sửa khoản đã thu hay mở ca tiếp. Claude đã nêu giới hạn này. Cần bảo đảm mọi ca được phép nhận tiền đều chốt được, kể cả hai khoản đồng thời và cả hai luồng trả trước, trả sau. Nếu giữ giới hạn DEC-041, phải kiểm tổng một cách tuần tự trước khi ghi nhận tiền mặt, không trả số sổ trong lỗi.

2. **Trung bình · API-57 ghi sai giờ và có thể xếp nhầm ngày hủy.** `src/modules/reports/service.ts:55-56,67`, `src/modules/orders/changes.ts:52,62`, `prisma/schema.prisma:87`. Bắt đầu hủy lúc 23 giờ 59 phút 59 giây giờ Việt Nam, chờ khóa đơn hai giây rồi hủy thành công. Nhật ký dùng CURRENT_TIMESTAMP của đầu giao dịch, còn giờ hủy trong dòng món và detail thuộc ngày sau. Báo cáo lọc, sắp xếp và trả giờ theo createdAt nên ngày sau thiếu dòng này. Dùng cùng mốc voidedAt cho cả ba việc theo thiết kế dữ liệu mục 5.6.

3. **Trung bình · BUG-017 chưa đủ nhật ký giá cỡ.** `src/modules/catalog/service.ts:80-87,114-116,155`, `src/modules/catalog/schemas.ts:7-9`. Dùng API-12 với priceVersion hiện hành, sửa phụ thu cỡ L đang INACTIVE từ 5.000 lên 9.000 đ, giữ trạng thái và các cỡ khác. Giá được lưu nhưng cả hai ảnh giá đều loại L nên không có PRICE_UPDATE. Nếu đồng thời đổi giá và ngừng bán L, nhật ký thiếu giá mới. Cần đối chiếu cỡ theo id và lưu giá hai phía khi đổi, kể cả cỡ ngừng bán.

4. **Thấp · API-52 sai mã lỗi với ca không tồn tại.** `src/modules/shifts/service.ts:105-108`, `tests/integration/shift-close.test.ts:76-77`. Gửi khóa mới, shiftId ca-khac chưa từng tồn tại và số đếm hợp lệ. Bài thử đã chạy xác nhận 409 SHIFT_NOT_OPEN, trái 404 NOT_FOUND ở `docs/thiet-ke/HOP-DONG-API.md:133`. Phân biệt ca đã đóng với id chưa tồn tại và kiểm cả hai.

5. **Trung bình · TC-044 phụ thuộc thứ tự chạy.** `tests/integration/reports.test.ts:69-76,95-97`. Chạy riêng như lệnh trên thì thiếu ba hóa đơn do TC-043 tạo, dừng trước bước thử gộp và hủy. Tạo dữ liệu nền riêng để có thể kiểm lại độc lập.

## Kết luận riêng về BUG-017

**Chưa nên đóng** vì mục 3. Với giá đang bán, khóa món trước đọc và kiểm priceVersion, khóa topping trước đọc giá cũ, khóa nhân sự trước đọc tài khoản đều phù hợp khi có hai người sửa. Phần nhân sự ở `src/app/api/v1/users/[id]/route.ts:82-111` chỉ mô tả thao tác mật khẩu và PIN. Chưa thấy ghi bí mật hay nới quyền. Kiểm thử hiện có xác nhận thay đổi tuần tự, cần thêm hai lượt sửa giá cùng lúc để kiểm chuỗi giá cũ và mới.

## Chưa làm và rủi ro còn lại

- TC-041/042 đã ép cả hai thứ tự thu và chốt, kiểm bàn giao với chuyển, tách, gộp, hủy, giảm. Chưa thấy thiếu khoản, thiếu bàn hoặc vòng chờ khóa trong các luồng đó. Mở, đóng và giải trình dùng chung khóa. Gửi lại cùng khóa sau thành công trả kết quả cũ. Nên thử thêm hai yêu cầu cùng khóa đồng thời, chốt đua tạo đơn trả trước và thêm món. Thiết kế mục 5.3 giả định ghi số đếm trước khi tính sổ, mã tính trước rồi ghi chung trong giao dịch. Chưa thấy lộ sổ từ trình tự này.
- API-52/53 cho O, M, C và chặn B. API-54..58 chỉ cho O, M. Không thấy API cũ nới quyền hoặc trả trực tiếp sổ ca mở cho C qua phản hồi hay lỗi. Khả năng tự cộng từng hóa đơn và báo cáo O/M phù hợp DEC-012, 024, 039.
- TC-043 kiểm đúng mốc nửa đêm, đơn 0 đ, nhiều phương thức và đối chiếu tổng. Khi chạy cả tệp, TC-044 kiểm món hủy ở nguồn MERGED và giá trị còn lại khi hủy cả đơn. Phân trang có khóa phụ id. TC-038 tại `tests/integration/shift-close.test.ts:207` chỉ lọc khoảng trống nên chưa chứng minh mốc giờ Việt Nam. TC-045 tại `tests/integration/reports.test.ts:110` kiểm phân trang nhưng không thử ghi qua API. Kiểm bất biến ở tầng dữ liệu nằm trong ledger.test.ts, chưa chạy trong lượt này.
- Rủi ro số lớn, xác suất thấp ở quy mô quán. `src/modules/reports/service.ts:31-35,46` đổi bigint sang Number. Tổng 9.007.199.254.740.993 đ sẽ thành 9.007.199.254.740.992 đ. Ví dụ cộng 4.194.304 hóa đơn thẻ mỗi đơn 2.147.483.647 đ và một hóa đơn 4.194.305 đ. Đây là suy luận số học, chưa tạo dữ liệu lớn. Nên thử tổng vượt 32 bit và chặn trả số đã làm tròn khi vượt miền số nguyên an toàn.
- Không chạy build, máy chủ, check-nhanh hoặc thử trình duyệt. Không sửa mã, test, schema hay hồ sơ khác.

## Kiểm lại vòng sửa 1 · 23/12/2026 · Đạt cả 5 lỗi

Kết luận dưới đây thay cho kết luận ban đầu ở các mục tương ứng. Đã đọc bàn giao vòng 1, đối chiếu git diff HEAD và các tệp mới. Chỉ bổ sung phiếu này.

| Lỗi | Kết luận | Bằng chứng |
|---|---|---|
| BUG-017 | Đạt | `src/modules/catalog/service.ts:80-88,145-155` ghi cả giá và trạng thái cỡ ngừng bán. Kiểm thử xác nhận L tăng từ 8.000 lên 9.000 đ khi INACTIVE và hai yêu cầu sửa topping đồng thời tạo chuỗi giá khớp giá cuối. Hai yêu cầu dùng chung tài khoản quản lý, chưa thử hai danh tính khác nhau. Kiểm thử nhân sự qua, chưa thấy ghi mật khẩu hoặc PIN. |
| BUG-052 | Đạt | `src/modules/orders/service.ts:25-30,57,83` dùng chung bước kiểm tiền mặt cho trả trước và trả sau. Hai đơn 120.000 đ tranh phần còn nhận được 150.000 đ cho kết quả 200 và 400. Trả trước vượt trần bị 400, đơn còn lại chuyển VietQR thành công và chốt lệch 0 đ. |
| BUG-053 | Đạt | `src/modules/orders/changes.ts:52-63` và `src/server/audit.ts:26` ghi cùng giờ hủy vào nhật ký. TC-044 kiểm giờ đơn, dòng món và giao dịch chờ khóa qua đúng nửa đêm Việt Nam. |
| BUG-054 | Đạt | `src/modules/shifts/service.ts:119-124` và TC-038 phân biệt đúng 404 NOT_FOUND khi thiếu ca và 409 SHIFT_NOT_OPEN khi đã đóng. |
| BUG-055 | Đạt | TC-044 tính phần tăng so với dữ liệu ban đầu và tự tạo đơn. Chạy riêng và chạy chung đều qua. |

### Kiểm tra khóa và thông báo lỗi

Qua đọc mã, cả hai luồng bán giữ FOR SHARE trên ca, lấy khóa đơn cần thiết rồi mới lấy khóa 1004 theo ca. `reserveCash` đọc tổng bằng câu truy vấn mới sau khi chờ và giữ khóa tới khi giao dịch kết thúc. Chốt lấy 1002 rồi FOR UPDATE trên ca, đợi giao dịch bán xong trước khi gọi `bookCash`. Không thấy vòng chờ ngược. `src/server/approval.ts:29-32` cũng dùng 1004 theo người duyệt, nhưng giao dịch kiểm PIN riêng kết thúc trước khi lấy khóa ca. Nếu hai giá trị băm trùng nhau có thể phát sinh chờ ngoài ý muốn. Chưa ép tình huống trùng băm.

Lỗi vượt trần đi qua `src/modules/orders/money.ts:4-6` và `src/server/errors.ts`, chỉ báo số tiền ngoài phạm vi, không trả sổ, mức còn nhận được hoặc chênh lệch. Đây là kết luận từ mã. Bài BUG-052 kiểm mã HTTP và kết quả chốt, chưa kiểm nội dung lỗi vượt trần.

### Đính chính BUG-053

Tôi đã suy từ mặc định CURRENT_TIMESTAMP của PostgreSQL rằng nhật ký luôn lấy giờ đầu giao dịch. Quan sát câu INSERT do Prisma 7.10.1 sinh khi ghi giá, dù ứng dụng không truyền thời điểm, cho thấy Prisma gửi cột created_at bằng tham số $8. Mặc định của cột không được dùng trong câu này. Kết quả phù hợp phép đo của Claude. Tôi rút lại nhận định rằng chỉ cần chờ khóa qua nửa đêm là đủ tái hiện lỗi cũ. Tôi chưa đo độc lập độ lệch theo mili giây của bản cũ. Bản sửa gắn trực tiếp thời điểm hủy nên không còn phụ thuộc thời điểm Prisma lập câu ghi.

### Lệnh đã chạy và giới hạn

- `npx vitest run --config vitest.integration.ts tests/integration/reports.test.ts -t TC-044` qua 1, bỏ qua 3.
- `npx vitest run --config vitest.integration.ts tests/integration/shift-close.test.ts tests/integration/reports.test.ts tests/integration/auth.test.ts tests/integration/catalog.test.ts` qua 33/33. Vẫn có cảnh báo pg về truy vấn đồng thời trên một kết nối.
- `npx vitest run --config vitest.integration.ts tests/integration/catalog.test.ts` qua 8/8. Chạy lại với `--disableConsoleIntercept` và DEBUG cho queryInterpreter và trình điều khiển PostgreSQL, mã 0. Chỉ lọc cấu trúc câu INSERT nhật ký.
- Rủi ro tổng trên 2^53 vẫn còn ở `src/modules/reports/service.ts:31-35,46`. Đồng ý không chặn vòng sửa vì quy mô quán. Chưa kiểm thử với tổng lớn như vậy. Không chạy build hay máy chủ.
