# Tầm nhìn và phạm vi
> Vị trí viết: PO · Cập nhật: 2026-12-12 · Phụ thuộc: YEU-CAU-GOC

## 1. Bối cảnh và vấn đề
Một quán cafe quy mô 20 bàn kết hợp bán mang đi tại Việt Nam đang phục vụ khách tập trung vào hai khung giờ cao điểm (07:00–09:00 và 17:00–20:00), có thời điểm 3–4 khách chờ gọi món cùng lúc. Nếu ghi đơn giấy hoặc dùng bảng tính rời rạc, thu ngân dễ tính nhầm tiền, chuyển phiếu chậm sang quầy pha chế, không kiểm soát được bàn đang có khách và dễ thất thoát khi hủy món hoặc giảm giá không lưu vết. Hệ thống quản lý quán cafe chạy trên web giúp thu ngân lên đơn và thanh toán ngay tại quầy, đẩy món tức thời tới quầy pha chế, quản lý menu linh hoạt và đối soát tiền mặt cuối ca minh bạch.

## 2. Mục tiêu đo được
| ID | Mục tiêu | Chỉ số đo | Giá trị cần đạt | Cách đo |
|---|---|---|---|---|
| MT-01 | Đẩy nhanh tốc độ phục vụ tại quầy giờ cao điểm | Thời gian từ lúc chọn món đầu tiên đến khi hoàn tất thanh toán và mở hộp thoại in hóa đơn cho đơn 3 món | ≤ 30 giây | Đo bằng kiểm thử E2E TC-015 và TC-041 |
| MT-02 | Đồng bộ tức thời giữa thu ngân và quầy pha chế | Độ trễ hiển thị đơn mới trên màn hình quầy pha chế sau khi thu ngân bấm gửi pha chế | ≤ 2 giây | Đo bằng kiểm thử E2E TC-022 và TC-042 |
| MT-03 | Đảm bảo chính xác tài chính và minh bạch nội bộ | Sai lệch tính tiền, thay đổi giá hóa đơn cũ khi sửa menu, hoặc thao tác giảm giá/hủy món không ghi nhận người duyệt và lý do | 0 trường hợp | Kiểm tra qua TC-018, TC-020, TC-026, TC-035 |
| MT-04 | An toàn dữ liệu khi mạng chập chờn hoặc bấm nhầm | Số đơn bị tạo trùng khi thu ngân bấm gửi 2 lần liên tiếp hoặc dữ liệu giỏ đang chọn bị mất khi rớt mạng tạm thời | 0 đơn trùng; giữ nguyên 100% đơn nháp cục bộ | Kiểm tra qua TC-014 và TC-043 |
| MT-05 | Vận hành ổn định và sao lưu định kỳ chi phí thấp | Sao lưu cơ sở dữ liệu hằng ngày và thời gian phục hồi khi có sự cố | Sao lưu 1 lần/ngày lúc 03:00; RPO ≤ 24 giờ, RTO ≤ 2 giờ | Kiểm tra kịch bản sao lưu khôi phục ở NFR-07 và TC-044 |

## 3. Vai trò người dùng
| Vai trò (tên chuẩn) | Mô tả | Thiết bị dùng | Số lượng ước tính | Mức thành thạo |
|---|---|---|---|---|
| Chủ quán | Quản trị toàn hệ thống: menu, bàn, nhân viên, phân quyền, mở/chốt ca, xem mọi báo cáo, duyệt giảm giá và hủy đơn | Laptop hoặc máy tính bảng ngang (≥ 1024 px) | 1 người | Trung bình |
| Quản lý | Điều hành ca làm việc: bán hàng, duyệt giảm giá, hủy món/đơn, quản lý menu, bàn, nhân viên (trừ xóa Chủ quán), mở/chốt ca và xem báo cáo | Laptop hoặc máy tính bảng ngang (≥ 1024 px) | 1–2 người | Khá |
| Thu ngân | Bán hàng tại quầy: chọn bàn/mang đi, lên đơn, tách/gộp bàn, gửi pha chế, thu tiền (tiền mặt, QR, thẻ), in hóa đơn 80mm, mở/chốt ca của mình | Máy tính bảng hoặc laptop tại quầy thu ngân (≥ 1024 px) | 2–4 người | Trung bình |
| Pha chế | Nhận đơn trên màn hình quầy pha chế, cập nhật trạng thái món (Chờ, Đang làm, Xong) và bật/tắt nhanh món hết hàng | Máy tính bảng đặt cố định tại quầy pha chế (≥ 768 px) | 2–4 người | Cơ bản |

## 4. Phạm vi
### 4.1 Trong phạm vi (bản phát hành đầu)
| Nhóm chức năng | Mô tả ngắn | Đáp ứng MT |
|---|---|---|
| Bán hàng tại quầy | Tạo đơn tại bàn hoặc mang đi; chọn món, size, topping, ghi chú; thêm món vào đơn đang mở; tách bàn, gộp bàn; áp dụng giảm giá % hoặc số tiền có duyệt Quản lý trở lên; thanh toán tiền mặt (tính tiền thối), chuyển khoản QR, thẻ; in hóa đơn khổ 80mm | MT-01, MT-03, MT-04 |
| Màn hình quầy pha chế | Nhận đơn mới tự động, hiển thị theo thứ tự thời gian, cập nhật trạng thái từng món (Chờ, Đang làm, Xong) và đồng bộ ngược trạng thái đã xong cho Thu ngân | MT-02 |
| Quản lý menu và bàn | Quản lý danh mục, món, giá theo size, topping; bật/tắt món hết hàng; đổi giá không làm sai hóa đơn cũ; xem và quản lý sơ đồ 20 bàn kèm tổng tiền tạm tính | MT-01, MT-03 |
| Nhân viên, phân quyền và quản lý ca | Đăng nhập, quản lý tài khoản theo 4 vai trò; mở ca ghi nhận tiền đầu ca, chốt ca đối soát tiền mặt thực tế và chênh lệch; hủy món/đơn bắt buộc nhập lý do và lưu nhật ký người hủy | MT-03, MT-05 |
| Báo cáo vận hành | Doanh thu theo ngày, theo ca, theo phương thức thanh toán; danh sách món bán chạy; danh sách đơn và món đã hủy kèm lý do và người thực hiện | MT-03 |

### 4.2 Ngoài phạm vi (KHÔNG làm ở bản này)
- Kho nguyên liệu, công thức định lượng pha chế và cảnh báo tồn kho nguyên liệu.
- Quản lý khách hàng thành viên, tích điểm và đổi điểm thưởng.
- Quản lý đa chi nhánh hoặc chuyển kho giữa nhiều quán.
- Kết nối đơn hàng trực tiếp từ GrabFood, ShopeeFood, BeFood.
- Khách hàng tự quét mã QR tại bàn để đặt món trực tuyến.
- Phát hành và ký số hóa đơn điện tử kết nối cơ quan thuế.
- Ứng dụng di động cài đặt riêng trên iOS/Android (sử dụng trình duyệt web trên máy tính bảng và laptop).
- Đa ngôn ngữ và đa tiền tệ (chỉ tiếng Việt và VND).

### 4.3 Giai đoạn sau
- Tích hợp định lượng nguyên liệu và trừ kho tự động theo món bán ra.
- Chương trình khách hàng thân thiết tích điểm theo số điện thoại.
- Mở rộng mô hình nhiều chi nhánh với báo cáo hợp nhất.
- Đồng bộ đơn tự động với đối tác giao đồ ăn GrabFood và ShopeeFood.
- Thực đơn QR tự phục vụ tại bàn cho khách ngồi lại.
- Tích hợp xuất hóa đơn điện tử theo quy định thuế.

## 5. Ràng buộc
- **Ngôn ngữ, tiền tệ, múi giờ:** Toàn bộ giao diện, thông báo lỗi và hóa đơn dùng tiếng Việt có dấu; đơn vị tiền tệ là `VND` (lưu số nguyên, hiển thị `45.000 đ`); múi giờ hiển thị và tính ngày kinh doanh là `Asia/Ho_Chi_Minh` (`UTC+7`).
- **Thiết bị và trình duyệt:** Chạy trên trình duyệt Chrome, Edge bản mới nhất hoặc Safari trên máy tính bảng/laptop tại quầy thu ngân (≥ 1024 px) và máy tính bảng tại quầy pha chế (≥ 768 px); hỗ trợ in hóa đơn nhiệt khổ 80mm qua hộp thoại in trình duyệt.
- **Chất lượng vận hành:** Chịu tải giờ cao điểm (3–4 khách chờ đồng thời, thu ngân + pha chế dùng song song), chống bấm nhầm 2 lần, không mất đơn khi mạng chập chờn.
- **Công nghệ và chi phí:** Chọn stack phổ biến, dễ bảo trì, chi phí hosting thấp, có hướng dẫn tự triển khai và sao lưu dữ liệu hằng ngày.

## 6. Đối chiếu yêu cầu gốc
| # | Câu nguyên văn trong YEU-CAU-GOC (ngày 2026-12-12) | Được đáp ứng bởi | Ghi chú |
|---|---|---|---|
| 1 | 1 quán, khoảng 20 bàn, có khách mang đi. Giờ cao điểm 7h–9h và 17h–20h, có lúc 3–4 khách chờ gọi món cùng lúc | MT-01, MT-02, US-03, US-04, NFR-03 | Phục vụ bàn (seed 20 bàn) và đơn mang đi |
| 2 | Vai trò: Chủ quán, Quản lý, Thu ngân, Pha chế | Mục 3, US-13, 11-BAO-MAT | Đúng 4 vai trò chuẩn |
| 3 | Thiết bị: máy tính bảng hoặc laptop ở quầy thu ngân; máy tính bảng ở quầy pha chế; máy in nhiệt 80mm để in hóa đơn | Mục 5, SCR-02..SCR-05, Q-06 | In qua `@media print` 80mm |
| 4 | Toàn bộ giao diện tiếng Việt, tiền VND, giờ Việt Nam | Mục 5, BR-01, BR-02 | Múi giờ `Asia/Ho_Chi_Minh` |
| 5 | Bán hàng tại quầy: chọn món, size, topping, ghi chú; chọn bàn hoặc mang đi; tách/gộp bàn | US-04, US-05, SCR-02, SCR-03 | Đủ cả tách và gộp bàn đang mở |
| 6 | Giảm giá theo % hoặc số tiền (chỉ Quản lý trở lên được duyệt) | US-06, BR-05, Q-03 | Duyệt bằng mã PIN 6 số của Quản lý hoặc Chủ quán |
| 7 | Thanh toán tiền mặt (tính tiền thối), chuyển khoản QR, thẻ; in hóa đơn | US-07, BR-06, SCR-03, SCR-04, Q-04 | VietQR tĩnh theo số tiền đơn |
| 8 | Gửi order cho pha chế: đơn hiện ngay trên màn hình quầy pha chế, trạng thái Chờ / Đang làm / Xong; thu ngân thấy món nào đã xong | MT-02, US-09, US-10, SCR-05 | SSE realtime + đồng bộ dự phòng |
| 9 | Quản lý menu: danh mục, món, giá theo size, topping, bật/tắt món hết hàng. Đổi giá không làm sai hóa đơn cũ | MT-03, US-11, US-12, BR-08, SCR-07, SCR-08 | Snapshot giá tại `order_items` |
| 10 | Sơ đồ bàn: trạng thái trống / có khách, xem nhanh tổng tiền đang có của bàn | US-03, SCR-02 | Cập nhật trạng thái và tổng tiền theo đơn mở |
| 11 | Nhân viên và phân quyền theo vai trò; mở ca, chốt ca, đối soát tiền mặt cuối ca. Hủy món/hủy đơn phải có lý do và lưu lại ai hủy | US-02, US-08, US-13, US-14, BR-07, BR-12 | Ghi nhật ký `audit_logs` đầy đủ |
| 12 | Báo cáo: doanh thu theo ngày, theo ca, theo phương thức thanh toán; món bán chạy; danh sách đơn đã hủy | US-15, US-16, SCR-11, SCR-12 | Lọc theo khoảng ngày và theo ca |
| 13 | Chưa làm ở bản này (giai đoạn sau): kho nguyên liệu, thành viên/tích điểm, nhiều chi nhánh, GrabFood/ShopeeFood, QR tự order, hóa đơn điện tử | Mục 4.2, Mục 4.3 | Khóa chặt ngoài phạm vi |
| 14 | Thu ngân lên một đơn 3 món và thanh toán trong không quá 30 giây | MT-01, NFR-01 | Giao diện bán hàng 2 cột một màn hình |
| 15 | Không được sai tiền, không mất đơn khi mạng chập chờn hoặc bấm nhầm hai lần | MT-03, MT-04, BR-01, BR-10, NFR-05 | Số nguyên BIGINT, `Idempotency-Key`, lưu nháp cục bộ |
| 16 | Chạy ổn định cả ngày, có sao lưu dữ liệu mỗi ngày | MT-05, NFR-06, NFR-07 | `pg_dump` tự động hằng ngày |
| 17 | Công nghệ: Tech Lead đề xuất, ưu tiên phổ biến, dễ tìm người sửa, chi phí hosting thấp; sếp tự deploy sau theo hướng dẫn | ADR-01, ADR-02, 13-DEPLOYMENT | Next.js + PostgreSQL trên VPS hoặc PaaS giá thấp |
