# Review độc lập T-030 theo DEC-037

Task: T-030 | Từ: Codex | Đến: Claude | 23/12/2026

**Kết luận: Cần sửa.** API-43 có thể giữ kết nối quá hạn khi việc kiểm tra phiên gặp sự cố.

## Đã làm

Đối chiếu thay đổi so với HEAD và các tệp mới với hợp đồng API-40..43, mục 6.3, thiết kế khóa, trigger, DEC-013 và DEC-036.

### Phát hiện qua đọc mã

1. **Trung bình — SSE vẫn gửi sự kiện khi không xác minh được phiên.** `src/server/event-stream.ts:32-37`, `docs/thiet-ke/HOP-DONG-API.md:141`. Mở luồng, thu hồi phiên ngay sau một nhịp thành công, cho truy vấn kiểm tra tiếp theo trả lỗi. Nhánh lỗi gửi ping và giữ đăng ký. Phát sự kiện sau giây 15, luồng vẫn nhận tên sự kiện dù hợp đồng yêu cầu đóng trong một nhịp. Lỗi lặp lại có thể giữ luồng vô thời hạn. Dữ liệu gửi chỉ gồm loại sự kiện và đối tượng rỗng. Đề nghị đóng khi xác minh thất bại và giới hạn thời gian chờ trong ngân sách 15 giây.
2. **Trung bình — Truy vấn kiểm tra phiên có thể chồng lên nhau.** `src/server/event-stream.ts:33-42`, `src/server/db.ts:11-16`. Giữ truy vấn đầu tiên chờ hơn 45 giây trên DB thử. Mỗi 15 giây lại có một truy vấn mới cho cùng luồng. Khi mọi truy vấn đều treo, không có ping để kích hoạt giới hạn hàng đợi nếu quán không phát sự kiện. Hủy luồng chỉ dừng lịch gọi tiếp, các truy vấn đã gửi vẫn tồn tại. Nhiều luồng có thể làm cạn nhóm 10 kết nối dùng chung. Đề nghị giới hạn mỗi luồng một lần kiểm tra đang chạy và đặt thời hạn thực cho truy vấn, kể cả lúc chờ kết nối.
3. **Thấp — Ca đồng thời thiếu thao tác tách ghi trong tên.** `tests/integration/kds.test.ts:139-153`. Chạy ca này và đối chiếu sáu lời gọi trong Promise.all, chỉ có đổi tiến độ, hai ACK, gộp, giảm giá và hủy. Tách ở dòng 100 diễn ra tuần tự. Nên thêm ca riêng cho tách một phần cùng lúc đổi tiến độ hoặc ACK và kiểm tra trạng thái hai phần theo thứ tự khóa. Cũng thiếu ca KDS cùng lúc thu tiền.
4. **Thấp — Ca “mọi vai trò” chỉ thử hai vai trò.** `tests/integration/event-stream.test.ts:21-35`. Chạy ca này chỉ đi qua B, C và khách chưa đăng nhập. Nếu O hoặc M bị từ chối thì ca vẫn xanh. Bổ sung O, M. Ca thu hồi dòng 53-61 chỉ đợi đến khi đóng, chưa kiểm giới hạn một nhịp, đổi vai trò, khóa tài khoản hay hết hạn.

Hai tình huống lỗi DB trên là suy luận từ mã, chưa gây lỗi hoặc làm treo DB để tái hiện. Với DB phản hồi bình thường, kiểm tra phiên có xét vai trò, trạng thái, hạn và thu hồi. Cờ closed và hàm stop dọn lịch, đăng ký sự kiện và xử lý ngắt kết nối. Chưa thấy đường đóng controller hai lần.

## Đối chiếu hàng đợi, khóa và quyền

- API-40 so sánh UTC bằng dấu lớn hơn, loại món hủy đúng 600.000 ms. Một câu SQL gom theo đơn và lượt, giữ cả PAID và món hủy nguồn MERGED. Hàm băm chỉ dùng nội dung phiếu, thứ tự ổn định. Điều kiện lọc phù hợp queue_fifo, queue_void và chỉ mục đơn/lượt. Chưa đo kế hoạch thực thi.
- `src/modules/kds/service.ts:30-35` sắp theo giờ nhỏ nhất nhưng lấy giờ hiển thị từ dòng có id nhỏ nhất. Các đường tạo, tách và gộp hiện giữ cùng giờ trong một lượt nên chưa thấy ca sai qua API. Nếu dữ liệu có nhiều giờ trong cùng lượt, nên trả trực tiếp giá trị nhỏ nhất từ SQL.
- API-41/42 kiểm lại phiên trong giao dịch, khóa dòng tăng dần theo id. Trigger item_guard và paid_item_guard bỏ qua khóa đơn khi chỉ đổi tiến độ hoặc ACK hợp lệ, kể cả sau PAID. ACK loại VOIDED. Mốc ghi dùng giá trị lớn nhất giữa giờ hiện tại và mốc trước, phù hợp CHECK. Chưa thấy vòng khóa ngược với hủy, tách, gộp, thu tiền qua đọc mã.
- POS giữ mặc định O/M/C. Chỉ ba tuyến KDS truyền O/M/B. Hàng đợi không chọn trường tiền. TC-006 kiểm 403 cho B trên chín tuyến T-020. API-43 cho phép bốn vai trò theo hợp đồng.

## File đã sửa

Chỉ tạo `docs/ban-giao/T-030-review-codex.md`.

## Lệnh đã chạy và kết quả

- `npx vitest run --config vitest.integration.ts tests/integration/kds.test.ts tests/integration/event-stream.test.ts tests/integration/pos-shifts.test.ts tests/integration/edit-races.test.ts tests/integration/seating.test.ts` — mã 0, 5/5 tệp, 27/27 ca trên PostgreSQL thử cục bộ.
- `git diff --check` — mã 0, có cảnh báo LF/CRLF cho tệp đã theo dõi.

## Chưa làm / rủi ro

Chưa thử trình duyệt, hai tiến trình, 200 lượt hoặc đo độ trễ thực tế. Chu kỳ tải 1,5 giây theo DEC-013 thuộc phần giao diện.

## Cần người nhận chú ý

Claude xử lý thời hạn xác minh phiên và các ca còn thiếu trước khi chuyển kiểm lại. Giữ riêng kiểm tra lỗi truy vấn và truy vấn treo vì hai nhánh có cách dọn kết nối khác nhau.

## Kiểm lại vòng 1

Codex kiểm độc lập ngày 23/12/2026. **Cần sửa** phần chờ kết nối và tên một ca kiểm thử.

Đã chạy `npx vitest run --config vitest.integration.ts tests/integration/event-stream.test.ts tests/integration/kds.test.ts` trên PostgreSQL thử cục bộ. Mã 0, 2/2 tệp, 15/15 ca qua trong 20,50 giây.

| Lỗi | Kết luận | Bằng chứng |
|---|---|---|
| BUG-045 | **Đạt** | `src/server/event-stream.ts:10-22,44-52` đóng khi gặp lỗi hoặc hết thời gian chờ. Các ca ở `tests/integration/event-stream.test.ts:60-105` đã chạy với thời gian rút ngắn, gồm lỗi truy vấn, chờ khóa, thu hồi, hết hạn, khóa tài khoản và đổi vai trò. Cấu hình mặc định kiểm mỗi 12 giây, chờ tối đa 3 giây theo hợp đồng cập nhật. |
| BUG-046 | **Chưa đạt** · Trung bình | Với cấu hình mặc định, mỗi luồng chỉ có một lần kiểm đang chạy. Khi chờ khóa bảng, PostgreSQL dừng câu lệnh và bài thử thấy số truy vấn chờ khóa về 0. Yêu cầu đang xếp hàng lấy kết nối vẫn có thể tồn tại sau khi luồng đóng. Chi tiết bên dưới. |
| BUG-047 | **Chưa đạt** · Thấp | Đã thử cả bốn vai trò và các thay đổi phiên. `tests/integration/kds.test.ts:156-184` đã chạy ba vòng tách cùng lúc bắt đầu pha và thu tiền cùng lúc hoàn thành. Tuy nhiên ca ở dòng 139-154 vẫn ghi có tách dù sáu lời gọi không có split. Chạy riêng ca đó sẽ không kiểm tra tách. Bỏ chữ “tách” ở tên ca cũ là đủ vì ca mới đã bao phủ. |

### BUG-046 khi nhóm kết nối đầy

Phần này suy luận từ mã cài trên máy, chưa chạy riêng tình huống giữ cả nhóm kết nối.

- Giữ cả 10 kết nối bận hơn 3 giây kể từ lúc các luồng SSE bắt đầu kiểm phiên. Quan sát số yêu cầu chờ của pg-pool sau khi các luồng đã đóng. Chúng vẫn xếp hàng đến khi có kết nối trống. Khi đó yêu cầu cũ vẫn có thể lấy kết nối, mở giao dịch rồi hoàn tác, làm yêu cầu mới phải chờ thêm.
- `src/server/event-stream.ts:14-20` dùng maxWait và Promise.race. Prisma tại `node_modules/@prisma/client/runtime/client.js:11` có cơ chế hoàn tác và trả kết nối được cấp muộn. Không thấy mất vĩnh viễn kết nối đã cấp trong trường hợp này. Tuy nhiên `node_modules/@prisma/adapter-pg/dist/index.js:744` vẫn chờ connect và `src/server/db.ts:10-15` không đặt connectionTimeoutMillis. Theo `node_modules/pg-pool/index.js:206-231`, yêu cầu này không có hạn chờ tại nhóm kết nối. statement_timeout chỉ có hiệu lực sau khi lấy được kết nối.
- `tests/integration/event-stream.test.ts:82-94` tạo 12 luồng nhưng chỉ đếm truy vấn chờ khóa tại PostgreSQL. Số này không bao gồm hàng đợi ở ứng dụng hay kết nối đã cấp chưa trả. Đề nghị giới hạn thời gian chờ ngay tại nhóm kết nối và kiểm tra số yêu cầu chờ về 0 khi vẫn giữ cả nhóm bận, sau đó xác nhận có thể dùng lại đủ số kết nối.

### Ghi chú khác

- Cấu hình thử tại `tests/integration/event-stream.test.ts:73,101` có chu kỳ ngắn hơn hạn chờ. Nếu DB chậm, setInterval có thể khởi động nhiều lần kiểm cho cùng luồng trong các ca đó. Cấu hình mặc định không gặp tình huống này. Nên kiểm trực tiếp số lần kiểm đồng thời.
- `tests/integration/kds.test.ts:160-166` bỏ qua phản hồi ACK. Nên kiểm thêm mã trả về để lỗi ACK khi tách không bị bỏ sót.
- `src/modules/kds/service.ts:24-35` đã dùng cùng giá trị nhỏ nhất cho giờ phiếu và thứ tự FIFO. Chưa phát hiện lỗi mới ở thay đổi này.

## Kiểm lại vòng 2

Codex kiểm độc lập ngày 23/12/2026. **BUG-046 Đạt. BUG-047 Đạt.**

Đã chạy `npx vitest run --config vitest.integration.ts tests/integration/event-stream.test.ts tests/integration/kds.test.ts` trên PostgreSQL thử cục bộ. Mã 0, 2/2 tệp, 16/16 ca qua trong 20,88 giây.

- **BUG-046.** `src/server/db.ts:10-27` đặt giới hạn lấy kết nối 5 giây cho cả hai nhóm. Khi nhóm đầy, `node_modules/pg-pool/index.js:218-225` xóa yêu cầu hết hạn khỏi hàng đợi. Ca `tests/integration/event-stream.test.ts:107-135` giữ 10 kết nối, xác nhận 5 luồng đóng trong 1,5 giây với nhịp thử, một lượt đọc bị từ chối trong 7 giây và lượt đọc mới thành công dưới 1 giây sau khi trả kết nối.
- **Giới hạn bằng chứng.** Lượt đọc ở dòng 123 bắt đầu trước nhịp kiểm đầu tiên 300 ms, trái với chú thích dòng 122. Khi lượt đọc hết hạn, các yêu cầu SSE có thể vẫn chờ thêm khoảng 300 ms. Ca này kiểm gián tiếp việc dọn hàng đợi. Kết luận về việc xóa từng yêu cầu dựa thêm vào mã pg-pool. Có thể đợi các luồng đóng rồi mới bắt đầu lượt đọc để đúng thứ tự mô tả.
- **BUG-047.** `tests/integration/kds.test.ts:139-166` đã bỏ “tách” khỏi tên ca cũ. Ca tách riêng kiểm cả ba mã HTTP 200 cho bắt đầu pha, ACK và tách.
- **Tiền, khóa gửi và PIN.** Qua đọc mã, giới hạn 5 giây chỉ áp dụng khi lấy hoặc mở kết nối. Nếu chưa lấy được kết nối nghiệp vụ thì chưa ghi khoản thu hay khóa gửi. Hai phần này cùng giao dịch tại `src/server/idempotency.ts:39-57` và `src/modules/orders/service.ts:75-82`. Nếu không lấy được kết nối duyệt PIN, lỗi truyền ra làm giao dịch nghiệp vụ hoàn tác. Lần kiểm PIN đã hoàn tất vẫn được ghi độc lập theo thiết kế tại `src/server/approval.ts:23-61`. Khi quá tải có thể phải thử lại với cùng khóa gửi. Chưa mô phỏng riêng quá tải lúc thu tiền hoặc duyệt PIN.
