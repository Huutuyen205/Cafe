# Review độc lập T-060 và BUG-079 · 23/12/2026

Task: T-060 | Từ: Codex | Đến: Claude, Hoàng

**Đề nghị đóng BUG-079 trong phạm vi đã tái hiện** trên một tiến trình, 600 yêu cầu đăng nhập sai gửi cùng đợt. Không có lỗi 500, cả 10 đơn đều tạo được. Đơn chậm nhất vẫn tăng từ 82 lên 276 ms. Nên sửa cách diễn đạt trong báo cáo trước khi chốt T-060. Chưa xác nhận môi trường phát hành.

## Đã làm

Đọc thay đổi chưa commit, mã liên quan, bảng quyền V1 và báo cáo. Chạy các bài có sẵn với PostgreSQL thử tại máy. Các dòng dưới đây tính theo bản đang review. Đường dẫn API tính từ `src/app/api/v1/`, số dòng báo cáo theo `docs/phat-hanh/BAO-MAT.md`.

### 1. Trung bình · BUG-079 đã có bằng chứng khắc phục

- Đã chạy. Xem `src/server/login-gate.ts:5-23`, `auth/login/route.ts:23-46`, `src/server/db.ts:10-28`, `tests/integration/auth.test.ts:240-249`. Chạy lại lệnh ở cuối phiếu. Đợt 40 có 23 lượt 401 và 17 lượt 503 LOGIN_BUSY. Đợt tiếp theo cả 23 lượt đều 401. Bài 600 lượt ghi kết quả bên dưới.
- Khi còn người chờ, lượt vừa xong chuyển thẳng chỗ cho người đầu hàng, giữ nguyên số đang chạy. Không có khoảng trống cho lượt mới chen vào. finally trả chỗ cả khi lệnh ném lỗi. Bài 40 lượt chủ yếu kiểm tra nhánh sai mật khẩu có giao dịch hoàn tất, chưa ép lỗi kết nối. Bài khóa tài khoản có nhánh ném lỗi trong giao dịch.
- 3/10 hợp lý với số liệu này. Tối đa 3 kết nối chính dành cho giao dịch đăng nhập, 20 lượt đợi chưa lấy kết nối. Bảy kết nối còn lại dùng chung cho mọi việc khác. Chưa có số đo chọn 20 là tối ưu hoặc bảo đảm thời gian chờ. Nhiều tiến trình có giới hạn riêng.
- Khóa theo tên trước khi đọc số lần sai, kiểm tra khóa trước khi băm, ghi nhận lần sai trước khi trả lỗi. Tên không tồn tại vẫn chạy scrypt. Đã chạy các ca sai đồng thời, hết khóa, ký tự điều khiển và số lần gọi scrypt tại `tests/integration/auth.test.ts:121-136,223-238`. Không thấy hồi quy BUG-018. Bằng chứng là cùng công việc băm, chưa chứng minh thời gian toàn yêu cầu bằng nhau.

### 2. Thấp · Lượt đã ngắt vẫn có thể được xử lý

Chỉ đọc mã tại `src/server/login-gate.ts:8-22` và `auth/login/route.ts:25-43`. Đối chiếu trường hợp yêu cầu đã xếp hàng rồi người gọi đóng trang. Hàng chỉ lưu hàm đánh thức, không nhận tín hiệu hủy hay có hạn chờ riêng. Lượt đó vẫn có thể tính lần sai hoặc tạo phiên dù không nhận được cookie. Khi công việc kết thúc, chỗ được trả. Nếu công việc không bao giờ kết thúc thì riêng cổng này không tự thu hồi được chỗ. Chưa thấy rò chỗ vĩnh viễn do ngắt mạng. Nếu hỗ trợ hủy, chỉ bỏ lượt chưa bắt đầu và giữ giới hạn đến khi giao dịch đang chạy thực sự xong.

### 3. Trung bình · Chưa có bảo đảm công suất cho bán hàng ngoài đăng nhập

Chỉ đọc mã. Có thể kiểm lại bằng cách theo dõi số kết nối đang dùng và thời gian chờ trong các bài nghiệp vụ bình thường trên DB thử. Chưa đo nghẽn ở các đường sau.

- `health/route.ts:4-12` chạy SELECT 1 công khai. `src/server/session.ts:89-105` trả 401 ngay khi thiếu cookie, còn cookie có giá trị phải tra phiên. `auth/logout/route.ts:14-20` cũng dùng DB khi có mã phiên. Đây là truy vấn ngắn, chưa có bằng chứng gây chậm như BUG-079.
- `events/stream/route.ts:9-11`, `src/server/event-stream.ts:7-22,39-57`. Mỗi luồng của người đã đăng nhập có lần kiểm tra riêng mỗi 12 giây. Có dọn khi hủy, ngắt hoặc tồn đọng, không giữ kết nối DB suốt luồng. Không thấy giới hạn tổng số luồng theo phiên. Hết 3 giây thì ngừng chờ kết quả, giao dịch bên dưới có thể còn chạy. Luồng chỉ gửi tên sự kiện và dữ liệu rỗng.
- `auth/verify-pin/route.ts:9-12`, `src/server/approval.ts:25-56`, `src/server/db.ts:21-28`. Pha chế bị loại trước khi kiểm PIN. Kiểm PIN trực tiếp dùng nhóm 5 kết nối riêng sau khi tra phiên. Khi duyệt trong đơn, giao dịch chính vẫn giữ kết nối trong lúc chờ kiểm PIN theo `src/server/idempotency.ts:39-55`, `src/modules/orders/changes.ts:23-25,41-43` và `discount.ts:20-26` cùng thư mục. Cần đo riêng độ trễ bán hàng và duyệt PIN khi dùng đồng thời. Không suy từ nhóm 5 rằng luôn còn chỗ cho bán hàng.

### 4. Trung bình · Báo cáo dòng 34 mô tả sai khi nào cần PIN

Chỉ đọc mã. Đối chiếu thao tác hủy và giảm đúng 20% rồi trên 20% theo từng vai tại `docs/yeu-cau/YEU-CAU-V1.md:39-41`, `DECISIONS.md:39`, `src/modules/orders/discount.ts:14-31` và `changes.ts:22-28,39-43`. Chủ quán tự duyệt. Quản lý tự duyệt hủy và giảm đến 20%, trên mức đó cần PIN Chủ quán. Thu ngân cần PIN Quản lý hoặc Chủ quán để hủy hoặc áp dụng giảm đến 20%, trên mức đó cần PIN Chủ quán. Bỏ giảm giá là nhánh riêng. Không thấy Thu ngân tự duyệt. Kết quả verify-pin không thay thế việc kiểm PIN và kiểm lại người duyệt trong giao dịch tại `src/server/approval.ts:61-70`.

### 5. Thấp · Cần giới hạn các kết luận ở dòng 8, 16, 18-19, 33, 35-36, 54

- Đọc mã và chạy một phần ca 401/403 trong auth. Các dòng 25-31 khớp nhóm quyền V1 dòng 29-43. Kiểm lại bằng cách đối chiếu `users/route.ts:13-26,44-57`, `users/[id]/route.ts:23-38`, `users/[id]/pin/route.ts:15`, `catalog/handlers.ts:15`, `floor/handlers.ts:14`, `pos.ts:9-12,28-40` và các route KDS, báo cáo, ca, nhật ký. Bảng chưa nêu xem thực đơn cho cả bốn vai và xem sơ đồ bàn trừ Pha chế. Dòng 18 nên ghi kiểm phiên và giới hạn vai khi cần. Xem `auth/me/route.ts:7`, `events/stream/route.ts:9`, `catalog/route.ts:9` và `floor/route.ts:9`. Chưa thử mọi cặp vai và API.
- Dòng 33, đối chiếu `src/modules/orders/read.ts:13-15,42-52`. Thu ngân xem đơn SUBMITTED **hoặc** đơn có ca tạo hay ca thu đang mở. Dòng 35, kiểm quy tắc sau chốt tại `prisma/migrations/20261222000000_v1/migration.sql:598-599`, `src/modules/shifts/service.ts:141-153`. Vẫn được bổ sung giải trình lần đầu nếu đủ điều kiện. Tiến độ pha chế cũng có quy tắc cập nhật riêng tại `prisma/migrations/20261222010000_kds_and_history/migration.sql:4-18`.
- Dòng 36 và 54, đã chạy ca thu hồi phiên khi đổi vai và mật khẩu, khóa tạm đăng nhập và khóa PIN. Chỉ đọc mã cho hai thứ tự khóa nhân sự và ghi đơn. Tại `src/server/pos-command.ts:13-17`, `src/server/staff.ts:6-15`, `users/[id]/route.ts:22-24,90-95`, lệnh giữ khóa chung trước được hoàn tất trước khi khóa tài khoản. Nếu khóa tài khoản hoàn tất trước thì lệnh kiểm lại phiên sẽ bị từ chối. KDS cũng kiểm lại tại `src/modules/kds/service.ts:56-57,73-74`. Đọc dữ liệu và verify-pin chỉ kiểm phiên đầu yêu cầu, SSE kiểm định kỳ. Thu hồi phiên không có nghĩa mọi yêu cầu đang chạy bị hủy ngay. Bài đo 600 lượt không kiểm tra trực tiếp cookie trên trình duyệt.
- Dòng 16, 19, đối chiếu `src/server/crypto.ts:25-28` và `src/server/errors.ts:55` với `tests/integration/auth.test.ts:189-222`. Chỉ xác nhận phép so sánh dùng timingSafeEqual, thông báo lỗi chung và các ca nhật ký đã thử. Chưa kiểm nhật ký hạ tầng hay toàn bộ lịch sử Git.

## Tiêu đề trình duyệt

Chỉ đọc mã, chưa thấy xung đột tại `next.config.ts:4-11`. Không đặt connect-src hay default-src. SSE khai báo đúng text/event-stream tại `events/stream/route.ts:10-11`, trình duyệt dùng EventSource tại `src/components/events/use-event-stream.ts:152`. In bằng window.print tại `src/components/print/receipt-80mm.tsx:206`. Cấm nhúng trang kể cả cùng nguồn, chưa thấy trang dùng iframe. Biểu mẫu đăng nhập tại `src/app/login/page.tsx:93` xử lý tại trang. Cần đối chiếu kết quả Antigravity khi mở hai màn hình, cập nhật KDS, xem trước bản in và kiểm tra lỗi CSP trong trình duyệt.

## Lệnh đã chạy và kết quả

- `git status --short`, `git diff -- next.config.ts src tests`, `git diff -- '*.md'` và tra cứu bằng rg, Get-Content, mã thoát 0 cho các lượt đọc trên. Git cảnh báo đổi LF sang CRLF.
- PowerShell, mã thoát 0, 2 tệp, 15/15 bài qua trong 18,16 giây. Dùng Vitest với cấu hình thử được giao, chỉ chọn hai tệp có sẵn, không tạo script.

```powershell
node --input-type=module -e "import {startVitest} from 'vitest/node';const v=await startVitest('test',[],{config:'.local-db/do-tai/config.ts',watch:false,include:['tests/integration/auth.test.ts','.local-db/do-tai/login.test.ts']});await v.close()" 2>&1 | Select-String 'Tests |Test Files|passed|failed|Duration|Error:'; exit $LASTEXITCODE
Get-Content .local-db/do-tai/login.txt -Tail 1
```

Đọc kết quả mã 0. Đăng nhập 23 lần 401, 577 lần 503, 0 lần 500, 23 dòng đếm sai. Trước đợt thử 10 đơn mất 18–82 ms, trong đợt thử 10/10 đơn trả 201 trong 22–276 ms. Bài đo gọi trực tiếp hàm xử lý, chỉ tự khẳng định đủ 600 kết quả tại `.local-db/do-tai/login.test.ts:16`. Đã đọc riêng thống kê trạng thái và thời gian. Không chạy lại bản cũ.

**File đã sửa** gồm phiếu này. Bài đo có sẵn tự nối kết quả vào `.local-db/do-tai/login.txt`. Không sửa mã, test hay bảng lỗi.

**Chưa làm / rủi ro** gồm thử ngắt mạng, giao dịch treo, đo tải dài, nhiều tiến trình, trình duyệt, in thật và môi trường ngoài máy. Không chạy lại toàn bộ bộ kiểm thử hay build.

**Cần người nhận chú ý** đến điều kiện PIN ở mục 4, phạm vi thu hồi phiên và giới hạn số liệu tải. Các rủi ro ở mục 2 và 3 cần theo dõi riêng, chưa có bằng chứng tái hiện BUG-079 sau sửa.
