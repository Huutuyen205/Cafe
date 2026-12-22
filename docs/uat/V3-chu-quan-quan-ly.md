# Báo cáo UAT Vòng 3 — Chủ quán và Quản lý

- **Vòng:** 3 (vòng cuối)
- **Vai trò:** Chủ quán (`OWNER`) và Quản lý (`MANAGER`)
- **AI đóng vai:** Antigravity
- **Ngày chạy:** 23/12/2026
- **Môi trường:** `http://127.0.0.1:3217`, cơ sở dữ liệu cục bộ chạy sẵn, 4 hồ sơ trình duyệt cô lập riêng của vai (`uat3-ag-owner`, `uat3-ag-manager`, `uat3-ag-victim`, cùng tab kiểm tra `390×844` trên hồ sơ `uat3-ag-owner`).
- **Phạm vi dùng API:** Toàn bộ thao tác nghiệp vụ thực hiện trực tiếp trên trình duyệt thật. Chỉ dùng API trong hai trường hợp có ghi chú rõ `[API]`: (1) kiểm tra chặn vượt quyền mức máy chủ của Quản lý và kiểm tra `GET/PATCH /api/v1/store`, (2) đối chiếu tự động từng hóa đơn đã thu trong ngày với biên bản chốt ca và báo cáo.

## Bảng kết quả chi tiết (mẫu MAU-TAI-LIEU mục 9)

| Vòng | Bước | Actor | AI đóng vai | Thao tác | Mong đợi | Thực tế | Kết quả | Ảnh |
|---|---|---|---|---|---|---|---|---|
| 3 | 1 | Chủ quán | Antigravity | Đăng nhập Chủ quán, vào `/admin/tables`, tạo khu vực "Sân UAT3" và lần lượt tạo 5 bàn `W01` đến `W05`; kiểm tra trên `/tables`; tạo tín hiệu `00-ban-moi`. | Tạo đủ khu và 5 bàn trống, hiển thị ngay trên sơ đồ bán hàng `/tables`. | Tạo xong khu "Sân UAT3" và 5 bàn `W01`–`W05`, cả 5 bàn hiện trạng thái Trống trên `/tables`; phát tín hiệu `00-ban-moi` lúc 05:26. | Đạt | `.local-db/uat-v3/ag-01-san-uat3-ban.png`, `.local-db/uat-v3/ag-02-so-do-ban-san-uat3.png` |
| 3 | 2 | Chủ quán | Antigravity | Trên `/admin/tables`, thử tạo khu vực trùng tên "Sân UAT3", tạo bàn trùng tên `W01`, và bấm "Tạm ngưng" trên bàn `B01` đang có khách. | Báo lỗi trùng tên tiếng Việt rõ ràng; chặn tạm ngưng bàn đang có khách. | Tạo trùng khu/bàn đều hiện thông báo "Tên này đã tồn tại. Vui lòng đặt tên khác.". Bấm "Tạm ngưng" trên `B01` bị chặn với cảnh báo "Bàn đang phục vụ khách. Vui lòng thu tiền hoặc chuyển bàn trước." (lưu ý nút vẫn bấm được thay vì khóa sẵn). | Đạt | `.local-db/uat-v3/ag-08-tables-tam-ngung-co-khach.png` |
| 3 | 3 | Chủ quán | Antigravity | Vào `/admin/menu`, mở "+ Thêm món", thử nhập giá âm `-1000` và số thập phân `1.5` (hồi quy BUG-012), rồi tạo món `UAT3M1` ("Trà Sen Vàng UAT3", `45.000 đ`, cỡ `M +0 đ`, `L +10.000 đ`); thử tạo lại mã trùng `UAT3M1`. | Chặn giá âm và số thập phân; tạo được món hợp lệ; chặn trùng mã món bằng thông báo tiếng Việt. | Cả `-1000` và `1.5` đều bị chặn ("Giá gốc phải là số nguyên VND từ 0 đến 2.147.483.647."). Món `UAT3M1` tạo thành công. Nhập trùng mã `UAT3M1` báo "Mã món này đã tồn tại. Vui lòng chọn mã khác.". | Đạt | `.local-db/uat-v3/ag-03-admin-menu.png`, `.local-db/uat-v3/ag-04-menu-them-mon.png` |
| 3 | 4 | Chủ quán | Antigravity | Sửa món `Trà Sen Vàng UAT3` tăng giá gốc `45.000 đ` lên `49.000 đ`, phụ thu cỡ `L` từ `10.000 đ` lên `12.000 đ`; bấm "Báo hết" rồi bấm "Mở còn hàng". | Giá mới cập nhật đúng trong bảng và ghi Nhật ký; trạng thái chuyển Hết hàng rồi quay lại Còn bán. | Bảng hiển thị `49.000 đ`, `M (+0 đ)`, `L (+12.000 đ)`; Nhật ký ghi rõ giá trước/sau sửa. Bấm "Báo hết" chuyển Hết hàng, bấm "Mở còn hàng" chuyển lại Còn bán. | Đạt | `.local-db/uat-v3/ag-05-menu-sua-gia.png`, `.local-db/uat-v3/ag-06-menu-bao-het.png` |
| 3 | 5 | Chủ quán | Antigravity | Chuyển tab `Topping`, mở "+ Thêm topping", thử giá âm `-5000`, sau đó thêm `Thạch Sen UAT3` giá `12.000 đ`; bấm "Báo hết" rồi "Mở còn hàng". | Chặn giá âm; thêm thành công topping và bật/tắt hết hàng tức thì. | Giá `-5000` bị chặn ("Giá topping phải là số nguyên VND từ 0 đến 2.147.483.647."). `Thạch Sen UAT3` tạo thành công, đổi Hết hàng và mở lại bình thường. | Đạt | `.local-db/uat-v3/ag-07-menu-them-topping.png` |
| 3 | 6 | Chủ quán | Antigravity | Vào `/admin/staff`, thử khóa và thử hạ quyền Chủ quán hoạt động cuối cùng (`owner`). | Hệ thống chặn cả hai thao tác và giữ nguyên Chủ quán hoạt động. | Cả khóa và hạ quyền sang Quản lý đều bị chặn ngay với thông báo "Không thể khóa hoặc hạ quyền Chủ quán đang hoạt động cuối cùng.". | Đạt | `.local-db/uat-v3/ag-10-chan-khoa-chu-quan-cuoi.png` |
| 3 | 7 | Chủ quán | Antigravity | Tạo nhân sự thử `uat3_a` (vai Thu ngân, mật khẩu ngẫu nhiên lưu riêng trong `.local-db/uat-v3/`). Đăng nhập `uat3_a` trên hồ sơ trình duyệt riêng, mở `/pos`, rồi Chủ quán đặt lại mật khẩu mới cho `uat3_a`. | Phiên cũ của `uat3_a` trên `/pos` bị thu hồi và chuyển về `/login` tử tế; mật khẩu cũ bị từ chối; mật khẩu mới đăng nhập vào `/pos` bình thường. | Tab `/pos` tự chuyển về `/login` sau `865 ms`, không trang lỗi. Thử mật khẩu cũ báo "Tên đăng nhập hoặc mật khẩu không đúng.". Mật khẩu mới vào `/pos` thành công. | Đạt | `.local-db/uat-v3/ag-11-staff-them-uat3a.png`, `.local-db/uat-v3/ag-12-reset-pw-pos.png` |
| 3 | 8 | Chủ quán | Antigravity | Kiểm tra hồi quy BUG-069 khi đổi vai và khóa `uat3_a` trong lúc người đó đang mở trực tiếp: đổi vai Thu ngân → Pha chế trên `/pos`, đổi vai Pha chế → Thu ngân trên `/kds`; khóa tài khoản trên `/pos`, `/tables`, `/shift`, `/kds`; thử đăng nhập lại khi đang bị khóa. | Cả 6 tình huống đều đưa màn hình về `/login` tử tế bằng tiếng Việt, tuyệt đối không rơi vào trang lỗi ứng dụng; đăng nhập khi bị khóa báo rõ tài khoản đã bị khóa. | Cả 6/6 tình huống đều tự chuyển về `/login` sau `840 ms` đến `4.499 ms`, không có lỗi ứng dụng hay thông báo tiếng Anh. Đăng nhập khi đang bị khóa báo "Tài khoản đã bị khóa.". | Đạt | `.local-db/uat-v3/ag-13-bug069-pos-doi-vai.png`, `.local-db/uat-v3/ag-14-bug069-kds-doi-vai.png`, `.local-db/uat-v3/ag-15-bug069-pos-khoa.png`, `.local-db/uat-v3/ag-16-bug069-tables-khoa.png`, `.local-db/uat-v3/ag-17-bug069-shift-khoa.png`, `.local-db/uat-v3/ag-18-bug069-kds-khoa.png` |
| 3 | 9 | Chủ quán | Antigravity | Kiểm tra màn hình sửa thông tin quán và tài khoản nhận tiền (VietQR) ở khu quản trị và đối chiếu `[API]` `GET/PATCH /api/v1/store`. | Nếu có màn hình thì thử nhập sai/bỏ trống; nếu V1 chưa có theo yêu cầu thì ghi nhận rõ. | Khu quản trị chỉ có 4 mục (`Thực đơn`, `Khu vực & Bàn`, `Nhân sự & PIN`, `Báo cáo`), chưa có màn hình sửa thông tin quán hay tài khoản ngân hàng. `[API]` `GET /api/v1/store` trả `200` (dữ liệu đọc từ cấu hình môi trường theo `OQ-5`), `PATCH /api/v1/store` trả `405`. Không coi là lỗi vì V1 chưa yêu cầu. | Đạt (chưa có màn hình theo phạm vi V1) | `.local-db/uat-v3/ag-09-admin-staff.png` |
| 3 | 10 | Quản lý | Antigravity | Đăng nhập Quản lý trên hồ sơ trình duyệt riêng, vào `/admin/staff`, mở "+ Thêm nhân sự"; đồng thời kiểm tra `[API]` Quản lý cố sửa Chủ quán, tự nâng quyền lên Chủ quán, tự đặt mã PIN, và tạo tài khoản Chủ quán. | Giao diện Quản lý chỉ thấy và chỉ tạo/sửa được Thu ngân và Pha chế, không có nút đặt PIN; mọi yêu cầu vượt quyền ở API trả `403`. | Bảng `/admin/staff` chỉ hiện 7 tài khoản Thu ngân & Pha chế (không hiện Chủ quán/Quản lý, không có nút PIN); hộp thoại thêm nhân sự chỉ cho chọn Thu ngân / Pha chế. Cả 4 lượt `[API]` vượt quyền đều bị chặn `403` (`FORBIDDEN_ROLE_SCOPE` / `FORBIDDEN`). | Đạt | `.local-db/uat-v3/ag-19-manager-staff.png`, `.local-db/uat-v3/ag-20-manager-add-staff-modal.png` |
| 3 | 11 | Chủ quán | Antigravity | Đọc toàn bộ chữ, tiêu đề, nhãn, hộp thoại và câu báo ở `/admin/menu`, `/admin/tables`, `/admin/staff`, `/shift`, `/admin/reports` (cả 4 tab và hộp thoại chi tiết ca) để rà mã kỹ thuật / tiếng Anh (hồi quy BUG-073). | Không còn mã nội bộ (`BR-xx`, `E04-REQ-xx`, mã CUID database), không có thuật ngữ kỹ thuật hay tiếng Anh gây khó hiểu. | Hầu hết các câu cũ (như `BR-08`, `BR-15`, `INV-6`, `AuditLog`, `SizeOption`) đã sạch. Tuy nhiên vẫn còn sót **2 chỗ**: (1) dòng ghi chú tab `Món bán chạy` ở `/admin/reports` còn chữ `(E04-REQ-06)`; (2) hộp thoại `Chi tiết ca làm việc` ở `/shift` và `/admin/reports` hiện mã nội bộ `cmxz9ulwu0023mkudl37hi42f` ngay dưới tiêu đề. | Lỗi (xem Lỗi 1, Lỗi 2) | `.local-db/uat-v3/ag-44-bug-e04-req-06-mon-ban-chay.png`, `.local-db/uat-v3/ag-35-reports-xem-ca-uat3.png` |
| 3 | 12 | Chủ quán | Antigravity | Tại `/admin/reports` (máy tính), thử các nút chọn nhanh (`Hôm nay`, `Hôm qua`, `7 ngày qua`, `Tháng này`), nhập tháng trước (`01/11/2026`–`30/11/2026`), khoảng không có dữ liệu (`01/01/2025`–`07/01/2025`), và ngày bắt đầu sau ngày kết thúc (`25/12/2026`–`20/12/2026`). | Các khoảng hợp lệ hiển thị đúng số liệu hoặc trạng thái trống gọn gàng (không `NaN`/`undefined`); ngày ngược báo lỗi tiếng Việt rõ ràng. | Cả 4 nút nhanh, tháng trước và năm 2025 đều hiển thị sạch, rõ trạng thái trống; khoảng ngược `25/12`–`20/12` báo rõ "Ngày bắt đầu không được lớn hơn ngày kết thúc.". Thời gian tải các tab `1,3s`–`3,1s`, không gặp lỗi quá thời gian kết nối. | Đạt | `.local-db/uat-v3/ag-21-reports-doanh-thu-desktop.png`, `.local-db/uat-v3/ag-23-reports-thang-truoc.png`, `.local-db/uat-v3/ag-24-reports-khong-du-lieu.png`, `.local-db/uat-v3/ag-25-reports-ngay-nguoc.png` |
| 3 | 13 | Chủ quán | Antigravity | Kiểm tra giao diện điện thoại `390×844` (bằng chế độ khung nhìn `390×844` di động thật) ở `/admin/reports` (Doanh thu, Đơn hủy, Nhật ký), `/shift` (Ca hiện tại, Lịch sử ca), `/admin/menu`, `/admin/tables`, `/admin/staff`. | Không tràn ngang toàn trang (`scrollWidth <= 390`), dễ đọc, mọi nút bấm đạt tối thiểu `44×44 px`, `/admin/staff` chuyển thẻ dọc gọn gàng. | Không trang nào tràn ngang (`scrollWidth = 390`). `/admin/reports`, `/admin/menu`, `/admin/tables`, `/shift (Lịch sử ca)` hiển thị gọn và đủ cỡ nút `>= 44px`. Riêng `/admin/staff` vẫn giữ bảng 6 cột bị ép chữ 2–3 dòng, đẩy cột PIN & Sửa ra ngoài khung nhìn, và 15 nút `Đổi PIN`/`Đặt PIN` (`42×38 px`), `Sửa` (`43×38 px`) nhỏ hơn chuẩn `44×44 px` (lỗi cả trên máy tính). Nút nhanh `0 đ` ở `/shift` rộng `41×44 px`. | Lỗi (xem Lỗi 3) | `.local-db/uat-v3/ag-37-reports-doanh-thu-390.png`, `.local-db/uat-v3/ag-38-reports-voids-390.png`, `.local-db/uat-v3/ag-39-reports-audit-390.png`, `.local-db/uat-v3/ag-40-shift-390.png`, `.local-db/uat-v3/ag-43-staff-390.png` |
| 3 | 14 | Quản lý | Antigravity | Sau tín hiệu `08-da-chot-ca`, đăng nhập Quản lý mở `/shift`, xem ca UAT3 đang chờ giải trình (thừa `+30.000 đ`), thử nhập lý do 2 ký tự `"ok"`, rồi gửi giải trình hợp lệ và kiểm tra mở khóa lại form Mở ca mới + xem lại biên bản ca ở tab `Lịch sử ca`. | Chặn giải trình < 3 ký tự; gửi giải trình hợp lệ thành công, hiện biên bản chốt ca đầy đủ (gồm 20 bàn bàn giao) và mở khóa lại chức năng Mở ca mới. | Nhập `"ok"` nút "Gửi giải trình" bị khóa (`disabled=true`). Gửi lý do hợp lệ thành công, hiện biên bản đối soát (đầu két `250.000 đ`, sổ sách `485.000 đ`, thực đếm `515.000 đ`, thừa `+30.000 đ`, 20 bàn bàn giao gồm `W02` `60.000 đ`) và sau khi bấm "Xong — Quay lại trạng thái ca" đã mở lại form "Mở ca làm việc mới". | Đạt | `.local-db/uat-v3/ag-32-manager-shift-cho-giai-trinh.png`, `.local-db/uat-v3/ag-33-manager-da-giai-trinh.png`, `.local-db/uat-v3/ag-34-shift-chi-tiet-sau-giai-trinh.png` |
| 3 | 15 | Chủ quán | Antigravity | Đối chiếu tiền ca UAT3 và cả ngày 23/12/2026 trên `/admin/reports` kết hợp `[API]` đối chiếu toàn bộ hóa đơn `PAID`, xem chi tiết ca, món bán chạy, danh sách hủy, và Nhật ký; tạo tín hiệu `09-doi-chieu-xong`. | Tổng từng hóa đơn = số chốt ca = báo cáo ca = báo cáo ngày = tổng phương thức; Món bán chạy (trước giảm) = doanh thu + giảm giá; Danh sách hủy & Nhật ký ghi đủ thao tác vòng 3 bằng tiếng Việt dễ hiểu. | **Khớp 100% tới từng đồng:** Ca UAT3 (`05:24–05:35`) có 7 hóa đơn `PAID` = `370.000 đ` (`Tiền mặt 235.000 đ`, `VietQR 80.000 đ`, `Thẻ 55.000 đ`) = báo cáo ca (`7 đơn / 370.000 đ`); tiền sổ sách `250.000 + 235.000 = 485.000 đ`, đếm `515.000 đ`, thừa `+30.000 đ`. Cả ngày 23/12/2026: `697 đơn` = `16.954.000 đ` khớp giữa danh sách hóa đơn, tổng quan, bảng theo ngày, bảng 3 phương thức (`15.454.000 + 1.315.000 + 185.000`) và tổng 47 ca; 10 món bán chạy = `17.009.000 đ` = `16.954.000 + 55.000 đ` giảm giá. Danh sách hủy có đủ 2 món hủy bàn `W01` (`ORD-20261223-0755`) kèm lý do, Thu ngân hủy, Quản lý duyệt. Nhật ký ghi đầy đủ các thao tác vòng 3, không còn mã nội bộ/tiếng Anh. Đã tạo `09-doi-chieu-xong` lúc 05:44. | Đạt | `.local-db/uat-v3/ag-35-reports-xem-ca-uat3.png`, `.local-db/uat-v3/ag-36-reports-nhat-ky-giai-trinh.png` |

### Phụ lục đối chiếu từng hóa đơn ca UAT3 (23/12/2026 05:24 – 05:35)

| Mã đơn | Phục vụ | Phương thức & số tiền | Tổng đơn |
|---|---|---|---|
| `ORD-20261223-0752` | Mang đi (Trả trước) | Tiền mặt: `65.000 đ` | `65.000 đ` |
| `ORD-20261223-0753` | Mang đi (Trả trước) | VietQR: `60.000 đ` | `60.000 đ` |
| `ORD-20261223-0754` | Mang đi (Trả trước) | Tiền mặt `15.000 đ` + VietQR `20.000 đ` | `35.000 đ` |
| `ORD-20261223-0757` | Bàn `W03` (Trả sau) | Tiền mặt: `25.000 đ` | `25.000 đ` |
| `ORD-20261223-0758` | Mang đi (Trả trước) | Thẻ: `55.000 đ` | `55.000 đ` |
| `ORD-20261223-0759` | Bàn `W05` (Trả sau) | Tiền mặt: `80.000 đ` | `80.000 đ` |
| `ORD-20261223-0760` | Bàn `W03` (Trả sau) | Tiền mặt: `50.000 đ` | `50.000 đ` |
| **Tổng cộng (7 đơn)** | | **Tiền mặt `235.000 đ` · VietQR `80.000 đ` · Thẻ `55.000 đ`** | **`370.000 đ`** |

- Tiền đầu két: `250.000 đ` + Tiền mặt thu trong ca: `235.000 đ` = Tiền mặt sổ sách: `485.000 đ` (khớp biên bản chốt ca).
- Tiền mặt thực đếm: `515.000 đ` → Chênh lệch: `+30.000 đ` (Thừa, khớp biên bản chốt ca và Nhật ký giải trình).
- Hủy món trong ca: đơn `ORD-20261223-0755` bàn `W01` hủy 2 món lẻ (`Trà vải × 1` `40.000 đ` — "Nhập nhầm UAT3"; `Latte × 1` `55.000 đ` — "Khách đổi ý UAT3"), đều có Thu ngân thực hiện và Quản lý duyệt PIN.

---

## Danh sách lỗi phát hiện (đều đã tái hiện trên trình duyệt thật)

Không phát hiện lỗi mức **Nghiêm trọng**, **Cao** hay **Trung bình**. Ghi nhận **3 lỗi mức Thấp**:

### Lỗi 1 (Thấp — còn sót từ BUG-073): Tab "Món bán chạy" vẫn hiển thị mã yêu cầu kỹ thuật `(E04-REQ-06)`
- **Trạng thái xác minh:** Đã tái hiện (`2/2` lần tải lại trang và chuyển tab).
- **Các bước gây lỗi:**
  1. Đăng nhập Chủ quán hoặc Quản lý, mở `/admin/reports`.
  2. Bấm sang tab `Món bán chạy`.
  3. Đọc dòng ghi chú phía trên bảng xếp hạng.
- **Mong đợi:** Câu giải thích hoàn toàn bằng tiếng Việt tự nhiên cho chủ quán, không chứa mã tài liệu nội bộ.
- **Thực tế:** Hiển thị nguyên văn `"Xếp hạng theo số lượng bán thực tế (đã loại món hủy). Doanh thu từng món tính trước giảm giá (E04-REQ-06)."`.
- **Ảnh minh chứng:** `.local-db/uat-v3/ag-44-bug-e04-req-06-mon-ban-chay.png`.

### Lỗi 2 (Thấp — tương tự BUG-066): Hộp thoại "Chi tiết ca làm việc" hiển thị mã ca nội bộ của cơ sở dữ liệu
- **Trạng thái xác minh:** Đã tái hiện (`2/2`, trên cả `/shift` và `/admin/reports`).
- **Các bước gây lỗi:**
  1. Vào `/shift` → tab `Lịch sử ca` → bấm `Xem` ở một ca bất kỳ (hoặc vào `/admin/reports` → bảng `Theo ca làm việc` → bấm `Xem ca`).
  2. Quan sát dòng chữ nhỏ ngay dưới tiêu đề `Chi tiết ca làm việc`.
- **Mong đợi:** Hiển thị thông tin dễ đọc với chủ quán (ví dụ ngày giờ mở ca hoặc mã ca dễ nhớ), không hiện chuỗi mã nội bộ khó hiểu.
- **Thực tế:** Hiển thị thẳng chuỗi CUID nội bộ `cmxz9ulwu0023mkudl37hi42f` ngay dưới tiêu đề hộp thoại.
- **Ảnh minh chứng:** `.local-db/uat-v3/ag-34-shift-chi-tiet-sau-giai-trinh.png`, `.local-db/uat-v3/ag-35-reports-xem-ca-uat3.png`.

### Lỗi 3 (Thấp — NFR-05 / vùng chạm & hiển thị di động SCR-08): Trang `/admin/staff` có nút bấm nhỏ hơn `44×44 px` và chưa chuyển sang dạng thẻ trên điện thoại `390×844`
- **Trạng thái xác minh:** Đã tái hiện (`2/2`, đo ở cả khung hình máy tính `991×718` và di động `390×844`).
- **Các bước gây lỗi:**
  1. Đăng nhập Chủ quán, mở `/admin/staff` ở kích thước máy tính và kích thước điện thoại `390×844`.
  2. Đo kích thước các nút thao tác trong bảng và quan sát bố cục trên màn hình `390×844`.
- **Mong đợi:** Mọi nút bấm đạt tối thiểu `44×44 px`; ở màn hình `390×844`, danh sách nhân sự chuyển thành các thẻ dọc dễ đọc và dễ chạm nút `Đổi PIN` / `Sửa` mà không cần cuộn ngang trong bảng.
- **Thực tế:**
  - Tất cả 15 nút `Đổi PIN`/`Đặt PIN` (`65×38 px` trên máy tính; `42×38 px` trên `390×844`) và `Sửa` (`43×38 px`) đều có chiều cao `38 px` (< `44 px`).
  - Ở `390×844`, trang vẫn giữ bảng 6 cột làm chữ ở cột Họ tên, Vai trò, Trạng thái bị bẻ xuống 2–3 dòng (`Chủ / quán`, `Quản / lý`, `Đang / hoạt / động`), còn cột Mã PIN duyệt và Thao tác bị đẩy khuất sang bên phải.
- **Ảnh minh chứng:** `.local-db/uat-v3/ag-43-staff-390.png`.

*(Ghi chú nhỏ tương tự, chưa tách lỗi riêng: ở `/shift` màn hình `390×844`, nút chọn nhanh tiền đầu két `"0 đ"` đo được `41×44 px`, thiếu 3 px chiều rộng so với chuẩn `44×44 px` — xem `.local-db/uat-v3/ag-40-shift-390.png`.)*

---

## Chỗ khó hiểu

1. **Định dạng ngày trong ô chọn ngày lệch với dòng mô tả ngay phía trên:** Tại `/admin/reports`, dòng trạng thái ghi `Đang xem: 23/12/2026 – 23/12/2026 (giờ VN)` (ngày/tháng/năm), nhưng hai ô chọn ngày mặc định của trình duyệt ngay bên dưới lại hiện `12/23/2026` (tháng/ngày/năm) — dễ làm chủ quán tưởng nhầm thứ tự ngày tháng khi nhập tay khoảng ngày khác.
2. **Màn hình `/admin/staff` của Quản lý vẫn giữ tiêu đề PIN và bộ lọc Chủ quán/Quản lý:** Quản lý không có quyền xem Chủ quán/Quản lý và không có quyền cài PIN, nhưng tiêu đề trang vẫn ghi `"Nhân sự & Mã PIN duyệt 6 số"`, cột `"MÃ PIN DUYỆT"` hiện nguyên một cột toàn `"Không áp dụng"`, và ô lọc `Vai trò` vẫn có sẵn lựa chọn `Chủ quán`, `Quản lý` (chọn vào thì bảng trống trơn).
3. **Diễn đạt chưa mượt ở vài chỗ nhỏ trên `/admin/menu`:** Dòng mô tả phụ ghi `"Quản lý danh mục, món VND, kích cỡ, topping..."` (cụm `"món VND"` nghe hơi gượng); trong hộp thoại thêm món mới, tiêu đề mục ghi `"Kích cỡ"` nhưng nút ngay cạnh lại ghi `"+ Thêm size"`, và dòng lưu ý `"Thay đổi tên hoặc giá chỉ áp dụng cho đơn mới..."` hiện cả khi đang **tạo món mới** chứ không chỉ khi sửa món cũ.
4. **Mất phiên khi bị đổi vai/khóa không có câu giải thích trên trang `/login`:** Khi `uat3_a` bị Chủ quán khóa hoặc đổi vai, màn hình về `/login` rất gọn và không lỗi, nhưng không có một dòng thông báo ngắn kiểu `"Phiên đăng nhập đã hết hiệu lực, vui lòng đăng nhập lại"` nên nhân viên dễ tưởng ứng dụng tự văng ra.
5. **Hộp thoại `Chi tiết ca làm việc` chưa ghi tên người giải trình và giờ giải trình:** Hộp thoại có hiện nội dung giải trình của Quản lý, nhưng muốn biết *ai* là người giải trình thì chủ quán phải sang tab `Nhật ký` xem thêm.

---

## Thao tác thừa

1. **Nút `"Tạm ngưng"` trên bàn đang có khách ở `/admin/tables` không khóa sẵn:** Ngay cạnh nút đã ghi chú rõ `"Không thể tắt khi đang có khách"`, nhưng nút `"Tạm ngưng"` vẫn bấm được để rồi gọi lên máy chủ và trả về thông báo lỗi. Khóa sẵn nút sẽ tránh một lần bấm thừa.
2. **Tạo nhân sự mới mặc định chọn vai `"Chủ quán"`:** Khi Chủ quán mở hộp thoại `"+ Thêm nhân sự"`, ô `Vai trò *` mặc định đang đứng ở `"Chủ quán"`. Quán thực tế tuyển Thu ngân và Pha chế nhiều hơn rất nhiều — để mặc định `"Chủ quán"` vừa thừa thao tác đổi vai mỗi lần thêm nhân viên, vừa tiềm ẩn rủi ro cấp nhầm quyền cao nhất nếu bấm vội.
3. **Thứ tự hiển thị khi thêm nhiều bàn liên tiếp:** Mỗi lần mở `"+ Thêm bàn"`, ô `Thứ tự hiển thị *` luôn về mặc định `0`, nên nếu muốn sắp thứ tự `1, 2, 3, 4, 5` chủ quán phải gõ lại từng lần.

---

## Điều làm nhân viên bực mình

1. **Bảng `Theo ca làm việc` trong `/admin/reports` xếp ca cũ nhất lên đầu:** Khi cuối ngày có nhiều ca (47 ca trong ngày thử nghiệm), ca mới chốt xong lại nằm tận dòng cuối cùng dưới đáy bảng (ngược hẳn với tab `Lịch sử ca` ở `/shift` vốn xếp ca mới nhất lên đầu). Chủ quán phải cuộn dài qua hàng chục dòng cũ mới tìm thấy ca vừa chốt để đối chiếu.
2. **Thanh điều hướng và thanh tab trên điện thoại `390×844` chiếm nhiều chỗ và bị cắt mép không có dấu hiệu cuộn:** Trên `390×844`, hàng nút đầu trang xếp thành 2 tầng khá dày, còn thanh tab quản trị (`Thực đơn | Khu vực & Bàn | Nhân sự & PIN | Báo cáo`) và thanh 4 tab báo cáo (`Doanh thu | Món bán chạy | Đơn hủy & Món hủy | Nhật ký`) bị cắt lửng tab cuối bên mép phải mà không có mũi tên hay vệt mờ gợi ý là kéo ngang được.
3. **Trang `/admin/staff` trên điện thoại khó bấm nút `Sửa` và `Đổi PIN`:** Vừa phải kéo ngang trong bảng mới thấy cột thao tác, vừa gặp nút cao chỉ `38 px` dễ bấm trượt trên màn hình cảm ứng.

---

## Chưa chạy

1. **Thử nhập sai / bỏ trống trên màn hình sửa thông tin quán và tài khoản nhận tiền:** Chưa chạy vì V1 chưa có màn hình hay API sửa thông tin quán / tài khoản ngân hàng (đang đọc từ cấu hình môi trường theo `OQ-5`).
2. **Tải báo cáo khi có dữ liệu thật trải dài nhiều tháng:** Trong máy chủ thử nghiệm hiện có dữ liệu ngày 22–23/12/2026; đã thử đổi khoảng ngày sang tháng trước (11/2026) và năm 2025 để kiểm tra trạng thái trống nhưng chưa có dữ liệu bán hàng thật của nhiều tháng để đối chiếu cộng dồn đa tháng.
3. **Thao tác bằng ngón tay thật trên điện thoại vật lý:** Phần `390×844` đã kiểm tra trên trình duyệt thật ở chế độ khung nhìn di động `390×844`, chưa bấm thử bằng màn hình cảm ứng vật lý.
