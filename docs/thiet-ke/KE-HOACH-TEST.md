# T-005 · Kế hoạch kiểm thử Cafe POS V1

Codex soạn 22/12/2026, chờ Claude review. Nguồn gồm [yêu cầu V1](../yeu-cau/YEU-CAU-V1.md), Epic 1, [hợp đồng API](HOP-DONG-API.md), [thiết kế dữ liệu](THIET-KE-DU-LIEU.md), PRD và AD-1..8. **Chưa chạy** toàn bộ tình huống. Các kết quả dự kiến ngoài hợp đồng là Assumption theo thiết kế, đặc biệt BR-05, 10, 13, 15, 20 và tổng 0.

## Phạm vi và cách chạy dự kiến

- Vitest kiểm hàm tính tiền, làm tròn, phân quyền, chuyển trạng thái, ngày VN và thời điểm khóa. Tích hợp chạy route, service, Prisma và PostgreSQL thật, so phản hồi với số hàng, tiền, phiên bản, nhật ký và sự kiện sau commit. Không thay khóa, trigger hay transaction bằng mô phỏng.
- Playwright trên trình duyệt cục bộ kiểm thao tác, in, SSE, polling và mất mạng. UAT ba vòng đổi vai theo DOI-DU-AN §5, mỗi vai một tài khoản và trình duyệt riêng. Mỗi vòng thực hiện UJ-1..4 từ mở ca đến báo cáo, ghi ảnh đã che dữ liệu nhạy cảm. Hoàng thử luồng chính sau ba vòng. Antigravity kiểm độc lập phần Codex làm.
- Lệnh dự kiến sau T-010 gồm `npm run db:migrate` trên mẫu riêng, `npm run db:seed` sau khi bảo vệ seed, `npm test`, `npm run lint`, `npm run typecheck`. Chưa có lệnh E2E trong package.json. Chỉ chạy ứng dụng thử với DB cục bộ do bộ thử cấp. Lưu lệnh, phiên bản, thời gian, mã TC, thực tế và mã BUG khi lỗi. Điều kiện đề xuất để bàn giao là chạy đủ, không còn lỗi nghiêm trọng hoặc cao, không sai đối soát, không bỏ qua ca chậm hoặc chạy lại để che lỗi.

### PostgreSQL thật và tách biệt

[Registry npm](https://registry.npmjs.org/embedded-postgres) ngày 22/12/2026 chỉ trả phiên bản có hậu tố beta cho hai dòng 17.x và 18.x. **Assumption** dùng máy chủ PostgreSQL 17.12 phát hành chính thức, ghim chính xác gói Node `embedded-postgres@17.12.0-beta.19` cùng lockfile, không dùng latest hoặc khoảng phiên bản. Gói bọc vẫn là beta. Nếu bắt buộc gói Node ổn định thì phần cài đặt bị chặn đến khi có bản phù hợp. Chưa cài hay xác minh chạy trên Windows.

1. Thiết lập chung khởi động một cụm riêng mỗi lượt tại `.local-db/<runId>/` thuộc workspace, cổng trống chỉ 127.0.0.1, bí mật sinh trong bộ nhớ. Kiểm đường dẫn thực, tên DB, cổng và mã lượt trước kết nối, từ chối mọi URL thừa kế hoặc ngoài danh sách, không nạp tệp môi trường. Xác nhận server_version, data_directory và current_database trước migration. Không kết nối Supabase.
2. Tạo vai thử tương ứng runtime, anon, authenticated. Tạo DB mẫu sạch bằng toàn bộ migration và seed giả, ngắt mọi kết nối mẫu. Mỗi worker nhận DB riêng. Để worker tái sử dụng không mang trạng thái giữa file, mỗi file tạo bản sao mới từ mẫu với tên gồm runId, workerId và mã file. Cấp cả URL runtime và trực tiếp cho đúng bản sao trước import. Không dùng chung pool, singleton Prisma hoặc cache cấu hình giữa file. Mỗi worker E2E có server và cổng riêng.
3. Ca trong file độc lập bằng dữ liệu riêng hoặc bản sao riêng nếu cần ca OPEN, tài khoản, đồng hồ hay tranh chấp toàn cục. Không dựa thứ tự file, không bọc test nhiều kết nối trong một transaction ngoài. Chạy tất cả file song song theo ngân sách kết nối, giữ ít nhất hai kết nối nghiệp vụ cho mỗi ca đua và một kết nối quan sát. Giảm số worker nếu thiếu tài nguyên, giữ nguyên test. Kiểm lại từng file riêng và thứ tự đảo.
4. Dùng hai phiên thật, điểm đồng bộ trước ghi, giữ khóa bên A, xác nhận B đang chờ rồi nhả A. Đổi lượt A/B, có hạn chờ và báo lỗi nếu treo. Đọc lại từ kết nối thứ ba sau commit. Không dựa vào ngủ cố định. Đóng client, pool, server và cụm cả khi lỗi, không xóa dữ liệu hay tái dùng cụm cũ. Trường hợp kiểm chặn xóa chỉ thực hiện trong DB giả độc lập, rollback giao dịch kiểm tra, tuân thủ quyền dự án.

### Cách đọc

O là chủ quán, M quản lý, C thu ngân, B pha chế. C2 là thu ngân thử thứ hai do ca kiểm tra tự tạo. S là ca mở đầu két 200.000 đ. G là giỏ CF01 L kèm trân châu ×2, TR01 M ×1 và BN01 ×1, tổng 120.000 đ theo seed. Mọi số tiền là VND. Mỗi dòng là một ca độc lập, chạy mọi biến thể đã liệt kê. Yêu cầu bị từ chối phải giữ nguyên nghiệp vụ, trừ nhật ký và bộ đếm bảo vệ. Dấu — nghĩa là chưa có bằng chứng thực chạy.


## Nền tảng, quyền và thực đơn

| Mã | FR | Actor | Điều kiện trước | Các bước | Dữ liệu | Mong đợi | Thực tế | Kết quả |
|---|---|---|---|---|---|---|---|---|
| TC-001 | E01-REQ-01, NFR-04 | DB | DB trắng và nền cũ | Áp migration hai lần, kiểm pg_class, pg_policies, thử đọc ghi bằng từng vai | Mọi bảng, anon, authenticated, runtime | Có ENABLE và FORCE, vai công khai không quyền và không đọc ghi được, runtime đúng phạm vi, dữ liệu cũ nguyên | — | Chưa chạy |
| TC-002 | E01-REQ-02 | Khách | Server thử riêng | Gọi health khi DB sẵn sàng rồi mô phỏng mất kết nối cục bộ | API-01 | 200 connected rồi 503 DB_UNAVAILABLE, không lộ kết nối | — | Chưa chạy |
| TC-003 | E01-REQ-03, NFR-03 | O M C B | Seed hai lần | Đăng nhập, gọi API khác sau 1 giờ rồi me, logout và thử lại | Bốn tài khoản, phiên hết 12 giờ | Đúng vai, cookie HttpOnly SameSite Lax và Secure ở production, DB chỉ HMAC, hai hạn cùng trượt, phiên hết hoặc thu hồi trả 401 | — | Chưa chạy |
| TC-004 | E01-REQ-04, BR-20 | C | ACTIVE rồi LOCKED riêng | Thử sai tuần tự và song song, thử đúng trước và sau hạn | 5 lần, tên khác hoa thường, 4:59 và 5:00 | Sai 401 rồi khóa tạm 5 phút, hết hạn đăng nhập được, LOCKED vẫn 403, không cấp phiên khi bị chặn | — | Chưa chạy |
| TC-005 | E01-REQ-05 | O M | Hai chủ và C đang đăng nhập | Tạo, đổi mật khẩu, khóa C, thử hạ đồng thời hai chủ và đổi quyền khi M đang sửa C | Tên trùng, PIN cho M, phiên cũ | Lưu scrypt, trùng 409, phiên cũ vô hiệu, ghi audit, còn ≥1 chủ, M không sửa được tài khoản vượt quyền | — | Chưa chạy |
| TC-006 | E01-REQ-06, INV-5 | B C M | Phiên riêng | Gọi trực tiếp API trái quyền, thử includeArchived, lọc danh sách nhân viên | B gọi users, floor, 20..31, 50..58. C gọi 40..42 và 54..58. M lọc OWNER | B và C nhận 403 đúng tuyến, M chỉ thấy C/B ở users, thiếu phiên 401 | T-020 kiểm 9 tuyến, B nhận 403 và thiếu phiên 401. Còn các tuyến ngoài phạm vi | Đã thử một phần |
| TC-007 | E01-REQ-07, INV-4 | C M | Bộ đếm mới | Gửi sai đồng thời, kiểm trước và đúng hạn, lặp qua nghiệp vụ rollback | 5 PIN sai hợp lệ về định dạng, 299 và 300 giây | Hai bộ đếm đủ 5, một PIN_LOCKOUT, 429 kể cả PIN đúng trong hạn, sau hạn đúng đặt lại, không mất số lần khi đơn lỗi | — | Chưa chạy |
| TC-008 | E01-REQ-08, INV-2 | O M | Nhóm mới | Tạo, sửa giá, bỏ size, gửi mã trùng và giá lỗi | 0, âm, lẻ, quá Int, mã CF01 | Giá nguyên không âm, lỗi 400, trùng 409 CODE_TAKEN, size bỏ thành INACTIVE | — | Chưa chạy |
| TC-009 | E01-REQ-09, INV-2 | O C | Đã bán G | Sửa topping, giá, tên rồi ARCHIVED món, in lại và gọi mới | CF01, trân châu | Hóa đơn cũ 120.000 đúng ảnh gốc, đơn mới bị chặn, API-13 không mở lại món lưu trữ | T-020 giữ nguyên đơn đã thu sau đổi tên và giá, chặn bán và bật lại món lưu trữ. Chờ thử in | Đã thử một phần |
| TC-010 | E01-REQ-10, INV-3 | B C | S, G đang chọn | B báo hết trước C gửi, đổi thứ tự, bật lại, thử gọi thêm | Món và topping riêng, size sai món, topping trùng | Sau commit hết hàng trả 409 ITEM_UNAVAILABLE có tên, giao dịch trước giữ giá, tùy chọn sai 400, bật lại chọn được | T-020 kiểm món, topping hết hàng và bật lại, quan sát chờ khóa thật, sai cỡ và lặp topping trả 400 | Qua kiểm thử API |
| TC-011 | E01-REQ-11, NFR-05 | O M C | Seed hai lần | Xem, sắp xếp, sửa tên bàn và thử trùng cùng khu | 390px và 1280px | 3 khu, 20 bàn theo thứ tự, tông nâu kem, không che nút, trùng 409 NAME_TAKEN | — | Chưa chạy |
| TC-012 | E01-REQ-12 | M C | S, B01 | Tắt bàn hoặc khu khi có đơn, thử đua tắt với tạo mới | B01 và Tầng 1 | Có khách trả 409 TABLE_OCCUPIED, tắt trước thì tạo bị chặn, không có đơn mở ở bàn tắt | T-020 tắt bàn hoặc khu có khách trả 409, kiểm cả đua nhận khách | Qua kiểm thử API |

## Đơn hàng và thu tiền

| Mã | FR | Actor | Điều kiện trước | Các bước | Dữ liệu | Mong đợi | Thực tế | Kết quả |
|---|---|---|---|---|---|---|---|---|
| TC-013 | E02-REQ-01, INV-1, INV-2 | C | B01 trống | Gửi G trước rồi sau mở S | PAY_LATER | Trước 409 SHIFT_REQUIRED, sau 201 SUBMITTED, ba dòng 70.000 + 30.000 + 20.000, OCCUPIED | T-020 trước ca 409, sau mở ca 201, ba dòng 70.000 + 30.000 + 20.000, OCCUPIED | Qua kiểm thử API |
| TC-014 | E02-REQ-02, INV-1 | C | S | Tạo trả trước thiếu rồi đủ, thử mang đi trả sau | G, CASH 119.999 hoặc 120.000, tại bàn và mang đi | Thiếu 400 không đơn, khoản hay phiếu. Đủ PAID và khoản cùng commit, không giữ bàn, mang đi trả sau bị từ chối | T-020 thiếu 1 đ trả 400 và không ghi dở, đủ tiền PAID cả hai kiểu phục vụ, bàn trống | Qua kiểm thử API |
| TC-015 | E02-REQ-03, INV-2 | C | S, G đã gửi | Sửa giá bánh rồi thêm bánh, thử sau khi đóng ca | Bánh mới 25.000 | Tổng 145.000, chỉ một lượt mới, giá và tiến độ cũ giữ nguyên, thiếu ca 409 | T-020 bánh cũ 20.000 giữ tiến độ, lượt 2 giá 25.000, tổng 145.000, giữa ca trả 409 | Qua kiểm thử API |
| TC-016 | E02-REQ-04, BR-18 | C C2 | S, B02 trống | Tạo đồng thời cùng khóa, đổi nội dung hoặc người rồi thử hai khóa riêng trên cùng bàn trống | G, hai phiên | Cùng người và khóa nhận cùng id, khác nội dung hoặc người 409 không lộ DTO, hai khóa chỉ một thành công và một TABLE_OCCUPIED | T-020 cùng khóa trả cùng đơn, đổi người hoặc nội dung 409, hai khóa tranh bàn chỉ một đơn | Qua kiểm thử API |
| TC-017 | E02-REQ-04, E02-REQ-08 | C C2 | S, một đơn mở | Bấm thu hai lần đồng thời, gửi lại sau mất phản hồi, lặp trên đơn khác với hai khóa | Cùng version, 120.000 | Cùng khóa trả lại kết quả cũ, khác khóa một 409, chỉ một lần thu và một lần giải phóng bàn | T-020 gửi lại trả cùng kết quả, hai người cùng thu chỉ một lần ghi khoản và nhật ký | Qua kiểm thử API |
| TC-018 | E02-REQ-05, INV-4 | C M O | S, tạm tính 155.000 | Giảm theo % rồi theo tiền, thay người duyệt, bỏ lý do | 10%, 20%, 21%, 31.000 và 31.001 | 10% giảm 16.000, M tới 20% hoặc 31.000, vượt cần O, thiếu duyệt 403, thiếu lý do 400, đủ nhật ký | — | Chưa chạy |
| TC-019 | E02-REQ-05, INV-4 | C | S, giỏ trả trước và đơn đã gửi | Dùng kết quả verify cũ, thử người vừa khóa, gửi PIN đúng mới, gỡ giảm | Lý do 2, 3, 200, 201 ký tự | Chỉ 3..200, không nhận duyệt cũ, kiểm ở cả API-21 và 24, gỡ không cần PIN có audit | — | Chưa chạy |
| TC-020 | E02-REQ-06, INV-4 | C | S, G đã gửi | Hủy một dòng không PIN rồi có duyệt, hủy nốt hoặc hủy cả đơn | Dòng bánh 20.000, lý do hợp lệ | Thiếu duyệt 403, còn 100.000, cuối cùng VOIDED và bàn trống, có người hủy và duyệt | — | Chưa chạy |
| TC-021 | E02-REQ-07 | C C2 | S, B01 có G | Chuyển sang bàn trống rồi thử bàn bận, bàn tắt và version cũ | B02, B03, B04 | Chỉ lần hợp lệ đổi bàn, tổng 120.000, cũ trống, đích bận, các xung đột 409 | — | Chưa chạy |
| TC-022 | E02-REQ-07 | C | S, B01 có G | Tách 1 ly sang B02, thử tách hết, lặp id, vượt số lượng hoặc dùng dòng đơn khác | CF01 ×1 | Còn 85.000 và 35.000, sai 400 SPLIT_INVALID, không đổi dữ liệu khi lỗi | — | Chưa chạy |
| TC-023 | E02-REQ-07, E03-REQ-01 | C B | Hai bàn có lượt 1 đang pha | Gộp, thử gộp ngược đồng thời và version đích cũ | Hai G, hai khóa | Một kết quả 240.000, nguồn MERGED, không báo hủy, không trùng lượt hay pha lại, xung đột 409 không treo | — | Chưa chạy |
| TC-024 | E02-REQ-07, BR-05 | C M | Đơn đã giảm | Tách rồi gộp, thử thêm và hủy trên bản độc lập | 100.000 giảm 10.000 | Assumption cảnh báo, bảo toàn 100.000 trước giảm khi tách gộp, gỡ giảm có audit và duyệt lại | — | Chưa chạy |
| TC-025 | E02-REQ-08, INV-2 | C | S, G | Thu từng phương thức và kết hợp, thử lệch 1, âm, thiếu mã thẻ, thiếu tiền khách | CASH 50.000 đưa 100.000, QR 40.000, CARD 30.000 | Thối 50.000, tổng 120.000, bàn trống, sai trả 400 không ghi một phần | T-020 từng phương thức và kết hợp đúng, thối 50.000, bàn trống, dữ liệu sai trả 400 | Qua kiểm thử API |
| TC-026 | E02-REQ-09 | C | G PAID có giảm | In từ trình duyệt, đổi menu rồi in lại | Khổ 80mm, giờ VN | Đủ mã, bàn, giờ, món, size, topping, giảm, tổng, phương thức, tiền thối. Không cắt chữ, không tạo khoản mới | — | Chưa chạy |
| TC-027 | E02-REQ-10 | C C2 | S, cấu hình ngân hàng giả hoặc trống | Giữ mã, đọc QR bằng bộ kiểm độc lập, xác nhận tay, thử dùng lại và đổi người | Phần QR 40.000, mã ORD theo ngày VN | Đúng số tiền, mã và CRC EMVCo, không tự ghi thu, không dùng mã hai lần, thiếu cấu hình có cảnh báo và không hiện QR | T-020 kiểm giữ mã, chống dùng lại và đổi người, cấu hình trống trả null. Chờ kiểm mã QR và giao diện | Đã thử một phần |
| TC-028 | E02-REQ-11 | C | S, G trong giỏ | Ngắt mạng trước gửi và sau commit trước phản hồi, nối lại | Cùng UUID | Giỏ và tùy chọn giữ nguyên, nút chờ bị khóa, gửi lại chỉ có một đơn | — | Chưa chạy |

## Pha chế và đồng bộ

| Mã | FR | Actor | Điều kiện trước | Các bước | Dữ liệu | Mong đợi | Thực tế | Kết quả |
|---|---|---|---|---|---|---|---|---|
| TC-029 | E03-REQ-01, NFR-02 | B C | S, KDS đang mở | Gửi hai đơn rồi gọi thêm, ghi giờ hiển thị | Ba lượt, có đơn PAID | FIFO theo sentAt, mỗi lượt một phiếu trong ≤2 giây, đúng bàn và ghi chú, không lộ tiền | — | Chưa chạy |
| TC-030 | E03-REQ-02 | B C | Phiếu có nhiều dòng | Chạm từng món và cả phiếu, thử lùi hoặc trộn dòng sai | QUEUED, IN_PROGRESS, DONE | Một chạm mỗi bước, sai 409 INVALID_TRANSITION không cập nhật một phần, POS thấy đúng, đơn PAID vẫn pha | — | Chưa chạy |
| TC-031 | E03-REQ-03, NFR-05 | B | Đồng hồ thử kiểm soát được | Quan sát màu trước và đúng mốc, tải lại | 4:59, 5:00, 9:59, 10:00 ở 1024×768 | Nền tối, thường, vàng, vàng, đỏ tương ứng, tải lại không đặt lại giờ | — | Chưa chạy |
| TC-032 | E03-REQ-04 | B C | Phiếu chỉ còn một món | Hủy khi đang pha, thử hoàn thành đồng thời, tải lại | Sau hủy 9:59 và 10:00 | Cảnh báo và gạch ngang tới trước 10 phút kể cả phiếu cuối, sau đó biến mất, không hồi sinh món | — | Chưa chạy |
| TC-033 | E03-REQ-05, INV-3 | B C | POS và KDS đang mở | Chạm hết rồi còn, thử cả khi giao dịch lỗi | Món và topping | POS khóa trong ≤2 giây sau commit, đơn mới bị chặn, rollback không phát sự kiện | — | Chưa chạy |
| TC-034 | E03-REQ-06 | B C | Hai tiến trình ứng dụng cùng DB thử | Ngắt SSE, thử SSE mở khác tiến trình, nối lại và gửi cursor cũ | Phiếu mới, đổi trạng thái và tồn món | Polling mỗi 2 giây phục hồi cả POS và KDS, không mất hoặc nhân phiếu, cursor không đổi trả changed false và mảng rỗng | — | Chưa chạy |
| TC-035 | E03-REQ-07 | B | Hai màn hình | Hiển thị rồi ACK đồng thời, gửi lại muộn | Một lượt nhiều dòng | Chỉ lưu lần đầu mỗi dòng, kdsAckAt ≥ sentAt, không đổi khi gửi lại | — | Chưa chạy |
| TC-036 | E03-REQ-01, E03-REQ-07, NFR-02 | B C | Đồng bộ thời gian | Đo từ gửi đến hiển thị và ACK, tách SSE và polling | 200 lượt mỗi chế độ | Ghi mọi lượt >2 giây, ≥199/200 trong 2 giây cho mục tiêu PRD mỗi mẫu, thiếu ACK tính trễ | — | Chưa chạy |

## Ca và báo cáo

| Mã | FR | Actor | Điều kiện trước | Các bước | Dữ liệu | Mong đợi | Thực tế | Kết quả |
|---|---|---|---|---|---|---|---|---|
| TC-037 | E04-REQ-01, INV-1 | C C2 | Không có ca | Mở đồng thời hai khóa, gửi lại khóa thắng, thử tiền âm | 200.000 | Một OPEN, bên kia 409 SHIFT_ALREADY_OPEN, lặp cùng id, âm 400 | T-020 hai phiên mở đồng thời trả 200 và 409, gửi lại cùng ca, tiền âm 400 | Qua kiểm thử API |
| TC-038 | E04-REQ-02 | C O M | S, thu như TC-025 | Kiểm API-50 và 54, chốt rồi thử sửa số đếm | Đếm 240.000 | Không trả sổ hoặc lệch trước đóng, sau đóng sổ 250.000, lệch −10.000, không sửa được | T-020 API-50 chỉ trả 5 trường của ca mở. Chờ API-52 và 54 | Đã thử một phần |
| TC-039 | E04-REQ-03 | C M | Ca độc lập từng mức | Chốt, mở tiếp khi chưa giải trình, gửi hai giải trình đồng thời rồi mở lại | Lệch ±10.000 và ±10.001, lý do 2, 3, 500, 501 ký tự | Chỉ vượt ngưỡng mới chặn 409 EXPLANATION_REQUIRED, chỉ một giải trình 3..500 được lưu, sau đó mở được | T-020 ca giả lập lệch −10.000 mở tiếp được, +10.001 bị chặn. Chờ T-040 thử đủ ngưỡng và giải trình | Đã thử một phần |
| TC-040 | E04-REQ-04, INV-1 | C C2 | S, G chưa thu | Đóng ca, thử thu giữa hai ca, mở ca mới và thu | B01 120.000 | Ảnh cũ đủ mã bàn tổng và bất biến, giữa ca 409, tiền thuộc ca mới | T-020 giữa ca trả 409, tiền và đơn ghi đúng ca thu mới. Chờ T-040 kiểm ảnh bàn giao | Đã thử một phần |
| TC-041 | E04-REQ-02, E04-REQ-04, INV-1 | C C2 | S, G chưa thu | Giữ khóa thu trước chốt, đảo thứ tự ở lần khác | CASH 120.000, đếm khớp mỗi nhánh | Thu trước thì sổ 320.000 và không bàn giao. Đóng trước thì sổ 200.000, có bàn giao và thu bị 409 | — | Chưa chạy |
| TC-042 | E04-REQ-03, E04-REQ-04 | C C2 | S, sắp đóng lệch | Đua chốt với mở, chuyển, tách, gộp, hủy và giảm riêng từng lần | Lệch 10.001 | Không mở lọt khi còn nợ giải trình, ảnh đúng toàn bộ trước hoặc sau thao tác, không có trạng thái dở dang | — | Chưa chạy |
| TC-043 | E04-REQ-05, INV-2 | O M | Hai ca qua nửa đêm VN | Lọc ngày, ca, phương thức, đối chiếu tiền | 23:59:59.999 và 00:00, G kết hợp và đơn 0 sau giảm 100% | Mỗi đơn PAID đếm một lần theo giờ thu, tổng hóa đơn = tổng khoản = báo cáo, đơn 0 không có khoản, giảm không nhân đôi | — | Chưa chạy |
| TC-044 | E04-REQ-06 | O M | G đã giảm, một đơn hủy, một món hủy lẻ và một đơn MERGED | Xem top và danh sách hủy | CF01 ×2 và bánh hủy | Xếp theo số lượng đã bán, CF01 70.000 trước giảm, hủy đủ lý do, giờ, bàn, giá trị, người thao tác và duyệt, không đếm trùng hoặc tính MERGED | — | Chưa chạy |
| TC-045 | E04-REQ-07, INV-5 | O M C B | Nhiều trang nhật ký | Lọc ngày và hành động, chuyển trang, thử ghi và sai quyền | Các bản ghi trùng thời điểm | O/M chỉ đọc, không mất hoặc lặp dòng, C/B 403, không có bí mật | — | Chưa chạy |

## Bảo toàn dữ liệu và vận hành

| Mã | FR | Actor | Điều kiện trước | Các bước | Dữ liệu | Mong đợi | Thực tế | Kết quả |
|---|---|---|---|---|---|---|---|---|
| TC-046 | E04-REQ-07, E04-REQ-02, E02-REQ-08, INV-6 | DB | Có PAID, CLOSED, audit và khoản thu | Thử xóa qua service và SQL trong giao dịch thử, thử đổi trạng thái trước, sửa tiền và nhật ký | Vai có DML thử chịu trigger, vai runtime | Cả hai lớp chặn, trigger vẫn chặn khi có DML, không đổi số hàng, chỉ cho giải trình đúng một lần và KDS hợp lệ | T-020 chạy lại ledger và paid-order với trigger INV-6 và BUG-016. Chưa kiểm riêng quyền DML theo vai | Đã thử một phần |
| TC-047 | E02-REQ-02, NFR-01 | C | Quầy thử | Đo từ mở giỏ đến gửi hoặc thu xong, đối chiếu draftStartedAt với submittedAt | 20 lần G, cả hai kiểu trả | Ghi từng lần vượt 30 giây, p50 ≤30 giây, đánh dấu sai lệch đồng hồ | T-020 đo 20 lần qua API, trung vị 21 ms, không lần nào vượt 30 giây. Còn đo tại quầy | Đã thử một phần |
| TC-048 | E01-REQ-03, NFR-03 | QA | Phiên giả | Kiểm phản hồi, log khi lỗi parse, đăng nhập và lỗi DB | JSON hỏng và bí mật thử trong bộ nhớ | 400 cho JSON hỏng, không có mật khẩu, PIN, token, hash hay URL kết nối trong log hoặc DTO | — | Chưa chạy |
| TC-049 | E04-REQ-05, INV-6, NFR-06 | DevOps | Cụm thử có ca đóng | Kiểm lịch sao lưu hằng ngày, phục hồi bản thử vào DB mới cùng cụm, chạy lại đối soát | Đơn, khoản, audit, trigger, RLS | Đúng số hàng và tổng theo ca, đủ trigger, quyền và ràng buộc, không ghi đè nguồn | — | Chưa chạy |
| TC-050 | E01-REQ-01, NFR-04 | QA | Hai worker và hai file nối tiếp | Ghi dấu riêng, dùng cùng mã món và ca, đảo thứ tự, chạy riêng từng file | Cùng tên dữ liệu, DB khác nhau | Không thấy dấu file khác, không tranh khóa, toàn bộ danh sách TC giữ nguyên | — | Chưa chạy |

## Đối chiếu sau mỗi vòng

So tổng hóa đơn PAID với tổng khoản và báo cáo cùng kỳ. Riêng két, lấy sổ trừ đầu ca để so với CASH. Theo PRD, đọc p50 sau 14 ngày, tổng hợp tỷ lệ ACK đúng hạn mỗi ngày theo lượt gốc, tỷ lệ ca có trị tuyệt đối chênh lệch ≤10.000 đ mỗi tuần (mục tiêu ≥97%). Mỗi ngày đối chiếu 100% giảm và hủy với lý do và người duyệt, tổng hợp cuối ca. Theo dõi thêm tỷ lệ sửa hoặc hủy sau gửi (ngưỡng 2%) và thời gian pha trung bình. Mẫu thử cục bộ chỉ kiểm cách tính. Chưa có kết quả vận hành hay xác nhận triển khai Supabase.
