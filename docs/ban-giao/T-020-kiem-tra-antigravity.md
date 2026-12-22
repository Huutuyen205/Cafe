# Phiếu kiểm tra độc lập T-020 ngày 22/12/2026

**Task:** T-020 | **Từ:** Antigravity (Kiểm tra độc lập) | **Đến:** Claude (Điều phối) và Codex | **Kết luận:** **Đạt**

## 1. Phạm vi và môi trường kiểm tra

- **Mục tiêu:** Kiểm tra độc lập API T-020 (API-20..23, 30, 31, 50, 51) theo hợp đồng (`docs/thiet-ke/HOP-DONG-API.md`, `docs/yeu-cau/YEU-CAU-V1.md` mục 3, `DECISIONS.md` DEC-022..027, `src/modules/orders/schemas.ts`) và phần giao diện tồn đọng từ T-014 trên trình duyệt Orca (`/tables` ở 390px và 1280px, `/admin/tables` tắt bàn đang có khách).
- **Môi trường:** Ứng dụng chạy thật qua `npm run dev:local -- --port 3217` với PostgreSQL cục bộ trong `.local-db/dev`, đăng nhập bằng tài khoản thử trong `.local-db/tai-khoan-thu.json` (không đọc `.env`, không in hay ghi mật khẩu, PIN, cookie).
- **File đã tạo:** `.local-db/kiem-t020.mjs`, `.local-db/kiem-t020-bo-sung.mjs`, `.local-db/ui-helper.mjs`, `.local-db/ui-test-order.json` (đều trong `.local-db/`) và phiếu này `docs/ban-giao/T-020-kiem-tra-antigravity.md`. Không sửa mã nguồn, test, schema hay các tài liệu theo dõi tiến độ.

## 2. Lệnh đã chạy và kết quả

| Lệnh | Mã thoát | Kết quả |
|---|---:|---|
| `npm run dev:local -- --port 3217` | — (dừng sạch bằng `stop`) | Khởi động PostgreSQL cục bộ và Next.js thành công tại `http://127.0.0.1:3217` |
| `node .local-db/kiem-t020.mjs` | 0 | **14/14 ca chính Đạt**, 0 Không đạt, 0 Không thử được (thời gian chạy 20 giây) |
| `node .local-db/kiem-t020-bo-sung.mjs` | 0 | **7/7 ca biên hợp đồng Đạt**, 0 Không đạt |
| Trình duyệt Orca (`orca tab create/viewport/goto/click/wait/snapshot/screenshot/network/console/tab close`) kết hợp `node .local-db/ui-helper.mjs create` và `pay` | 0 | **4/4 hạng mục giao diện Đạt**, không có lỗi console, không tràn ngang ở 390px |
| Kiểm tra dừng tiến trình (`Get-Process -Name postgres`, `Get-CimInstance Win32_Process`) | 0 | `postgres_count=0`, không còn tiến trình `dev-local` hay port 3217 đang lắng nghe; đã đóng tab trình duyệt Orca |

## 3. Kết quả chi tiết từng ca

### Phần A — Kiểm tra qua HTTP (`node .local-db/kiem-t020.mjs`)

| Ca | Nội dung kiểm tra | Kết quả | Chi tiết thực tế |
|---|---|---|---|
| CA-1a | Chưa mở ca thì tạo đơn 409 | **Đạt** | `POST /api/v1/orders` khi chưa có ca mở trả `409 SHIFT_REQUIRED`. |
| CA-1b | Mở ca (API-51) và mở lần hai 409 | **Đạt** | Mở ca mới `openingCash=500000` trả `200`, không lộ `expectedCash`; gửi trùng `idempotencyKey` trả cùng `shift.id`; mở ca lần hai bằng khóa mới trả `409 SHIFT_ALREADY_OPEN`. |
| CA-2 | Đơn trả sau 3 món có size/topping, tự tính tay so tổng, bàn `OCCUPIED`, tắt bàn/khu 409 | **Đạt** | Tạo đơn `ORD-20261222-0001` tại bàn `B01` (3 dòng, tổng 6 món, có size phụ phí và topping). Tổng tự tính tay = `subtotal` = `total` = `240.000 đ`, từng `unitPrice` và `lineTotal` khớp tuyệt đối. `GET /api/v1/floor` cập nhật `B01` thành `OCCUPIED` (`itemCount=6`, `total=240000`). Tắt bàn `B01`, tắt khu `Tầng 1`, và đặt trả trước vào bàn `B01` (DEC-027) đều trả `409 TABLE_OCCUPIED`. |
| CA-3 | Gọi thêm món, version cũ 409; thu tiền thiếu/thừa/thẻ thiếu mã tham chiếu 400 và đơn không đổi | **Đạt** | Gọi thêm 1 dòng (`quantity=2`) vào `ORD-20261222-0001` trả `200`, lên `version=2`, `batchNo=2`, tổng `360.000 đ`. Gọi thêm và thu tiền bằng `version=1` đều trả `409 ORDER_VERSION_CONFLICT`. Thu thiếu (`359.000`), thu thừa (`361.000`), tiền khách đưa nhỏ hơn khoản tiền mặt, và thanh toán `CARD` thiếu `reference` đều trả `400`. Kiểm tra lại `GET /api/v1/orders/:id` xác nhận đơn giữ nguyên `SUBMITTED`, `version=2`, `total=360000`, `payments=[]`. |
| CA-4 | Trả kết hợp tiền mặt + VietQR + thẻ, tiền thối đúng, bàn thành `EMPTY` | **Đạt** | Thu đơn `ORD-20261222-0001` (`360.000 đ`): `CASH=120.000` (khách đưa `137.000`, `changeAmount=17.000`) + `VIETQR=120.000` + `CARD=120.000` (`reference="CARD-T020-001"`). Trả `200 PAID`, có `paidAt` và `paidByName`. `GET /api/v1/floor` báo bàn `B01` về `EMPTY` (`order=null`). Thử thu lại đơn `PAID` trả `409 ORDER_NOT_OPEN`. |
| CA-5a | Giữ mã đơn (API-20) + Trả trước mang đi (`TAKEAWAY` + `PAY_FIRST`) | **Đạt** | `POST /api/v1/orders/reserve-code` trả `200` với `ORD-20261222-0002`, gửi trùng khóa trả đúng mã cũ. Tạo đơn mang đi trả trước VietQR dùng mã này trả `201 PAID`, `tableId=null`, `total=45.000 đ`. |
| CA-5b | Trả trước tại bàn (`DINE_IN` + `PAY_FIRST`) không giữ bàn | **Đạt** | Tạo đơn `ORD-20261222-0003` tại bàn `B01`, tiền mặt có tiền thối `5.000 đ`, trả `201 PAID`. Kiểm tra `GET /api/v1/floor` thấy bàn `B01` vẫn là `EMPTY`. |
| CA-5c | Trả trước thiếu tiền bị 400 và không tạo đơn mới | **Đạt** | Gửi đơn `TAKEAWAY PAY_FIRST` thiếu `1.000 đ` trả `400 PAYMENT_MISMATCH`; tổng số đơn trên `GET /api/v1/orders` giữ nguyên (`3`), không sinh đơn mới. |
| CA-5d | Gửi `discount` trong API-21 bị 400 (DEC-025) | **Đạt** | Gửi `discount` dạng object lẫn `discount: null` đều trả `400 VALIDATION_ERROR`. |
| CA-6a | Bấm đúp cùng khóa song song ra cùng đơn; cùng khóa khác nội dung 409 | **Đạt** | Hai yêu cầu `POST /api/v1/orders` song song cùng `idempotencyKey` đều trả `201` với cùng `id` và mã `ORD-20261222-0004`. Gửi lại cùng khóa nhưng đổi số lượng trả `409 IDEMPOTENCY_CONFLICT`. |
| CA-6b | Hai thu ngân tranh một bàn và cùng thu một đơn (song song) | **Đạt** | Tài khoản `cashier` và `manager` cùng đặt trả sau bàn `B01` song song: đúng 1 yêu cầu `201` (`ORD-20261222-0005`) và 1 yêu cầu `409 TABLE_OCCUPIED`. Tiếp tục cùng thu `ORD-20261222-0005` song song: đúng 1 yêu cầu `200` và 1 yêu cầu `409 ORDER_NOT_OPEN`; đơn cuối ở trạng thái `PAID` với duy nhất 1 khoản thu. |
| CA-7 | Báo hết món rồi đặt 409 có tên món; bật lại sau khi thử | **Đạt** | `BARISTA` tắt món `"Cappuccino"` (`PATCH /api/v1/catalog/items/:id/availability` -> `200`). `CASHIER` đặt món này trả `409 ITEM_UNAVAILABLE` kèm `details.names=["Cappuccino"]`. Đã bật lại món (`200`) trong khối `finally`. |
| CA-8 | Sai quyền (`BARISTA` 403, chưa đăng nhập 401 ở mọi API) và API-50 không lộ tiền sổ sách | **Đạt** | Cả 9 endpoint T-020 (`reserve-code`, `POST /orders`, `GET /orders`, `GET /orders/:id`, `POST /orders/:id/items`, `POST /orders/:id/pay`, `GET /store`, `GET /shifts/current`, `POST /shifts/open`) đều trả `401` khi chưa đăng nhập và `403` với `BARISTA`. API-31 (`/store`) trả đúng cấu trúc cho `CASHIER`. API-50 (`/shifts/current`) cho `CASHIER`, `MANAGER`, `OWNER` chỉ trả đúng 5 trường (`id`, `openedByName`, `openedAt`, `openingCash`, `openTableCount`), không lộ `expectedCash` hay tiền sổ sách. |
| CA-9 | Đối chiếu: tổng các đơn `PAID` tạo trong lần chạy = tổng các khoản thu | **Đạt** | Đối chiếu toàn bộ 5 đơn `PAID` tạo trong `kiem-t020.mjs` (`ORD-20261222-0001` đến `0005`): từng đơn có tổng dòng món = `subtotal`, `subtotal - discountAmount = total`, tổng khoản thu = `total`, tiền thối đúng. Tổng cộng 5 đơn = tổng các khoản thu = **540.000 đ**. |

### Phần A (bổ sung) — Kiểm tra các ca biên hợp đồng (`node .local-db/kiem-t020-bo-sung.mjs`)

| Ca | Nội dung kiểm tra | Kết quả | Chi tiết thực tế |
|---|---|---|---|
| EX-1 | JSON hỏng trả `400 VALIDATION_ERROR` (mục 6.1) | **Đạt** | `POST /api/v1/orders` với `{invalid-json` trả `400 VALIDATION_ERROR`. |
| EX-2 | Thiếu `sizeOptionId` trên món có size `ACTIVE` | **Đạt** | Trả `400 VALIDATION_ERROR`. |
| EX-3 | `TAKEAWAY` + `PAY_LATER` và `PAY_LATER` kèm `payments` | **Đạt** | Cả hai trả `400 VALIDATION_ERROR`. |
| EX-4 | Dùng mã đơn giữ bởi người khác | **Đạt** | `MANAGER` giữ mã, `CASHIER` gửi mã đó trả `409 ORDER_CODE_INVALID`. |
| EX-5 | Gửi lại `idempotencyKey` thu tiền khi đơn đã `PAID` (mục 6.3.1) | **Đạt** | Replay đúng khóa và payload sau khi đơn đã đổi trạng thái/version vẫn trả `200 PAID` kết quả cũ (không báo `409`). |
| EX-6 | Báo hết topping rồi đặt món | **Đạt** | Tắt topping `"Kem muối"`, đặt trả `409 ITEM_UNAVAILABLE` có `"Kem muối"` trong `details.names`; đã bật lại. |
| EX-7 | API-22 lọc, tìm kiếm, cấu trúc DEC-024 và `404 NOT_FOUND` | **Đạt** | `GET /api/v1/orders?status=PAID` không lộ `payments`/`paymentMethod`, tìm `?q=ORD-20261222-0007` khớp, ID không tồn tại trả `404 NOT_FOUND`. |

### Phần B — Kiểm tra trên trình duyệt Orca (phần còn nợ từ T-014)

Dữ liệu thử tạo bằng API: đơn trả sau `ORD-20261222-0008` tại bàn `B01` (khu `Tầng 1`), 3 món, tổng `115.000 đ`. Đăng nhập bằng tài khoản `owner` (nhập mật khẩu qua `--value-stdin`).

| Ca | Màn hình / Kịch bản | Kết quả | Chi tiết thực tế |
|---|---|---|---|
| UI-1 | `/tables` ở `1280×800` với bàn đang có khách | **Đạt** | Thanh thống kê hiển thị `Đang phục vụ: 1/20 bàn`, bộ lọc `Có khách (1)`, `Trống (19)`, khu `Tầng 1` báo `1/8 bàn đang có khách`. Thẻ bàn `B01` nổi bật trạng thái `Có khách`, hiển thị đúng `115.000 đ`, `1 phút · ORD-20261222-0008`, `Pha xong 0/3 món`. |
| UI-2 | `/tables` ở `390×844` (mobile) với bàn đang có khách | **Đạt** | Không tràn ngang (`innerWidth=390`, `scrollWidth=390`, `overflowX=false`). Thẻ `B01` hiển thị rõ đủ 4 thông tin (`Có khách`, `115.000 đ`, `ORD-20261222-0008`, `Pha xong 0/3 món`), chữ xuống dòng gọn không bị cắt. |
| UI-3 | `/admin/tables` tắt bàn đang có khách (`B01`) | **Đạt** | Bấm nút `Tạm ngưng` trên dòng `B01` gửi `PATCH /api/v1/tables/...` nhận HTTP `409`. Giao diện hiện khung cảnh báo rõ ràng, dễ hiểu cho người dùng: *"Bàn đang phục vụ khách. Vui lòng thu tiền hoặc chuyển bàn trước."* Sau đó trang tự tải lại sơ đồ, trạng thái bàn `B01` vẫn giữ nguyên `Đang dùng` / `Có khách`. |
| UI-4 | `/tables` tự đổi về trống sau khi thu tiền | **Đạt** | Đứng yên tại `/tables` (không bấm tải lại trang), gọi `POST /api/v1/orders/:id/pay` thanh toán đơn `ORD-20261222-0008`. Trong vòng ~2 giây (nhịp polling hiển thị `Tự cập nhật 2s`), màn hình tự động cập nhật thành `Đang phục vụ: 0/20 bàn`, `Tầng 1: 0/8 bàn đang có khách`, và thẻ `B01` tự chuyển về trạng thái `Trống` (*"Chạm để mở bàn tại POS"*). Console trình duyệt không có lỗi runtime hay cảnh báo lỗi mạng bất thường. |

## 4. Lỗi phát hiện

| Mã lỗi | Các bước tái hiện | Mong đợi | Thực tế | Mức độ |
|---|---|---|---|---|
| *(Không phát hiện lỗi)* | — | — | Toàn bộ 21 ca HTTP và 4 ca giao diện đều khớp hợp đồng và yêu cầu V1. | — |

## 5. Phần chưa thử / giới hạn phạm vi

- **Đóng ca, giải trình lệch két và bàn giao ca giữa hai ca khác nhau (API-52..54):** Chưa có trong T-020 (thuộc T-040), nên chưa kiểm tra luồng đóng ca thật và phạm vi `CASHIER` xem đơn thuộc ca cũ đã đóng qua HTTP thực tế.
- **Giảm giá có duyệt PIN, hủy món/đơn, chuyển/tách/gộp bàn (API-24..29):** Thuộc T-022.
- **Giao diện bán hàng `/pos`, in hóa đơn 80mm, tạo mã VietQR và luồng KDS/SSE trực tiếp:** Thuộc T-021 và T-030 (trên `/tables` lần này xác nhận cập nhật tự động sau thu tiền qua polling 2 giây hoạt động đúng).
- **Hai tài khoản cùng vai trò `CASHIER` đua đồng thời:** Bộ tài khoản thử mặc định `.local-db/tai-khoan-thu.json` có 1 tài khoản cho mỗi vai trò, nên Ca 6b kiểm tra đua tranh bàn và cùng thu đơn bằng 2 tài khoản khác nhau đều có quyền bán hàng là `cashier` (`CASHIER`) và `manager` (`MANAGER`).
- **Trường hợp mã đơn giữ qua mốc 00:00 giờ Việt Nam (DEC-026) và ngưỡng trần tiền `2.147.483.647 đ`:** Không đổi đồng hồ hệ thống hoặc DB cục bộ trong lần kiểm tra hộp đen này.
