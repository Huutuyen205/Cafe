# Phiếu bàn giao T-050: Sửa lỗi giao diện sau UAT vòng 1

**Task:** T-050 | **Từ:** Antigravity (UX/UI & Frontend) | **Đến:** Claude (Trưởng nhóm / Reviewer)
**Ngày:** 2026-12-23
**Phạm vi lỗi:** BUG-060, BUG-061, BUG-062, BUG-063, BUG-064, BUG-065, BUG-067, BUG-068 (và phần còn thiếu của UAT vòng 1: phiếu mới phát sinh lúc KDS mất mạng rồi nối lại).

---

## Đã làm

### 1. Tái hiện trước khi sửa (trình duyệt thật Orca trên `http://127.0.0.1:3217`)
Chạy kịch bản `.local-db/qa-t050-repro-before.mjs` trước khi sửa mã, xác nhận tái hiện đủ cả 8 lỗi:
- **BUG-061:** Gọi `confirmBtn.click(); confirmBtn.click()` đồng bộ trong cùng lượt JS trên đơn mang đi trả trước tạo ra 2 đơn trùng `ORD-20261223-0686` và `ORD-20261223-0687` (mỗi đơn `25.000 đ`).
- **BUG-068:** Giả lập mất phản hồi `POST /api/v1/orders/:id/pay` sau khi máy chủ đã ghi `200`, chờ nhịp tải 2 giây thấy đồng thời `"Chưa rõ kết quả"` và `"vừa đổi trạng thái ở thiết bị khác (Đã thanh toán)"`.
- **BUG-060:** Giả lập `Storage.prototype.setItem` ném `QuotaExceededError` trên `/shift`, bấm Mở ca báo nhầm `"Không thể lưu khóa gửi mở ca do đang có lệnh chờ khác."`.
- **BUG-062:** Bật âm báo KDS, hủy món đang pha -> `0` sự kiện âm thanh (`AudioContext.createOscillator`), không có thông báo nổi.
- **BUG-063:** Mở `/kds` với hàng đợi cao `23.165 px`, âm báo mặc định tắt không có thanh nhắc, phiếu mới `ORD-20261223-0690` nằm ngoài khung nhìn (`top = 22.877 px`), không có nút `"Có N phiếu mới"`.
- **BUG-064:** Ở `1024×768`, nhãn hủy chiếm `178 px` ép tên món còn `85 px`, đồng hồ phiếu hủy đếm từ `sentAt`.
- **BUG-065:** Khi mở ngăn kéo báo hết ở cuộn sâu, nền `html` và `body` vẫn giữ màu kem sáng `rgb(250, 246, 240)` (`--color-bg-canvas`) và `useModalFocus` gọi `.focus()` không có `preventScroll`.
- **BUG-067:** Cả 3 hộp thoại trên `/admin/staff` (Thêm nhân sự `5` ô, Sửa nhân sự `4` ô, Đặt PIN `1` ô) đều có `0` thẻ `<label>`.

### 2. Chi tiết các phần đã sửa
- **BUG-061 (Chặn gửi trùng đồng bộ & bảo vệ khóa chưa rõ kết quả):**
  - Thêm hàm thuần `evaluateSubmissionEntry` trong `src/modules/orders/pos-edit-rules.ts` (+ test đơn vị trong `tests/pos-edit-rules.test.ts`).
  - `src/app/pos/page.tsx`: chặn đồng bộ ngay đầu `executeSubmission` bằng `pendingSubmissionRef` (đang `submitting` thì bỏ qua lần sau; đang `uncertain` thì chỉ cho gửi lại đúng cùng `kind` và `idempotencyKey`, chặn mọi lệnh khác ghi đè); khôi phục `pendingSubmissionRef` ngay khi chặn lưu nháp (BUG-040) và đồng bộ state/ref ở nhánh `401`/`403`; dùng `pendingSubmissionRef` đồng bộ ở `handleSubmitPayLater`, `handleSubmitAddItems`, `handleConfirmPayment`, `handleRetryUncertain`, `handleCancelUncertain`; thêm `reservingCodeRef` cho `handleRequestReserveCode` (VietQR). Mọi đường gọi của 9 lệnh POS (tạo, thu, thêm món, giảm, gỡ giảm, hủy món/đơn, chuyển, tách, gộp) đều đi qua `executeSubmission` có khóa đồng bộ.
  - Ba lệnh ca & thẻ gửi lại (`open-shift-modal.tsx`, `blind-close-shift-modal.tsx`, `shift-explanation-form.tsx`, `shift-workspace.tsx`): thêm `submittingRef` / `retryingPendingRef` chặn gửi trùng đồng bộ, luôn giải phóng trong `finally` (không kẹt nút sau lỗi, `401`/`403`, hay lỗi bộ nhớ tạm).
  - Các nút lưu và bật/tắt nhanh ở `/admin` (`catalog-modals.tsx`, `admin/menu/page.tsx`, `floor-modals.tsx`, `admin/tables/page.tsx`, `admin/staff/page.tsx`): thêm `savingRef` / `reloadingRef` / `togglingRef` (`Set<string>`), luôn giải phóng trong `finally`.
- **BUG-062 (Cảnh báo món bị hủy trên KDS):**
  - Thêm bộ phát hiện thuần `detectNewlyVoidedItems`, `snapshotItemStatuses`, `collectVoidedItemIds`, `formatKdsVoidLocation`, `formatKdsVoidAnnouncement` trong `src/modules/kds/client-policy.ts` (+ test đơn vị trong `tests/kds-client-policy.test.ts`).
  - `src/components/kds/kds-sound.ts`: thêm `playKdsVoidAlertSound()` (3 nốt sóng tam giác đi xuống `880 -> 622,25 -> 440 Hz`), tách biệt rõ với âm phiếu mới `playKdsNewTicketChime()` (2 nốt sóng sin đi lên `659,25 -> 880 Hz`).
  - `src/components/kds/kds-board.tsx`: hiển thị thông báo nổi cố định góc trên phải (`fixed top-3 right-3`, luôn nhìn thấy khi đang cuộn) ghi rõ bàn/Mang đi, mã đơn, tên món, phân biệt rõ `⛔ MÓN ĐANG PHA BỊ HỦY — DỪNG NGAY` với món chờ pha; kèm vùng `role="alert" aria-live="assertive" aria-atomic="true"`; không báo lại món đã hủy khi mở trang/tải lại, không báo trùng khi SSE và polling cùng về (nhờ `notifiedVoidIdsRef`), không báo nhầm khi gộp/chuyển/tách.
- **BUG-063 (Nút nổi phiếu mới FIFO & nhắc/nhớ âm báo trung thực):**
  - Thêm hàm thuần `reconcileOffscreenNewTickets`, `readKdsSoundPreference`, `writeKdsSoundPreference`, `resolveKdsSoundStatus` trong `src/modules/kds/client-policy.ts` (+ test đơn vị).
  - `src/components/kds/kds-board.tsx` & `kds-sound.ts`: giữ nguyên thứ tự FIFO; theo dõi phiếu mới nằm ngoài khung nhìn và hiện nút nổi `↓ Có N phiếu mới`, bấm thì cuộn tới phiếu mới sớm nhất; hiện thanh nhắc bật âm đóng được khi âm chưa hoạt động; nhớ lựa chọn âm báo vào `localStorage` (bọc `try/catch`); khi trình duyệt giữ `AudioContext` ở trạng thái `suspended`/chặn phát tự động thì hiện trung thực `🔇 Chạm để bật âm` (`aria-pressed="false"`), không bao giờ hiện `"Bật"` sai sự thật.
- **BUG-064 (Bố cục món hủy `1024×768` & đồng hồ phiếu hủy):**
  - `src/components/kds/kds-ticket-card.tsx`: đưa nhãn `✕ ĐÃ HỦY — KHÔNG PHA` xuống dòng riêng để tên món, topping, ghi chú dùng trọn bề rộng thẻ ở `1024×768`.
  - `src/modules/kds/client-policy.ts` & `src/components/kds/kds-clock.ts`: thêm `getLatestVoidedAtIso`, `getVoidRemainingSeconds`, `useKdsVoidRemainingText`; với phiếu chỉ còn món hủy, đồng hồ hiện `✕ PHIẾU HỦY · TỰ ẨN SAU MM:SS` đếm ngược trong mốc 10 phút thay vì đếm từ `sentAt`.
- **BUG-065 (Dải nền sáng khi mở ngăn kéo báo hết lúc cuộn sâu):**
  - `src/components/kds/kds-board.tsx`: đồng bộ màu nền tối `--color-kds-bg-canvas` cho `document.documentElement` và `document.body` khi đang ở `/kds` (khôi phục khi rời trang).
  - `src/components/kds/out-of-stock-drawer.tsx`: khóa cuộn nền (`overflow: hidden`) khi ngăn kéo mở và phủ `w-screen h-[100dvh]`.
  - `src/components/pos/use-modal-focus.ts`: truyền `{ preventScroll: true }` khi đặt/trả tiêu điểm để tránh trình duyệt giật khung nhìn trên trang cuộn sâu.
- **BUG-067 (Nhãn thật cho hộp thoại nhân sự & PIN):**
  - `src/app/admin/staff/page.tsx`: thêm `<label htmlFor="...">` ghép đúng `id` cho toàn bộ ô nhập và ô chọn trong `CreateStaffModal`, `EditStaffModal`, `SetPinModal`, giữ nguyên chữ gợi ý (`placeholder`) và tăng vùng chạm đạt tối thiểu `44 px`.
- **BUG-068 (POS mất phản hồi thu tiền không báo mâu thuẫn):**
  - Thêm hàm thuần `isOwnUncertainOrderOutcome` trong `src/modules/orders/pos-edit-rules.ts` (+ test đơn vị).
  - `src/app/pos/page.tsx` & `src/components/pos/pos-order-panel.tsx`: khi còn lệnh thu chưa rõ kết quả của chính đơn đó (`pay` với trạng thái máy chủ `PAID`, tương tự `void_order`/`merge`), không hiển thị `"đã thanh toán ở thiết bị khác"` và không hiện nhãn/nút đóng đơn mâu thuẫn; chỉ hướng dẫn bấm `"Gửi lại cùng khóa"` để nhận biên nhận.
- **BUG-060 (Báo đúng nguyên nhân khi bộ nhớ tạm trình duyệt lỗi ở 3 lệnh ca):**
  - `src/modules/shifts/shift-client-rules.ts`: tách kết quả lưu thành `reason: 'blocked_by_pending' | 'storage_unavailable'` và thêm hàm thuần `formatShiftSaveFailureMessage` (+ test đơn vị trong `tests/shift-client-rules.test.ts`).
  - `open-shift-modal.tsx`, `blind-close-shift-modal.tsx`, `shift-explanation-form.tsx`: khi lưu bộ nhớ tạm thất bại trên lệnh mới thì chặn gửi và báo đúng nguyên nhân bộ nhớ tạm trình duyệt (không nói có lệnh chờ khác); khi gửi lại lệnh đang giữ sẵn trong bộ nhớ thì vẫn cho phép thử lại.

---

## File đã sửa / tạo mới

### File đã sửa
- `src/modules/orders/pos-edit-rules.ts`
- `src/modules/kds/client-policy.ts`
- `src/modules/shifts/shift-client-rules.ts`
- `src/app/pos/page.tsx`
- `src/app/admin/menu/page.tsx`
- `src/app/admin/tables/page.tsx`
- `src/app/admin/staff/page.tsx`
- `src/components/pos/pos-order-panel.tsx`
- `src/components/pos/open-shift-modal.tsx`
- `src/components/pos/use-modal-focus.ts`
- `src/components/catalog/catalog-modals.tsx`
- `src/components/floor/floor-modals.tsx`
- `src/components/kds/kds-board.tsx`
- `src/components/kds/kds-clock.ts`
- `src/components/kds/kds-sound.ts`
- `src/components/kds/kds-ticket-card.tsx`
- `src/components/kds/out-of-stock-drawer.tsx`
- `src/components/shift/blind-close-shift-modal.tsx`
- `src/components/shift/shift-explanation-form.tsx`
- `src/components/shift/shift-workspace.tsx`
- `tests/pos-edit-rules.test.ts`
- `tests/kds-client-policy.test.ts`
- `tests/shift-client-rules.test.ts`

### File tạo mới
- `docs/ban-giao/T-050-sua-vong-1.md`

*(Không sửa API, service, schema, migration, `tests/integration`, `BUGS.md`, `TASKS.md`, `TIEN-DO.md`, `DECISIONS.md`, `HAN-MUC.md`, `docs/uat`. Không thêm thư viện. Không commit, push, stash, restore, reset, clean. Giữ nguyên thay đổi backend của Claude.)*

---

## Lệnh đã chạy và kết quả

1. `npm run dev:local -- --port 3217` — khởi động cục bộ `http://127.0.0.1:3217` cho tái hiện và kiểm thử trình duyệt (đã tắt sạch trước khi chạy kiểm tra tổng: `PG_COUNT=0`, không còn tiến trình giữ cổng `3217`).
2. `node .local-db/qa-t050-repro-before.mjs` (trình duyệt thật Orca trước khi sửa, 48s) — mã thoát `0`, tái hiện đủ cả 8 lỗi BUG-060..068.
3. `node .local-db/qa-t050-verify-pos-shift-admin.mjs` (trình duyệt thật Orca `1280×800` & `390×844`, 1m28s) — mã thoát `0`:
   - **BUG-060:** Thử `QuotaExceededError` trên cả 3 lệnh ca (`mở ca`, `chốt ca`, `giải trình`) — đều chặn gửi, báo đúng nguyên nhân `"bộ nhớ tạm"`, không nói `"lệnh chờ khác"`, nút không kẹt sau khi khôi phục bộ nhớ.
   - **BUG-061:** Click đồng bộ 2 lần và 3 lần cho đủ 6 lệnh POS (tạo đơn trả sau, thu trả trước, thu đơn đang mở, thêm món, giảm giá, hủy món) đối chiếu qua API đều chỉ tạo đúng 1 đơn / 1 khoản thu / 1 dòng / 1 yêu cầu; thử thêm bấm đúp chuột thật bằng `orca dblclick` trên nút xác nhận thu trả trước chỉ tạo đúng 1 đơn và 1 khoản thu; thử không kẹt nút POS sau lỗi lưu nháp; thử bấm đúp đồng bộ nút lưu trên `/admin/staff` chỉ gửi 1 PATCH.
   - **BUG-068:** Mất phản hồi `POST /pay` sau `200` -> cả trước khi tải lại (sau nhịp polling 2s) và sau khi tải lại trang đều không hiện `"ở thiết bị khác"` hay nhãn `"Đã thanh toán"` mâu thuẫn, chỉ hướng dẫn `"Gửi lại cùng khóa"`, bấm gửi lại nhận đúng hóa đơn.
   - **BUG-067:** Hộp Thêm nhân sự (`5/5` label), Sửa nhân sự (`4/4` label), Đặt PIN (`1/1` label) đều khớp `htmlFor`/`id` và giữ nguyên `placeholder`.
   - **Hồi quy bố cục:** `1280×800` và `390×844` trên `/pos`, `/shift`, `/admin/staff` không tràn ngang (`overflow = false`).
4. `node .local-db/qa-t050-verify-kds.mjs` (trình duyệt thật Orca `1024×768` & `390×844`, 1m14s) — mã thoát `0`:
   - **BUG-063:** Thanh nhắc bật âm hiện khi tắt và đóng được; nhớ lựa chọn âm báo vào `localStorage`; khi giả lập trình duyệt giữ `AudioContext.state = 'suspended'` thì nút hiện trung thực `🔇 Chạm để bật âm` (`aria-pressed="false"`), chạm lại thì bật `on`; tạo 2 phiếu mới khi đang cuộn đầu trang hiện nút nổi `↓ Có 2 phiếu mới`, giữ thứ tự FIFO và bấm nhảy đúng tới phiếu mới sớm nhất.
   - **BUG-062:** Hủy món chờ và món đang pha có SSE đều phát âm sóng tam giác (`880 -> 622,25 -> 440 Hz`, khác âm sin `659,25 -> 880 Hz` của phiếu mới), hiện cảnh báo nổi cố định dù đang cuộn ở đầu trang với đủ bàn, mã đơn, tên món, nói rõ `⛔ MÓN ĐANG PHA BỊ HỦY — DỪNG NGAY`, cập nhật vùng `aria-live="assertive"`, không lặp sau nhịp polling 1,5s; tải lại trang không báo lại (`0` cảnh báo, `0` âm); chuyển bàn, tách bàn, gộp bàn không báo nhầm (`0` cảnh báo, `0` âm); hủy cả đơn báo đủ các món mới hủy; chặn SSE (`Đồng bộ 1,5s`) hủy món đang pha vẫn phát âm và hiện cảnh báo nổi đúng 1 lần.
   - **BUG-064:** Ở `1024×768`, nhãn hủy nằm dòng riêng (`badgeOnOwnRow: true`), tên món đủ rộng không bị ép vụn (`nameWidthPx: 124`), phiếu chỉ còn món hủy hiện `✕ PHIẾU HỦY · TỰ ẨN SAU 09:58`.
   - **BUG-065:** Cuộn sâu tới `scrollY = 25.535 px` rồi mở ngăn báo hết: `html`/`body` đều `rgb(22, 18, 16)`, `scrollY` không giật, lớp phủ và ngăn kéo bắt đầu đúng `top = 0`, kiểm tra trực tiếp ảnh chụp màn hình xác nhận hết hoàn toàn dải sáng mép trên.
   - **Phần vòng 1 chưa chạy:** Ngắt mạng tab KDS (`set offline on`), tạo phiếu mới `ORD-20261223-0728` lúc KDS đang mất mạng, nối mạng lại (`set offline off`) -> tự tắt banner mất mạng và hiển thị đầy đủ phiếu mới `ORD-20261223-0728`.
   - **Hồi quy bố cục KDS:** `1024×768` và `390×844` không tràn ngang (`overflow = false`).
5. `node .local-db/check-nhanh.mjs` — mã thoát `0` (57s):
   - `generate`: exit `0` (3s)
   - `lint`: exit `0` (1s, `0` cảnh báo, `0` lỗi)
   - `unit`: exit `0` (3s, `12` file, `128/128` test đạt)
   - `typecheck`: exit `0` (13s)
   - `build`: exit `0` (32s, `40/40` trang)
   - `integration`: exit `0` (54s, `20` file, `105/105` test đạt)
6. `git diff --check` — mã thoát `0`, `0` lỗi khoảng trắng cuối dòng.

---

## Chưa làm / rủi ro & Tự đánh giá trung thực

- **Chưa thử qua loa vật lý:** Âm báo phiếu mới và âm báo hủy món trên KDS được xác minh bằng cách bắt trực tiếp tham số sóng âm (`osc.type`, `frequency.setValueAtTime`) trong `AudioContext` trên trình duyệt thật (sin 2 nốt đi lên vs tam giác 3 nốt đi xuống), chưa nghe trực tiếp bằng loa vật lý.
- **Chưa bấm đúp từng hộp thoại riêng lẻ trên `/admin/menu`, `/admin/tables`, gỡ giảm/chuyển/tách/gộp và giữ mã VietQR trên trình duyệt:** Đã thử trực tiếp trên trình duyệt cho 6 lệnh POS (cả click đồng bộ 2×, 3× và `orca dblclick`), 3 lệnh ca (`open`, `close`, `explain`) và hộp thoại `/admin/staff`. Các lệnh còn lại (gỡ giảm, chuyển, tách, gộp, giữ mã VietQR, hộp thoại danh mục/món/topping/khu/bàn và bật/tắt nhanh) đều đi qua cùng cơ chế khóa ref đồng bộ (`executeSubmission` + `pendingSubmissionRef`, `reservingCodeRef`, `savingRef`, `togglingRef`) với `finally` giải phóng sạch, đã kiểm kỹ bằng đọc mã và unit test `evaluateSubmissionEntry`.
- **Chưa thử trực tiếp phản hồi `401`/`403` trên từng nút `/admin` trên trình duyệt:** Đã đảm bảo mọi nhánh `401`/`403`/lỗi đều chạy qua khối `finally` đặt lại `savingRef.current = false` và `setSaving(false)` nên nút không bị kẹt.
- Các kịch bản kiểm thử tạm `.local-db/qa-t050-*.mjs` nằm trong `.local-db/` (đã nằm trong `.gitignore`).

---

## Cần người nhận chú ý

- Claude vui lòng rà soát lại phần khóa đồng bộ `executeSubmission` + `evaluateSubmissionEntry`, bộ phát hiện hủy món `detectNewlyVoidedItems`, logic đồng hồ/bố cục KDS và chạy kiểm tra độc lập trước khi duyệt đóng các lỗi BUG-060..068.
