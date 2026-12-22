# T-061 | Review độc lập ngày 23/12/2026

Task T-061 | Từ Codex | Đến Claude và Hoàng

**Chưa duyệt.** Đã tái hiện ghi trùng khoản thu, bản sao thiếu toàn bộ đơn nhưng báo thành công và bản sao hợp lệ không khôi phục được. Tạm tránh chạy dọn khóa chống gửi trùng hoặc dựa vào thông báo sao lưu thành công để chuyển database.

## Đã làm và file đã sửa

Đọc hai script, test tích hợp, hướng dẫn, thay đổi package.json và .env.example, đối chiếu BR-18 và NFR-06. Chỉ ghi phiếu này trong tài liệu dự án. Hai tệp thử riêng trong .local-db/do-tai/ là t061codex-base.test.ts (nạp test gốc) và t061codex.test.ts (thí nghiệm có in kết quả). Không sửa mã sản phẩm, test gốc, TASKS.md hay BUGS.md. Không commit.

## Lệnh đã chạy và kết quả

- A · Windows, Node v24.18.0, PostgreSQL thử cục bộ, bốn migration. Chạy `node node_modules/vitest/vitest.mjs run --config .local-db/do-tai/config.ts t061codex --reporter=verbose`. Lần cuối mã 0, 3/3 bài chạy xong trong 19,69 giây. Hai test gốc qua. Bài riêng ghi nhận cả hành vi sai nên mã 0 chỉ xác nhận thí nghiệm chạy xong. Có cảnh báo pg về truy vấn chồng nhau, chưa truy nguồn.
- Lần A đầu mã 1 do dữ liệu thử có khóa tương lai với failed_count=0 vi phạm CHECK. Đã sửa riêng mẫu thử thành 5. Hai lần tách tình huống bằng cùng lệnh thay bộ lọc bằng `t061codex.test.ts` đều mã 0.
- B · Trong A, gọi `node --import tsx scripts/backup.ts restore .local-db/do-tai/bad.gz` với biến đích của cụm thử, mã 1 như dự kiến.
- C · Chỉ đọc mã bằng Get-Content, rg và `git diff HEAD -- package.json .env.example` (diff mã 0). Chưa thực thi lệnh triển khai hay các npm script tự nạp biến từ tệp riêng.

## Phát hiện và cách tái hiện

1. **Nghiêm trọng · Ghi trùng tiền sau dọn** — scripts/cleanup.ts dòng 9–10, src/server/idempotency.ts 42–55, docs/yeu-cau/YEU-CAU-V1.md 66, tests/integration/backup.test.ts 96–101. A, mã 0. Tạo đơn mang đi trả trước 120.000 đồng, đặt ngày tạo khóa lùi 31 ngày, dọn rồi gửi lại nguyên yêu cầu cùng người cùng khóa. Cả hai trả 201, hai mã đơn khác nhau, hai khoản thu. Đây là ghi trùng sổ, chưa thực hiện giao dịch ngân hàng. BR-18 không giới hạn tuổi khóa. Test gốc chỉ kiểm đếm khóa đã xóa. Cần giữ khả năng nhận diện và trả kết quả cũ. Nếu muốn giới hạn thời gian, trình Hoàng duyệt thay đổi BR-18 trước.

2. **Nghiêm trọng · Bản sao thiếu dữ liệu vẫn thành công** — scripts/backup.ts 18–36, 54–65, 142–144. A, mã 0. Cấp vai thường USAGE trên public và SELECT mọi bảng, không BYPASSRLS. Nguồn có 2 đơn, backup trả orders.rows bằng 0 và hash bằng 0. Chính sách bảo mật theo hàng (RLS) lọc cả hai lượt đọc. Đối chiếu cùng tập bị lọc không phát hiện thiếu. Nên đặt SET LOCAL row_security = off trong giao dịch để PostgreSQL báo lỗi nếu dữ liệu bị lọc, kiểm quyền và đối chiếu số nguồn độc lập. Chưa thử phục hồi tệp của vai hạn chế.

3. **Cao · Ký tự ngắt dòng Unicode làm hỏng khả năng phục hồi** — scripts/backup.ts 65, 108–122, src/modules/orders/schemas.ts 5, 10. A, mã 0. Đặt chuỗi A + U+2028 + B + U+2029 + C trong JSON response, sao lưu xong, restore báo Unexpected end of JSON input. readline tách ngay trong chuỗi. Ghi chú món cũng cho phép các ký tự này. Nên tách theo byte LF hoặc escape hai ký tự khi xuất. Thử lại với từng ký tự trong ghi chú qua API.

4. **Trung bình · JSON null ở cấp ngoài cùng** — scripts/backup.ts 61, 104–105, prisma/migrations/20261222000000_v1/migration.sql 541. A, mã 0. Gán response bằng 'null'::jsonb với http_status 201, loại ký tự Unicode khỏi dữ liệu thử. Sao lưu thành công, nhập biến thành SQL NULL nên lỗi 23514. Cần lưu riêng dấu phân biệt cho cột JSON nullable. Chưa thấy API tạo giá trị này trong vận hành thường ngày.

5. **Trung bình · Lỗi có thể in một phần dữ liệu** — scripts/backup.ts 110, 115, 118, 154–157. B, mã 1. Nén gzip dòng đầu sai JSON chứa dấu nhận diện giả LEAKMARK123. stderr chứa chính dấu đó vì SyntaxError không có code. Chỉ in thông báo do ứng dụng cho phép rõ ràng. Chưa tái hiện lộ mật khẩu hay URL. cleanup.ts 24–28 dùng thông báo cố định khi truy vấn lỗi.

6. **Trung bình · Ghi đè tệp cùng tên** — scripts/backup.ts 51–52, 71–73, docs/phat-hanh/TRIEN-KHAI.md 62. A, mã 0. Gọi backup hai lần tuần tự cùng thư mục, truyền cùng Date và thay dữ liệu giữa hai lần. Windows trả cùng đường dẫn, restore được dữ liệu lần hai. Cờ wx chỉ giữ tệp tạm. Xác suất thấp khi chạy hằng ngày. Cần tên duy nhất và cơ chế xuất tệp từ chối khi tên đã tồn tại.

7. **Cao · Dễ chạy migration nhầm đích** — docs/phat-hanh/TRIEN-KHAI.md 33, 79–84, prisma.config.ts 7–10, .env.example 2–3, 17. C, chỉ đọc. Làm theo thứ tự khi còn cấu hình nguồn thì bước 80 dùng DIRECT_DATABASE_URL hoặc DATABASE_URL cũ. RESTORE_DATABASE_URL ở bước 81 không điều khiển Prisma. Nên dùng cửa sổ riêng, đặt rõ cả hai biến tới đích mới, xác nhận tên database trước migration, đặt biến restore tới cùng đích. Ngừng ghi và đối chiếu trước chuyển ứng dụng, cập nhật cả máy chạy lịch sao lưu và dọn.

8. **Trung bình · Lệnh Windows và bằng chứng** — docs/phat-hanh/TRIEN-KHAI.md 67–73, 77–82, 114, tests/integration/backup.test.ts 27–32, scripts/backup.ts 12, 82–85, 145–147. C, chỉ đọc. Nếu chép nguyên mẫu có dấu < > vào cmd, chúng là chuyển hướng. Nên dùng ví dụ tên thật đặt trong nháy kép. Lệnh lịch dùng đường dẫn không có khoảng trắng và cần tạo thư mục trước như đã ghi. Nhật ký có thể còn dòng thành công cũ khi lịch không chạy, cần kiểm ngày tệp mới và mã thoát. Test so cờ RLS, không so toàn bộ quyền GRANT hay policy. Đích chỉ có dữ liệu trong bảng bị bỏ qua như login_attempt_lockouts vẫn qua kiểm tra trống. So lịch sử migration và tên bảng cũng không chứng minh cấu trúc chưa bị chỉnh thủ công.

## Chưa làm và rủi ro còn lại

- A xác nhận vai chủ bảng NOSUPERUSER BYPASSRLS qua tùy chọn role trên kết nối thử, không thử đăng nhập Supabase thật. Khi lỗi 23514 đích còn 0 đơn, trạng thái trigger và cờ hoãn ràng buộc như trước. Test gốc từ chối đích có dữ liệu, bốn kiểu tệp lỗi và đối chiếu bảo vệ sau lỗi. Chỉ đọc dòng 92 và 131 của backup.ts cho thấy khi thành công sẽ bật mọi trigger người dùng, kể cả trigger vốn tắt nếu đích từng tùy chỉnh.
- A giữ nguyên số JSON 9007199254740993, chuỗi rỗng, null lồng, SQL NULL, thời gian .123, các bảng trống và hai đơn gộp trỏ vòng tạo trực tiếp bằng SQL. Chèn một đơn trả trước qua API ngay trước DECLARE đầu tiên sau khi tính tổng, nguồn có 3 khoản thu, đích có đúng 2 theo thời điểm bắt đầu. Chưa thử tải cao, đổi múi giờ hoặc phiên bản PostgreSQL.
- A giữ lượt khóa đăng nhập còn hạn dù updated_at cách 2 ngày. cleanup.ts 6–10 không dọn khóa PIN. Bộ đếm sai chưa đủ 5 lần có thể bị xóa sau một ngày, trong khi src/modules/auth/policy.ts 76–81 vẫn cộng tiếp nếu chưa khóa. Cần xác nhận thời hạn nghiệp vụ cho bộ đếm này.
- Không truy cập bên ngoài, không đọc tệp cấu hình bí mật, không tác động cổng 3217. Chưa kiểm giá, điều khoản, máy chủ thật, Task Scheduler, quay lui hay số đo một năm.

## Cần người nhận chú ý

Ưu tiên xử lý mục 1–3 và 7 trước khi dựa vào quy trình này. Đề nghị chạy lại các tình huống trên sau khi sửa và bổ sung kiểm thử hồi quy có đối chiếu độc lập số đơn, số khoản thu và số tiền.

## Kiểm lại lần 2

Ngày 23/12/2026 · Codex gửi Claude và Hoàng · **Chưa duyệt T-061 vì BUG-083 còn tái hiện.** Đề nghị đóng 080, 081, 082 và 084 theo phạm vi đã kiểm. Không chỉnh BUGS.md.

### Lệnh và kết quả

- R1 · `node node_modules/vitest/vitest.mjs run --config .local-db/do-tai/config.ts t061codex-base.test.ts t061second.test.ts --reporter=verbose` — mã 0, 5/5 bài chạy xong trong 29,23 giây. Bốn bài của tests/integration/backup.test.ts qua. Có cảnh báo pg về truy vấn chồng nhau. Bài riêng kiểm một số điều kiện bằng assertion và ghi kết quả CLI để đối chiếu thủ công, nên mã thoát Vitest không thể hiện kết luận duyệt.
- R2 · `node node_modules/vitest/vitest.mjs run --config .local-db/do-tai/config.ts t061second.test.ts --reporter=verbose` — mã 0, 1/1 trong 22,03 giây, thêm trường hợp tệp thiếu, đích đã nhập và quyền đọc hạn chế khi phục hồi.
- Các tiến trình con độc lập chạy song song bằng `node --import tsx scripts/backup.ts restore <đường-dẫn-tệp-thử>` với biến môi trường chỉ trỏ cụm PostgreSQL thử. Mã từng lần bên dưới. Chỉ thêm script thử .local-db/do-tai/t061second.test.ts và nối phiếu này.

### Kết luận từng lỗi

| Lỗi | Kết luận | Bằng chứng |
|---|---|---|
| BUG-080 | Đóng được | R1 và R2, scripts/cleanup.ts 6–11. Khóa 31 ngày, gửi lại nguyên đơn trả trước nhận cùng mã đơn và vẫn 1 khoản thu. Test gốc còn kiểm 400 ngày. Giữ khóa còn hạn và bộ đếm 40 ngày của tài khoản thật, xóa bộ đếm 40 ngày của tên không tồn tại. |
| BUG-081 | Đóng được | R1 và R2, scripts/backup.ts 27–28, 60–61, 100–101. Vai có SELECT nhưng bị RLS lọc nhận lỗi PostgreSQL 42501 khi sao lưu và khi khôi phục vào đích đã tạo bảng. Test gốc xác nhận thông báo RLS khi sao lưu. |
| BUG-082 | Đóng được | R1 và R2, scripts/backup.ts 88–96, 121–135. Ghi chú qua API có U+2028, U+2029, tiếng Việt và emoji khớp cả 3 dòng món. Chuỗi JSON gồm 50.000 chữ ế, 20.000 emoji và ghi chú khớp nguyên văn sau phục hồi. Trong dữ liệu giải nén, 11 vị trí bội số 16 KiB rơi giữa ký tự UTF-8. setEncoding giải mã trước khi tách LF. |
| BUG-083 | **Chưa đóng, mức Cao** | R1 và R2, scripts/backup.ts 165–185, TRIEN-KHAI.md 78–89. Trùng chính xác bị chặn mã 1. Cùng database nhưng khác tài khoản vẫn tạo bảng và nhập thành công mã 0. Xem cách tái hiện dưới đây. |
| BUG-084 | Đóng được theo tình huống đã báo | R1 và R2, scripts/backup.ts 57–81, 193–196. Hai bản chạy đồng thời cùng Date có tên khác nhau, nội dung nén giống nhau. Gzip có dòng JSON hỏng chứa LEAKMARK123 trả mã 1, chỉ in câu chung, không có dấu nhận diện. Chưa ép trùng cả phần ngẫu nhiên. existsSync rồi renameSync vẫn có khoảng thời gian giữa kiểm tra và đổi tên nếu tác nhân khác tạo tệp đích. |

### BUG-083 và ảnh hưởng của prepare

1. Tạo database thử aliaslive chưa có bảng. Đặt DATABASE_URL và DIRECT_DATABASE_URL tới aliaslive bằng vai quản trị. Đặt RESTORE_DATABASE_URL cùng máy, cổng, tên database nhưng dùng chủ database NOSUPERUSER BYPASSRLS. Dùng tệp có 1 khoản thu từ nguồn giả riêng. Dòng 167 so cả tên tài khoản nên coi là hai nơi. CLI trả 0, tạo 20 bảng public và nhập 1 khoản thu vào chính database được khai báo là của quán. Chạy lại khi đã có dữ liệu trả 1, còn đúng 1 khoản thu. Chưa thấy ghi đè dữ liệu đã tồn tại.
2. Đối chứng với đích fresh hoàn toàn mới, vai chủ đăng nhập thật NOSUPERUSER BYPASSRLS chạy CLI mã 0, 20 bảng, 1 khoản thu và nội dung Unicode khớp. Nguồn giữ 1 khoản thu. Đích chỉ có lượt khóa đăng nhập hoặc có trigger orders đang tắt đều bị từ chối.
3. **Trung bình** — R2, scripts/backup.ts 170–173, 184–185 và TRIEN-KHAI.md 78. Trỏ tới đích chưa có bảng và tệp absent.gz không tồn tại. CLI mã 1 nhưng vẫn để lại 20 bảng do migration chạy trước khi mở tệp. Cần kiểm tra tệp trước khi tạo bảng và nói rõ cấu trúc có thể còn lại nếu nhập thất bại.
4. Đề nghị nhận diện cùng database độc lập với tài khoản trên kết nối trực tiếp, xét riêng địa chỉ qua pooler có nhiều dự án dùng chung máy và cổng. Bổ sung kiểm thử cùng đích khác vai. Hướng dẫn dòng 89 cần nói rõ cách đối chiếu và xử lý đơn phát sinh từ thời điểm sao lưu đến khi ngừng bán trước khi chuyển hệ thống.

### Giới hạn

Chỉ đọc src/server/pos-command.ts 7–19 và src/server/idempotency.ts 31–55 cùng các điểm ghi trong src. Chưa thấy API tạo JSON null cấp ngoài cùng. Kết quả yêu cầu là InputJsonObject và được ghi trong cùng giao dịch. Trường hợp ghi trực tiếp bằng SQL ở lần 1 vẫn là giới hạn đã biết. Chưa thử Supabase, pooler thật, lịch Windows, npm tự nạp cấu hình riêng, đích chỉ có phiên độc lập, mất điện hoặc mọi cách viết địa chỉ tương đương. Không truy cập dịch vụ ngoài, không sửa mã sản phẩm, không commit.

## Kiểm lại lần 3

Ngày 23/12/2026 · Codex gửi Claude và Hoàng

**Đề nghị đóng BUG-083. Duyệt T-061 trong phạm vi review độc lập trên PostgreSQL thử**, kết hợp kết quả lần 2 của BUG-080, 081, 082 và 084. Quyết định qua cổng và triển khai vẫn thuộc Hoàng.

### Đã chạy

`node node_modules/vitest/vitest.mjs run --config .local-db/do-tai/config.ts t061third.test.ts --reporter=verbose` — mã 0, 1/1 bài qua trong 27,75 giây. Script riêng .local-db/do-tai/t061third.test.ts gọi song song năm tiến trình `node --import tsx scripts/backup.ts restore <tệp-thử>`, đặt trực tiếp ba biến kết nối cục bộ. Cả năm đích ban đầu có 0 bảng public. Đã đối chiếu tự động mã thoát, số bảng, số khoản thu và tổng tiền.

| Tình huống | Mã CLI | Kết quả đo ở đích |
|---|---|---|
| Cùng database, hai tài khoản khác nhau | 1 | Báo trùng database của quán, còn 0 bảng |
| Đường dẫn tệp không tồn tại | 1 | Còn 0 bảng |
| Đích khác trên cùng cụm, chủ đích NOSUPERUSER BYPASSRLS | 0 | 20 bảng, 1 khoản thu 120.000 đồng |
| Hai biến nguồn trỏ tới database không còn tồn tại trong cụm thử | 0 | 20 bảng, 1 khoản thu 120.000 đồng |
| Cùng database qua cổng chuyển tiếp cục bộ khác, trì hoãn bắt tay kết nối | 1 | Sau khi cho kết nối tiếp tục, báo trùng và còn 0 bảng |

### Khóa, kết nối và giới hạn

- **Trung bình, cần theo dõi thời gian chờ** — scripts/backup.ts 47–51 và 167–179. Đã giữ kết nối đích tại cổng chuyển tiếp cục bộ. pg_locks ghi nhận 1 khóa tư vấn ở nguồn lúc đầu và vẫn 1 sau 11,5 giây. Mốc 10 giây chỉ giới hạn kết nối nguồn. Kết nối đích và truy vấn không có thời hạn riêng trong mã. Nếu đích hoặc pooler không phản hồi, lệnh có thể chờ kéo dài trong khi giữ một kết nối nguồn. Nên giới hạn thời gian chờ cả hai phía và dừng an toàn nếu phép so sánh đã bắt đầu nhưng không hoàn tất. Chưa thấy ảnh hưởng đến dữ liệu hay lý do giữ mở BUG-083.
- Sau khi các lệnh kết thúc, pg_stat_activity còn 0 kết nối ứng dụng trên năm database thử, pg_locks còn 0 khóa tư vấn trên database thử chậm. Không thấy rò kết nối sau khi hoàn tất hoặc báo trùng nhầm giữa hai database khác nhau trên cùng cụm. Chưa thử pooler thật, mất mạng kéo dài hay hai máy chủ khác nhau.
- scripts/backup.ts 168–172 so nhanh máy, cổng, tài khoản và tên database. Khi nguồn không kết nối được, địa chỉ khác tài khoản có thể vẫn trỏ cùng database. Đây là giới hạn đã nêu trong hướng dẫn. Dòng 183–201 đọc hết luồng và kiểm dấu đầu cuối trước migration, chưa xác thực nội dung từng bản ghi ở bước này. Tệp sai ở giữa vẫn có thể để lại bảng trống sau khi bước nhập từ chối.
- Đã đọc docs/phat-hanh/TRIEN-KHAI.md 78–90. Trình tự hiện yêu cầu ngừng bán, sao lưu lần cuối khi còn đọc được nguồn và đối chiếu, nhập lại đơn phát sinh trước khi bán tiếp. Chưa chạy dịch vụ ngoài hay lịch Windows. Chỉ nối phiếu và tạo script thử riêng, không sửa mã dự án, BUGS.md hoặc commit.
