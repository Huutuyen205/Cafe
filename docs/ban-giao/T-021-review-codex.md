# Review T-021 — Cần sửa

Task: T-021 | Từ: Codex | Đến: Antigravity, Claude

## Đã làm

Đối chiếu yêu cầu gốc, phiếu bàn giao, SCR-03/04, luồng POS mục 3, hợp đồng mục 6 và DEC-022..029. Kiểm tra giỏ, thanh toán, lưu nháp, lỗi API, đồng bộ, bàn phím và in. Bộ đọc độc lập chỉ nhận ma trận, đọc cả hai bản format, bỏ mask, duyệt zigzag, tách khối, kiểm từng syndrome rồi đọc byte mode. Bộ test cũ dùng chung isMaskBitSet với bộ mã hóa.

## File đã sửa

Thêm tests/t021-review.test.ts và docs/ban-giao/T-021-review-codex.md.

## Lệnh đã chạy và kết quả

- node .local-db/check-nhanh.mjs trả 0. Generate, lint, typecheck, build đều 0, dựng 29/29 trang. Unit 30/30 trong 5 file, integration 55/55 trong 13 file.
- npx vitest run tests/t021-review.test.ts --reporter=verbose trả 0, 7/7. CRC của 123456789 bằng 29B1. Đối chiếu toàn chuỗi EMVCo kể cả độ dài lồng nhau và CRC độc lập trên 5 bộ dữ liệu giả. Lật một ô bị phát hiện. Giỏ 106.000 đ, khách đưa 100.000 đ cho khoản mặt 41.000 đ, thối 59.000 đ, chặn phần thẻ lệch ±1 đ.
- Chạy node qua stdin, dùng typescript.transpile và node:vm nạp trực tiếp các hàm ở src/app/pos/page.tsx dòng 857–871, 927–1124, 1214–1266 với API và hàm cập nhật trạng thái giả lập. Kết quả “401 retry login true saved { pendingSubmission: null }”, “409 same key false”, “failed GET cart []”. Không ghi file test đỏ. Đây là kiểm tra hàm xử lý, chưa tạo giao dịch trùng thật.

## Cần người nhận chú ý

P là src/app/pos/page.tsx. Các dòng theo bản nhận review. Mỗi dòng ghi rõ phạm vi bằng chứng.

| Mức | File và dòng | Bước gây lỗi | Mong đợi | Thực tế và bằng chứng |
|---|---|---|---|---|
| Cao · BUG-024 | P:959–963,1241–1247,1263–1266 | Tạo đơn mang đi tiền mặt, mất phản hồi, gửi lại gặp 401 rồi đăng nhập lại | Giữ nguyên khóa và nội dung lần đầu để tra kết quả | Tái hiện ở hàm xử lý. Chuyển đăng nhập nhưng ghi pendingSubmission rỗng. Lần thu tiếp có thể tạo đơn thứ hai vì 401 chỉ xác nhận lần thử mới bị chặn. |
| Cao · BUG-025 | P:531–538,822–855,1169–1186 | Mở từ bàn A, đổi sang B hoặc mang đi, soạn món, máy khác mở A, đợi polling | Giữ đúng khách và giỏ hiện tại | Chỉ đọc mã. URL vẫn trỏ A, polling tự lấy đơn A làm activeOrder. Gọi thêm có thể gửi món sang A. Sau await cũng thiếu kiểm tra lại khóa và bàn. |
| Trung bình · BUG-026 | P:1268–1287,1450 | Mất phản hồi, bấm đăng xuất khi đang uncertain | Cảnh báo và cho đối soát trước khi xóa nháp | Chỉ đọc mã. Chỉ chặn submitting, đăng xuất thành công xóa cả khóa chưa biết kết quả. |
| Trung bình · BUG-027 | P:593–635,857–869 và src/components/pos/table-picker-modal.tsx:193 | Giỏ có món, chọn bàn có đơn, GET trả lỗi | Giữ giỏ và mã đã giữ đến khi tải thành công và xác nhận bỏ giỏ | Tái hiện ở hàm với GET trả null. Giỏ rỗng trước khi biết kết quả. Đổi tham số URL cũng có thể bỏ nháp không báo. |
| Trung bình | P:979–982,1030–1042,1149–1154,1173–1178,1218–1247 | Gặp 409 SHIFT_REQUIRED, mở lại ca rồi xác nhận cùng nội dung | Theo spec chỉ đổi khóa sau khi bị từ chối và có sửa nội dung | Tái hiện ở hàm với hai lượt xác nhận giống nhau và phản hồi 409 giả lập. Mỗi lượt tạo UUID mới. 409 đã từ chối nên riêng trường hợp này chưa chứng minh thu trùng. |
| Cao | P:217,245,255–272,593–601 | Soạn món gọi thêm ở /pos?orderId=X, tải lại hai lần, lần hai trước khi GET lần đầu xong | Giữ liên kết nháp với X tới khi tải xong | Chỉ đọc mã. Lần đầu lấy đúng món nhưng effect ghi lại orderId từ activeOrderRef còn null. Lần sau so sánh với X thất bại và bỏ món. |
| Trung bình | P:1424,575 và src/app/tables/page.tsx:232–247 | Lưu nháp POS, qua sơ đồ bàn đăng xuất, đăng nhập lại cùng tài khoản và mở /pos | Đăng xuất xóa nháp ở mọi đường ra | Chỉ đọc mã. Đăng xuất từ sơ đồ không dọn sessionStorage. Đổi sang tài khoản khác có lọc khi vào POS, chưa thấy bằng chứng người sau đọc giỏ người trước qua màn hình. |
| Trung bình | P:874–912 và src/components/pos/payment-modal.tsx:76,117,215 | Đang giữ mã QR, bấm Esc, xóa giỏ, tạo giỏ mới trước khi API trả lời | Bỏ phản hồi cũ nếu nháp đã đổi | Chỉ đọc mã. reservingCode không khóa đóng. Phản hồi muộn gọi setOrderCode không đối chiếu khóa, có thể gắn mã cũ vào giỏ mới. |
| Trung bình | src/components/pos/payment-modal.tsx:115–123,182–184 và src/components/print/receipt-80mm.tsx:177–183,198–202 | Mở thu tiền hoặc xem hóa đơn bằng Enter rồi Tab/Shift+Tab | Đưa tiêu điểm vào hộp và giữ trong hộp đến khi đóng | Chỉ đọc mã. Có Escape và aria-modal nhưng không chuyển hoặc giới hạn tiêu điểm, vẫn có thể thao tác nền. |
| Thấp | src/components/pos/payment-modal.tsx:140–154,161–164 | Thêm dòng thứ hai rồi giảm tiền dòng đầu | Gợi ý phần thiếu cho dòng hai theo mục 3.8 | Chỉ đọc mã. Chỉ tính gợi ý lúc thêm, sửa dòng đầu không cập nhật dòng sau. Kiểm tra tổng vẫn chặn lệch. |
| Trung bình | P:1094–1099 và src/components/print/receipt-80mm.tsx:186–190,260–268 | Thu tiền thành công | SCR-04 gọi in ngay | Chỉ đọc mã. Mở xem trước, phải bấm thêm mới gọi in. A-T021-01 cần được chốt hoặc sửa theo đặc tả. |
| Thấp | src/components/print/receipt-80mm.tsx:64 | Người A lập đơn, B thu | SCR-04 ghi createdByName | Chỉ đọc mã. Ưu tiên paidByName nên in B. Cần thống nhất trường người thu với đặc tả. |

## Chưa làm / rủi ro

- Chưa chạy trình duyệt, quét ứng dụng ngân hàng hoặc in nhiệt thật trong vòng review này. CSS src/app/globals.css:77–110 có vùng 80 mm, nội dung 72 mm. Cần thử ghi chú và mã thẻ dài liền ký tự trên máy in.
- Đọc mã thấy có chặn nút gửi, sửa giỏ, đổi chế độ và Esc khi đang gửi đơn, retry dùng payload cũ, polling có cờ bận, 403 dọn dữ liệu và xác minh lại vai, 409 có ánh xạ lỗi. Chưa tái hiện nhấn đúp, hạ vai giữa phiên hay đua polling trên trình duyệt. Không suy từ test hàm sang kết quả UAT.
- Đề nghị ưu tiên giữ đúng khóa qua 401, ngăn đổi đơn do polling và bảo toàn nháp khi tải lại. Kiểm lại sau khi Antigravity sửa.

## Vòng 2

Task: T-021 | Từ: Codex | Đến: Claude, Antigravity

**Cần sửa.** Đã kiểm bản có cả mục Vòng sửa 2. Đề nghị mở lại BUG-027, đóng các lỗi còn lại theo tình huống gốc và ghi riêng lỗi lệch URL. P là src/app/pos/page.tsx, S là src/modules/orders/pos-state.ts. Các dòng dẫn theo bản kiểm vòng này.

### Đã làm và bằng chứng

| Lỗi | Đề nghị | Bằng chứng |
|---|---|---|
| BUG-024 | Đóng được | Chạy lại hàm gửi thật trích từ P:1555–1787 và retry P:1961–1964 với API giả lập 401. Kết quả login true, same true khi đối chiếu toàn bộ pendingSubmission gồm khóa, mã và payload. S:49–96 và test phân biệt lần đầu, retry, 403, 409 theo DEC-030. Đã kiểm thêm 403 thật bên dưới. |
| BUG-025 | Đóng được | P:782–815 gọi S:104, chỉ tự mở khi tải đầu, đúng bàn, trống giỏ. Sau GET kiểm lại lượt đổi ngữ cảnh, món, mã và khóa. Test kiểm polling không tự mở, phát hiện bàn bị chiếm. Lỗi chọn bàn thủ công ở BUG-027 là đường xử lý khác. |
| BUG-026 | Đóng được | P:1967–1991 chặn lúc gửi, lấy cả nháp bộ nhớ và bản lưu trước khi hiện cảnh báo. Test S:183 và rà luồng xác nhận. Đã thử trực tiếp cảnh báo dùng chung ngoài POS. |
| BUG-027 | **Mở lại, cao** | Chạy lại P:1091–1179,1183–1221 với GET giả lập lỗi 500. Đã hiện switch_context, trả ok false, còn 1 món. Tuy nhiên GET thành công chậm vẫn xóa món mới thêm, đã tái hiện cả bằng hàm và Orca, xem bên dưới. |
| BUG-028 | Đóng được | P:411,464,878–899,905–923 dùng linkedOrderId độc lập với activeOrder. Test phục hồi hai lần khi GET chưa xong. Trên Orca, khi 404 còn đúng 1 món gọi thêm và tải lại về đúng đơn. |
| BUG-029 | Đóng được | Orca tại /admin/staff và /kds bằng OWNER, đặt nháp thử có pendingSubmission uncertain theo đúng user trong sessionStorage. Cả hai hiện cảnh báo, giữ nháp tới khi chọn “Vẫn đăng xuất và xóa nháp”, sau đó về /login, 0 khóa nháp. Rà logout-utils.ts và các nơi gọi ở POS, sơ đồ, quản trị và KDS. |
| BUG-030 | Đóng được | P:1460–1551 đối chiếu khóa, lượt đổi ngữ cảnh, chế độ và đơn qua S:338 trước khi nhận mã hoặc báo lỗi. finally chỉ kết thúc đúng yêu cầu. Test phản hồi muộn qua. |
| BUG-031 | Đóng được | Đã kiểm Orca, mở thu tiền có tiêu điểm ở nút đóng trong hộp, sau thu ở “In hóa đơn 80mm”. Rà use-modal-focus.ts xử lý Tab, Shift+Tab, trả tiêu điểm và P:335–349 tạm ngưng hộp nền. DEC-031, DEC-032 đã giải quyết hai khác biệt hóa đơn vòng trước. |
| BUG-032 | Đóng được | payment-modal.tsx:168–215 gọi S:360 và đặt cờ khi sửa tay dòng hai. Test tự bù và giữ tiền đã sửa qua. |
| BUG-033 | Đóng được | P:1414–1421,2710–2717 dùng kind riêng, chỉ bỏ mã và đổi chế độ. confirm-discard-modal.tsx:63,111 nêu giữ món. Rà mã và đối chiếu kết quả trình duyệt của Antigravity. |
| BUG-034 | Đóng được | Orca với đơn B01 có BN02 gọi thêm, giả lập GET 404, thấy “Đang giữ 1 món gọi thêm”, chỉ có Tải lại đơn và Đơn mới. Khôi phục GET, tải lại giữ BN02. Rà S:381–469, P:311–328,1262–1292,1800–1960 và test chặn thu khi mất đơn hoặc đơn đóng. |

### Hai tình huống cần sửa

1. **Cao, BUG-027, mất món khi mở bàn chậm** — P:1092–1125,1216,1257–1258,1448–1456. Từ giỏ trống chọn Tại bàn, Đang có khách, B01. Giữ GET chi tiết đơn chưa trả lời, đóng ngăn giỏ, chạm BN02 rồi thả GET trước hạn chờ. Trên Orca số dòng nháp từ 1 về 0, URL đổi sang đơn B01, không hỏi. Chạy hàm riêng cũng ra 0. Mong đợi giữ món hoặc hỏi lại trước khi bỏ. Thêm món không tăng contextEpoch nên kiểm tra sau await chưa đủ. Cần kiểm lại giỏ, mã, yêu cầu đang gửi ngay trước khi áp dụng kết quả, hoặc khóa thao tác trong khi chuyển.
2. **Trung bình, lệch URL khi chưa chọn bàn** — P:1380–1407,2589 và S:166–180. Từ “+ Đơn mới” ở ?mode=takeaway chọn Tại bàn. Khi chưa chọn bàn, URL vẫn là mang đi. Đã thấy trên Orca cả lúc hộp chọn bàn mở và khi GET bàn thất bại, giao diện “Tại bàn · 1 món” trong khi URL vẫn ?mode=takeaway. Nút đóng chỉ ẩn hộp. Mong đợi hủy chọn thì khôi phục ngữ cảnh trước hoặc đồng bộ URL với chế độ thực. Theo mã S:260–328, tải lại có thể hỏi bỏ chính giỏ đang soạn.

### Lệnh đã chạy và kết quả

- npm run dev:local -- --port 3217 và trình duyệt Orca. Chặn POST tạo đơn trước khi gửi để tạo uncertain, tạm ngưng polling. Qua PATCH nhân sự đổi CASHIER thành BARISTA, phản hồi 200. Phiên cũ bị thu hồi nên auth/me thực tế trả 401, nháp vẫn uncertain. Đăng nhập lại cùng tài khoản ở tab thứ hai để tab POS dùng phiên BARISTA, bấm gửi lại. POST orders thật trả 403, auth/me 200, chuyển /kds và xóa nháp sau xác minh. Đã PATCH trả vai CASHIER, đọc lại đúng vai và đăng nhập lại thành công.
- node --import tsx qua stdin với typescript.transpile và node:vm chạy các hàm P cùng S thật, giả lập phản hồi như bảng. Không để test đỏ trong tests/.
- Đã thu xong đơn thử ORD-20261222-0020, màn hình về ?mode=takeaway, không còn khóa nháp. Đăng xuất, đóng cả hai tab. Gửi stop qua stdin, tiến trình dev kết thúc mã 1 khi nhận tín hiệu dừng, xác minh không kết nối được cổng 3217 và 0 postgres trước và sau bộ kiểm tra.
- node .local-db/check-nhanh.mjs trả 0. Generate, lint, typecheck, unit 44/44 (6 file), integration 55/55 (13 file), build 29/29 trang đều trả 0.

### File đã sửa và giới hạn

Chỉ nối mục này vào docs/ban-giao/T-021-review-codex.md. Không thay mã nguồn hay trạng thái lỗi. Không thấy vòng lặp hoặc kẹt khóa trong các luồng đã thử. Chưa tự chạy lại toàn bộ tổ hợp bàn phím, 403 khi xác minh gặp lỗi mạng, đơn đóng khi hộp thu đang mở và máy in vật lý.

## Vòng 3 (Codex sửa)

Task: T-021 | Từ: Codex | Đến: Claude, Antigravity

### Đã làm

- BUG-027. Khi mở đơn từ bàn có khách, cảnh báo, xác nhận đổi ngữ cảnh hoặc tải đầu, POS đối chiếu trạng thái trước và sau GET. Chỉ lượt chuyển mới nhất được áp dụng. Nếu món, mã, khóa giữ mã, yêu cầu gửi hoặc ngữ cảnh đã đổi thì giữ giỏ và báo hủy chuyển. Khi xác nhận lại, hộp hiển thị số món và mã hiện tại. Kiểm tra món dựa trên việc các thao tác sửa giỏ luôn tạo mảng mới, kể cả đổi ghi chú giữ nguyên số lượng.
- BUG-035. Chọn Tại bàn chưa có số bàn chuyển ngay sang /pos?mode=dine-in. Giữ chế độ này sau khi đóng hộp hoặc tải lỗi. URL có tableId và orderId từ sơ đồ vẫn dùng như cũ.

### File đã sửa

- src/app/pos/page.tsx
- src/modules/orders/pos-state.ts
- tests/pos-state.test.ts (thêm 5 ca)
- docs/ban-giao/T-021-review-codex.md (mục này)

### Lệnh đã chạy và kết quả

- npm run dev:local -- --port 3217, trình duyệt Orca trên dữ liệu thử. Trước sửa, từ Đơn mới chọn Tại bàn, URL còn ?mode=takeaway. Chọn B01 có khách, giữ GET, đóng ngăn giỏ, thêm BN02 rồi thả GET, giỏ 1 → 0 và chuyển sang đơn B01. Sau sửa cùng thao tác, URL ?mode=dine-in, giỏ 1 → 1 và hiện thông báo hủy chuyển. Tải lại còn BN02, DINE_IN, không bật hộp bỏ giỏ.
- Hai GET B01 chồng nhau, lần hai trả 500 và lần một trả thành công muộn. POS chỉ hiện lỗi lần hai, không đổi đơn. Khi có BN02, xác nhận bỏ giỏ nhưng GET lỗi 500 vẫn giữ BN02 và URL tại bàn. Khi mở qua URL orderId, có hỏi trước khi bỏ BN02 và chuyển thành công. Link tableId với mode=dine-in mở đúng đơn B01. Đã thu xong đơn thử 20.000 đ. Chọn Tại bàn, đóng hộp bằng Escape và tải lại khi giỏ trống vẫn hiện Tại bàn.
- npx vitest run tests/pos-state.test.ts trả 0, 19/19. git diff --check -- src/app/pos/page.tsx trả 0.
- Đăng xuất, đóng tab, gửi stop qua stdin. Tiến trình dev thoát 1 khi nhận tín hiệu dừng. Trước khi chạy kiểm tra, cổng 3217 không nhận kết nối và không còn tiến trình PostgreSQL.
- node .local-db/check-nhanh.mjs trả 0. Generate, lint, typecheck, unit 49/49 (6 file), integration 55/55 (13 file) và build 29/29 trang đều trả 0.

### Chưa làm / rủi ro và việc cần người nhận chú ý

Chưa dựng riêng trên trình duyệt các ca giữ mã QR, gửi tiền và sửa ghi chú trong lúc đợi GET, hoặc mở từ cảnh báo tranh bàn. Đã kiểm quy tắc chặn qua unit test. Chờ Claude review mã và Antigravity kiểm trình duyệt. Codex chưa đóng lỗi, không commit.
