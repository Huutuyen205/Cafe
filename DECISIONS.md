# Quyết định

Các dòng "Claude (Assumption)" do AI tự chọn theo lệnh "không hỏi" của Hoàng ngày 2026-12-22. Hoàng có thể đổi bất kỳ dòng nào.

| Mã | Ngày | Vấn đề | Các phương án | Quyết định | Lý do | Người quyết |
|---|---|---|---|---|---|---|
| DEC-001 | 2026-12-22 | Dừng ở cổng duyệt | Dừng / đi tiếp | Đi tiếp, tự kiểm tra và ghi `BAO-CAO.md` | Lệnh trực tiếp | Hoàng |
| DEC-002 | 2026-12-22 | PRD và tài liệu cũ mâu thuẫn | Theo cũ / theo PRD | Theo PRD 15/12 vì mới hơn | Bảng ở mục 1 `docs/yeu-cau/YEU-CAU-V1.md` | Claude (Assumption) |
| DEC-003 | 2026-12-22 | Không có `.env`, không có database thử nghiệm được xác nhận | Dùng Supabase / PostgreSQL cục bộ | PostgreSQL chạy trong workspace (`embedded-postgres`, thư mục `.local-db/`), dữ liệu giả | Không đụng Supabase; cần PostgreSQL thật để test khóa và trigger | Claude (Assumption) |
| DEC-004 | 2026-12-22 | Thư viện mới | Tự viết / dùng thư viện miễn phí | Cho phép `embedded-postgres`, `@playwright/test` (chỉ khi phát triển) và `qrcode` (vẽ VietQR) | Miễn phí, mã nguồn mở. Playwright đã có trong Spine | Claude (Assumption) |
| DEC-005 | 2026-12-22 | Trạng thái bàn | Lưu cột / suy ra từ đơn | Suy ra từ đơn `SUBMITTED` | Không bao giờ lệch giữa bàn và đơn | Claude (Assumption) |
| DEC-006 | 2026-12-22 | Đơn nguồn sau khi gộp | `VOIDED` / `MERGED` | Thêm `MERGED` | Không làm sai báo cáo đơn hủy | Claude (Assumption) |
| DEC-007 | 2026-12-22 | Hoàn tiền đơn đã thu | Làm / chưa làm | Chưa làm ở V1 | PRD không nêu | Claude (Assumption) |
| DEC-008 | 2026-12-22 | Giải trình lệch két | Trước khi đóng / sau khi đóng | Đóng trước, giải trình sau, chưa giải trình thì chưa mở ca mới | Giữ đúng tính "mù": không sửa được số đếm sau khi biết sổ sách | Claude (Assumption) |
| DEC-009 | 2026-12-22 | Khoản thu của bàn bàn giao | Ca tạo đơn / ca thu tiền | Ca thu tiền | Tiền nằm trong két của ca thu | Claude (Assumption) |
| DEC-010 | 2026-12-22 | `embedded-postgres` chỉ có bản gắn nhãn beta | Dùng / tìm cách khác | Dùng `17.12.0-beta.19`, ghim phiên bản, chỉ để test | Máy chủ bên trong là PostgreSQL 17.12 chính thức | Claude (Assumption) |
| DEC-011 | 2026-12-22 | Tách / gộp đơn đang giảm giá | Chia giảm giá / gỡ và duyệt lại | Gỡ, duyệt lại; bảo toàn tạm tính | Không chuyển được phần duyệt sang đơn khác | Claude (Assumption) |
| DEC-012 | 2026-12-22 | Mức "mù" khi chốt ca | Ẩn số sổ sách / chặn cả xem đơn đã thu | Chỉ ẩn số sổ sách và chênh lệch | Thu ngân cần xem đơn để in lại. Thu ngân cố ý vẫn có thể tự cộng | Claude (Assumption) |
| DEC-013 | 2026-12-22 | Chu kỳ polling KDS | 2 giây / 1,5 giây | 1,5 giây | 2 giây cộng độ trễ mạng sẽ vượt mục tiêu ≤ 2 giây | Claude (Assumption) |
| DEC-014 | 2026-12-22 | Vai database riêng cho ứng dụng | Có / không | Không ở V1 | Đơn giản, khớp cách Supabase đang cấu hình | Claude (Assumption) |
| DEC-015 | 2026-12-22 | Mã món chưa có mẫu cụ thể | Cho mọi ký tự / giới hạn ký tự | Chữ Latin A–Z, số, gạch nối và gạch dưới. Bỏ khoảng trắng hai đầu, đổi sang chữ hoa | Khớp dữ liệu mẫu và ràng buộc viết hoa | Codex (Assumption) |
| DEC-016 | 2026-12-22 | Sửa một phần thực đơn | Thay toàn bộ / chỉ cập nhật trường gửi lên | PATCH giữ nguyên trường không gửi. Khi gửi sizes, ngừng dùng cỡ bị bỏ, dùng lại id cũ để mở lại | Tránh mất kích cỡ khi chỉ đổi giá hoặc trạng thái | Codex (Assumption) |
| DEC-017 | 2026-12-22 | Phạm vi xem thực đơn | Hiện mọi trạng thái / lọc theo mục đích | Mặc định ẩn nhóm HIDDEN, món ARCHIVED, cỡ INACTIVE. Vẫn hiện món và topping hết hàng. Quản trị dùng includeArchived=1 để xem đủ | Phù hợp SCR-05 và SCR-06 | Codex (Assumption) |
| DEC-018 | 2026-12-22 | Điều hướng quản trị | Hiện tất cả / chỉ hiện trang đã có | Hiện thực đơn, nhân sự, POS, KDS. Bổ sung trang khác khi triển khai | Tránh liên kết hỏng | Codex (Assumption) |
| DEC-019 | 2026-12-22 | Mở lại kích cỡ | Tạo mới / giữ id | Gửi lại id và trạng thái ACTIVE khi mở lại. Nếu sửa danh sách, gửi đủ cả cỡ ngừng dùng với INACTIVE | Khớp DEC-016 và giữ lịch sử | Codex (Assumption) |
| DEC-020 | 2026-12-22 | BR-20 ghi 5 phút còn BR-14 cũ ghi 15 phút | 5 / 15 phút | Tạm giữ 5 phút như BR-20 hiện hành cho mật khẩu, tách khỏi khóa PIN | PRD chỉ nói rõ thời gian khóa PIN, không suy diễn là đã duyệt cho mật khẩu | Codex (Assumption) |
| DEC-021 | 2026-12-22 | BUG-015 sửa giá hoặc kích cỡ từ dữ liệu cũ | Mốc giờ / mã phiên bản theo nội dung | Dùng priceVersion từ giá gốc và đủ các cỡ. Chỉ yêu cầu khi PATCH giá gốc hoặc danh sách cỡ | Không phụ thuộc độ chính xác của đồng hồ và không xung đột khi chỉ báo hết hàng | Codex (Assumption) |
| DEC-022 | 2026-12-22 | Số món trên sơ đồ | Đếm dòng / cộng số lượng | Cộng quantity của các dòng chưa hủy, doneCount chỉ cộng dòng DONE | Khớp cách đọc số món đã pha trên thẻ bàn | Codex (Assumption) |
| DEC-023 | 2026-12-22 | Tạm ngưng khu vực | Tắt từng bàn / giữ cấu hình bàn | Ẩn cả khu khỏi sơ đồ bán, giữ cờ riêng của từng bàn. Từ chối nhận khách nếu khu hoặc bàn tắt | Mở lại khu không làm thay đổi các bàn vốn đã tắt | Codex (Assumption) |
| DEC-024 | 2026-12-22 | Thu ngân xem đơn khi chốt ca mù | Chặn xem đơn / giới hạn phạm vi | Thu ngân chỉ xem đơn đang mở và đơn thuộc ca đang mở. Danh sách không trả tổng cộng hay phương thức thu. Chủ quán và quản lý xem mọi ca | Giảm lộ tiền két theo DEC-012 mà vẫn in lại được hóa đơn | Claude (Assumption) |
| DEC-025 | 2026-12-22 | Trường discount của API-21 khi T-022 chưa làm | Nhận và bỏ qua / từ chối | T-020 từ chối 400 nếu gửi discount. T-022 mở trường này cùng phần duyệt PIN | Không để giảm giá lọt qua khi chưa có kiểm duyệt | Claude (Assumption) |
| DEC-026 | 2026-12-22 | Mã đơn đã giữ rồi sang ngày mới | Từ chối / nhận mã hôm qua | Nhận mã chưa dùng của hôm nay và hôm qua theo giờ Việt Nam, vẫn kiểm đúng người. Doanh thu theo giờ thu nên không đổi báo cáo | Khách có thể đã chuyển khoản với mã đó | Claude (Assumption) |
| DEC-027 | 2026-12-22 | Trả trước tại bàn đang có đơn mở | Cho phép / yêu cầu bàn trống | Yêu cầu bàn trống lúc tạo. Khách cùng bàn muốn trả riêng thì gọi thêm vào đơn hoặc chọn mang đi | Tránh nhầm hai đơn trên một bàn ở V1 | Codex đề xuất, Claude đồng ý (Assumption) |
| DEC-028 | 2026-12-22 | Vẽ mã VietQR | Thêm thư viện qrcode / tự viết bộ mã hóa nhỏ | Tự viết, có kiểm thử đọc ngược độc lập. Thay phần qrcode ở DEC-004 | Hoàng chưa duyệt thêm thư viện | Claude (Assumption) |
| DEC-029 | 2026-12-22 | POS cần mở ca nhưng trang /shift thuộc T-041 | Chờ T-041 / hộp thoại mở ca tại POS | T-021 làm hộp thoại mở ca bằng API-51 ngay tại POS. T-041 làm trang /shift đầy đủ và dùng lại thành phần này | Không tạo liên kết hỏng, bán hàng được ngay | Claude (Assumption) |
| DEC-030 | 2026-12-22 | Khóa gửi sau khi máy chủ từ chối rõ ràng | Giữ khóa cũ / tạo khóa mới | Được tạo khóa mới, vì lỗi 4xx nghiệp vụ không ghi dữ liệu và không lưu khóa. Riêng 401, 403, 5xx, hết giờ và mất mạng phải giữ khóa cũ nếu lần trước chưa rõ kết quả | Chống trùng mà không khóa nhầm giỏ | Claude (Assumption) |
| DEC-031 | 2026-12-22 | In hóa đơn sau khi thu | Tự gọi in / mở xem trước | Mở xem trước, đặt sẵn tiêu điểm ở nút In để nhấn Enter là in. Rà lại khi thử máy in thật | Thấy ngay tiền thối, không bị hộp thoại in chặn khi khách không cần hóa đơn | Antigravity đề xuất, Claude đồng ý (Assumption) |
| DEC-032 | 2026-12-22 | Tên thu ngân trên hóa đơn | Người lập / người thu | In người thu, đơn chưa có thì in người lập | Đúng người chịu trách nhiệm khoản tiền | Claude (Assumption) |
| DEC-033 | 2026-12-22 | Chủ quán, quản lý tự thao tác giảm giá hoặc hủy | Vẫn nhập PIN / tự duyệt theo vai | Tự duyệt trong mức quyền của mình, không nhập PIN, vẫn ghi tên là người duyệt. Quản lý giảm trên 20% cần PIN chủ quán | Khớp ma trận quyền ở YEU-CAU-V1 | Claude (Assumption) |
| DEC-034 | 2026-12-22 | Hủy món đang pha hoặc đã pha xong | Chặn / cho hủy có duyệt | Cho hủy khi đơn chưa thu, đủ lý do và người duyệt | INV-4 áp dụng cho mọi món đã gửi, không loại trừ trạng thái pha | Claude (Assumption) |
| DEC-035 | 2026-12-22 | Giảm 100% khi tạm tính lẻ dưới 500 đ (ví dụ 1.200 đ) | Ép về 0 / giữ công thức làm tròn 1.000 đ | Giữ công thức BR-02, còn lại 200 đ. Muốn miễn phí hẳn thì giảm theo số tiền bằng tạm tính, cần chủ quán duyệt. Giá chẵn 500 đ hoặc 1.000 đ không bị ảnh hưởng | Không đổi yêu cầu đã duyệt và ràng buộc database | Claude (Assumption) |
| DEC-036 | 2026-12-22 | Dòng đã hủy của đơn nguồn khi gộp | Chuyển sang đơn đích / giữ ở nguồn | Giữ ở đơn nguồn MERGED, chỉ chuyển dòng còn hiệu lực. T-030 phải hiện món hủy này đủ 10 phút, T-040 đọc nhật ký hủy kể cả nguồn MERGED | Báo cáo hủy không mất và không trùng | Codex đề xuất, Claude đồng ý (Assumption) |
| DEC-037 | 2026-12-22 | Phân công đội | Codex triển khai backend / Claude triển khai | Claude giữ trưởng nhóm và làm chính backend, database, API, sửa lỗi, test tự động, DevOps. Codex nghỉ, chỉ review độc lập khi cần, không review phần mình đã làm. Antigravity giữ giao diện, thử trình duyệt, tài liệu | Lệnh trực tiếp, áp dụng cho việc tiếp theo, không làm lại việc đã xong | Hoàng |
| DEC-038 | 2026-12-22 | Vai Codex trong UAT 3 vòng sau DEC-037 | Bỏ khỏi UAT / vẫn đóng vai người dùng | Vẫn đóng vai người dùng và góp ý ở cuộc họp, không sửa lỗi | Hoàng giữ quy trình còn lại, UAT là kiểm tra độc lập chứ không phải triển khai | Claude (Assumption) |

## Đối chiếu giả định sau review của Claude ngày 22/12/2026

- DEC-004, 010 và A-05 khác nhau về thư viện. Giữ nguyên gói PostgreSQL cục bộ đã có. Không coi giả định là phê duyệt thêm thư viện. Chưa cài Playwright hoặc qrcode. Rà lại trước T-021.
- DEC-011 và hợp đồng API mục 6.3 bảo toàn tạm tính khi gỡ giảm giá, còn E02-REQ-07 ghi tổng tiền không đổi. Cần phân biệt tổng trước giảm và số phải thu khi kiểm tra T-022.
- DEC-012 có rủi ro lộ tiền két qua API-22 và API-55 trái mục đích AD-7. Rà theo vai, thời điểm mở và chốt ca ở T-020 và T-040 trước khi nghiệm thu.
- DEC-013 và hợp đồng API mục 6.3 dùng 1,5 giây cho KDS trong khi E03-REQ-06, AD-6, đặc tả và TC-034 ghi 2 giây. Khi làm T-030 phải phân biệt chu kỳ tải và thời gian hiển thị thực tế.
- DEC-014 theo hợp đồng API mục 6.4 thay cho vai runtime riêng của thiết kế dữ liệu. TC-046 vẫn nhắc vai này. DEC-006 có MERGED theo BR-11 dù PRD chưa nêu. DEC-018 bổ sung điều hướng tại T-014 và T-041.
- Claude chưa thấy mâu thuẫn với DEC-003, 005, 007, 008, 009, 015, 016, 017, 019. Chưa kiểm tra Supabase.
