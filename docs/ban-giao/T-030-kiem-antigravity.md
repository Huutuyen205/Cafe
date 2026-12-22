# Phiếu kiểm tra độc lập T-030 ngày 23/12/2026

**Task:** T-030 (kiểm tra độc lập API pha chế KDS và luồng sự kiện SSE)  
**Từ:** Antigravity | **Đến:** Claude  
**Phạm vi:** chỉ kiểm tra độc lập, không sửa `src/`, `tests/`, `prisma/` hay các tài liệu khác; không commit; chỉ tạo phiếu này và chạy các kịch bản tạm trong `.local-db/` (`.local-db/qa-t030-http.mjs`, `.local-db/qa-t030-browser-sse.mjs`, `.local-db/qa-t030-tc034.mjs`, `.local-db/qa-t030-tc036.mjs`).  
**Môi trường:** `npm run dev:local -- --port 3217` (PostgreSQL cục bộ `.local-db/dev`, cơ sở dữ liệu `cafe_local`), tài khoản thử từ `.local-db/tai-khoan-thu.json` (không in mật khẩu hay PIN). Trình duyệt thật: trình duyệt nhúng Orca. Đã đóng toàn bộ tab trình duyệt (`tabs: []`), dừng máy chủ và PostgreSQL cục bộ (`PG_COUNT=0 LISTEN3217=0 LISTEN3218=0`).

---

## Kết quả từng mục (1..6)

### 1. Hàng đợi FIFO, đơn trả trước đã thu, gọi thêm lượt mới, không lộ tiền và phân quyền — **Đạt**
- Tạo lần lượt 3 lượt trên HTTP thật: đơn trả sau `ORD-20261223-0032` lượt 1 (`DINE_IN`), đơn trả trước đã thu tiền mặt `ORD-20261223-0033` lượt 1 (`TAKEAWAY`, `status: PAID`), và gọi thêm món vào đơn trả sau `ORD-20261223-0032` thành lượt 2.
- `GET /api/v1/kds/queue` (vai `BARISTA`) trả đúng thứ tự FIFO theo `sentAt`: `["ORD-20261223-0032#b1", "ORD-20261223-0033#b1", "ORD-20261223-0032#b2"]`.
- Đơn trả trước `PAID` vẫn vào hàng đợi với `serviceType: TAKEAWAY`, `tableName: null`, đủ ghi chú (`"Ít ngọt"`), kích cỡ, topping, `acked: false`; sau khi pha `IN_PROGRESS → DONE` biến khỏi hàng đợi và `GET /api/v1/orders/:id` phản ánh `["DONE", "DONE"]`.
- Quét toàn bộ JSON trả về của `GET /api/v1/kds/queue`: **`0` trường lộ tiền** (`price`, `total`, `amount`, `payment`, `discount`, `subtotal`, `changeAmount`, `receivedAmount`).
- `GET /api/v1/kds/queue?since=<cursor>` khi hàng đợi không đổi trả `{ changed: false, cursor, tickets: [] }`.
- `POST /api/v1/kds/ack` (TC-035): gửi đồng thời 3 yêu cầu trên 2 món của đơn `PAID` chỉ ghi nhận lần đầu (tổng `acked = 2`), gửi lặp lại bằng `OWNER` trả `{ acked: 0 }`.
- Phân quyền:
  - `CASHIER` bị `403` ở cả 4 tuyến: `GET /kds/queue` (`403`), `PATCH /kds/items` (`403`), `POST /kds/ack` (`403`), `PATCH /catalog/items/:id/availability` (`403`).
  - Không có phiên đăng nhập bị `401` ở cả 4 tuyến KDS và `GET /events/stream` (`401`).
  - `OWNER`, `MANAGER`, `BARISTA` đều gọi `GET /kds/queue` thành công (`200`).

### 2. Một chạm từng món và cả phiếu, đi lùi, bấm hai lần, trộn dòng sai và đồng bộ tiến độ — **Đạt**
Thử trên đơn 3 món (`id0`, `id1`, `id2`):
- **Bỏ bước** (`QUEUED → DONE`): `409 INVALID_TRANSITION`.
- **Một chạm từng món:** `id0` từ `QUEUED → IN_PROGRESS` (`200`) rồi `IN_PROGRESS → DONE` (`200`).
- **Bấm hai lần:** `IN_PROGRESS → IN_PROGRESS` trả `409 INVALID_TRANSITION`; `DONE → DONE` trả `409 INVALID_TRANSITION`.
- **Đi lùi:** `DONE → IN_PROGRESS` trả `409 INVALID_TRANSITION`; gửi trạng thái không hợp lệ theo schema (`QUEUED`, `VOIDED`) trả `400`.
- **Trộn dòng sai (nguyên tử — không ghi một phần):**
  - Trộn `[id0 (IN_PROGRESS), id1 (QUEUED), id2 (QUEUED)]` sang `IN_PROGRESS` → `409 INVALID_TRANSITION`; kiểm tra lại `GET /api/v1/orders/:id` xác nhận `id1`, `id2` vẫn giữ nguyên `QUEUED`.
  - Trộn `[id0 (IN_PROGRESS), id1 (QUEUED)]` sang `DONE` → `409 INVALID_TRANSITION`; `id0` vẫn giữ nguyên `IN_PROGRESS`.
  - Trộn `[id0, "khong-ton-tai"]` sang `DONE` → `404 NOT_FOUND`; `id0` vẫn giữ nguyên `IN_PROGRESS`.
- **Một chạm cả phiếu & bấm đồng thời:** 4 yêu cầu cùng chuyển `[id1, id2]` sang `IN_PROGRESS` đồng thời trả đúng `[200, 409, 409, 409]`; sau đó một chạm chuyển `[id1, id2]` sang `DONE` trả `200`.
- **`GET /api/v1/orders/:id`:** khớp chính xác trạng thái từng món sau mọi bước (`QUEUED`, `IN_PROGRESS`, `DONE`) và `order.version` không bị thay đổi bởi thao tác KDS.

### 3. Hủy món khi đang pha, hủy món cuối, gộp đơn có món hủy — **Đạt**
- **Hủy món khi đang pha:** chuyển `item3a0` sang `IN_PROGRESS` rồi Quản lý hủy (`POST /orders/:id/items/:itemId/void` → `200`). Trên `GET /kds/queue`, món hủy vẫn hiện với `status: VOIDED`, `voidedAt != null`, `acked: true`. Pha chế thử chuyển sang `DONE` hoặc `IN_PROGRESS` đều bị chặn `409 INVALID_TRANSITION`.
- **Hủy món cuối của phiếu:** hủy nốt món còn lại (`item3a1`) → đơn chuyển `VOIDED`, bàn trống, nhưng phiếu toàn món `VOIDED` vẫn hiện trên `GET /kds/queue` (cả 2 dòng `VOIDED`, `acked: true`, `voidedAt != null`). Thử hoàn thành `item3a1` trả `409 INVALID_TRANSITION`.
- **Gộp đơn có món hủy:** đơn nguồn có 3 món đã ACK (`src0` đang `IN_PROGRESS`, `src1` `QUEUED`, `src2` bị `VOIDED`) gộp vào đơn đích (có 1 món lượt 1). Sau khi gộp (`200`):
  - Đơn nguồn (`MERGED`) vẫn hiện phiếu riêng chứa món hủy `src2` (`status: VOIDED`, `acked: true`). Thử hoàn thành `src2` trả `409 INVALID_TRANSITION`.
  - Đơn đích nhận thêm lượt 2 chứa `src0` (`IN_PROGRESS`, `acked: true`) và `src1` (`QUEUED`, `acked: true`), xếp theo FIFO `sentAt` (lượt 2 đứng trước lượt 1 vì đơn nguồn tạo sớm hơn đơn đích).
  - Không có mã món nào bị nhân đôi hay mất trên toàn bộ hàng đợi.

### 4. SSE trong trình duyệt thật (API-43) — **Đạt**
Chạy trên trình duyệt nhúng Orca, đăng nhập thật vai `BARISTA` qua biểu mẫu `/login` (điền mật khẩu bằng `--value-stdin`), tạo `new EventSource('/api/v1/events/stream')` trên trang:
- **Nhận đúng tên sự kiện và payload `{}`:**
  - Sau tạo đơn (`POST /api/v1/orders`): nhận `order.changed({})`, `kds.changed({})`, `floor.changed({})`.
  - Sau đổi trạng thái (`PATCH /api/v1/kds/items` sang `IN_PROGRESS` rồi `DONE`): nhận đủ `kds.changed({})`, `order.changed({})` cho mỗi lần đổi.
  - Sau báo hết món (`PATCH /api/v1/catalog/items/:id/availability`): nhận `catalog.changed({})` (đã bật lại `available: true` ngay sau khi kiểm tra).
- **Mở và đóng tab nhiều lần, không treo:** mở và đóng **8 tab trình duyệt thật** (5 tab mở/đóng tuần tự, mỗi vòng `1.971–2.615 ms` + 3 tab mở song song rồi đóng) đều nối `EventSource` tới trạng thái `OPEN`. Ngay sau khi đóng hết, `GET /api/v1/health` và `GET /api/v1/kds/queue` phản hồi trong **`49,8 ms`**, ứng dụng không treo.
- **Thu hồi phiên bằng đăng xuất (`POST /api/v1/auth/logout`):**
  - Trong trình duyệt (không gọi `es.close()`): kết nối bị máy chủ đóng ở nhịp kiểm phiên 15 giây với sự kiện lỗi đầu tiên sau **`8.120 ms`**, sau nhịp tự nối lại `retry: 3000` nhận `401` và chuyển hẳn sang `EventSource.CLOSED (readyState = 2)` sau **`11.175 ms`**.
  - Đo bổ sung luồng HTTP SSE thô đăng xuất ngay sau khi mở kết nối: máy chủ tự đóng luồng sau **`15.016 ms`** (khớp nhịp kiểm phiên 15 giây).

### 5. TC-034: Hai tiến trình cùng cơ sở dữ liệu và tải lại định kỳ — **Đạt**
Đã chạy thật **không sửa mã nguồn** với 2 tiến trình máy chủ tách biệt cùng kết nối cơ sở dữ liệu PostgreSQL cục bộ `cafe_local` (`.local-db/dev/pg`):
- **Tiến trình A:** `http://127.0.0.1:3217` (`npm run dev:local -- --port 3217`)
- **Tiến trình B:** `http://127.0.0.1:3218` (`node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3218` dùng bản build `.next` sẵn có)
- **Kết quả thực chạy:**
  - Khi Thu ngân tạo đơn mới trên **tiến trình B**: SSE mở trên tiến trình B nhận đủ `["order.changed", "kds.changed", "floor.changed"]`; SSE mở trên **tiến trình A** nhận `[]` (xác nhận đúng giới hạn SSE chỉ truyền trong 1 tiến trình máy chủ như đã nêu trong bàn giao T-030).
  - Sau 1,5 giây, tải lại định kỳ `GET /api/v1/kds/queue?since=<cursor cũ>` trên **tiến trình A** trả `changed: true`, thấy đúng phiếu mới từ tiến trình B (`1` phiếu, `2` món), không mất và không nhân đôi phiếu; gọi lại với `cursor` mới trả `{ changed: false, tickets: [] }`.
  - Khi Pha chế trên **tiến trình B** chuyển món sang `IN_PROGRESS` và báo hết/bật lại món `BN01`: tải lại định kỳ trên **tiến trình A** (`GET /kds/queue?since=...` và `GET /catalog`) cập nhật đúng cả trạng thái món đang pha lẫn trạng thái `OUT_OF_STOCK` / `AVAILABLE`.
  - Ngắt SSE trên tiến trình A, hoàn thành đơn, gửi lại `cursor` cũ trả hàng đợi sạch không còn phiếu cũ trên cả hai tiến trình; nối lại SSE trên A nhận lại sự kiện `catalog.changed` bình thường.

### 6. TC-036 mức API: 200 lượt SSE và 200 lượt tải lại 1,5 giây — **Đạt**
Chạy 5 luồng Thu ngân gửi đơn song song (mỗi chế độ 200 lượt đơn trả trước mang đi `BN01`, hoàn thành dọn đơn ngoài cửa sổ đo để hàng đợi thực tế và không làm quá tải máy), đo từ thời điểm bắt đầu gửi `POST /api/v1/orders` đến lúc `GET /api/v1/kds/queue` trả phiếu và hoàn tất `POST /api/v1/kds/ack`:

| Chế độ (200 lượt, 5 luồng song song) | Tổng thời gian | Thiếu ACK | Chỉ số đo | p50 | p95 | Lớn nhất | Số lượt > 2 giây |
|---|---:|---:|---|---:|---:|---:|---:|
| **SSE** (`event: kds.changed`) | 12,54 giây | 0 | Gửi đơn → `GET /kds/queue` trả phiếu | 161,8 ms | 252,3 ms | 408,0 ms | **0 / 200** |
| | | | Gửi đơn → hoàn tất `POST /kds/ack` | 200,7 ms | 297,2 ms | 531,9 ms | **0 / 200** |
| | | | *(Phụ) Sau 201 → hoàn tất ACK* | 88,9 ms | 130,1 ms | 181,4 ms | 0 / 200 |
| **Tải lại 1,5 giây** (polling) | 60,49 giây | 0 | Gửi đơn → `GET /kds/queue` trả phiếu | 1.219,1 ms | 1.353,6 ms | 1.390,7 ms | **0 / 200** |
| | | | Gửi đơn → hoàn tất `POST /kds/ack` | 1.250,8 ms | 1.388,2 ms | 1.422,2 ms | **0 / 200** |
| | | | *(Phụ) Sau 201 → hoàn tất ACK* | 1.176,6 ms | 1.328,7 ms | 1.371,3 ms | 0 / 200 |

- Cả hai chế độ đều đạt **`200/200` lượt ≤ 2 giây** (vượt mục tiêu `≥ 199/200` của TC-036), `0` lượt thiếu ACK.
- *Ghi chú đo đạc:* ở chế độ tải lại 1,5 giây, mỗi luồng chờ ACK ngay tại nhịp poll trước rồi đợi ngẫu nhiên `0–250 ms` mới gửi đơn kế tiếp nên phân bố thiên về trường hợp xấu (gửi ngay sau nhịp poll vừa qua), nhưng độ trễ lớn nhất tới lúc ACK vẫn chỉ `1.422,2 ms < 2.000 ms`.

---

## Lệnh đã chạy và kết quả

1. `npm run dev:local -- --port 3217` — khởi động thành công `http://127.0.0.1:3217` (PostgreSQL cục bộ `cafe_local`); dừng sạch cuối phiên bằng tín hiệu `stop`.
2. `node .local-db/qa-t030-http.mjs` — mã thoát `0` (17 giây), đạt mục 1, 2, 3.
3. `node .local-db/qa-t030-browser-sse.mjs` — mã thoát `0` (59 giây), đạt mục 4 trên trình duyệt thật Orca.
4. `node .local-db/qa-t030-tc034.mjs` — mã thoát `0` (<10 giây), đạt mục 5 (2 tiến trình `:3217` và `:3218` dùng chung DB cục bộ).
5. `node .local-db/qa-t030-tc036.mjs` — mã thoát `0` (1 phút 14 giây), đạt mục 6 (400 lượt tổng cộng: 200 SSE + 200 polling 1,5 giây).
6. Kiểm tra dọn dẹp sau cùng: `PG_COUNT=0 LISTEN3217=0 LISTEN3218=0`, `orca tab list --json` trả `tabs: []`.

---

## Lỗi phát hiện

- **Không phát hiện lỗi nào thuộc phạm vi T-030.**

## Phần chưa thử

- Mốc ẩn món hủy sau đúng 10 phút (`9:59` còn hiện, `10:00` biến mất) chưa chờ 10 phút đồng hồ thực qua HTTP (đã có integration test truyền tham số thời gian `now` kiểm tra trong `tests/integration/kds.test.ts`).
- Thu hồi kết nối SSE do tài khoản bị khóa (`LOCKED`) hoặc đổi vai trò chưa thử riêng qua HTTP (mục 4 kiểm tra thu hồi bằng đăng xuất).
- Giao diện màn hình KDS `/kds` (TC-031 màu cảnh báo 5 phút / 10 phút ở `1024×768` và thao tác chạm trực tiếp) thuộc phạm vi T-031, chưa nằm trong T-030.
- Ở TC-034, hai tiến trình chạy theo cặp `dev:local` (`:3217`) và `next start` (`:3218`) với phiên đăng nhập riêng trên từng tiến trình (do `dev:local` sinh `SESSION_SECRET` ngẫu nhiên trong bộ nhớ), dùng chung một cơ sở dữ liệu PostgreSQL cục bộ.

## Kết luận

- **Đạt** — Cả 6/6 mục kiểm tra độc lập T-030 qua HTTP thật, trình duyệt thật và 2 tiến trình đều đạt với số liệu đo đạc rõ ràng, không phát hiện lỗi mới.
