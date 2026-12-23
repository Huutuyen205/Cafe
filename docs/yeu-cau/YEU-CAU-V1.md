# Yêu cầu V1: Cafe POS

Người viết: Claude (BA). Người review: Codex. Ngày: 2026-12-22.
Tài liệu này **bổ sung** cho [PRD](../../_bmad-output/initiative-cafe-pos/prd-cafe-pos/prd-cafe-pos.md): tách PRD thành yêu cầu kiểm tra được. Mã `E01-REQ-xx`, `INV-x`, `AD-x` giữ nguyên bộ mã cũ; E02 đến E04 viết tiếp theo cùng kiểu.

## 1. Nguồn và thứ tự ưu tiên

1. PRD 1.5.0 + Architecture Spine (2026-12-15), trạng thái final
2. `YEU-CAU-GOC.md` (2026-12-12), đọc bằng `git show 0b6427c:docs/YEU-CAU-GOC.md`
3. Bộ `docs/00..14` cũ, đọc ở cùng commit `0b6427c` (đã xóa ở commit `5fdc520`)

Khi mâu thuẫn, nguồn mới hơn thắng. Các điểm mâu thuẫn đã xử lý:

| Điểm | Tài liệu cũ (12/12) | PRD (15/12) | Dùng |
|---|---|---|---|
| Chốt ca khi còn bàn mở | Chặn | Cho phép, bàn giao ca sau | PRD |
| Mã đơn | `CF-YYYYMMDD-XXXX` | `ORD-YYYYMMDD-NNNN` | PRD |
| Khóa PIN | 15 phút | 5 phút | PRD |
| Quản lý duyệt giảm giá | Không giới hạn | Tối đa 20% | PRD |
| Thu ngân hủy món đang chờ | Không cần PIN | Mọi hủy sau khi gửi đều cần PIN (INV-4) | PRD |
| Thanh toán | Một phương thức | Cho kết hợp | PRD |

## 2. Actor và ma trận quyền

`X` xem, `T` thêm, `S` sửa, `H` hủy, `D` duyệt, `-` không có quyền.

| Chức năng | OWNER | MANAGER | CASHIER | BARISTA | Nguồn |
|---|---|---|---|---|---|
| Nhân sự | X T S | X T S (chỉ Thu ngân, Pha chế) | - | - | E01-REQ-05, code hiện có |
| Đặt PIN duyệt | S | - | - | - | code hiện có |
| Xem thực đơn | X | X | X | X | PRD |
| Quản trị thực đơn | T S | T S | - | - | Story 1.2 |
| Báo hết / còn món | S | S | - | S | PRD UJ-3 |
| Xem sơ đồ bàn | X | X | X | - | INV-5 |
| Quản trị khu vực, bàn | T S | T S | - | - | Story 1.3 |
| Mở ca, chốt ca | T S | T S | T S | - | PRD UJ-4 |
| Lên đơn, thêm món, chuyển / tách / gộp | X T S | X T S | X T S | - | PRD |
| Thu tiền, in hóa đơn | T | T | T | - | PRD |
| Giảm giá tối đa 20% | D | D | cần PIN MANAGER / OWNER | - | INV-4, AD-4 |
| Giảm giá trên 20% | D | cần PIN OWNER | cần PIN OWNER | - | AD-4 |
| Hủy món / đơn đã gửi | H | H | cần PIN MANAGER / OWNER | - | INV-4 |
| KDS | X S | X S | - | X S | PRD, code hiện có |
| Báo cáo, danh sách ca, AuditLog | X | X | - | - | PRD E04 |

## 3. Quy tắc nghiệp vụ

| Mã | Quy tắc | Nguồn | Mức |
|---|---|---|---|
| BR-01 | Tiền là số nguyên VND. Dòng = (giá món + phụ phí size + tổng topping) × số lượng. Tổng = tạm tính − giảm giá, không âm | INV-2 | Confirmed |
| BR-02 | Giảm theo % làm tròn nửa lên tới 1.000 đ, không vượt tạm tính. Giảm theo số tiền: 1 đến tạm tính | Spine | Confirmed |
| BR-03 | Phải có ca `OPEN` mới tạo đơn, thêm món hoặc thu tiền. Tối đa 1 ca `OPEN` | INV-1, AD-7 | Confirmed |
| BR-04 | Giảm > 20% cần OWNER. Giảm theo số tiền thì quy đổi: `số tiền × 100 > tạm tính × 20` | AD-4 | Confirmed; cách quy đổi là Assumption |
| BR-05 | Đơn đổi món (thêm, hủy, tách, gộp) thì giảm giá cũ bị gỡ, phải duyệt lại, có ghi AuditLog | BR-05 cũ | Assumption |
| BR-06 | Hủy món / đơn phải có lý do 3 đến 200 ký tự và người duyệt. Hủy món cuối cùng = hủy đơn | INV-4, BR-07 cũ | Confirmed |
| BR-07 | Món hoặc topping hết hàng, món `ARCHIVED`, size `INACTIVE` không vào được đơn mới hoặc lần gọi thêm | INV-3 | Confirmed |
| BR-08 | Đơn lưu ảnh chụp tên và giá; sửa menu không đổi đơn cũ | INV-2 | Confirmed |
| BR-09 | Mang đi luôn trả trước. Tại bàn: trả trước hoặc trả sau. Trả trước thì tạo đơn và thu tiền trong cùng một giao dịch, sau đó mới sang KDS | UJ-1 | Confirmed |
| BR-10 | Một bàn tối đa một đơn `SUBMITTED`. Bàn `OCCUPIED` khi có đơn đó. Đơn tại bàn trả trước chỉ ghi tên bàn, không giữ bàn | PRD | Assumption phần trả trước |
| BR-11 | Chuyển bàn và tách bàn: bàn đích phải trống, đang dùng. Tách phải còn ít nhất 1 món ở bàn cũ. Gộp: cả hai bàn có đơn `SUBMITTED`; đơn nguồn thành `MERGED`, không tính là đơn hủy | BR-04 cũ | Assumption (trạng thái `MERGED`) |
| BR-12 | Trả kết hợp: tổng các khoản = tổng đơn. Tiền mặt có tiền khách đưa ≥ khoản tiền mặt; tiền thối = khách đưa − khoản tiền mặt. Thẻ phải có mã tham chiếu | PRD | Confirmed |
| BR-13 | Khoản thu tính vào ca **đang mở lúc thu**, không phải ca tạo đơn | AD-7 | Assumption |
| BR-14 | Tiền sổ sách = tiền đầu ca + tổng khoản `CASH` của ca. Chênh lệch = thực đếm − sổ sách | PRD | Confirmed |
| BR-15 | Chốt ca mù: gửi số đếm là ca đóng ngay, không sửa được số đếm, sau đó mới hiện sổ sách. Lệch > 10.000 đ thì phải giải trình; chưa giải trình thì chưa mở được ca mới | AD-7 | Assumption phần chặn mở ca |
| BR-16 | Trạng thái pha chế chỉ đi tới: `QUEUED → IN_PROGRESS → DONE`. Đơn đã trả tiền vẫn pha tiếp | BR-11 cũ | Confirmed |
| BR-17 | Không xóa cứng đơn `PAID`, ca `CLOSED`, `AuditLog`: chặn ở service và trigger | INV-6, AD-8 | Confirmed |
| BR-18 | Gửi lặp cùng `idempotencyKey` trả lại kết quả cũ, không tạo bản ghi thứ hai. Cùng khóa khác nội dung thì từ chối | AD-5 | Confirmed |
| BR-19 | Sai PIN 5 lần khóa 5 phút, ghi AuditLog | AD-4 | Confirmed |
| BR-20 | Sai mật khẩu 5 lần khóa đăng nhập tên đó 5 phút | DEC-020 | Assumption |
| BR-21 | Ngày kinh doanh 00:00 đến 23:59 giờ Việt Nam. Doanh thu tính theo lúc thu tiền | PRD | Confirmed |
| BR-22 | V1 không hoàn tiền đơn đã thu | PRD không nêu | Open Question OQ-4 |

## 4. Yêu cầu chức năng và tiêu chí nghiệm thu

E01-REQ-01 đến 12: xem [epic 1](../../_bmad-output/initiative-cafe-pos/tickets/epic-01-foundation-menu-tables/epic-01-foundation-menu-tables.md).

### E02: Bán hàng và thanh toán

| Mã | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| E02-REQ-01 | Tạo đơn trả sau cho bàn trống | Đơn 3 món có size và topping tính đúng tổng; bàn thành `OCCUPIED`; chưa mở ca thì 409 `SHIFT_REQUIRED`; món hết thì 409 `ITEM_UNAVAILABLE` nêu tên món |
| E02-REQ-02 | Tạo đơn trả trước (mang đi / tại bàn) kèm thu tiền | Đơn `PAID` và khoản thu xuất hiện cùng lúc; thiếu tiền thì không có đơn nào được tạo |
| E02-REQ-03 | Gọi thêm món cho đơn `SUBMITTED` | Món mới thành lượt gọi mới trên KDS; món cũ giữ trạng thái và giá |
| E02-REQ-04 | Chống bấm đúp và xung đột | 2 yêu cầu song song cùng khóa tạo đúng 1 đơn / 1 lần thu; 2 người cùng thu một đơn thì một người nhận 409 |
| E02-REQ-05 | Giảm giá % hoặc số tiền có duyệt | 155.000 đ giảm 10% = 16.000 đ; MANAGER duyệt 21% bị 403; đủ lý do và người duyệt trong AuditLog |
| E02-REQ-06 | Hủy món, hủy đơn | Thu ngân không có PIN bị từ chối; hủy xong tổng giảm đúng; hủy hết thì bàn trống |
| E02-REQ-07 | Chuyển bàn, tách bàn, gộp bàn | Tổng tiền trước = tổng tiền sau; trạng thái pha chế giữ nguyên |
| E02-REQ-08 | Thu tiền mặt / VietQR / Thẻ / kết hợp | Tiền thối đúng; tổng khoản lệch tổng đơn thì 400; thu xong bàn trống |
| E02-REQ-09 | Hóa đơn 80mm, in lại được | Khổ 80mm có mã đơn, bàn, giờ VN, món, topping, giảm giá, tổng, cách trả, tiền thối |
| E02-REQ-10 | VietQR tĩnh theo số tiền và mã `ORD-...` | Chuỗi EMVCo đúng CRC; chưa cấu hình ngân hàng thì báo rõ, không hiện mã giả |
| E02-REQ-11 | Giữ giỏ hàng khi mất mạng | Lỗi mạng không mất món đã chọn; gửi lại dùng cùng khóa |

### E03: Pha chế

| Mã | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| E03-REQ-01 | Hàng đợi FIFO theo lượt gọi | Phiếu hiện trong ≤ 2 giây sau khi gửi |
| E03-REQ-02 | Đổi trạng thái 1 chạm theo món hoặc cả phiếu | Đi ngược bị 409; POS thấy tiến độ |
| E03-REQ-03 | Đồng hồ chờ, vàng 5 phút, đỏ 10 phút | Đổi màu đúng ngưỡng |
| E03-REQ-04 | Báo món bị hủy | Món hủy còn hiện gạch ngang 10 phút, có cảnh báo |
| E03-REQ-05 | Báo hết món / topping | POS khóa món trong ≤ 2 giây; máy chủ từ chối đơn mới |
| E03-REQ-06 | Đồng bộ SSE + polling 2 giây | Tắt SSE vẫn cập nhật được bằng polling |
| E03-REQ-07 | Ghi thời điểm KDS nhận phiếu | Có `kdsAckAt` để đo OKR-2 |

### E04: Ca và báo cáo

| Mã | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| E04-REQ-01 | Mở ca với tiền đầu két | Đang có ca mở thì 409 |
| E04-REQ-02 | Chốt ca mù | Trước khi gửi số đếm, API ca không trả số tiền sổ sách |
| E04-REQ-03 | Giải trình chênh lệch > 10.000 đ | Chưa giải trình thì không mở ca mới |
| E04-REQ-04 | Bàn giao bàn đang mở | Danh sách bàn, tổng tiền được chụp lại; ca sau thu được tiền |
| E04-REQ-05 | Báo cáo doanh thu theo ngày / ca / phương thức | Tổng hóa đơn = tổng khoản thu = báo cáo |
| E04-REQ-06 | Món bán chạy, đơn hủy | Đơn hủy có lý do, người hủy, người duyệt |
| E04-REQ-07 | Xem AuditLog | Chỉ đọc, phân trang; CASHIER và BARISTA bị 403 |

### E05: Khách vãng lai (Hoàng yêu cầu ngày 23/12/2026)

| Mã | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| E05-REQ-01 | Khách xem thực đơn không cần đăng nhập | Thấy tên quán, danh mục, món, giá theo cỡ, topping. Không thấy mã món, đơn, tài khoản ngân hàng hay dữ liệu nội bộ |
| E05-REQ-02 | Khách biết món nào đang hết | Món hoặc topping hết ghi rõ "Tạm hết". Báo hết ở quầy thì trang khách đổi trong 40 giây |
| E05-REQ-03 | Dùng tốt trên điện thoại | Từ 360px không tràn ngang, nút tối thiểu 44px, có trạng thái đang tải, lỗi mạng và thử lại |
| E05-REQ-04 | Hoàng đồng ý thêm ảnh món | Chủ quán và quản lý tải, thay và bỏ ảnh. Khách và POS thấy ảnh hoặc hình mặc định. Ảnh tự nén và tải khi cần. Không đổi giá hay đơn cũ |

Bản này chỉ xem, khách gọi món với nhân viên. Khách tự gọi món đang ở giai đoạn 2 của PRD, xem OQ-7.

## 5. Yêu cầu phi chức năng

| Mã | Yêu cầu | Cách kiểm |
|---|---|---|
| NFR-01 | Lên đơn 3 món và thanh toán ≤ 30 giây | Đo trong UAT |
| NFR-02 | KDS thấy phiếu ≤ 2 giây | Test E2E |
| NFR-03 | Bảo mật: scrypt, cookie HttpOnly, 403 đúng vai trò, không log bí mật | Review bảo mật |
| NFR-04 | RLS deny-all mọi bảng | Test tích hợp đọc `pg_class` |
| NFR-05 | Dùng được ở 390px và 1280px; KDS ở 1024×768 | UAT |
| NFR-06 | Sao lưu hằng ngày, có cách khôi phục | Chạy thử trên DB thử nghiệm |

## 6. Truy vết (RTM)

Cột Test và Trạng thái được cập nhật ở Giai đoạn 3.

| FR | BR | Màn hình | API | Test | Trạng thái |
|---|---|---|---|---|---|
| E01-REQ-01..07 | BR-19, 20 | SCR-01, SCR-08 | API-01..07 | TC-001..007 | Đã thử PostgreSQL cục bộ, xem phiếu T-010 |
| E01-REQ-08..10 | BR-07, 08 | SCR-06 | API-10..13 | TC-006, 008..010, 033 | T-011 và T-012 đã thử API và SCR-06 ở 390px, 1280px. Còn đối chiếu đơn cũ và đồng bộ ở T-020, T-030 |
| E01-REQ-11..12 | BR-10 | SCR-02, SCR-07 | API-14..16 | TC-006, TC-011, TC-012 | T-013 kiểm tra API và khóa trong giao dịch. T-014 thử ở 390px và 1280px. T-020 cần thử bàn có khách qua API tạo đơn và giao diện |
| E02-REQ-01..04, 11 | BR-01, 03, 07..10, 18 | SCR-02, SCR-03 | API-20..23 | TC-009, 010, 012..017, 027 | T-020 đã thử API và kiểm độc lập. T-021 đã thử màn hình ở 390px và 1280px |
| E02-REQ-05..06 | BR-02, 04..06 | SCR-03 | API-24..26 | TC-018..020 | T-022 đã thử API và kiểm độc lập. T-023 đã thử màn hình ở 1280px và 390px. Chưa thử khóa PIN 5 phút trên trình duyệt |
| E02-REQ-07 | BR-05, 11 | SCR-03 | API-27..29 | TC-021..024, 042 một phần | T-022 đã thử API và kiểm độc lập. T-023 đã thử màn hình. Còn đua với chốt ca ở T-040 |
| E02-REQ-08..10 | BR-09, 12, 13 | SCR-03, SCR-04 | API-21, 30 | TC-025, 026 một phần, 027 | T-020 và T-021 đã thử API, thu tiền, VietQR và bản in trên trình duyệt. Chưa in máy 80mm thật, chưa thử hóa đơn có giảm giá |
| E03-REQ-01..07 | BR-16 | SCR-05 | API-13, 40..43 | TC-029..036 | T-030 đã thử API, hai tiến trình và đo 400 lượt đều dưới 2 giây. T-031 đã thử màn hình ở 1024×768, 1280px và 390px. Chưa chờ đủ 10 phút thật |
| E04-REQ-01..04 | BR-03, 13..15 | SCR-09 | API-50..54 | TC-037..042 | T-040 API và T-041 màn hình đã xong, đã thử trên trình duyệt. Chờ UAT |
| E04-REQ-05..07 | BR-21 | SCR-10 | API-55..58 | TC-043..045 | T-040 API và T-041 màn hình đã xong, đã thử trên trình duyệt. Chờ UAT |
| E05-REQ-01..02 | OQ-7 | SCR-11 | API-60 | public-menu.test.ts | Kiểm tra trường công khai, báo hết, dùng chung kết quả và phục hồi sau lỗi |
| E05-REQ-03 | OQ-7 | SCR-11 | API-60 | public-menu-utils.test.ts và phiếu T-072 | Đã thử ở 360, 390, 768, 1280px. Báo hết cập nhật sau 28,2 giây trong lần đo |
| E05-REQ-04 | DEC-049 | SCR-03, SCR-06, SCR-11 | API-10, API-60, API-61 | product-image.test.ts | T-073 thử quyền, nén, thay và gỡ ảnh, lỗi kho và tranh chấp trên máy cục bộ. T-074 đã kiểm trình duyệt 390px và 1280px với kho mô phỏng |

## 7. Open Question

| Mã | Câu hỏi | Nếu đoán sai | Đang dùng |
|---|---|---|---|
| OQ-3 | Ngưỡng màu KDS 5 / 10 phút có hợp quán không? | Cảnh báo sớm hoặc muộn | 5 vàng, 10 đỏ |
| OQ-4 | Có cần hoàn tiền đơn đã thu không? | Phải xử lý ngoài hệ thống | Chưa có ở V1 |
| OQ-5 | Tên quán, địa chỉ, tài khoản ngân hàng? | Hóa đơn, VietQR chưa dùng thật được | Lấy từ biến môi trường, bản thử dùng dữ liệu giả |
| OQ-6 | Có rút / nộp tiền két giữa ca không? | Chênh lệch chốt ca sai | Chưa có ở V1, ghi vào giải trình |
| OQ-7 | Khách vãng lai chỉ xem thực đơn hay tự gọi món? | Tự gọi món cần sửa database, quy tắc duyệt đơn, chống đơn phá | Chỉ xem thực đơn |
