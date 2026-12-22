---
title: "Hệ thống quản lý bán hàng quán cafe & đồ uống (POS & KDS)"
template: prd
label: "Initiative PRD"
version: 1.5.0
status: final
created: "2026-12-15"
updated: "2026-12-15"
---

# Hệ thống quản lý bán hàng quán cafe & đồ uống (POS & KDS) — Initiative PRD

## Table of Contents

- [Problem and users](#problem-and-users) — Bối cảnh vận hành quán, 4 vai trò nhân sự và giới hạn V1
- [OKRs](#okrs) — 4 chỉ số kết quả mục tiêu (3 ngưỡng) và chỉ số đối trọng
- [Scope and non-goals](#scope-and-non-goals) — Phạm vi làm ngay V1, lộ trình sau và những gì không làm
- [Invariants](#invariants) — 6 bất biến hệ thống mọi epic phải tuân thủ (EARS)
- [Shared nouns and seams](#shared-nouns-and-seams) — Danh từ dùng chung, ERD và tiếp giáp ngoài
- [Journeys](#journeys) — 4 luồng vận hành đầu-cuối từ quầy thu ngân tới pha chế và chủ quán
- [Capabilities Matrix](#capabilities-matrix) — Ma trận năng lực nối tới Epic và OKR
- [Epic map](#epic-map) — 4 epic dọc khả chuyển và thứ tự thi công từ E01
- [Deferred decisions and risks](#deferred-decisions-and-risks) — Câu hỏi mở (OQ-1..OQ-3) và rủi ro toàn sáng kiến

## Problem and users

Tài liệu này phục vụ Chủ quán, Kiến trúc sư (**Winston**), Product Owner (**Sofia**) và Lập trình viên (**Amelia**), là hợp đồng quyết định khởi tạo cho hệ thống chạy trên **1 ứng dụng Next.js App Router + Supabase PostgreSQL (Prisma 7)** — không cần Docker trên máy và sẵn sàng deploy lên Vercel.

Quán cà phê và đồ uống có khoảng **20 bàn** kèm khách mang đi; trong giờ cao điểm có lúc 3–4 khách chờ gọi món cùng lúc. Ghi đơn giấy hoặc nhẩm tay làm chậm thao tác tại quầy, dễ pha nhầm size/topping, thiếu kiểm soát món vừa hết và dễ thất thoát tiền mặt hoặc hủy đơn không lý do khi chốt ca.

| Vai trò | Nhiệm vụ chính trên hệ thống | Thiết bị ưu tiên |
| --- | --- | --- |
| **Chủ quán** | Quản trị toàn quyền thực đơn, nhân sự, mã PIN duyệt, chốt ca và xem toàn bộ báo cáo lãi lỗ / kiểm soát | Laptop / Máy tính bảng |
| **Quản lý** | Điều phối ca, duyệt giảm giá hoặc hủy đơn tại quầy bằng mã PIN, cập nhật thực đơn và xem báo cáo | Laptop / Máy tính bảng |
| **Thu ngân** | Lên đơn bàn hoặc mang đi, tách/gộp/chuyển bàn, thu tiền (Tiền mặt, VietQR, Thẻ), in hóa đơn 80mm, mở/chốt ca | Laptop / Máy tính bảng tại quầy |
| **Pha chế** | Nhận phiếu món thời gian thực trên màn hình KDS nền tối, đổi trạng thái pha chế và báo hết món 1 chạm | Máy tính bảng quầy pha chế |

## OKRs

**Objective — Vận hành bán hàng giờ cao điểm trơn tru, đồng bộ quầy thu ngân – pha chế chuẩn xác và kiểm soát chặt tiền mặt cuối ca:**

| ID | Chỉ số đo lường | Hiện tại | Passable (Ngưỡng tối thiểu) | Good (Mục tiêu V1) | Excellent (Đích dài hạn) | Cách đo & thời điểm đọc | Epic thúc đẩy |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **OKR-1 — Tốc độ lên đơn & thanh toán** | Trung vị (p50) thời gian Thu ngân tạo đơn 3 món tới khi gửi pha chế hoặc hoàn tất thu tiền | Chưa có (xây mới) | `<= 45 giây` `[ASSUMPTION: sàn cho nhân viên mới]` | `<= 30 giây` `[ASSUMPTION: chuẩn giờ cao điểm]` | `<= 20 giây` | Độ lệch `submitted_at - draft_started_at` trên bảng `Order`; đọc sau 14 ngày chạy thật | `E01`, `E02` |
| **OKR-2 — Độ trễ đồng bộ KDS** | Tỷ lệ phiếu món xuất hiện trên màn hình KDS trong `<= 2 giây` sau khi Thu ngân bấm gửi | Chưa có (xây mới) | `>= 98%` phiếu `<= 3 giây` `[ASSUMPTION: mạng Wi-Fi nội bộ]` | `>= 99.5%` phiếu `<= 2 giây` `[ASSUMPTION: đồng bộ SSE/polling]` | `>= 99.9%` phiếu `<= 1 giây` | Log chênh lệch timestamp từ API gửi đơn tới ACK client KDS; tổng hợp cuối mỗi ngày | `E03` |
| **OKR-3 — Chính xác đối soát tiền mặt** | Tỷ lệ ca làm việc có chênh lệch tiền mặt thực đếm so với sổ sách hệ thống `<= 10.000 đ` | Chưa có (xây mới) | `>= 90%` ca đạt chuẩn `[ASSUMPTION: tuần đầu vận hành]` | `>= 97%` ca đạt chuẩn `[ASSUMPTION: mức ổn định]` | `100%` ca đạt chuẩn | Biên bản chốt ca mù (`variance`) của bảng `Shift`; Chủ quán rà soát hằng tuần | `E02`, `E04` |
| **OKR-4 — Truy vết hủy đơn & giảm giá** | Tỷ lệ đơn hủy sau gửi pha chế hoặc đơn giảm giá ghi nhận đủ lý do và định danh người duyệt PIN | Chưa có (xây mới) | `100%` `[ASSUMPTION: bắt buộc không ngoại lệ]` | `100%` kèm tổng hợp cuối ca | `100%` và tỷ lệ đơn hủy `< 1%` | Đối chiếu `AuditLog` với toàn bộ `Order` có giảm giá hoặc hủy; kiểm cuối ngày | `E02`, `E04` |

**Chỉ số đối trọng (Counter-metrics):**
- **Tỷ lệ sửa/hủy đơn ngay sau khi gửi pha chế** (giữ `OKR-1` trung thực): nếu bấm vội để đạt dưới 30 giây khiến Thu ngân gửi nhầm món nhiều, tỷ lệ hủy/sửa sau gửi sẽ tăng (`<= 2%` tổng đơn ngày là ngưỡng theo dõi).
- **Thời gian trung bình từ lúc gửi phiếu đến khi pha xong** (giữ `OKR-2` trung thực): đảm bảo đồng bộ phiếu ngay lập tức không đi kèm tình trạng dồn ứ quầy bar.

## Scope and non-goals

| Mức độ | Phạm vi | Điều kiện / Lý do |
| --- | --- | --- |
| **Làm ngay (V1)** | Bán hàng tại quầy (`Pay-First` mang đi/trả trước & `Pay-Later` ngồi bàn), chọn size/topping/ghi chú, sơ đồ 20 bàn theo khu vực, chuyển/tách/gộp bàn, giảm giá & hủy đơn duyệt PIN 6 số, thanh toán Tiền mặt (tính tiền thối)/VietQR tĩnh/Thẻ ngoài/Kết hợp, in hóa đơn nhiệt 80mm trình duyệt, màn hình pha chế KDS nền tối (Chờ / Đang làm / Xong) & báo hết món, quản lý menu/nhân sự 4 vai trò, mở/chốt ca mù & báo cáo ngày/ca | Đáp ứng 100% nhu cầu vận hành 1 quán cafe độc lập trên **1 app Next.js + Supabase PostgreSQL (Prisma)**, không cần Docker, chạy được nhiều thiết bị và deploy Vercel |
| **Làm sau (Giai đoạn 2)** | Quản lý kho nguyên liệu & trừ định lượng công thức, khách hàng thành viên/tích điểm, kết nối GrabFood/ShopeeFood, khách tự quét QR tại bàn gọi món, hóa đơn điện tử thuế, đồng bộ đa chi nhánh | Kích hoạt khi quán mở chi nhánh 2 hoặc đạt `>= 200 đơn/ngày` cần quản trị kho sâu |
| **Không bao giờ làm trong sáng kiến này (Never)** | Nền tảng SaaS cho nhiều chuỗi khác nhau (multi-tenant), cổng thanh toán thẻ/ví tích hợp hai chiều tự động qua phần cứng POS ngân hàng ở V1, chế độ bán ngoại tuyến kéo dài bằng IndexedDB (khi mất điện/mạng chỉ dùng ghi giấy và khai báo cuối ca) | Giữ V1 gọn nhẹ, tin cậy và dễ bảo trì cho 1 cửa hàng |

## Invariants

- **INV-1 — Mở ca trước khi bán:** The POS service shall require an active open `Shift` before creating or settling any `Order`.
- **INV-2 — Tiền nguyên VND và ảnh chụp giá:** The ordering service shall compute amounts in integer VND and store immutable unit price snapshots on every `OrderItem`.
- **INV-3 — Chặn món hết hàng:** IF a `MenuItem` or `Modifier` is marked unavailable, THEN the ordering service shall reject adding that item to any new `Order`.
- **INV-4 — Duyệt PIN và lý do hủy giảm:** IF a `Cashier` applies a discount or voids a submitted `Order`, THEN the server shall require `Manager` or `Owner` PIN approval and reason.
- **INV-5 — Cô lập quyền pha chế:** IF a `Barista` session requests payment, user administration, or financial report endpoints, THEN the backend handler shall reject the request with HTTP 403.
- **INV-6 — Bảo toàn sổ sách:** The persistence service shall reject hard deletion of any paid `Order`, closed `Shift`, or `AuditLog` record.

## Shared nouns and seams

| Danh từ dùng chung | Ý nghĩa nghiệp vụ | Trạng thái chính | Hệ thống lưu trữ |
| --- | --- | --- | --- |
| **User** | Tài khoản nhân sự quán gồm 4 vai trò `OWNER`, `MANAGER`, `CASHIER`, `BARISTA` | `ACTIVE`, `LOCKED` | Supabase PostgreSQL (`users`) |
| **Category** | Nhóm thực đơn (`Cà phê phin`, `Espresso`, `Trà trái cây`, `Đá xay`, `Bánh ngọt`) | `ACTIVE`, `HIDDEN` | Supabase PostgreSQL (`categories`) |
| **MenuItem** | Đồ uống hoặc bánh trên thực đơn kèm mã món và giá gốc VND | `AVAILABLE`, `OUT_OF_STOCK`, `ARCHIVED` | Supabase PostgreSQL (`menu_items`) |
| **SizeOption** | Cỡ ly (`M`, `L`...) kèm phụ phí cộng thêm theo từng `MenuItem` | `ACTIVE`, `INACTIVE` | Supabase PostgreSQL (`size_options`) |
| **Modifier** | Tùy chọn/Topping (`Ít đá`, `Kem muối`, `Trân châu`, `Thêm shot`...) | `AVAILABLE`, `OUT_OF_STOCK` | Supabase PostgreSQL (`modifiers`) |
| **Table** | Bàn phục vụ chia theo khu vực (`Tầng 1`, `Sân vườn`, `Tầng 2`) — 20 bàn | `EMPTY`, `OCCUPIED` | Supabase PostgreSQL (`tables`) |
| **Shift** | Ca làm việc thu tiền mặt tại quầy | `OPEN`, `CLOSED` | Supabase PostgreSQL (`shifts`) |
| **Order** | Đơn gọi món mã `ORD-YYYYMMDD-NNNN` (`PAY_FIRST` hoặc `PAY_LATER`) | `SUBMITTED`, `PAID`, `VOIDED` | Supabase PostgreSQL (`orders`) |
| **OrderItem** | Từng dòng món trong đơn kèm trạng thái pha chế và ảnh chụp giá | `QUEUED`, `IN_PROGRESS`, `DONE`, `VOIDED` | Supabase PostgreSQL (`order_items`) |
| **Payment** | Bản ghi thanh toán theo phương thức (`CASH`, `VIETQR`, `CARD`) hỗ trợ trả kết hợp | Snapshot theo `Order` | Supabase PostgreSQL (`payments`) |
| **AuditLog** | Nhật ký bất biến ghi lại hủy đơn, giảm giá, khóa tài khoản, sai PIN, đóng ca | Append-only | Supabase PostgreSQL (`audit_logs`) |

```mermaid
erDiagram
  User ||--o{ Shift : "opens / closes"
  User ||--o{ Order : "creates"
  Shift ||--o{ Order : "collects"
  Category ||--o{ MenuItem : "groups"
  MenuItem ||--o{ SizeOption : "has"
  Table ||--o{ Order : "hosts"
  Order ||--|{ OrderItem : "contains"
  MenuItem ||--o{ OrderItem : "ordered as"
  OrderItem }o--o{ Modifier : "includes"
  Order ||--o{ Payment : "settled by"
```

**Điểm tiếp giáp ngoài (Seams):**
- **Cơ sở dữ liệu & Kiến trúc 1 khối:** Toàn bộ giao diện web và API chạy chung trong **1 ứng dụng Next.js App Router + Supabase PostgreSQL (Prisma 7)**, hỗ trợ kết nối nhiều thiết bị đồng thời và deploy Vercel không cần Docker.
- **Máy in hóa đơn nhiệt 80mm:** In trực tiếp từ trình duyệt bằng `@media print` khổ `80mm` tại quầy thu ngân (`[ASSUMPTION: Máy tính quầy cài sẵn driver máy in 80mm mặc định]`).
- **Thanh toán chuyển khoản VietQR & Thẻ:** Hiển thị mã VietQR tĩnh theo số tiền và mã `ORD-...` để khách quét, Thu ngân xác nhận thủ công; máy quẹt thẻ ngoài nhập mã tham chiếu thủ công.

## Journeys

- **UJ-1 — Bán hàng mang đi / Trả trước tại quầy:** Thu ngân chọn món, size, topping, ghi chú (`E01`, `E02`) → chọn chế độ `Mang đi` hoặc `Trả trước` → thu Tiền mặt (tính tiền thối), VietQR hoặc Thẻ (`E02`) → in hóa đơn 80mm và tự động đẩy phiếu sang màn hình KDS (`E02`, `E03`).
- **UJ-2 — Ngồi bàn trả sau & Chuyển/Tách/Gộp bàn:** Thu ngân chạm vào bàn trống trên sơ đồ 20 bàn (`E01`) → gọi món gửi pha chế (`E02`, `E03`) → có thể gọi thêm món, chuyển bàn, tách món sang bàn trống hoặc gộp 2 bàn (`E02`) → áp dụng giảm giá hoặc hủy đơn có duyệt PIN (`E02`) → thu tiền khi khách ra về và giải phóng bàn (`E02`).
- **UJ-3 — Pha chế KDS & Báo hết món:** Pha chế đăng nhập nhận ngay màn hình KDS nền tối (`E01`, `E03`) → nhận phiếu món mới theo thứ tự FIFO kèm bộ đếm thời gian (`E03`) → chạm đổi `Chờ → Đang làm → Xong` để quầy thu ngân thấy tiến độ (`E03`) → chạm 1 lần để báo hết món khi nguyên liệu vừa cạn (`E01`, `E03`).
- **UJ-4 — Quản trị & Chốt ca đối soát:** Thu ngân mở ca đầu ngày nhập tiền đầu két (`E04`) → cuối ca thực hiện **Chốt ca mù** (nhập tiền thực đếm trước khi hiện sổ sách hệ thống và chênh lệch) và bàn giao các bàn trả sau còn đang ngồi sang ca kế tiếp (`E04`) → Quản lý/Chủ quán xem báo cáo doanh thu ngày/ca/phương thức, món bán chạy, đơn đã hủy và nhật ký `AuditLog` (`E04`).

```mermaid
flowchart TD
  A["Mở ca làm việc (E04)"] --> B["Thu ngân chọn Bàn / Mang đi & Món (E01, E02)"]
  B --> C{"Trả trước hay Trả sau?"}
  C -- "Trả trước" --> D["Thu tiền & In bill 80mm (E02)"]
  D --> E["Đẩy phiếu sang KDS (E03)"]
  C -- "Trả sau" --> E
  E --> F["Pha chế KDS: Chờ -> Đang làm -> Xong (E03)"]
  F --> G["Thu tiền bàn mở & In bill 80mm (E02)"]
  G --> H["Chốt ca mù & Báo cáo doanh thu (E04)"]
```

## Capabilities Matrix

| ID | Năng lực sản phẩm | Epic sở hữu | OKR thúc đẩy |
| --- | --- | --- | --- |
| **CAP-1** | Khởi tạo nền tảng Next.js + Supabase PostgreSQL (Prisma), xác thực phiên 4 vai trò + PIN 6 số, quản trị thực đơn VND & sơ đồ 20 bàn | `E01` | `OKR-1`, `OKR-4` |
| **CAP-2** | Lên đơn tại quầy POS (Pay-First/Pay-Later), chuyển/tách/gộp bàn, giảm giá/hủy duyệt PIN và thanh toán đa phương thức + in 80mm | `E02` | `OKR-1`, `OKR-3`, `OKR-4` |
| **CAP-3** | Màn hình quầy pha chế KDS nền tối đồng bộ thời gian thực trạng thái món và nút báo hết món 1 chạm | `E03` | `OKR-2` |
| **CAP-4** | Mở ca, chốt ca mù đối soát tiền mặt và giải trình chênh lệch | `E04` | `OKR-3` |
| **CAP-5** | Báo cáo doanh thu theo ngày/ca/phương thức thanh toán, món bán chạy, đơn đã hủy và `AuditLog` | `E04` | `OKR-3`, `OKR-4` |

## Epic map

Các epic được cắt theo chiều dọc khả chuyển hoàn chỉnh — **bắt đầu từ `E01`** vì `E01` dựng nền tảng Next.js + Supabase PostgreSQL (Prisma), xác thực 4 vai trò và dữ liệu thực đơn/20 bàn làm khung xương cho toàn hệ thống.

### E01: Nền tảng, Đăng nhập 4 vai trò, Thực đơn & Sơ đồ 20 bàn
- **Sở hữu:** `CAP-1` — Thúc đẩy `OKR-1`, `OKR-4` — Phụ thuộc: Không có (đi đầu tiên).
- **Cung cấp:** Khung ứng dụng 1 khối Next.js App Router + Supabase PostgreSQL (Prisma) + dữ liệu seed quán cafe 20 bàn, đăng nhập session `HttpOnly` theo 4 vai trò (`OWNER`, `MANAGER`, `CASHIER`, `BARISTA`), quản trị nhân sự + mã PIN 6 số, quản trị danh mục/món/size/topping/bật-tắt hết món bảo toàn hóa đơn cũ, và giao diện sơ đồ 20 bàn tông nâu cà phê & kem.
- **Kiểm chứng xong:** Kết nối trực tiếp Supabase không cần Docker; 4 vai trò đăng nhập đúng phạm vi quyền (`BARISTA` bị chặn API quản trị/thu tiền theo `INV-5`), bật hết món khóa chọn món ở đơn mới và sơ đồ 20 bàn hiển thị đúng theo khu vực.
- **Saved for this epic:** Phong cách ấm áp tối giản tông nâu cà phê & kem (riêng màn hình KDS dùng nền tối tương phản cao); toàn bộ stack chạy trong 1 app Next.js + Supabase PostgreSQL.

### E02: Bán hàng POS, Tách/Gộp bàn & Thanh toán 80mm
- **Sở hữu:** `CAP-2` — Thúc đẩy `OKR-1`, `OKR-3`, `OKR-4` — Phụ thuộc: `E01` (`User`, `MenuItem`, `SizeOption`, `Modifier`, `Table`) + cổng kiểm tra ca mở (`INV-1`).
- **Cung cấp:** Màn hình bán hàng POS tối ưu thao tác nhanh `<= 30 giây`, chế độ Trả trước & Ngồi bàn trả sau, gọi thêm món, chuyển/tách/gộp bàn, giảm giá và hủy đơn kèm xác thực PIN 6 số + lý do (`AuditLog`), thanh toán Tiền mặt (nút tiền nhanh + tính tiền thối)/VietQR/Thẻ/Kết hợp và in hóa đơn 80mm qua trình duyệt.
- **Kiểm chứng xong:** Thu ngân tạo đơn 3 món có size/topping, thanh toán hoặc mở bàn dưới 30 giây; sửa giá món sau đó không làm sai hóa đơn cũ (`INV-2`); mọi giảm giá/hủy đơn đều yêu cầu PIN + lý do khi ở vai trò Thu ngân (`INV-4`).
- **Saved for this epic:** Giai đoạn `E02` dùng kiểm tra ca mở tối thiểu (`Shift` đang `OPEN` từ seed hoặc tạo nhanh) để không bị chặn bởi quy trình chốt ca ở `E04`; Quản lý (`MANAGER`) được duyệt mức giảm giá tối đa `<= 20%`, trên `20%` bắt buộc PIN của Chủ quán (`OWNER`).

### E03: Quầy pha chế KDS & Đồng bộ thời gian thực
- **Sở hữu:** `CAP-3` — Thúc đẩy `OKR-2` — Phụ thuộc: `E01`, `E02` (`Order`, `OrderItem`, `MenuItem`).
- **Cung cấp:** Màn hình KDS nền tối tương phản cao dành cho máy tính bảng quầy bar, nhận phiếu mới theo FIFO trong `<= 2 giây` (qua SSE / polling nhẹ tích hợp trong Next.js), đồng hồ đếm thời gian chờ, nút 1 chạm chuyển `Chờ → Đang làm → Xong` phản hồi lại POS, hiển thị cảnh báo nếu đơn bị hủy, và ngăn kéo báo hết món 1 chạm.
- **Kiểm chứng xong:** Tạo đơn ở tab POS thấy phiếu xuất hiện ngay ở tab KDS trong `<= 2 giây`; Pha chế bấm `Xong` thì bên POS thấy món đã xong; tắt hết món ở KDS thì POS lập tức khóa món đó (`INV-3`).
- **Saved for this epic:** Màn hình KDS dùng chế độ tối tương phản cao riêng biệt để đọc rõ dưới ánh đèn quầy pha chế.

### E04: Quản lý ca, Chốt ca mù & Báo cáo kiểm soát
- **Sở hữu:** `CAP-4`, `CAP-5` — Thúc đẩy `OKR-3`, `OKR-4` — Phụ thuộc: `E01`, `E02` (`Shift`, `Order`, `Payment`, `AuditLog`).
- **Cung cấp:** Quy trình Mở ca nhập tiền đầu két, **Chốt ca mù** (nhập tiền thực đếm trước khi hệ thống hé lộ tiền sổ sách & chênh lệch, bắt buộc giải trình nếu lệch `> 10.000 đ`), báo cáo doanh thu theo ngày/ca/phương thức thanh toán, thống kê món bán chạy, danh sách đơn đã hủy kèm lý do/người duyệt và nhật ký `AuditLog` bất biến.
- **Kiểm chứng xong:** Không có ca mở thì POS từ chối tạo/thu tiền đơn (`INV-1`); chốt ca mù tính đúng chênh lệch tiền mặt theo tổng thanh toán `CASH`; Thu ngân và Pha chế bị chặn khỏi báo cáo doanh thu (`INV-5`).
- **Saved for this epic:** Báo cáo dùng múi giờ `Asia/Ho_Chi_Minh` và đơn vị tiền tệ nguyên VND; cho phép đóng ca khi vẫn còn bàn trả sau đang mở và bàn giao danh sách bàn đang mở sang ca kế tiếp.

## Deferred decisions and risks

| ID | Câu hỏi / Quyết định để ngỏ | Người quyết định | Khi nào cần chốt |
| --- | --- | --- | --- |
| **OQ-3 — Ngưỡng màu SLA thẻ KDS** | Mức cảnh báo thời gian chờ trên phiếu KDS mặc định là `5 phút` vàng / `10 phút` đỏ có khớp tốc độ pha chế của quán không? | Chủ quán + Pha chế | Trước khi code `E03` (`[ASSUMPTION: 5 phút vàng / 10 phút đỏ]`) |

**Các giả định mặc định không chặn thiết kế (`[ASSUMPTION]`):**
- **Ngưỡng số liệu `OKR-1`..`OKR-4`:** Dùng làm mức sàn V1 và tinh chỉnh sau 14 ngày vận hành thực tế tại quán.
- **In nhiệt 80mm & VietQR:** Dùng trình duyệt kèm driver máy in 80mm mặc định tại quầy và xác nhận chuyển khoản thủ công ở V1.

| Rủi ro toàn sáng kiến | Cách giảm thiểu |
| --- | --- |
| **Nghẽn kết nối hoặc cạn pool trên Supabase Serverless** | Tách `DATABASE_URL` qua Supabase Supavisor Transaction Pooler cho runtime và `DIRECT_DATABASE_URL` cho Prisma migrations |
| **Lộ dữ liệu qua PostgREST công khai mặc định của Supabase** | Bật RLS deny-all cho `anon` và `authenticated` trên toàn bộ bảng; mọi thao tác chỉ đi qua Next.js server |
| **Mạng Wi-Fi quán chập chờn gây bấm đúp tạo 2 đơn** | Dùng khóa idempotency ở phía server theo thao tác gửi đơn và vô hiệu hóa nút bấm trong lúc chờ phản hồi |
