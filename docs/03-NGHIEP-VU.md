# Nghiệp vụ
> Vị trí viết: BA · Cập nhật: 2026-12-12 · Phụ thuộc: 01, 02, 12

## 1. Quy trình chính

### 1.1. Quy trình bán hàng tại quầy, gửi pha chế và thanh toán
```mermaid
flowchart TD
    A["Thu ngân kiểm tra ca làm việc (BR-03)"] -->|"Chưa mở ca"| B["Mở ca & nhập tiền đầu ca (SCR-06)"]
    B --> C["Xem sơ đồ bàn (SCR-02)"]
    A -->|"Đã mở ca"| C
    C -->|"Chọn bàn hoặc Mang đi"| D["Lên đơn: chọn món, size, topping, ghi chú (SCR-03)"]
    D --> E["Gửi pha chế (tạo/cập nhật đơn + khóa Idempotency-Key)"]
    E --> F["Quầy pha chế nhận đơn ≤ 2s (SCR-05): Chờ -> Đang làm -> Xong"]
    E --> G["Thu ngân xử lý tiếp: thêm món, tách/gộp bàn, hủy món, giảm giá"]
    F -->|"Báo trạng thái Xong"| G
    G --> H["Thanh toán (Tiền mặt / Chuyển khoản QR / Thẻ)"]
    H --> I["In hóa đơn 80mm (SCR-04) & giải phóng bàn về Trống"]
```
- **Bước 1:** Thu ngân mở ca tại SCR-06 nếu chưa có ca `open`.
- **Bước 2:** Thu ngân chọn một bàn trên SCR-02 hoặc bấm "Mang đi" để vào SCR-03, chọn món + size + topping + ghi chú.
- **Bước 3:** Thu ngân bấm "Gửi pha chế". Hệ thống lưu đơn (kèm bản sao giá tại thời điểm bán) và phát sự kiện tới SCR-05.
- **Bước 4:** Nhân viên Pha chế nhận phiếu trên SCR-05, chuyển từng món qua trạng thái `Đang làm` rồi `Xong`; trạng thái đồng bộ ngay sang màn hình của Thu ngân.
- **Bước 5:** Khi khách thanh toán, Thu ngân chọn giảm giá (nếu có, kèm mã PIN Quản lý/Chủ quán), chọn phương thức thanh toán, hoàn tất giao dịch và in hóa đơn nhiệt 80mm.

### 1.2. Quy trình mở ca, chốt ca và đối soát tiền mặt
```mermaid
flowchart TD
    S1["Thu ngân/Quản lý mở ca mới, nhập tiền đầu ca"] --> S2["Bán hàng & thu tiền trong ca"]
    S2 --> S3["Kiểm tra đơn mở (Q-05): bắt buộc bằng 0"]
    S3 -->|"Còn đơn mở"| S4["Quay lại thanh toán hoặc hủy có lý do"]
    S4 --> S3
    S3 -->|"Không còn đơn mở"| S5["Đếm tiền mặt thực tế & nhập vào SCR-06"]
    S5 --> S6["Hệ thống tính tiền mặt lý thuyết & chênh lệch, khóa ca"]
```

## 2. Quy tắc nghiệp vụ
| ID | Quy tắc | Điều kiện / công thức | Ví dụ bằng số | Áp dụng cho |
|---|---|---|---|---|
| BR-01 | Tính tiền số nguyên VND và làm tròn giảm giá | Lưu mọi cột tiền bằng số nguyên `BIGINT` (đồng), cấm số thực `float` (CLV-05). Giá mỗi dòng món = `(unit_price_vnd + Σ topping_price_vnd) × quantity`. Tạm tính = `Σ line_total_vnd` của các món chưa hủy. Nếu giảm giá theo `%`: `discount_vnd = round_half_up_1000(subtotal_vnd × discount_value / 100)`. Nếu giảm theo số tiền: `discount_vnd = min(discount_value, subtotal_vnd)`. Tổng thanh toán = `max(0, subtotal_vnd - discount_vnd)`. Giá menu đã gồm VAT 0% cộng thêm (Q-01, Q-02). | Cà phê sữa size L (`35.000 đ`) + Kem cheese (`8.000 đ`) × 2 = `86.000 đ`. Giảm `15%`: `86.000 × 15% = 12.900` làm tròn nửa lên hàng nghìn = `13.000 đ`. Tổng thanh toán = `73.000 đ`. | US-04, US-06, US-07, US-15, API-09, API-12, API-13 |
| BR-02 | Múi giờ và ngày kinh doanh | Mọi mốc thời gian lưu UTC (`timestamptz`), hiển thị theo múi giờ `Asia/Ho_Chi_Minh` (`UTC+7`) định dạng `dd/MM/yyyy HH:mm`. Ngày kinh doanh bắt đầu từ `00:00:00` đến `23:59:59` giờ Việt Nam (CLV-06). | Đơn tạo lúc `2026-12-12T17:15:00Z` lưu UTC, hiển thị `13/12/2026 00:15` và tính vào ngày `13/12/2026`. | US-15, US-16, API-26, API-27 |
| BR-03 | Bắt buộc có ca làm việc đang mở | Hệ thống chỉ cho phép tồn tại tối đa `1` ca có trạng thái `open` tại cùng thời điểm. Thu ngân chỉ được tạo đơn khi có đúng 1 ca `open`. | Chưa mở ca → bấm "Gửi pha chế" nhận `ERR-601` (`422`). | US-02, US-04, API-05, API-09 |
| BR-04 | Quy tắc tách bàn và gộp bàn | **Tách bàn:** bàn nguồn phải đang `occupied` (có đơn `open`), bàn đích phải `available`; chỉ tách các món có trạng thái khác `cancelled`, tối thiểu 1 món và phải còn lại ít nhất 1 món ở bàn nguồn (nếu chuyển hết phải dùng Gộp bàn hoặc đổi bàn); giữ nguyên trạng thái pha chế từng món (`waiting`/`making`/`done`) và sao chép đầy đủ topping gắn kèm khi tách một phần số lượng; nếu đơn nguồn đang có giảm giá thì đặt lại đủ 5 cột giảm giá (`discount_type = NULL`, `discount_value = 0`, `discount_vnd = 0`, `discount_reason = NULL`, `discount_approved_by = NULL`) và ghi `audit_logs` (`split_order`). **Gộp bàn:** cả bàn nguồn và bàn đích đều phải `occupied`; toàn bộ món chưa hủy từ bàn nguồn chuyển sang đơn đích; nếu đơn đích hoặc đơn nguồn đang có giảm giá thì đặt lại đủ 5 cột giảm giá về mặc định/NULL và ghi `audit_logs` (`merge_orders`) để duyệt giảm giá mới trên tổng gộp; đơn nguồn chuyển sang trạng thái `merged` (`merged_into_order_id = đơn đích`, không tính vào báo cáo đơn hủy), bàn nguồn về `available`. | Bàn 03 (`2` Cà phê, `1` Trà đào) tách `1` Trà đào sang Bàn 08 (Trống) → Bàn 03 còn `2` Cà phê, Bàn 08 thành `occupied` với `1` Trà đào. | US-05, API-14, API-15 |
| BR-05 | Thẩm quyền duyệt giảm giá và xóa giảm giá khi sửa đơn | Mọi thao tác áp dụng hoặc thay đổi giảm giá trên đơn hàng chỉ có hiệu lực khi được `manager` hoặc `owner` duyệt. Nếu người thao tác là `cashier`, bắt buộc chọn đúng `approver_id` và nhập đúng mã PIN 6 số cá nhân của một tài khoản `manager` hoặc `owner` đang hoạt động (Q-03). Nếu người thao tác đã là `manager` hoặc `owner`, hệ thống xác thực trực tiếp theo phiên đăng nhập (`approved_by = current_user.id`) không cần nhập PIN; hệ thống luôn lưu `discount_approved_by` và ghi `audit_logs` (`apply_discount`). Để chống gian lận duyệt giảm giá trên đơn nhỏ rồi sửa đơn, bất kỳ khi nào `API-11` (thêm món) hoặc `API-17` (hủy món) thay đổi đơn đang có `discount_vnd > 0`, hệ thống tự động đặt lại đủ 5 cột giảm giá về mặc định/NULL và ghi `audit_logs` (`reset_discount_on_modify`). | `subtotal_vnd = 100.000`, `cashier` chọn `quanly01` và nhập giảm `20%` kèm PIN của `quanly01` → giảm `20.000 đ`, tổng `80.000 đ`. Nếu sau đó thêm 1 món `30.000 đ`, giảm giá đặt lại `0 đ` để duyệt lại. | US-06, API-11, API-12, API-17 |
| BR-06 | Thanh toán và tính tiền thối | Đơn hàng chuyển sang `paid` khi còn ít nhất 1 món chưa hủy. Nếu `payment_method = 'cash'`: bắt buộc `cash_received_vnd >= total_vnd`, tiền thối `change_vnd = cash_received_vnd - total_vnd`. Nếu `qr_transfer`: tạo chuỗi VietQR theo ngân hàng cấu hình (`ENV-06..08`) với số tiền `total_vnd` và nội dung là `order_number`, thu ngân xác nhận đã nhận tiền. Nếu `card`: xác nhận đã quẹt thẻ thành công. Sau thanh toán, nếu đơn là `dine_in`, giải phóng bàn về `available`. | Tổng thanh toán `73.000 đ`, khách đưa `100.000 đ` tiền mặt → `change_vnd = 27.000 đ`. | US-07, API-13 |
| BR-07 | Hủy món, hủy đơn và lưu vết | Mọi thao tác hủy món hoặc hủy đơn đều bắt buộc nhập `cancel_reason` (`3`–`200` ký tự) và ghi vào `audit_logs` (`actor_id`, `approved_by`, `reason`, `created_at`). Thu ngân được tự hủy món đang ở trạng thái `waiting` nếu sau khi hủy đơn vẫn còn ít nhất 1 món khác `cancelled`. Nếu hủy món đã `making` hoặc `done`, hủy món cuối cùng khác `cancelled` của đơn (dù đang ở `waiting`), hoặc hủy toàn bộ đơn (`open`), Thu ngân bắt buộc phải chọn `approver_id` và nhập đúng PIN duyệt của `manager` hoặc `owner`. Nếu đơn chỉ còn 1 món duy nhất chưa hủy và thực hiện hủy món đó → chuyển sang hủy toàn bộ đơn (`orders.status = 'cancelled'`). | Đơn Bàn 05 có 1 món đang `waiting` (là món duy nhất còn lại) hoặc 1 món đang `making`: Thu ngân muốn hủy phải nhập lý do kèm chọn Quản lý và PIN duyệt. | US-08, API-16, API-17 |
| BR-08 | Bảo toàn giá hóa đơn cũ (Snapshot) | Khi thêm món vào đơn, hệ thống sao chép tên món, tên size, giá size (`unit_price_vnd`) và tên/giá từng topping (`topping_price_vnd`) vào `order_items` và `order_item_toppings`. Mọi thay đổi giá hoặc xóa mềm món ở bảng menu sau thời điểm đó tuyệt đối không ảnh hưởng tới đơn hàng cũ và báo cáo lịch sử. | Món giá cũ `29.000 đ` đã thanh toán lúc 08:00; lúc 10:00 Quản lý sửa giá lên `32.000 đ` → hóa đơn 08:00 vẫn là `29.000 đ`. | US-04, US-11, API-09, API-24 |
| BR-09 | Chính sách xóa mềm và ràng buộc khóa ngoại | Danh mục, món uống, size, topping, bàn và nhân viên sử dụng xóa mềm (`deleted_at = now()`) hoặc tắt trạng thái (`is_active = false`, `is_available = false`). Các bảng giao dịch (`orders`, `order_items`, `order_item_toppings`, `shifts`, `audit_logs`) tuyệt đối không cho phép xóa cứng; toàn bộ khóa ngoại từ dữ liệu giao dịch sang bảng danh mục dùng `ON DELETE RESTRICT` (CLV-08). | Bàn 01 đã từng có đơn hàng → bấm xóa cứng báo `ERR-609` (`409`), chỉ cho phép chuyển `is_active = false`. | US-11, US-12, US-13, API-23..API-26 |
| BR-10 | Kiểm soát đồng thời và chống bấm 2 lần | Bảng `orders` và `shifts` có cột `version` (optimistic locking). Mọi API ghi tạo đơn, thanh toán, mở/chốt ca bắt buộc nhận header `Idempotency-Key` (UUID v4) lưu bảng `idempotency_keys` (tồn tại 24 giờ); gửi trùng key với cùng user trả lại nguyên kết quả trước đó. Trong transaction DB dùng khóa dòng `FOR UPDATE` để tránh hai thu ngân thanh toán cùng bàn hoặc tách bàn xung đột (CLV-03, CLV-09). | Thu ngân bấm đúp nút "Thanh toán" với cùng `Idempotency-Key` → chỉ thanh toán 1 lần và trả về cùng biên nhận. | US-04, US-05, US-07, API-09..API-17 |
| BR-11 | Quy tắc chuyển trạng thái pha chế | Mỗi món trong đơn chỉ đi theo chiều tiến `waiting` → `making` → `done`, hoặc chuyển sang `cancelled` khi thu ngân/quản lý hủy món từ trạng thái `open` của đơn. Quầy pha chế hiển thị và cho phép chuyển tiến `waiting` → `making` → `done` cho mọi đơn có trạng thái `open` hoặc `paid` (đảm bảo đơn `Mang đi` đã trả tiền trước vẫn pha đủ món); chỉ chặn khi đơn cha ở trạng thái `merged` hoặc `cancelled`. Không cho phép pha chế chuyển ngược từ `done` về `making`/`waiting`, hoặc chuyển món đã `cancelled`. | Khách mang đi trả tiền xong tại quầy (`paid`), món vẫn hiện trên KDS để Pha chế chuyển `waiting` → `making` → `done`; bấm chuyển `done` về `waiting` trả `ERR-607` (`409`). | US-09, US-10, API-18, API-19 |
| BR-12 | Công thức đối soát tiền mặt cuối ca | `cash_sales_vnd` = tổng `total_vnd` của các đơn có `shift_id` thuộc ca hiện tại, `status = 'paid'` và `payment_method = 'cash'`. Tiền mặt lý thuyết `expected_cash_vnd = opening_cash_vnd + cash_sales_vnd`. Chênh lệch `difference_vnd = actual_cash_vnd - expected_cash_vnd`. Chốt ca thành công chỉ khi không còn đơn nào ở trạng thái `open` (Q-05). | Đầu ca `500.000 đ` + doanh thu tiền mặt `1.200.000 đ` = lý thuyết `1.700.000 đ`. Thực đếm `1.680.000 đ` → chênh lệch `-20.000 đ`. | US-14, API-06 |
| BR-13 | Bảo vệ Chủ quán cuối cùng và giới hạn vai trò Quản lý | Hệ thống luôn phải có ít nhất `1` tài khoản vai trò `owner` đang ở trạng thái `is_active = true`. Vai trò `manager` chỉ được tạo/sửa/khóa các tài khoản có vai trò `cashier` hoặc `barista`, không được tạo/sửa/khóa `owner` hay nâng quyền thành `owner`. | Quản lý gửi API sửa thông tin Chủ quán → trả `ERR-403` (`403`). | US-13, API-25, API-26 |
| BR-14 | Khóa tạm thời khi đăng nhập sai | Sai mật khẩu hoặc sai PIN duyệt `5` lần liên tiếp trong `15` phút dẫn đến khóa tài khoản đăng nhập / khóa duyệt PIN trong `15` phút (CLV-20). Đăng nhập đúng sẽ đặt lại bộ đếm sai về `0`. | Nhập sai mật khẩu lần thứ 5 → trả `ERR-429` và khóa 15 phút. | US-01, US-06, API-02, API-12 |
| BR-15 | Định dạng mã đơn hàng | Mã đơn sinh tự động trên máy chủ theo định dạng `CF-YYYYMMDD-XXXX` (ngày theo múi giờ Việt Nam `Asia/Ho_Chi_Minh`, `XXXX` là số thứ tự trong ngày từ `0001` tăng dần hoặc 4 ký tự duy nhất đảm bảo không trùng). | `CF-20261212-0001`, `CF-20261212-0002`. | US-04, US-07, API-09 |

## 3. Vòng đời trạng thái

### 3.1. Đơn hàng (`orders.status`)
```mermaid
stateDiagram-v2
    [*] --> open : Thu ngân gửi pha chế (API-09)
    open --> open : Thêm món / Tách bàn / Giảm giá
    open --> paid : Thanh toán thành công (API-13)
    open --> merged : Gộp sang bàn đích (API-15)
    open --> cancelled : Hủy đơn có lý do + PIN (API-16)
    paid --> [*]
    merged --> [*]
    cancelled --> [*]
```
| Từ | Sự kiện | Đến | Ai được làm | Điều kiện | Ghi chú |
|---|---|---|---|---|---|
| `[*] ` | Tạo đơn và gửi pha chế | `open` | Chủ quán, Quản lý, Thu ngân | Có ca đang mở, có ≥ 1 món hợp lệ | Tạo mã `CF-YYYYMMDD-XXXX` |
| `open` | Thanh toán thành công | `paid` | Chủ quán, Quản lý, Thu ngân | Còn ≥ 1 món khác `cancelled`; nếu tiền mặt thì đủ tiền | Khóa sửa món và hủy đơn vĩnh viễn; KDS vẫn hoàn tất các món đang pha |
| `open` | Hủy toàn đơn | `cancelled` | Chủ quán, Quản lý, Thu ngân (kèm PIN Quản lý) | Bắt buộc `cancel_reason` 3–200 ký tự; đánh dấu mọi món con thành `cancelled` | Giải phóng bàn về `available` |
| `open` | Gộp sang bàn đích | `merged` | Chủ quán, Quản lý, Thu ngân | Bàn đích phải đang `open` | Chuyển toàn bộ món chưa hủy sang đơn đích; không tính vào đơn hủy |
| `paid` / `merged` / `cancelled` | Thao tác sửa/hủy/thanh toán lại | *(Không cho phép)* | Không ai | Trạng thái cuối bất biến | Trả `ERR-605` (`409`) |

### 3.2. Món pha chế (`order_items.kitchen_status`)
```mermaid
stateDiagram-v2
    [*] --> waiting : Thu ngân gửi pha chế
    waiting --> making : Pha chế bấm Bắt đầu làm
    making --> done : Pha chế bấm Hoàn thành
    waiting --> cancelled : Thu ngân / Quản lý hủy món
    making --> cancelled : Quản lý duyệt hủy món
    done --> cancelled : Quản lý duyệt hủy món
    done --> [*]
    cancelled --> [*]
```
| Từ | Sự kiện | Đến | Ai được làm | Điều kiện | Ghi chú |
|---|---|---|---|---|---|
| `waiting` | Bắt đầu làm | `making` | Pha chế, Quản lý, Chủ quán | Đơn cha đang `open` hoặc `paid` | Ghi `making_at = now()` |
| `making` | Hoàn thành | `done` | Pha chế, Quản lý, Chủ quán | Đơn cha đang `open` hoặc `paid` | Ghi `done_at = now()`, đẩy SSE cho Thu ngân |
| `waiting` | Hủy món | `cancelled` | Thu ngân, Quản lý, Chủ quán | Bắt buộc `cancel_reason` | Trừ khỏi tiền đơn, ghi `audit_logs` |
| `making` / `done` | Hủy món sau khi đã pha | `cancelled` | Quản lý, Chủ quán (hoặc Thu ngân kèm PIN Quản lý) | Bắt buộc `cancel_reason` + PIN duyệt | Chống gian lận nội bộ |
| `done` / `cancelled` | Quay ngược về `waiting` | *(Không cho phép)* | Không ai | Không cho hoàn tác trạng thái pha chế | Trả `ERR-607` (`409`) |

### 3.3. Ca làm việc (`shifts.status`)
| Từ | Sự kiện | Đến | Ai được làm | Điều kiện | Ghi chú |
|---|---|---|---|---|---|
| `[*]` | Mở ca làm việc | `open` | Chủ quán, Quản lý, Thu ngân | Chưa có ca nào khác đang `open` | Ghi `opening_cash_vnd` |
| `open` | Chốt ca làm việc | `closed` | Chủ quán, Quản lý, Thu ngân | Không còn đơn hàng nào trạng thái `open` | Tính `expected_cash_vnd` và `difference_vnd` |
| `closed` | Mở lại ca cũ | *(Không cho phép)* | Không ai | Ca đã chốt là bất biến | Muốn bán tiếp phải mở ca mới |

## 4. Tính toán
1. **Đơn giá một dòng món (`line_total_vnd`):**
   - `toppings_sum_vnd = Σ (topping_price_vnd của từng topping gắn với dòng món)`
   - `line_total_vnd = (unit_price_vnd + toppings_sum_vnd) × quantity`
2. **Tạm tính đơn hàng (`subtotal_vnd`):**
   - `subtotal_vnd = Σ (line_total_vnd của mọi order_item có kitchen_status <> 'cancelled')`
3. **Số tiền giảm giá (`discount_vnd`):**
   - Nếu không có giảm giá: `discount_vnd = 0`
   - Nếu `discount_type = 'percent'`: `raw = subtotal_vnd * discount_value / 100`; làm tròn nửa lên đến bội số `1.000`: `discount_vnd = Math.floor((raw + 500) / 1000) * 1000`, giới hạn không vượt quá `subtotal_vnd`.
   - Nếu `discount_type = 'amount'`: `discount_vnd = Math.min(discount_value, subtotal_vnd)`.
   - *Ví dụ thứ tự:* Nếu tạm tính `155.000 đ` giảm `10%` → `15.500 đ` làm tròn nửa lên = `16.000 đ`; tổng thanh toán = `155.000 - 16.000 = 139.000 đ`.
4. **Tổng thanh toán (`total_vnd`) và Tiền thối (`change_vnd`):**
   - `total_vnd = Math.max(0, subtotal_vnd - discount_vnd)`
   - Nếu `payment_method = 'cash'`: `change_vnd = cash_received_vnd - total_vnd` (ngược lại `change_vnd = 0`).
5. **Đối soát tiền mặt cuối ca:**
   - `expected_cash_vnd = opening_cash_vnd + Σ (total_vnd của đơn paid bằng cash thuộc shift_id)`
   - `difference_vnd = actual_cash_vnd - expected_cash_vnd` (`> 0` là thừa tiền, `< 0` là thiếu tiền, `= 0` là khớp két).

## 5. Trường hợp biên và ngoại lệ
| Tình huống | Hệ thống xử lý | Liên quan |
|---|---|---|
| Thu ngân đang chọn dở 3 món ở SCR-03 thì Wi-Fi quán mất kết nối | Lưu tự động giỏ hàng nháp theo mã bàn vào `localStorage` của trình duyệt; khi bấm gửi bị lỗi mạng hiển thị thông báo giữ nguyên món đã chọn và nút "Thử gửi lại" dùng cùng `Idempotency-Key` | MT-04, R-01, SCR-03 |
| Pha chế vừa tắt món "Trà đào" là hết hàng trong lúc Thu ngân đang có sẵn món đó trong nháp chưa gửi | Khi Thu ngân bấm "Gửi pha chế", máy chủ kiểm tra `is_available = true`, phát hiện hết hàng nên trả về `ERR-603` chỉ rõ tên món để Thu ngân bỏ món đó khỏi nháp và gửi lại các món còn lại | US-04, US-12, API-09 |
| Hai Thu ngân cùng mở Bàn 05 trên 2 máy tính bảng khác nhau và cùng bấm thanh toán | Giao dịch dùng `version` + khóa dòng `FOR UPDATE`; máy đến trước thanh toán thành công và tăng `version`, máy đến sau nhận lỗi `ERR-409` và tự động tải lại trạng thái mới nhất của bàn | BR-10, R-03 |
| Hủy món cuối cùng còn lại của một bàn đang `occupied` | Khi hủy món cuối cùng khác `cancelled`, hệ thống yêu cầu xác nhận hủy toàn bộ đơn (cần PIN Quản lý nếu là Thu ngân) và chuyển bàn về `available` để tránh kẹt bàn trống có `subtotal = 0` | BR-07, US-08 |
| Mất điện hoặc trình duyệt quầy pha chế bị đóng rồi mở lại giữa giờ cao điểm | Màn hình SCR-05 ngay khi mở lại gọi `API-18` tải toàn bộ món chưa `done`/`cancelled` của các đơn `open` hoặc `paid`, sau đó kết nối lại luồng SSE `API-21` để đồng bộ tiếp | MT-02, US-09, SCR-05 |
