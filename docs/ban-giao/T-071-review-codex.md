# Review độc lập T-071 và BUG-085 · 23/12/2026

Task: T-071, BUG-085 | Từ: Codex | Đến: Claude

**Đã làm** — Đối chiếu E05-REQ-01..02, API-60, đọc đường lấy thực đơn và đường thu tiền, chạy kiểm thử và đo khi PostgreSQL bị chặn khóa.

**File đã sửa** — Phiếu này. Script đo cục bộ `.local-db/review071.ts` đặt ngoài mã dự án. Không sửa mã ứng dụng, bộ test, BUGS.md hay TASKS.md, không commit.

## T-071 · Vòng đầu chưa duyệt

**1. Cao — Khách có thể phải đợi quá 40 giây và quầy dùng chung kết nối.** Đã chạy. `src/modules/catalog/public-menu.ts:27–36`, `src/modules/catalog/service.ts:28–43`, `src/app/api/v1/public/menu/route.ts:7–10`, `src/server/db.ts:10–23`.

- Chế độ `short` khóa độc quyền bảng modifiers trên cụm thử, gọi GET, sau khoảng 1,1 giây chuyển món sang hết rồi gọi tiếp sau mỗi khoảng 5 giây. Mở khóa ở giây 12,4. Hai lượt sau trả 200 và báo hết trước khi lượt đầu trả 200 và báo còn. Lượt đầu có thể làm màn hình hiển thị ngược nếu áp dụng theo thứ tự nhận. Chưa kiểm giao diện.
- Chế độ `menu` giữ khóa khoảng 44 giây, gọi 9 lượt. Lần đo đầu, cả 9 chỉ trả sau khi mở khóa, 6 lỗi 500 và 3 trả 200 đúng trạng thái. Đã vượt 40 giây trong tình huống bị chặn. Khóa độc quyền là điều kiện mô phỏng sự cố, không phải thao tác báo hết thông thường.
- Mỗi bản chạy của module dùng chung một Promise trong 5 giây tính từ lúc bắt đầu. Hết hạn thì tạo lượt mới kể cả khi lượt cũ còn treo. Kết quả cũ không ghi đè cache mới, nhưng người đã chờ vẫn nhận phản hồi muộn. Lỗi bị loại ngay, có kiểm tra đúng mục trước khi xóa. Khi lỗi nhanh liên tục, mỗi đợt mới có thể chạm DB ngay. Nhiều tiến trình có cache riêng. Chưa thấy giới hạn thời gian câu SQL tại đường đọc này. Không thể kết luận chỉ khách gọi dồn trong điều kiện bình thường sẽ làm cạn cả nhóm.
- Đề nghị đặt giới hạn chờ khóa và chạy SQL ngay trong giao dịch đọc, giới hạn cả thời gian trả HTTP và số lượt đọc đồng thời, nghỉ ngắn sau lỗi. Chỉ ngừng chờ phía HTTP vẫn để truy vấn chiếm kết nối. Đo lại cùng quầy bán và chu kỳ cập nhật trang khách.

**2. Trung bình — Kiểm thử chưa bảo vệ đầy đủ đường lỗi và truy vấn chậm.** Đã chạy test hiện có và đọc mã. `tests/integration/public-menu.test.ts:7–57`, `src/modules/catalog/public-menu.ts:14–24`, `src/modules/store/service.ts:3–10`, `src/server/errors.ts:22–65`.

- Chưa thấy lộ dữ liệu nội bộ. Phản hồi chỉ lấy các trường API-60 cho phép, gồm id công khai. Mã món, phiên bản giá và thông tin ngân hàng không được chép sang. Lỗi hệ thống bất ngờ trả thông báo chung. Bộ xử lý chung có chuyển message và details của AppError, chưa thấy đường đọc này tạo AppError mang dữ liệu riêng.
- Tái hiện khoảng trống bằng cách chạy ba test menu rồi chạy hai chế độ khóa ở trên. So sánh nghiêm ngặt bắt trường thừa, danh mục ẩn, món lưu trữ, cỡ ngừng bán. Tuy nhiên tên quán, địa chỉ và id chỉ cần là chuỗi. Tên món mẫu chứa luôn mã. Lỗi giả chỉ đi qua hàm cache, không qua GET. Mốc 4.999 và 5.000 ms dùng giờ truyền vào, không đo truy vấn treo hay số lần đọc sau nhiều đợt lỗi.
- Nên dùng dữ liệu giả có mã riêng biệt, thông tin ngân hàng giả dễ nhận ra, so giá trị thực từng trường và toàn bộ JSON lỗi qua GET. Thêm tình huống lượt cũ thất bại sau khi lượt mới thành công, kiểm tra thời hạn trả kết nối và khả năng phục hồi.

## BUG-085 · Chưa duyệt thay đổi toàn cục

**3. Cao — Có thể hết kết nối khi chờ khóa.** Đã chạy mô phỏng. `src/server/db.ts:10–30`, `src/server/approval.ts:29–31`, `src/modules/orders/service.ts:35–60`, `src/modules/shifts/service.ts:20,118–121`, `src/modules/floor/service.ts:86,102`, `src/modules/orders/codes.ts:12–23`.

Chế độ `pool` giữ một khóa tư vấn rồi cho 10 giao dịch nghiệp vụ và 5 giao dịch duyệt PIN cùng chờ khóa đó. Sau 1,2 giây gửi thêm một SELECT mỗi nhóm. Cả hai lỗi ở giây 6,29 tính từ đầu, tức chờ khoảng 5 giây. Ở giây 16,81 vẫn còn 15 phiên chờ khóa. Khi nhả khóa không giao dịch nào trong 15 giao dịch hoàn tất thành công. Hai nhóm tách riêng, 5 kết nối PIN không bổ sung cho 10 kết nối bán hàng. Đây là thử bão hòa nhân tạo, chưa đo tần suất ngoài quầy.

Tăng thời hạn cho phép giao dịch thành công giữ khóa lâu hơn. Bán hàng giữ khóa chia sẻ trên ca nên có thể chặn chốt ca, còn cùng bàn hoặc mã đơn phải chờ nhau. Duyệt PIN có giao dịch riêng trong lúc nghiệp vụ giữ kết nối. Mốc 15 giây của Prisma không bảo đảm PostgreSQL nhả kết nối đúng giây 15. Chưa so trực tiếp với bản 5 giây, không quy toàn bộ hiện tượng cho thay đổi này.

**4. Trung bình — POS có thể hết giờ trước khi máy chủ ghi xong.** Đọc mã và chạy kiểm thử tranh chấp, chưa mô phỏng trình duyệt ngắt đúng giây 15. `src/app/pos/page.tsx:117,397–399,1794–1808,2138–2140,2410–2414`, `src/components/floor/floor-utils.ts:42–48`, `src/server/db.ts:16–19`, `src/server/idempotency.ts:39–57`, `src/modules/orders/locks.ts:7–24`, `src/modules/orders/service.ts:78–84`.

Ví dụ tái hiện cần thử tiếp trên cụm thử với dữ liệu giả, cho yêu cầu chờ kết nối 4 giây rồi xử lý giao dịch 12 giây. POS hủy chờ sau 15 giây tính từ lúc gửi. Máy chủ còn có thể ghi xong vì 5 giây chờ và 15 giây giao dịch tính riêng, chưa kể xác thực và mạng.

Chưa thấy thu trùng khi thử lại đúng luồng. POS giữ lệnh chưa rõ kết quả và gửi lại cùng khóa. Máy chủ lưu kết quả cùng giao dịch, trả lại khi trùng yêu cầu. Khác khóa nhưng cùng đơn thì kiểm lại trạng thái và phiên bản sau khóa. TC-017 tại `tests/integration/pos-races.test.ts:38–51` đã kiểm hai người cùng thu và mất phản hồi. Không suy rộng sang việc lập đơn mới bằng khóa mới hoặc chuyển khoản bên ngoài.

**Luồng sự kiện** — Duyệt riêng phần giữ thời hạn. `src/server/event-stream.ts:7–22` kiểm mỗi 12 giây, dừng chờ sau 3 giây, đặt statement_timeout 3 giây, maxWait 3 giây và timeout 6 giây riêng. Cấu hình 15 giây không thay các số này. Hết kết nối có thể làm luồng đóng để kiểm tra lại phiên. Đã chạy `tests/integration/event-stream.test.ts:82–107` và các ca còn lại trong tệp.

**Cần người nhận chú ý** — Bỏ việc áp 15 giây cho mọi giao dịch. Giữ tạm 15 giây riêng cho tạo đơn có nhiều truy vấn, tránh đưa lỗi 5 giây trở lại. Đặt giới hạn chờ khóa và thời gian SQL ở PostgreSQL, đo thời gian toàn yêu cầu kể cả lấy kết nối và xác thực. Nếu giữ 15 giây cho giao dịch tạo đơn, cần cho POS chờ lâu hơn tổng thời gian xử lý dự kiến, gồm cả 5 giây chờ kết nối và khoảng dự phòng mạng. Giữ cơ chế thử lại cùng khóa. Chưa đủ số liệu để chốt một số chung khác.

## Lệnh đã chạy và kết quả

| Lệnh | Mã thoát | Quan sát |
|---|---|---|
| `npm.cmd run test:integration -- public-menu.test.ts event-stream.test.ts idempotency.test.ts pos-payments.test.ts pos-races.test.ts` | 0 | 20/20 qua, 5 tệp |
| `npm.cmd run test:unit -- pos-state.test.ts pos-edit-rules.test.ts pos-utils.test.ts` | 0 | 51/51 qua, 3 tệp |
| `node_modules\.bin\tsx.cmd .local-db/review071.ts short` | 0 | 3 phản hồi 200, phản hồi cũ đến cuối |
| `node_modules\.bin\tsx.cmd .local-db/review071.ts menu` | 0 cả hai lần | Lần đầu 44,1 giây. Đo lại với thời gian giữ khóa ngắn hơn 1 giây và in JSON lỗi, 43,1 giây. Mỗi lần 6 lỗi 500, 3 thành công. Cả 6 JSON lỗi lần hai chỉ có INTERNAL_SERVER_ERROR và thông báo chung |
| `node_modules\.bin\tsx.cmd .local-db/review071.ts pool` | 0 | Hai nhóm hết chỗ, hai truy vấn mới lỗi. Số liệu ở mục 3 |

Mã 0 của script đo chỉ xác nhận script hoàn tất. Các lượt đọc pg_stat_activity trong chế độ thực đơn nằm trong cùng giao dịch giữ khóa nên không dùng để đếm số kết nối theo thời gian.

**Chưa làm / rủi ro** — Chỉ dùng PostgreSQL thử cục bộ và gọi trực tiếp hàm GET. Chưa đo qua HTTP thực, nhiều máy chủ, tải bán hàng đồng thời với khách, độ trễ 205 ms mỗi truy vấn, mạng mất hẳn hoặc giao diện. Không kết nối Supabase. Chưa xác nhận BUG-085 đã hết trên môi trường từ xa.

## Kiểm lại ngày 23/12/2026

Claude bổ sung thời hạn SQL 3 giây cho từng truy vấn thực đơn công khai, giới hạn chờ phản hồi 6 giây, nghỉ 2 giây sau lỗi, dùng chung lượt đọc đang chạy tối đa 15 giây. Sau mốc đó có thể bắt đầu lượt khác dù kết nối cũ chưa phục hồi. Việc dùng chung chỉ có tác dụng trong từng tiến trình. Không có thay đổi giới hạn toàn cục của Prisma. Phần BUG-085 có phiếu riêng T-070-kiem-cuc-bo.md.

Codex tách đường đọc của nhân viên để giữ cấu hình database. Antigravity đã review và đồng ý commit. Bộ test đối chiếu đúng nội dung JSON, gồm cả lỗi 500, giả lập treo, kiểm tra chờ khóa trước khi nhả khóa và thử phục hồi. Mã món giả dùng chữ hoa theo ràng buộc PostgreSQL.

## Bàn giao T-071

Từ Codex và Antigravity đến Hoàng. Phạm vi gồm API-60, public-menu.ts, catalog/service.ts, public-menu.test.ts, hợp đồng API, yêu cầu E05 và sổ công việc.

- `npm run check` qua lint, kiểm tra kiểu và 138/138 bài đơn vị. Lượt tích hợp đầu gặp lỗi dữ liệu mẫu và TC-049 hết thời gian.
- `node node_modules/vitest/vitest.mjs run --config vitest.integration.ts --maxWorkers=2` đạt 117/117 bài kể cả TC-049. Lệnh thoát 1 vì pg_ctl chờ tối đa 60 giây. Nhật ký cụm test-b3c14843d3c9 xác nhận nhận lệnh dừng 10:49:03 và tắt xong 10:50:09.
- Sau điều chỉnh test BUG-085, chạy `node node_modules/vitest/vitest.mjs run --config vitest.integration.ts --maxWorkers=1 public-menu.test.ts catalog.test.ts idempotency.test.ts command-limits.test.ts` đạt 17/17, mã 0. Vitest cảnh báo tiến trình idempotency.test.ts đóng chậm.
- `npm run lint` và `npm run build` đạt, 41/41 trang. Codex đồng ý API của Claude. Antigravity đồng ý phần sửa của Codex, đóng BUG-086 và BUG-087.
