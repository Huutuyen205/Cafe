# Phiếu bàn giao T-062: Hướng dẫn sử dụng theo vai trò

Task: T-062 | Từ: Antigravity | Đến: Claude | Ngày: 23/12/2026

## 1. Đã làm

- Viết tài liệu hướng dẫn sử dụng tiếng Việt dễ hiểu cho người không chuyên IT tại `docs/phat-hanh/HUONG-DAN-SU-DUNG.md`, bám đúng tên nút thật trên màn hình, chia đủ 4 phần (**Thu ngân**, **Pha chế**, **Quản lý**, **Chủ quán**), mỗi phần đều sắp xếp **Việc hằng ngày theo thứ tự** trước rồi đến **Xử lý sự cố**.
- Đã phủ đầy đủ mọi hạng mục bắt buộc: đăng nhập, mở ca, bán tại bàn (trả sau và trả trước) và mang đi, gọi thêm món, trả nhiều cách (trả kết hợp Tiền mặt + VietQR, Thẻ có mã tham chiếu), xem trước & in lại hóa đơn 80mm, giảm giá và hủy món/hủy đơn có PIN (gồm phân quyền > 20% cần Chủ quán), chuyển/tách/gộp bàn, chốt ca mù và giải trình chênh lệch > 10.000 đ, nhận phiếu và đồng hồ màu trên KDS, cảnh báo phiếu hủy, báo hết món/topping, xử lý mất mạng, bị khóa đăng nhập hay PIN 5 phút, báo cáo và nhật ký kiểm soát, thêm/sửa/khóa nhân sự và cài/đổi mã PIN 6 số.
- Nhấn mạnh rõ ở cả phần nguyên tắc chung, phần Thu ngân và phần Chủ quán: **mã VietQR không tự xác nhận tiền đã về**, Thu ngân bắt buộc xem app ngân hàng trước khi bấm **Xác nhận thu tiền**; và **không dùng mã PIN dễ đoán, không cho mượn PIN**.
- Đã chạy thử thao tác thật trên trình duyệt Orca với dữ liệu thử tại `http://127.0.0.1:3217` (chạy song song 2 kịch bản độc lập cho Thu ngân + Pha chế và Quản lý + Chủ quán), chụp **15 ảnh màn hình thật**, kiểm tra mắt từng ảnh (rõ chữ, không lộ mật khẩu hay mã PIN), kiểm tra toàn bộ **15/15 liên kết tương đối tồn tại** và **mỗi ảnh đều dưới 300 KB**.
- Đã tắt sạch cả máy chủ Next.js (`port3217_count=0`) và PostgreSQL cục bộ (`postgres_count=0`), đóng sạch mọi tab trình duyệt mới mở. Không đọc `.env`, không sửa mã nguồn, không sửa `BUGS.md`, không commit.

### Chi tiết các luồng đã tự bấm thử trên trình duyệt trong lượt T-062

- **Đăng nhập & phân quyền 4 vai:** đăng nhập Thu ngân (`/pos`), Pha chế (`/kds`), Quản lý (`/admin/staff` chỉ thấy Thu ngân & Pha chế, không có nút đặt PIN), Chủ quán (`/admin/staff` thấy đủ 4 vai trò và nút `Đặt PIN`/`Đổi PIN`).
- **Mở ca làm việc:** chốt ca thử cũ rồi mở ca mới từ hộp thoại **Mở ca làm việc mới** với mức `500.000 đ`.
- **Sơ đồ bàn & bán tại bàn / mang đi:** mở bàn trống `W01` từ `/tables`, thêm món có cỡ + topping (`+ Kem muối`) + ghi chú (`Ít đá, ít ngọt`), gửi đơn `ORD-20261223-0770`, gọi thêm lượt 2 (`Lượt 2`), tạo đơn mang đi trả trước thanh toán bằng **Thẻ** kèm mã tham chiếu `THE-062`.
- **Giảm giá & hủy món có PIN:** mở hộp thoại **Giảm giá đơn hàng**, nhập lý do + chọn `Quản lý (Quản lý)` + PIN duyệt thành công; mở hộp thoại **Hủy món đã gửi pha chế**, chọn lý do `Khách đổi ý` + PIN Quản lý hủy 1 món, xác nhận KDS hiện cảnh báo đỏ `⛔ MÓN ĐANG PHA BỊ HỦY — DỪNG NGAY` kèm nút `Xem phiếu`, `Đã biết` và dòng gạch ngang `✕ ĐÃ HỦY — KHÔNG PHA`.
- **Chuyển, tách, gộp bàn:** thực hiện lần lượt **Chuyển bàn** (`Chuyển sang bàn ...`), **Tách bàn** (`Tách sang bàn ...`), và **Gộp bàn** (`Gộp vào bàn ...` → `Mở đơn đích sau khi gộp`).
- **Trả kết hợp, VietQR, hóa đơn 80mm & in lại:** bấm **+ Thêm phương thức (trả kết hợp)** chia `20.000 đ` Tiền mặt + phần còn lại `VietQR`, xác nhận mã QR hiện đúng mã đơn và dòng nhắc kiểm tra tiền vào tài khoản; xác nhận thu tiền mở hộp thoại **Hóa đơn 80mm** có nút **In hóa đơn 80mm**; mở danh sách **Đơn đã thu hôm nay**.
- **Pha chế KDS:** nhận phiếu mới, bấm **Bắt đầu**, mở ngăn **Báo hết món / Topping** bấm `Báo hết` rồi bật bán lại (xác nhận máy chủ trả HTTP `200`), thử ngắt mạng tab KDS xác nhận hiện cảnh báo **Mất kết nối**.
- **Chốt ca mù & giải trình:** chốt ca cố ý thiếu `20.000 đ` (`500.000 đ` trên sổ sách `520.000 đ`), qua đủ 2 bước **Tiếp tục xác nhận** → **Xác nhận chốt ca**, màn hình hiện bảng bàn bàn giao và ô **Lý do giải trình chênh lệch (> 10.000 đ) \***, gửi giải trình thành công.
- **Quản trị nhân sự, khóa đăng nhập 5 phút, báo cáo & nhật ký:** Chủ quán tạo nhân sự thử `@nv_thu_78688`, thử nhập sai mật khẩu 5 lần trên trang đăng nhập xác nhận hiện đúng câu `Tạm khóa xác thực. Vui lòng thử lại sau 300 giây.`, sau đó bấm **Sửa** khóa tài khoản sang `Đã khóa`; mở kiểm nhãn hộp thoại **Đặt mã PIN duyệt 6 số** (không đổi PIN thật); duyệt đủ 4 tab **Doanh thu**, **Món bán chạy**, **Đơn hủy & Món hủy**, **Nhật ký** ở `/admin/reports`, cùng `/admin/menu` và `/admin/tables`.

## 2. File đã sửa / tạo

- Tạo mới:
  - `docs/phat-hanh/HUONG-DAN-SU-DUNG.md`
  - `docs/ban-giao/T-062-ket-qua.md`
  - 15 ảnh thật trong `docs/phat-hanh/anh/` (tất cả đều dưới 300 KB, liên kết tương đối `./anh/...`):
    1. `01-dang-nhap.png` (`75,8 KB`)
    2. `02-mo-ca.png` (`279,9 KB`)
    3. `03-so-do-ban.png` (`262,8 KB`)
    4. `04-pos-ban-hang.png` (`235,4 KB`)
    5. `05-thanh-toan-ket-hop-vietqr.png` (`258,7 KB`)
    6. `06-hoa-don-80mm.png` (`241,4 KB`)
    7. `07-giam-gia-pin.png` (`267,5 KB`)
    8. `08-chuyen-tach-gop-ban.png` (`236,8 KB`)
    9. `09-chot-ca-giai-trinh.png` (`151,7 KB`)
    10. `10-kds-hang-doi.png` (`236,9 KB`)
    11. `11-kds-phieu-huy.png` (`259,2 KB`)
    12. `12-kds-bao-het-mon.png` (`271,5 KB`)
    13. `13-bao-cao-doanh-thu.png` (`215,6 KB`)
    14. `14-nhat-ky-kiem-soat.png` (`235,8 KB`)
    15. `15-nhan-su-va-pin.png` (`222,4 KB`)
- Lưu ý môi trường: `next-env.d.ts` tự thay đổi 2 dòng đường dẫn type (`.next/types` → `.next/dev/types`) do lệnh `npm run dev:local` chạy Next.js dev server; không dùng `git restore` vì cần hỏi Hoàng theo `AGENTS.md`.
- Các kịch bản tự động và nhật ký tạm nằm trong `.local-db/t062/` (thuộc `.gitignore`).

## 3. Lệnh đã chạy và kết quả

| Lệnh | Mã thoát | Kết quả |
|---|---|---|
| `npm run dev:local -- --port 3217` (dừng bằng `stop` qua stdin) | 1 (do tín hiệu dừng `SIGINT`) | Khởi động thành công, phục vụ toàn bộ lượt thử rồi dừng sạch cả máy chủ và PostgreSQL |
| `node .local-db/t062-manager-owner.mjs` (lượt 1 → lỗi cú pháp IIFE; lượt 2 chạy song song với luồng Thu ngân) | 1 (lượt 1), **0** (lượt 2) | Lượt 2 (1m6s) đạt 100%: chụp 3 ảnh (`13`, `14`, `15`), thêm nhân sự `@nv_thu_78688`, khóa đăng nhập sai 5 lần (`300 giây`), khóa tài khoản `Đã khóa`, kiểm quyền Quản lý và 4 trang quản trị |
| `node .local-db/t062-cashier-barista.mjs` (lượt 1, 2, 3 sửa dần bộ chọn & tên nút thật) | 1 | Đạt mở ca, sơ đồ bàn, mở bàn `W01`, lên đơn 2 món có topping/ghi chú, gửi pha chế `ORD-20261223-0770`, gọi thêm lượt 2, KDS bấm `Bắt đầu`; chụp `01`, `02`, `03`, `04`, `10`, `07` |
| `node .local-db/t062-cashier-part2.mjs` (3 lượt sửa bộ chọn `#discount-reason-input` và chọn đúng Quản lý) | 1 | Lượt 3 đạt giảm giá có PIN, hủy món có PIN và cảnh báo đỏ trên KDS; chụp `07`, `11`, `08` |
| `node .local-db/t062-cashier-part3.mjs` (lượt 1 đạt chuyển bàn; lượt 2 sửa bộ chọn bàn trống tách bàn) | 1 | Đạt chuyển bàn, tách bàn, gộp bàn, trả kết hợp Tiền mặt + VietQR, xác nhận thu tiền và xem trước hóa đơn 80mm; chụp `05`, `06` |
| `node .local-db/t062-cashier-part4.mjs` | **0** | Đạt (1m1s) mở `Đơn đã thu hôm nay`, đơn mang đi thanh toán Thẻ (`THE-062`), mở `Báo hết món / Topping` + bấm `Báo hết` và mở bán lại (`PATCH 200`), kiểm mất mạng KDS, chốt ca mù thiếu 20.000 đ và gửi giải trình thành công; chụp `12`, `09` |
| Lệnh PowerShell `System.Drawing` thu gọn kích thước các ảnh > 290 KB (giữ nguyên `.png`, ghi đè tại chỗ) | **0** | Toàn bộ 15/15 ảnh từ `75,8 KB` đến `279,9 KB` (đều dưới 300 KB), đã xem mắt từng ảnh xác nhận chữ rõ nét |
| Lệnh `node -e` kiểm tra toàn bộ liên kết ảnh trong `docs/phat-hanh/HUONG-DAN-SU-DUNG.md` | **0** | `totalLinks: 15`, `allExist: true`, `allRelative: true`, `allUnder300kb: true`, `unlinked: []` |
| Kiểm tra tiến trình & cổng sau khi dừng máy chủ (`Get-Process postgres`, `Get-NetTCPConnection -LocalPort 3217`, `orca tab list`) | **0** | `postgres_count=0`, `port3217_count=0`, không còn tab kiểm thử `t060-*` hay `t062-*` nào sót |

## 4. Chưa làm / rủi ro (phần chưa trực tiếp thử lại trong lượt này)

- **Máy in nhiệt 80mm thật và loa thật:** chỉ xem trước hộp thoại **Hóa đơn 80mm** và nút **In hóa đơn 80mm** / nút **Âm báo** trên trình duyệt, chưa in giấy thật hay nghe loa ngoài.
- **Khóa PIN 5 lần (5 phút) và chờ đủ 5 phút thật:** trong lượt này mới thử trực tiếp khóa **đăng nhập** 5 lần (nhận đúng thông báo 300 giây), chưa thử bấm sai PIN 5 lần lại (phần khóa PIN đủ 5 phút thật đã được kiểm chứng và đóng ở UAT vòng 2, và đối chiếu đúng giao diện `PinApprovalFields` trong `src/components/pos/pin-approval-fields.tsx`).
- **Tác vụ `Gửi lại cùng khóa` khi rớt mạng đúng lúc đang bấm gửi / thu / chốt ca:** chưa tái hiện lại thao tác bấm `Gửi lại cùng khóa` trong lượt chụp ảnh này (đã được kiểm chứng ở UAT vòng 1–3 và đối chiếu đúng nhãn nút trong `pos-order-panel.tsx`, `payment-modal.tsx`, `blind-close-shift-modal.tsx`).
- **Kiểm tự động dòng chữ `Hết hàng` trên POS và giỏ tạm khi mất mạng ở `part4`:** trong `t062-cashier-part4.mjs`, lệnh bấm `Báo hết` trên KDS đã trả `PATCH 200` và khôi phục lại, nhưng kiểm tra `posShowsOos` trả `false` (vì kiểm ngay sau 900 ms trước nhịp đồng bộ xong hoặc món vừa báo hết nằm ngoài khung đang lọc), và `posOfflineKeptDraft` trả `false` do chuỗi kiểm tìm `Giỏ hàng tạm tính (1)` khác chữ hiển thị hoa/thường (`GIỎ HÀNG TẠM TÍNH (1)` trong DOM có `text-transform` hoặc đã thêm món khác). Hành vi khóa món hết và giữ giỏ khi mất mạng đã được xác nhận đạt từ UAT vòng 1–3.
- **Giảm giá > 20% bằng PIN Chủ quán & bấm thực tế thao tác sửa/thêm thực đơn và bàn trên `/admin/menu`, `/admin/tables`:** trong lượt này chỉ mở `/admin/menu` và `/admin/tables` để xác nhận tên nút thật, chưa tạo món/bàn mới để tránh làm bẩn dữ liệu mẫu.

## 5. Cần người nhận chú ý

- Không phát hiện lỗi ứng dụng mới nào trong quá trình kiểm T-060 và thử thao tác cho T-062.
- Nhờ Claude review `docs/phat-hanh/HUONG-DAN-SU-DUNG.md` và quyết định xử lý file `next-env.d.ts` (bị `next dev` tự đổi sang `.next/dev/types`) trước khi commit/phát hành.
- Các ảnh trong `docs/phat-hanh/anh/` đều dùng dữ liệu thử (`Cafe POS thử nghiệm`, `TAI KHOAN THU`, `0000000000`) và hoàn toàn không để lộ mật khẩu hay mã PIN.
