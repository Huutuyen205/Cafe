# Đánh giá chéo nội bộ
Vòng nội bộ: 2 (Hoàn tất sau sửa Vòng 1) · Ngày: 2026-12-12 · Kết quả: ĐẠT

## Điểm theo file (sau khi sửa Vòng 2)
| File | Đúng ý sếp | Đầy đủ | Nhất quán | Cụ thể | Khả thi | Người đánh giá |
|---|---|---|---|---|---|---|
| 01-TAM-NHIN | 5 | 5 | 5 | 5 | 5 | BA, PM, Tech Lead |
| 02-SPEC | 5 | 5 | 5 | 5 | 5 | PO, UX, Backend, QA |
| 03-NGHIEP-VU | 5 | 5 | 5 | 5 | 5 | PO, Backend, QA |
| 04-UI-UX | 5 | 5 | 5 | 5 | 5 | BA, QA, UX, Frontend |
| 05-DATABASE | 5 | 5 | 5 | 5 | 5 | BA, Tech Lead, Security, QA |
| 06-KIEN-TRUC | 5 | 5 | 5 | 5 | 5 | Backend, Frontend, DevOps, Security |
| 07-API | 5 | 5 | 5 | 5 | 5 | Frontend, Security, QA |
| 08-TEST-CASES | 5 | 5 | 5 | 5 | 5 | BA, Backend, Frontend |
| 09-PLAN | 5 | 5 | 5 | 5 | 5 | Tech Lead, QA, DevOps |
| 10-PHI-CHUC-NANG | 5 | 5 | 5 | 5 | 5 | DevOps, QA, PO |
| 11-BAO-MAT | 5 | 5 | 5 | 5 | 5 | Backend, Tech Lead, DevOps |
| 12-RUI-RO | 5 | 5 | 5 | 5 | 5 | PO, Tech Lead |
| 13-DEPLOYMENT | 5 | 5 | 5 | 5 | 5 | Tech Lead, Security, Backend |
| 14-TRUY-VET | 5 | 5 | 5 | 5 | 5 | PM, BA |
| 00-INDEX | 5 | 5 | 5 | 5 | 5 | QA |

*(Điểm thấp nhất hiện tại trên toàn bộ các tiêu chí của cả 15 file: **5 / 5**.)*

## Checklist theo file

### 01-TAM-NHIN (Đánh giá: BA, PM, Tech Lead)
- [BA] Tên vai trò (`Chủ quán`, `Quản lý`, `Thu ngân`, `Pha chế`) dùng thống nhất trong Từ điển thuật ngữ 02: ✔
- [BA] Không có chức năng nào ngoài `YEU-CAU-GOC.md`: ✔
- [PM] Mọi chỗ chưa rõ trong yêu cầu gốc đã có `Q-01..Q-06` kèm phương án mặc định trong 12: ✔
- [PM] Mục tiêu `MT-01..MT-05` có con số đo và cách đo khớp 08: ✔
- [Tech Lead] Ràng buộc thiết bị, chi phí thấp, sao lưu khả thi với stack trong 06: ✔

### 02-SPEC (Đánh giá: PO, UX, Backend, QA)
- [PO] Toàn bộ 16 US truy được về `YEU-CAU-GOC.md`, không thừa tính năng ngoài phạm vi 01: ✔
- [UX] Thông báo lỗi ở 13 biểu mẫu dùng ngôn ngữ người dùng tại quầy, dễ hiểu: ✔
- [Backend] Ràng buộc độ dài, kiểu, enum của 13 biểu mẫu khớp cột bảng trong 05 và request trong 07: ✔
- [QA] Mỗi US có ≥ 1 AC đường chính và ≥ 1 AC trường hợp sai/biên có kết quả quan sát được: ✔
- [QA] Mọi trường nhập có đầy đủ 7 cột kèm thông báo lỗi nguyên văn (CLV-01): ✔

### 03-NGHIEP-VU (Đánh giá: PO, Backend, QA)
- [PO] Luồng bán hàng, pha chế, chốt ca phản ánh đúng thực tế giờ cao điểm: ✔
- [Backend] Quy tắc tách/gộp bàn khi có giảm giá chưa nêu rõ xóa giảm giá khi gộp bàn: ✘ → DG-02 (Đã sửa)
- [Backend] Công thức tiền dùng số nguyên VND và làm tròn 1.000 đ rõ ràng (CLV-05): ✔
- [QA] Mỗi BR có ví dụ bằng số đủ làm dữ liệu kiểm thử; vòng đời trạng thái nêu rõ bước bị chặn: ✔

### 04-UI-UX (Đánh giá: BA, QA, UX ↔ Frontend)
- [BA] Nhãn giao diện khớp cột "Nhãn trên giao diện" ở 02; mọi trạng thái trong 03 thể hiện đủ: ✔
- [QA] Bấm "Thanh toán (F9)" khi còn món nháp chưa gửi cần quy định rõ văn bản báo lỗi: ✘ → DG-03 (Đã sửa)
- [QA] Màn hình quầy pha chế SCR-05 chưa nói rõ khi mọi món trong đơn đều đã `Xong` thì thẻ đơn có ẩn khỏi hàng chờ không: ✘ → DG-04 (Đã sửa)
- [UX] Mọi SCR đều có đủ phần Dữ liệu màn hình, xử lý từng ERR và chống bấm hai lần: ✔
- [Frontend] Mọi thành phần tương tác có hành vi và trạng thái vô hiệu rõ ràng: ✔

### 05-DATABASE (Đánh giá: BA, Tech Lead, Security, QA)
- [BA] Lưu đủ snapshot tên, size, giá món và topping tại thời điểm bán (BR-08): ✔
- [Tech Lead] Cơ chế sinh `order_number` tăng dần trong ngày có thể xung đột khi 2 thu ngân tạo đơn đồng thời nếu không dùng advisory lock: ✘ → DG-05 (Đã sửa)
- [Tech Lead] Khối SQL mục 4 chạy được từ DB trống theo đúng thứ tự khóa ngoại, index đầy đủ: ✔
- [Security] Mật khẩu và PIN lưu hash bcrypt, có `audit_logs` cho mọi thao tác nhạy cảm: ✔
- [QA] Seed có đủ 4 vai trò, 20 bàn, 4 danh mục, 10 món, 5 topping chạy lặp lại an toàn: ✔

### 06-KIEN-TRUC (Đánh giá: Backend, Frontend, DevOps, Security)
- [Frontend] Cách tạo mã VietQR chuẩn EMVCo chưa ghi rõ hàm/chuẩn tạo chuỗi payload từ `VIETQR_*`: ✘ → DG-01 (Đã sửa)
- [DevOps] Lệnh `npm run check` cần ghi rõ tương thích đa nền tảng Windows và Linux: ✘ → DG-06 (Đã sửa)
- [Backend] Quy ước `snake_case` cho JSON API và DB thống nhất với 05 và 07: ✔
- [Security] Log JSON che trường nhạy cảm, error boundary không lộ stack trace: ✔

### 07-API (Đánh giá: Frontend, Security, QA)
- [Frontend] JSON trả về và cấu trúc lỗi thống nhất `{ error: { code, message, details, requestId } }`: ✔
- [Security] Mọi endpoint kiểm tra phiên/vai trò; `API-35` khi mở khóa tài khoản cần xóa bộ đếm khóa đăng nhập/PIN: ✘ → DG-07 (Đã sửa)
- [QA] Đề xuất tách xóa mềm danh mục `API-24` thành endpoint `DELETE` riêng: ✘ → DG-08 (Phản biện — ĐỒNG Ý đóng)

### 08-TEST-CASES (Đánh giá: BA, Backend, Frontend)
- [BA] Đủ TC cho 36/36 AC và mọi BR có công thức: ✔
- [Backend] Có TC kiểm tra đồng thời `ERR-409`, `Idempotency-Key` và tiêm SQL: ✔
- [Frontend] Có TC kiểm tra mất mạng giữ nháp `localStorage`, các trạng thái rỗng/lỗi và 3 kích thước màn hình: ✔

### 09-PLAN (Đánh giá: Tech Lead, QA, DevOps)
- [Tech Lead] Thứ tự `M1..M6` tuân thủ phụ thuộc kỹ thuật, M1 dựng khung + DB + CHECK + health check: ✔
- [QA] Mọi TC trong 08 đều được gắn đúng milestone, định nghĩa hoàn thành yêu cầu TC đạt: ✔
- [DevOps] M1 cài đặt được môi trường local; M6 hoàn thiện sao lưu/khôi phục và chuẩn bị deploy: ✔

### 10-PHI-CHUC-NANG (Đánh giá: DevOps, QA, PO)
- [DevOps] RPO ≤ 24h, RTO ≤ 2h, sao lưu hằng ngày và giám sát `API-01` đo được rõ ràng: ✔
- [QA] Toàn bộ `NFR-01..NFR-08` có con số cụ thể và TC kiểm tra tương ứng: ✔
- [PO] Đáp ứng yêu cầu đơn 3 món ≤ 30s và ổn định giờ cao điểm: ✔

### 11-BAO-MAT (Đánh giá: Backend, Tech Lead, DevOps)
- [Backend] Ma trận phân quyền đủ `API-01..API-39` và 4 vai trò chuẩn từ 01: ✔
- [Tech Lead] Số liệu thời hạn phiên (12h / 4h không hoạt động), khóa 5 lần/15 phút cụ thể: ✔
- [DevOps] Bí mật chỉ nằm trong `.env`, `.gitignore` chặn lộ bí mật: ✔

### 12-RUI-RO (Đánh giá: PO, Tech Lead)
- [PO] Đủ 6 câu hỏi mở `Q-01..Q-06` kèm phương án mặc định rõ ràng: ✔
- [Tech Lead] Đủ rủi ro mạng Wi-Fi, đồng thời, máy in 80mm, mất dữ liệu ổ đĩa: ✔

### 13-DEPLOYMENT (Đánh giá: Tech Lead, Security, Backend)
- [Tech Lead] Đủ `ENV-01..ENV-10` khớp 06; cài đặt trên máy mới chạy từng bước được: ✔
- [Security] Không chứa bí mật thật, có HTTPS Caddy, quyền thư mục backup `chmod 700`: ✔
- [Backend] Seed chạy lặp lại an toàn với `ON CONFLICT DO NOTHING`: ✔

### 14-TRUY-VET (Đánh giá: PM, BA)
- [PM] Đủ toàn bộ US và khớp phạm vi milestone ở 09: ✔
- [BA] Đủ MT, AC, BR, SCR, API, 13 bảng DB, TC; kiểm tra ngược không có mục mồ côi: ✔

### 00-INDEX (Đánh giá: QA)
- [QA] Liệt kê đủ 15 file + `YEU-CAU-GOC.md`, phản ánh đúng trạng thái và điểm thấp nhất sau Vòng 2: ✔

## Các mục
| ID | Mức | File / vị trí trong file | Người đánh giá | Vấn đề | Đề xuất sửa | Trả lời của người viết | Phản hồi người đánh giá | Trọng tài | Trạng thái |
|---|---|---|---|---|---|---|---|---|---|
| DG-01 | Trung bình | 06-KIEN-TRUC / Mục 2 | Frontend | Chưa nêu rõ chuẩn sinh payload mã VietQR để tạo QR không phụ thuộc API ngoài | Nêu rõ dùng chuẩn NAPAS EMVCo (CRC16-CCITT) ghép `VIETQR_BANK_BIN`, `VIETQR_ACCOUNT_NO`, `total_vnd`, `order_number` qua thư viện `qrcode` | CHẤP NHẬN — đã cập nhật bảng công nghệ mục 2 của `06-KIEN-TRUC.md` | ĐỒNG Ý | — | ĐÓNG |
| DG-02 | Trung bình | 03-NGHIEP-VU / BR-04 | Backend | Gộp bàn chưa quy định xử lý giảm giá đang có trên đơn nguồn hoặc đơn đích | Quy định đặt lại `discount_vnd = 0` khi gộp bàn có giảm giá và ghi `audit_logs` (`merge_orders`) | CHẤP NHẬN — đã bổ sung vào `BR-04` của `03-NGHIEP-VU.md` | ĐỒNG Ý | — | ĐÓNG |
| DG-03 | Trung bình | 04-UI-UX / SCR-03 | QA | Chưa có thông báo khi bấm Thanh toán (F9) trong lúc vẫn còn món nháp chưa gửi pha chế | Thêm thông báo nguyên văn nhắc gửi pha chế hoặc xóa món nháp trước khi thanh toán | CHẤP NHẬN — đã bổ sung vào mục Kiểm tra phía giao diện của `SCR-03` | ĐỒNG Ý | — | ĐÓNG |
| DG-04 | Trung bình | 04-UI-UX / SCR-05 | QA | Chưa nêu rõ điều kiện thẻ đơn rời khỏi màn hình pha chế khi hoàn tất hết món | Ghi rõ thẻ đơn tự rời danh sách ngay khi mọi món trong đơn đều đã `Xong` hoặc `Đã hủy` | CHẤP NHẬN — đã bổ sung vào bảng trạng thái `Có dữ liệu` của `SCR-05` | ĐỒNG Ý | — | ĐÓNG |
| DG-05 | Trung bình | 05-DATABASE / Mục 7 | Tech Lead | Sinh mã `order_number` tuần tự trong ngày có thể trùng khi 2 thu ngân tạo đơn cùng lúc | Bổ sung `pg_advisory_xact_lock` theo ngày Việt Nam khi sinh `order_number` | CHẤP NHẬN — đã bổ sung vào mục 7 của `05-DATABASE.md` | ĐỒNG Ý | — | ĐÓNG |
| DG-06 | Nhỏ | 06-KIEN-TRUC / Mục 8 | DevOps | Cần nêu rõ lệnh `npm run check` tương thích cả Windows và Linux | Ghi chú rõ lệnh `npm run check` chạy được trên cả Windows và Linux | CHẤP NHẬN — đã cập nhật bảng mục 8 của `06-KIEN-TRUC.md` | ĐỒNG Ý | — | ĐÓNG |
| DG-07 | Trung bình | 07-API / API-35 | Security | Khi bật lại `is_active = true` cho nhân viên bị khóa do nhập sai quá 5 lần, bộ đếm khóa cần được đặt lại | Ghi rõ đặt lại `failed_login_attempts`, `locked_until`, `failed_pin_attempts`, `pin_locked_until` | CHẤP NHẬN — đã bổ sung vào mục Ghi vào DB của `API-35` | ĐỒNG Ý | — | ĐÓNG |
| DG-08 | Nhỏ | 07-API / API-24 | QA | Đề xuất tách thao tác xóa mềm danh mục thành `DELETE /api/v1/menu/categories/[id]` riêng | Tách thành API mới thay cho tham số `delete: true` trong `PATCH` | PHẢN BIỆN — `07-API.md` đã thống nhất dùng `PATCH` với `delete?: boolean` cho cả `API-24` (danh mục) và `API-29` (topping), khớp hoàn toàn bảng dữ liệu `SCR-08` trong `04-UI-UX.md` và giữ ma trận 39 API gọn | ĐỒNG Ý — chấp nhận phản biện vì nhất quán với `API-29` và `SCR-08` | — | ĐÓNG |
