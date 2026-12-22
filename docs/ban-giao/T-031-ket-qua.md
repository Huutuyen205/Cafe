# Bàn giao T-031: Màn hình pha chế KDS (`/kds`) và nối luồng sự kiện SSE vào `/pos`, `/tables`

- **Task:** T-031 | **Từ:** Antigravity | **Đến:** Claude (review và kiểm độc lập)
- **Ngày:** 23/12/2026
- **Phục vụ:** SCR-05, E03-REQ-01..07, BR-16, INV-3, INV-5, DEC-013, DEC-018, DEC-036, TC-029..036.

## Đã làm

- **Quy tắc thuần (`src/modules/kds/client-policy.ts`):** tách toàn bộ logic thuần có unit test gồm tính độ lệch đồng hồ `serverTime`, mốc cảnh báo `5:00` (vàng) / `10:00` (đỏ), ẩn món hủy đúng `10:00` theo giờ máy chủ, chọn món một chạm từng món và cả phiếu (còn `QUEUED` chỉ gửi `QUEUED`, xong hết `QUEUED` mới gửi `IN_PROGRESS`, không gộp hai bước), chia lô tối đa 50 món, gom danh sách món chưa ACK, phát hiện phiếu mới (bỏ qua lần tải đầu), bộ gom sự kiện tải lại (`createCoalescedReloader` gom chuỗi sự kiện sát nhau thành 1 lần tải và chạy thêm đúng 1 lần nếu có sự kiện mới lúc đang tải) và lịch chờ nối lại SSE không dồn dập (`4s → 8s → 15s → 30s`).
- **Hook SSE dùng chung (`src/components/events/use-event-stream.ts`):** dùng `addEventListener` theo từng tên sự kiện (`order.changed`, `kds.changed`, `catalog.changed`, `floor.changed`, `shift.changed`), mỗi tab chỉ mở 1 kết nối, tự đóng khi rời trang, đăng xuất (`closeNow`), mất quyền hoặc tab ẩn (`visibilitychange`), tự mở lại và tải ngay khi tab hiện lại. Khi `EventSource` đóng vì lỗi/401 thì dừng hẳn, để polling định kỳ quyết định đăng xuất, và chỉ thử mở lại nhẹ theo backoff nếu API thường vẫn trả `200` (`notifyApiHealthy`).
- **Màn hình KDS `/kds` (`src/app/kds/page.tsx`, `src/components/kds/*`):**
  - Giao diện nền tối tương phản cao (`1024×768` 3 cột, `1280×800` 4 cột, `390×844` 1 cột, mọi nút tối thiểu `44px`, nút thao tác món/phiếu `48px`).
  - Polling dự phòng `1,5 giây` (DEC-013) chạy song song kể cả khi SSE mở; nhãn đồng bộ ghi đúng số thật (`Trực tuyến · dự phòng 1,5s` / `Đồng bộ 1,5s` / `Mất kết nối`).
  - Gửi `since=<cursor>`, khi `changed: false` giữ nguyên phiếu trên màn hình; chặn phản hồi chậm ghi đè dữ liệu mới hoặc thao tác vừa xong bằng `loadSeqRef` + `mutationEpochRef`.
  - Đồng hồ cập nhật mỗi giây cô lập trong lá `KdsElapsedClock` dùng chung 1 bộ đếm (`kds-clock.ts`), thẻ phiếu bọc `React.memo` chỉ dựng lại khi vượt mốc `5:00` / `10:00` nên không dựng lại cả hàng đợi mỗi giây; mọi mốc kèm cả màu lẫn chữ/biểu tượng (`Đang chờ`, `⚠ Chờ ≥ 5p`, `⛔ Trễ ≥ 10p`, `✕ ĐÃ HỦY — KHÔNG PHA`), hiệu ứng tôn trọng `prefers-reduced-motion`.
  - Khóa riêng từng nút đang gửi, không cập nhật trạng thái lạc quan trước khi máy chủ xác nhận; xử lý `409 INVALID_TRANSITION`, `404`, mất mạng/hết giờ chờ bằng thông báo nhẹ và tải lại hàng đợi thật; `401` chuyển `/login`, `403` xác minh lại quyền qua `/auth/me`.
  - Báo nhận (`POST /kds/ack`) chạy nền chỉ cho món `acked: false` của phiếu đã dựng lên màn hình khi tab đang hiện, lỗi tự thử lại ở lần tải sau.
  - Hiệu ứng phiếu mới + âm báo Web Audio có nút bật/tắt (mặc định tắt), không báo ở lần tải đầu.
  - Ngăn kéo **"Báo hết món / Topping"** (`out-of-stock-drawer.tsx`) dùng `useModalFocus`, tự tải lại khi có `catalog.changed`, xử lý `409 ITEM_ARCHIVED`, tuyệt đối không hiển thị giá hay tiền.
  - Cô lập quyền `BARISTA` (`INV-5`): không hiện bất kỳ liên kết nào sang `/pos`, `/tables`, `/shift`, `/admin/*`; `CASHIER` vào `/kds` bị chuyển về `/pos`.
- **Nối SSE vào `/pos` và `/tables`:** gắn `useEventStream` gọi lại `loadPosData('poll')` (POS) và `fetchFloor('poll')` (sơ đồ bàn), giữ nguyên polling `2 giây`, nhãn `Trực tuyến · dự phòng 2s` / `Đồng bộ 2s`, bảo toàn nguyên vẹn cơ chế chống ghi đè (`BUG-025`, `BUG-027`), giỏ nháp và hộp thoại đang mở.
- **Không sửa backend hay database.** Không cần yêu cầu thay đổi backend.

## File đã thêm / sửa

- **Thêm mới:**
  - `src/modules/kds/client-policy.ts`
  - `src/components/events/use-event-stream.ts`
  - `src/components/kds/kds-clock.ts`
  - `src/components/kds/kds-sound.ts`
  - `src/components/kds/kds-ticket-card.tsx`
  - `src/components/kds/out-of-stock-drawer.tsx`
  - `src/components/kds/kds-board.tsx`
  - `tests/kds-client-policy.test.ts`
  - `docs/ban-giao/T-031-ket-qua.md`
- **Đã sửa:**
  - `src/app/kds/page.tsx`
  - `src/app/pos/page.tsx`
  - `src/app/tables/page.tsx`
  - `src/app/globals.css` (bổ sung biến màu trạng thái KDS nền tối và animation tôn trọng `prefers-reduced-motion`)

## Lệnh đã chạy và kết quả

1. `npm run dev:local -- --port 3217` — chạy ứng dụng thật trên PostgreSQL cục bộ `.local-db/dev`, đã dừng sạch trước khi chạy `check-nhanh.mjs` (`PG_COUNT=0 LISTEN3217=0`, `tabs: []`).
2. `node .local-db/qa-t031-e2e.mjs` — **mã thoát `0` (49 giây)**, 2 hồ sơ trình duyệt Orca tách biệt (POS Thu ngân + KDS Pha chế, `0` lỗi console):
   - `CASHIER` vào `/kds` bị chuyển về `/pos`; `BARISTA` không thấy liên kết cấm (`forbiddenLinks: []`), không lộ giá trên `/kds` và trong ngăn kéo `Báo hết món`, âm báo mặc định tắt.
   - Báo hết `BN01` trên KDS → POS khóa trong **`242 ms`** (≤ 2 giây), giữ nguyên giỏ nháp khi SSE tải lại; mở lại `BN01` → POS mở lại trong **`193 ms`**.
   - Hủy món khi đang pha, hủy món cuối (phiếu vẫn hiện `✕ Phiếu hủy`, 0 nút thao tác), gộp đơn có món hủy (giữ phiếu hủy đơn nguồn + đủ 2 lượt ở đơn đích) đều hiện đúng trên `/kds`.
   - Hai màn hình KDS bấm đồng thời cùng món đều hội tụ về `IN_PROGRESS`.
   - Kiểm tra 3 kích thước màn hình: `1024×768` (3 cột, nút nhỏ nhất `44px`, không tràn ngang), `1280×800` (4 cột, `44px`, không tràn ngang), `390×844` (1 cột, `44px`, không tràn ngang).
   - Tải lại trang giữ đồng hồ (`00:03`, không đặt lại); mất mạng giữ nguyên phiếu + hiện banner đỏ và tự hồi phục khi nối lại; hồi quy `/tables` cập nhật `Có khách`/`Trống` trực tiếp qua SSE; đăng xuất từ `/kds` chuyển `/login`, `/auth/me` và `/events/stream` đều trả `401`.
3. `node .local-db/qa-t031-bench-and-clock.mjs` — **mã thoát `0` (1 phút 12 giây)**, tab KDS hiển thị trực tiếp (`--focus`) ở `1024×768`:
   - **20 lượt gửi đơn → hiện trên màn hình `/kds` (SSE bật, tổng 14,08 giây):** `p50 = 230 ms`, `p95 = 372 ms`, lớn nhất = `419 ms`, trên 2 giây = **`0/20`**.
   - **20 lượt gửi đơn → hiện trên màn hình `/kds` (chặn SSE, chỉ polling 1,5 giây, tổng 30,17 giây):** `p50 = 1.040 ms`, `p95 = 1.229 ms`, lớn nhất = `1.244 ms`, trên 2 giây = **`0/20`**.
   - **Đồng hồ giả lập 4 mốc:**
     - `04:59` → `normal`, nhãn `Đang chờ`, nền đầu phiếu `rgb(45, 37, 32)`
     - `05:00` → `warning`, nhãn `⚠ Chờ ≥ 5p`, nền đầu phiếu `rgb(217, 119, 6)`
     - `09:59` → `warning`, nhãn `⚠ Chờ ≥ 5p`, nền đầu phiếu `rgb(217, 119, 6)`
     - `10:00` → `danger`, nhãn `⛔ Trễ ≥ 10p`, nền đầu phiếu `rgb(220, 38, 38)`
4. `node .local-db/check-nhanh.mjs` — **mã thoát `0` (48 giây)**:
   - `generate`: exit `0` (3s)
   - `lint` (`oxlint --deny-warnings`): exit `0` (1s), `0` cảnh báo, `0` lỗi
   - `typecheck` (`tsc --noEmit`): exit `0` (5s)
   - `build` (`next build`): exit `0` (24s), `32/32` trang
   - `unit` (`vitest run`): exit `0` (3s), **10/10 file, 94/94 bài kiểm thử đạt** (gồm 13 bài mới trong `tests/kds-client-policy.test.ts`)
   - `integration` (`vitest.integration.ts`): exit `0` (45s), **18/18 file, 86/86 bài kiểm thử đạt**
5. `git diff --check` — mã thoát `0`.

## Assumption đã chọn

- **A-01 (Điều hướng `OWNER`/`MANAGER` trên `/kds`):** chỉ gắn liên kết tới `/pos`, `/tables`, `/admin/menu`; chưa gắn `/shift` vì trang `/shift` thuộc T-041 (theo DEC-018 tránh liên kết hỏng).
- **A-02 (Nút cả phiếu khi phiếu có lẫn `QUEUED` và `IN_PROGRESS`):** ưu tiên hiển thị `"Làm cả phiếu (N)"` gửi đúng các món `QUEUED`; khi không còn món `QUEUED` mới chuyển sang `"Xong cả phiếu (N)"` gửi đúng các món `IN_PROGRESS` (không gộp 2 bước trong 1 chạm).
- **A-03 (Chống rung lệch đồng hồ `serverTime`):** chỉ cập nhật lại state `clockOffsetMs` nếu độ lệch mới khác giá trị cũ từ `500 ms` trở lên để tránh re-render không cần thiết sau mỗi nhịp polling `1,5s`.
- **A-04 (Nối lại SSE sau khi `EventSource` chuyển `CLOSED`):** chỉ lên lịch mở lại theo bậc `4s → 8s → 15s → 30s` khi vòng polling API thường vẫn trả `200`, tránh gửi dồn dập khi phiên thực sự đã hết `401`.

## Chưa làm / Phần chưa thử / Rủi ro

- **Chưa chờ 10 phút đồng hồ thực trên trình duyệt** để xác minh món hủy biến mất qua mạng (đã kiểm kỹ hàm `isVoidedItemExpired` / `getVisibleKdsTickets` / `getNextVoidExpiryDelayMs` ở unit test tại mốc `9:59` và `10:00` và gắn `setTimeout` đúng hạn trên `KdsBoard`).
- **Âm thanh Web Audio:** đã kiểm mặc định tắt, nút bật/tắt và gọi hàm không phát sinh lỗi JS; chưa kiểm âm lượng thực qua loa vật lý.
- **Lưu ý trình duyệt nền:** ở lần chạy thử đầu tiên khi tab KDS mở phía sau tab khác (không `--focus`), Chromium bóp bộ đếm nền khiến `1/20` lượt chặn SSE lên `4.494 ms` (`p50=974 ms`, `p95=1.368 ms`). Khi tab KDS hiển thị trực tiếp (`--focus`, đúng cách đặt màn hình quầy bar), cả `20/20` lượt đều ≤ `1.244 ms` (`0/20` > 2 giây).
- Các kịch bản tạm để trong `.local-db/` (`qa-t031-e2e.mjs`, `qa-t031-bench-and-clock.mjs`, nằm trong `.gitignore`).

## Cần người nhận chú ý

- Claude review code, kiểm tra lại các trường hợp biên (409 `ITEM_ARCHIVED` trong ngăn kéo báo hết món, thu hồi quyền khi đổi vai trò từ `BARISTA` sang `CASHIER` giữa chừng) và đối chiếu các mục TC-029..036 trên môi trường độc lập.

---

## Vòng sửa 1 (23/12/2026)

Xử lý đủ 4 lỗi từ review vòng 1 của Claude (`BUG-048`, `BUG-049`, `BUG-050`, `BUG-051`), tái hiện trước khi sửa và bổ sung 5 unit test đỏ trên mã cũ trước khi sửa xanh.

### Đã sửa

- **BUG-048 (`src/app/pos/page.tsx`, rà soát thêm `src/app/tables/page.tsx`, `src/components/kds/kds-board.tsx`):**
  - Tái hiện trước khi sửa: làm chậm `GET /api/v1/catalog` và gửi giảm giá sai PIN trong lúc GET đang chạy khiến `pollingBusyRef` kẹt `true`, POS ngừng hoàn toàn polling cho các lượt sau (`http500: slow poll never started`).
  - Sửa bằng hàm `cancelActiveLoad(clearFollowUp)` tại đúng chỗ hủy lần tải (tăng `loadSeqRef`, abort `loadAbortRef`, đặt lại `pollingBusyRef = false`, xóa `sseFollowUpPendingRef` khi cần và `setRefreshing(false)`), áp dụng ở `stopPollingAndHideInMemoryData`, đầu `executeSubmission` và nhánh thành công `executeSubmission` (giữ nguyên `contextEpochRef` và cơ chế `BUG-025`, `BUG-027`).
  - Rà soát tương tự trên `kds-board.tsx` (thêm `cancelActiveLoad(true)` khi thu hồi quyền và trước `fetchQueue('after-mutation')`; chỉ đặt `sseFollowUpPendingRef` từ sự kiện SSE thay vì từ nhịp polling 1,5s) và xác nhận `tables/page.tsx` không có điểm tăng `loadSeqRef` bỏ quên reset `pollingBusyRef`.
- **BUG-049 (`src/modules/kds/client-policy.ts`, `src/components/kds/kds-board.tsx`, `src/components/kds/kds-ticket-card.tsx`):**
  - Tách bộ bảo vệ thuần `createKdsAdvanceGuard` (giữ bằng `useRef` để chặn đồng bộ hai chạm trong cùng lượt dựng, khóa món và khóa phiếu chặn lẫn nhau ngay trong `handleAdvanceItems`, giữ khóa cho tới khi `await fetchQueue('after-mutation')` hoàn tất rồi mới mở, áp dụng thời gian nghỉ `600 ms` kể từ khi nút đổi sang hành động mới sau phản hồi thật của máy chủ, và luôn mở khóa ngay khi tải lại lỗi để không bao giờ kẹt khóa).
- **BUG-050 (`src/components/kds/out-of-stock-drawer.tsx`, `src/modules/kds/client-policy.ts`):**
  - Bổ sung hàm thuần `shouldPollOutOfStockDrawer` và vòng tải lại định kỳ `2 giây` khi ngăn đang mở và SSE không chạy (chỉ chạy khi tab hiện, có mạng, không có thao tác đang lưu và không đang tải).
  - Khi thao tác bật/tắt còn/hết hàng thành công (`200`), tăng `loadSeqRef`, abort `abortRef` và đặt lại `loadingBusyRef = false` để làm mất hiệu lực mọi lần `GET /api/v1/catalog` đã bắt đầu trước đó.
- **BUG-051 (`src/components/kds/kds-board.tsx`, `src/modules/kds/client-policy.ts`):**
  - Bỏ `role="status"` trên nút đồng bộ KDS; cập nhật `aria-label` chứa đầy đủ trạng thái đồng bộ thật.
  - Bổ sung vùng `role="status" aria-live="polite" aria-atomic="true" className="sr-only"` riêng dùng `getKdsConnectionAnnouncement`, chỉ thay đổi nội dung khi trạng thái kết nối thật sự đổi (không kèm dấu giờ, không đọc mỗi 1,5 giây).

### File đã sửa ở vòng sửa 1

- `src/modules/kds/client-policy.ts`
- `src/app/pos/page.tsx`
- `src/components/kds/kds-board.tsx`
- `src/components/kds/kds-ticket-card.tsx`
- `src/components/kds/out-of-stock-drawer.tsx`
- `tests/kds-client-policy.test.ts` (+5 unit test cho BUG-049, BUG-050, BUG-051)
- `docs/ban-giao/T-031-ket-qua.md`

### Lệnh đã chạy và kết quả (vòng sửa 1)

1. `npx vitest run tests/kds-client-policy.test.ts` (trước khi sửa): mã thoát `1` — `5/5` unit test mới đỏ trên mã cũ.
2. `node .local-db/qa-t031-fix1.mjs` (trước khi sửa trên `dev:local --port 3217`): mã thoát `1` — tái hiện thành công `BUG-048` (sau sai PIN, polling POS chết hẳn).
3. `npx vitest run tests/kds-client-policy.test.ts` (sau khi sửa): mã thoát `0` — `18/18` đạt.
4. `node .local-db/qa-t031-fix1.mjs` (sau khi sửa, trình duyệt thật Orca `1024×768`): **mã thoát `0`**:
   - **BUG-048:** sai PIN (`2` lần poll tự động trong 2,6s), `500` (`2` lần poll trong 2,6s), mất mạng (`2` lần poll trong 2,6s) — tất cả đều tự hồi phục polling trong 2 giây.
   - **BUG-049:** chạm đôi cách `50 ms`, `150 ms`, `300 ms` cho cả từng món (`["IN_PROGRESS", "QUEUED"]`) và cả phiếu (`["IN_PROGRESS", "IN_PROGRESS"]`) — cả `6/6` lượt đều chỉ đi đúng 1 bước.
   - **BUG-050:** ngăn báo hết khi chặn SSE tự cập nhật món `BN01` hết hàng qua polling 2 giây; thao tác mở lại thành công không bị `GET /catalog` chậm trước đó ghi đè.
   - **BUG-051:** nút đồng bộ không còn `role="status"`, `aria-label` ghi đúng trạng thái thật; vùng `role="status"` riêng ổn định qua nhịp 1,5 giây và không chứa dấu giờ.
5. `node .local-db/qa-t031-e2e.mjs` (hồi quy ngắn KDS, POS, sơ đồ bàn sau sửa): **mã thoát `0`** (`0` lỗi console, POS khóa món hết trong `209 ms`, mở lại trong `232 ms`, đủ 3 kích thước `1024×768` / `1280×800` / `390×844`).
6. Dừng máy chủ và PostgreSQL (`PG_COUNT=0 LISTEN3217=0`, `tabs: []`) rồi chạy `node .local-db/check-nhanh.mjs`: **mã thoát `0`** (`generate`, `lint` 0 cảnh báo/lỗi, `typecheck`, `build` 32/32 trang, `unit` **99/99**, `integration` **86/86**).
7. `git diff --check`: mã thoát `0`.

### Phần chưa thử ở vòng sửa 1

- Chưa kiểm riêng nhánh `reload` thất bại mở khóa trên UI bằng trình duyệt thật (đã kiểm ở unit test `createKdsAdvanceGuard` với `applyCooldown: false` và đọc trực tiếp nhánh `finally` trong `handleAdvanceItems`).
- Chưa đọc thử bằng trình đọc màn hình vật lý (NVDA/VoiceOver) cho `BUG-051`; đã xác minh thuộc tính DOM `role`, `aria-label`, `aria-live` và tính bất biến của vùng `role="status"` qua các nhịp polling `1,5s`.
