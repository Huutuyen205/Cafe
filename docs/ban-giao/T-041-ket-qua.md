# Phiếu bàn giao T-041: Màn hình Ca làm việc (`/shift`) và Báo cáo (`/admin/reports`)

**Task:** T-041 | **Từ:** Antigravity (UX/UI & Frontend) | **Đến:** Claude (Architect / Reviewer)
**Ngày:** 2026-12-23
**Phục vụ:** SCR-09 (`/shift`), SCR-10 (`/admin/reports`), E04-REQ-01..07, BR-03, BR-13..15, BR-21, DEC-012, DEC-018, DEC-024, DEC-029, DEC-030, DEC-039..042, INV-1, INV-5.

---

## Đã làm

### 1. Quy tắc thuần và kiểm thử đơn vị
- `src/modules/shifts/shift-client-rules.ts`: hàm thuần kiểm tra tiền thực đếm chốt ca mù (ô trống không tự hiểu là `0 đ`, muốn `0 đ` phải gõ `0`), phân loại nhãn chênh lệch kèm chữ (`Khớp (0 đ)`, `Thừa (+...)`, `Thiếu (-...)`, `Chờ chốt ca` cho `null`), đếm ký tự giải trình theo `[...text.trim()].length` (`3..500` khớp máy chủ), lưu/tải/xóa lệnh chờ gửi lại theo `userId` trong `sessionStorage`, phân loại giữ/bỏ `idempotencyKey` theo DEC-030 và ánh xạ mã lỗi `409`/`404`.
- `src/modules/reports/report-client-rules.ts`: hàm thuần tính khoảng ngày nhanh theo giờ Việt Nam UTC+7 (`Hôm nay`, `Hôm qua`, `7 ngày qua`, `Tháng này`), chặn `from > to` tại form, định dạng tiền `vi-VN` hỗ trợ tổng vượt `2.147.483.647 đ` (DEC-041), chia an toàn cho `0` (hiện `—` khi 0 đơn hoặc tổng phương thức bằng 0), định dạng dòng hủy (`Cả đơn` cho `ORDER`, `Mang đi` khi bàn `null`), ánh xạ đủ 21 mã hành động AuditLog sang tiếng Việt (mã lạ giữ nguyên) và đọc `detail` JSON thành cặp nhãn/giá trị tiếng Việt thuần chữ (tuyệt đối không dựng HTML).
- `tests/shift-client-rules.test.ts` (`7` test) và `tests/report-client-rules.test.ts` (`8` test).

### 2. Màn hình quản lý ca `/shift` (`SCR-09`)
- Trang mỏng `src/app/shift/page.tsx` bọc `RoleGuard` (`OWNER`, `MANAGER`, `CASHIER`; `BARISTA` bị chuyển về `/kds`).
- `src/components/shift/shift-workspace.tsx`:
  - Đếm mù tuyệt đối khi ca đang mở: chỉ gọi `API-50`, không hiển thị hay gợi ý tiền sổ sách/doanh thu/chênh lệch kể cả với Chủ quán/Quản lý.
  - Dùng lại `OpenShiftModal` (thêm chế độ `variant="inline"` và lưu lệnh mở ca chờ gửi lại theo `userId`, không phá hoạt động hộp thoại mở ca trên `/pos`).
  - Dùng `useEventStream` với `shift.changed`, `floor.changed` kèm tải dự phòng 5 giây, chống phản hồi cũ ghi đè bằng bộ đếm thứ tự + `AbortController`, xử lý `401`/`403` tương tự `/tables`.
  - Biên bản sau chốt (`ShiftReceiptCard`) giữ nguyên khi tải định kỳ hoặc SSE; khi `explanationRequired` thì hiện ngay biểu mẫu giải trình (`ShiftExplanationForm`) và vẫn giữ khi tải lại trang hoặc đăng nhập bằng tài khoản khác.
  - Phục hồi khi mất phản hồi (`sessionStorage` gắn `userId`): giữ nội dung + `idempotencyKey` cho mở ca, chốt ca và giải trình; đặc biệt khi chốt ca mất phản hồi sau khi máy chủ đã lưu rồi tải lại trang thấy "chưa có ca", vẫn hiện thẻ khôi phục `"Gửi lại cùng khóa để nhận biên bản"` để nhận đúng biên bản; lỗi 4xx nghiệp vụ rõ ràng tự bỏ khóa cũ (DEC-030); xóa sạch khi đăng xuất.
  - Tab `"Lịch sử ca"` (`ShiftHistoryPanel`) chỉ hiển thị và chỉ gọi `API-54` với `OWNER`/`MANAGER` (`CASHIER` không thấy và không gọi `API-54`); ca đang mở có giá trị `null` hiển thị `"Chờ chốt ca"`, không hiện `0 đ`.
- `src/components/shift/blind-close-shift-modal.tsx`: gửi đúng `shiftId` từ ảnh chụp `closingShift` (không bị đóng đột ngột nếu SSE `shift.changed` về giữa lúc thao tác), 2 bước kiểm tra trước khi gửi (nhắc số đếm không sửa được, số bàn bàn giao và hiện lại chính xác số đã gõ), dùng `useModalFocus`, khi nhận `409 SHIFT_NOT_OPEN` hoặc `404` tự đóng hộp thoại, báo dễ hiểu và tải lại trạng thái thật.
- `src/components/shift/shift-detail-modal.tsx` và `src/components/shift/shift-variance-badge.tsx`: hộp thoại chi tiết ca dùng chung cho cả `/shift` và `/admin/reports`.

### 3. Màn hình báo cáo & nhật ký `/admin/reports` (`SCR-10`)
- Trang mỏng `src/app/admin/reports/page.tsx` bọc `RoleGuard` (`OWNER`, `MANAGER`; `CASHIER` và `BARISTA` chuyển hướng ngay, không gọi bất kỳ API báo cáo nào trước khi xác thực vai).
- `src/components/reports/reports-workspace.tsx` + `report-date-bar.tsx`: bộ lọc ngày giờ Việt Nam, 4 nút chọn nhanh, chặn `from > to` ngay tại form, 4 tab tải độc lập (`RevenueTab`, `TopItemsTab`, `VoidsTab`, `AuditLogsTab`) có chống ghi đè khi đổi ngày hoặc đổi tab nhanh, xử lý `401`/`403` khi đổi vai giữa chừng.
- Không thêm thư viện biểu đồ ngoài; dùng bảng chuẩn + thanh tỷ trọng CSS thuần + thẻ gọn trên 390px; mọi nút bấm/ô nhập ≥ 44px; màu không phải tín hiệu duy nhất.

### 4. Điều hướng theo vai trò và banner cảnh báo (DEC-018, INV-5)
- `src/components/admin/admin-shell.tsx`: thêm tab `Báo cáo` (`/admin/reports`), thêm liên kết `Ca làm việc` (`/shift`), xóa lệnh ca chờ gửi khi đăng xuất.
- `src/app/pos/page.tsx`: thêm liên kết `/shift` (và `/admin/reports` cho quản trị), banner và huy hiệu ca khi còn nợ giải trình dẫn thẳng tới `/shift` (`Giải trình ngay`), truyền `userId` cho `OpenShiftModal`, xóa lệnh ca chờ gửi khi đăng xuất.
- `src/app/tables/page.tsx`: tải thêm `GET /api/v1/shifts/current`, hiển thị banner cảnh báo chưa mở ca / còn nợ giải trình dẫn tới `/shift`, thêm liên kết `/shift` (và `/admin/reports` cho quản trị), xóa lệnh ca chờ gửi khi đăng xuất.
- `src/components/kds/kds-board.tsx`: chỉ bổ sung liên kết `/shift` và `/admin/reports` trong khối `isManagement` (`BARISTA` tuyệt đối không thấy liên kết nào theo INV-5).

---

## File đã sửa / tạo mới

### File tạo mới
- `src/modules/shifts/shift-client-rules.ts`
- `src/modules/reports/report-client-rules.ts`
- `src/app/shift/page.tsx`
- `src/app/admin/reports/page.tsx`
- `src/components/shift/shift-workspace.tsx`
- `src/components/shift/blind-close-shift-modal.tsx`
- `src/components/shift/shift-explanation-form.tsx`
- `src/components/shift/shift-receipt-card.tsx`
- `src/components/shift/shift-history-panel.tsx`
- `src/components/shift/shift-detail-modal.tsx`
- `src/components/shift/shift-variance-badge.tsx`
- `src/components/reports/reports-workspace.tsx`
- `src/components/reports/report-date-bar.tsx`
- `src/components/reports/revenue-tab.tsx`
- `src/components/reports/top-items-tab.tsx`
- `src/components/reports/voids-tab.tsx`
- `src/components/reports/audit-logs-tab.tsx`
- `tests/shift-client-rules.test.ts`
- `tests/report-client-rules.test.ts`
- `docs/ban-giao/T-041-ket-qua.md`

### File đã sửa
- `src/components/pos/open-shift-modal.tsx`
- `src/components/admin/admin-shell.tsx`
- `src/app/pos/page.tsx`
- `src/app/tables/page.tsx`
- `src/components/kds/kds-board.tsx`

*(Không sửa backend, không sửa schema/migration database, không sửa `TASKS.md`, `BUGS.md`, `DECISIONS.md`, `TIEN-DO.md`, không thêm thư viện, không commit/push.)*

---

## Lệnh đã chạy và kết quả

1. `npx vitest run tests/shift-client-rules.test.ts tests/report-client-rules.test.ts` — mã thoát `0` (`15/15` test đạt).
2. `npm run lint` — mã thoát `0` (`0` cảnh báo, `0` lỗi).
3. `npm run dev:local -- --port 3217` — khởi động cục bộ `http://127.0.0.1:3217` (đã dừng sạch trước bước kiểm tra cuối: `LISTEN3217=0`, `PG_COUNT=0`, `tabs: []`).
4. `node .local-db/qa-t041-1-shift-flows.mjs` (trình duyệt thật Orca `1280×800`, 1m16s) — mã thoát `0`, `0` lỗi console:
   - RoleGuard & INV-5: `BARISTA` bị chuyển về `/kds` khi vào `/shift`, `/admin/reports` và không thấy liên kết nào sang POS/Bàn/Ca/Quản trị; `CASHIER` bị chuyển về `/pos` khi vào `/admin/reports` với `0` lệnh gọi API báo cáo.
   - Quét Network đếm mù bằng `CASHIER` trên `/shift`: mở ca `200.000 đ`, không gọi `API-54` hay báo cáo, không hiện tab `"Lịch sử ca"`, không lộ tiền sổ.
   - Chốt ca mù: chặn ô trống, bước 2 xác nhận số đã gõ + số bàn bàn giao + cảnh báo không sửa được, chốt khớp `Khớp (0 đ)`, biên bản giữ nguyên sau chu kỳ tải 5 giây.
   - Các mốc lệch `+10.000 đ`, `-10.000 đ` (không bắt giải trình), `+10.001 đ` (hiện ngay ô giải trình, giữ khi tải lại trang, banner `/pos` & `/tables` trỏ tới `/shift`, chặn lý do 2 ký tự, gửi giải trình thành công) và `-10.001 đ` (tài khoản `MANAGER` khác đăng nhập thấy ngay và giải trình thành công).
   - Bàn giao bàn mở (`B16`, `ORD-20261223-0672`) qua chốt ca, thu tiền mặt ở ca sau khớp đúng `expectedCash = 150.000 đ`, `variance = 0`.
5. `node .local-db/qa-t041-2-edge-races.mjs` (trình duyệt thật Orca `1280×800` & `390×844`, 38s) — mã thoát `0`:
   - Hai cửa sổ/hồ sơ tách biệt cùng chốt một ca: cửa sổ 1 nhận biên bản, cửa sổ 2 nhận `409 SHIFT_NOT_OPEN`, tự đóng hộp thoại không kẹt, hiện thông báo rõ ràng và tải lại trạng thái thật (trong lần chạy đầu phát hiện lỗi hộp thoại tự biến mất khi SSE về trước lúc bấm xác nhận, đã sửa bằng `closingShift` snapshot và chạy lại đạt).
   - Chặn phản hồi `POST /api/v1/shifts/current/close` sau khi máy chủ đã lưu `200`, tải lại trang thấy trạng thái chưa có ca nhưng vẫn hiện thẻ khôi phục `"Gửi lại cùng khóa để nhận biên bản"`, bấm gửi lại nhận đúng biên bản `Khớp (0 đ)`.
   - Mô phỏng mất mạng khi mở ca (`180.000 đ`): giữ nguyên số tiền và khóa, bấm thử lại mở ca thành công.
   - Kiểm tra bố cục `/shift` ở `390×844`: `overflow = false` (`390/390`), toàn bộ nút/liên kết/ô nhập đạt `>= 44px`.
   - Đổi vai trò giữa chừng (`MANAGER` bị hạ xuống `CASHIER` khi đang xem `/admin/reports`): chuyển hướng ngay khỏi `/admin/reports` khi thao tác.
6. `node .local-db/qa-t041-3-reports-regressions.mjs` (trình duyệt thật Orca `1280×800` & `390×844`, 35s) — mã thoát `0`, `0` lỗi console:
   - Đối chiếu KPI doanh thu (`14.795.000 đ`, `638` đơn), `byShift` mở `ShiftDetailModal` hiện `"Chờ chốt ca"` cho ca đang mở; tab `Món bán chạy` khớp API; tab `Đơn hủy` hiện `"Hủy cả đơn"` và `"Cả đơn"`; tab `AuditLog` hiện nhãn hành động tiếng Việt, `detail` JSON tách cặp nhãn/giá trị tiếng Việt, phân trang Trang 1 ↔ Trang 2 và lọc theo `SHIFT_CLOSE`.
   - Đổi ngày nhanh liên tiếp 4 mốc, chặn `from > to` ngay ở form, khoảng trống `2099-01-01` hiện `"—"` ở Trung bình/đơn (không `NaN`/`Infinity`).
   - Tab `"Lịch sử ca"` của `OWNER` trên `/shift` hiện `"Chờ chốt ca"` cho ca đang mở.
   - Kiểm tra bố cục `/admin/reports` ở `390×844`: `overflow = false` (`390/390`), toàn bộ nút/liên kết/ô nhập đạt `>= 44px`.
   - Hồi quy ngắn `/pos`, `/tables`, `/admin/menu`: tải bình thường, đủ liên kết tới `/shift` và `/admin/reports`, `0` lỗi console.
7. `node .local-db/check-nhanh.mjs` — mã thoát `0` (56s):
   - `generate`: exit `0`
   - `lint`: exit `0`
   - `typecheck`: exit `0`
   - `build`: exit `0` (`40/40` trang tĩnh/động)
   - `unit`: exit `0` (`12` file, `114/114` test đạt)
   - `integration`: exit `0` (`20` file, `103/103` test đạt)

---

## Giả định (Assumptions)

- **A-T041-01 (Khóa lưu tạm lệnh ca khi đăng xuất):** Vì `src/components/auth/logout-utils.ts` nằm ngoài phạm vi file được sửa của T-041, tiền tố `cafe-pos:shift-pending:v1:` được xóa trực tiếp khi đăng xuất thành công tại `/shift`, `AdminShell` (`/admin/*`), `/pos` và `/tables`, đồng thời xóa khóa của người dùng khác khi người dùng mới mở `/shift`. Nếu muốn gom chung vào `performSharedLogout()` trong `logout-utils.ts` (để cả nút đăng xuất trên `/kds` cũng xóa khóa ca của quản trị viên), Claude có thể gọi `clearAllShiftPending(window.sessionStorage)` ở đó sau khi review.
- **A-T041-02 (Nút "Bỏ lệnh chờ"):** Trên thẻ khôi phục lệnh ca mất phản hồi, nút chính là `"Gửi lại cùng khóa..."`, kèm nút phụ `"Bỏ lệnh chờ"` để nhân viên không bao giờ bị kẹt vĩnh viễn nếu khóa cũ không còn phù hợp.
- **A-T041-03 (Xác nhận 2 bước khi chốt ca mù):** Hộp thoại chốt ca chia bước 1 (nhập tiền, ô trống bị chặn) → bước 2 (hiện lại đúng số đã nhập, số bàn bàn giao và nhắc không sửa được) → gửi `POST /api/v1/shifts/current/close`.

---

## Chưa làm / rủi ro & Phần chưa thử

- Chưa thử trực tiếp tình huống số tiền báo cáo thực tế vượt `2.147.483.647 đ` trên trình duyệt (đã có unit test `formatReportVnd(3500000000)` = `'3.500.000.000 đ'` trong `tests/report-client-rules.test.ts`).
- Chưa thử mất phản hồi riêng cho `POST /api/v1/shifts/:id/explanation` trên trình duyệt (luồng lưu/tải `sessionStorage` cùng kiểu `PendingShiftCommand` đã được phủ unit test và cùng cơ chế với `close`/`open`).
- Chưa thử tình huống đổi vai giữa chừng mà phiên vẫn giữ nguyên trả `403` thuần (vì backend `PATCH /users/:id` khi đổi vai trò thu hồi phiên ngay nên trình duyệt nhận `401` và chuyển về `/login`; nhánh `403 -> reverifyRoleAfterForbidden` vẫn được cài đủ theo mẫu `/tables`).
- Các kịch bản kiểm thử tạm `.local-db/qa-t041-*.mjs` và tài khoản thử bị khóa `qa_t041_role_*` nằm trong `.local-db/` (đã nằm trong `.gitignore`, không ảnh hưởng kho mã nguồn).
- **Không cần đổi backend** cho T-041; toàn bộ API-50..58 hoạt động khớp hợp đồng.

---

## Cần người nhận chú ý

- Kiểm tra lại **A-T041-01** xem có cần chuyển lời gọi `clearAllShiftPending` vào `src/components/auth/logout-utils.ts` ở bước dọn dẹp sau review hay không.
- Đề nghị Claude review toàn bộ file mới/sửa và chạy kiểm tra độc lập cho T-041.

---

## Vòng sửa 1 (BUG-056 đến BUG-059)

**Ngày:** 2026-12-23 | **Phạm vi:** Tái hiện trên trình duyệt thật, sửa 4 lỗi BUG-056..059, bổ sung unit test và hồi quy 1280px/390px. Không sửa phần báo cáo (`/admin/reports`), backend, schema, migration, `BUGS.md`, `TASKS.md`, `TIEN-DO.md`, `DECISIONS.md`, `HAN-MUC.md`.

### 1. Kết quả tái hiện trước khi sửa (trình duyệt thật Orca `1280×800`)

Cả 4 lỗi đều **có thật và đã tái hiện trực tiếp** trước khi sửa mã (kịch bản `.local-db/qa-t041-repro-before.mjs` và `.local-db/qa-t041-repro-056.mjs`):

- **BUG-056 (Đã tái hiện):** Giữ chậm `GET /api/v1/shifts/current` (trả `shift: null`) bắt đầu trước khi mở ca, sau đó mở ca `200.000 đ` thành công rồi thả phản hồi GET cũ về: GET cũ không bị hủy (`aborted: false`) và ghi đè màn hình quay về biểu mẫu `"Mở ca làm việc mới"` (`showsOpen: false`, `showsNoShiftForm: true`).
- **BUG-057 (Đã tái hiện):** Chốt ca `250.000 đ` máy chủ lưu `200` nhưng bỏ phản hồi, bấm `"Đóng (giữ lệnh chờ)"`, rồi bấm `"Chốt ca mù"` lại khi màn hình còn hiện ca mở (`closeBtnDisabled: false`): hộp mới sinh `idempotencyKey` mới khác khóa cũ (`sameKey: false`), nhận `409 SHIFT_NOT_OPEN`, xóa luôn khóa trong `sessionStorage` (`pendingKeyStillInStorage: false`), mất thẻ khôi phục và không lấy được biên bản (`hasReceipt: false`, `hasRecoveryCard: false`).
- **BUG-058 (Đã tái hiện):** Trên `/tables`, giả lập lỗi mạng riêng cho `GET /api/v1/shifts/current` trong khi `GET /api/v1/floor` trả `200` (`floorOkCount: 2`, `shiftFailCount: 2`): `Promise.all` làm sơ đồ bàn báo `"Mất kết nối"` và hiện cảnh báo `"Mất kết nối máy chủ — thông tin bàn có thể chưa phải mới nhất."`.
- **BUG-059 (Đã tái hiện):** Đặt lệnh chốt ca chờ trong `sessionStorage` của `OWNER`, bấm `"Đăng xuất"` trên `/kds`: không hiện hộp cảnh báo (`warningShownOnKds: false`), đăng xuất thẳng về `/login` và khóa `cafe-pos:shift-pending:v1:*` vẫn sót lại trong `sessionStorage`.

### 2. Đã sửa ở đâu

- **BUG-056 (`src/components/shift/shift-workspace.tsx`):**
  - Thêm `applyAuthoritativeOpenShift(nextShift)` dùng chung cho `OpenShiftModal.onOpened` và nhánh gửi lại `open` trong `handleReplayPendingCommand`: tăng `loadSeqRef`, hủy `loadAbortRef` đang chạy, đặt `pollingBusyRef = false`, tắt `initialLoading`/`refreshing`, áp dụng trạng thái ca mới, rồi tự xả `sseFollowUpPendingRef` (nếu có sự kiện SSE đến trong lúc GET cũ đang chạy) để không bao giờ kẹt tải định kỳ kiểu BUG-048.
- **BUG-057 (`src/modules/shifts/shift-client-rules.ts`, `src/components/shift/shift-workspace.tsx`, `src/components/shift/blind-close-shift-modal.tsx`, `src/components/shift/shift-explanation-form.tsx`, `src/components/shift/shift-receipt-card.tsx`, `src/components/pos/open-shift-modal.tsx`, `tests/shift-client-rules.test.ts`):**
  - Đưa toàn bộ quyết định vào hàm thuần trong `shift-client-rules.ts`: `describePendingShiftCommand`, `canSavePendingShiftCommand`, `savePendingShiftCommandIfAllowed`, `evaluateShiftActionGate`, `shouldShowTopPendingBanner`, `shouldWarnBeforeShiftLogout` (+5 unit test mới trong `tests/shift-client-rules.test.ts`, nâng lên `12` test).
  - Mọi lệnh ca (`open`, `close`, `explain`) đều kiểm tra `evaluateShiftActionGate` và ghi qua `savePendingShiftCommandIfAllowed`: không bao giờ ghi đè một lệnh chờ khác hoặc sinh khóa mới khi đang còn lệnh chờ.
  - Trên `/shift`: thẻ khôi phục `#shift-pending-recovery-card` luôn hiện khi cần (kể cả lúc đang tải, lỗi tải lần đầu hoặc đang ở tab `Lịch sử ca`) để người dùng không bao giờ bị kẹt; nút `"Chốt ca mù"`, `OpenShiftModal` (inline) và `ShiftExplanationForm` đều khóa rõ ràng khi còn lệnh chờ khác, nêu rõ lý do và chỉ tới thẻ khôi phục phía trên (kèm nút `"Đi tới thẻ gửi lại phía trên"` và `"Bỏ lệnh chờ"`).
  - Trên `/pos`: `OpenShiftModal` đọc `sessionStorage`, khóa nút mở ca khi còn lệnh `close`/`explain` chưa rõ kết quả, hiển thị rõ lý do, cung cấp liên kết `"Đi tới màn hình Ca để gửi lại"` (`/shift`) và nút `"Bỏ lệnh chờ"`; với lệnh `open` chờ thì khôi phục đúng số tiền + khóa cũ sau khi tải lại trang.
- **BUG-058 (`src/app/tables/page.tsx`):**
  - Tách hoàn toàn `fetchFloor` (`/api/v1/floor`) và `fetchShiftStatus` (`/api/v1/shifts/current`) thay cho `Promise.all`.
  - `fetchShiftStatus` có bộ đếm `shiftSeqRef` chống phản hồi cũ ghi đè, `shiftAbortRef`, cờ bận `shiftBusyRef` + `shiftSseFollowUpPendingRef` để các lần tải ca chậm/treo không chồng lên nhau; giữ nguyên xử lý `401`/`403`; lỗi mạng hoặc hết giờ của API ca không cản, không làm chậm và không làm sơ đồ bàn báo `"Mất kết nối"`.
- **BUG-059 (`src/components/auth/logout-utils.ts`, `src/components/auth/logout-warning-modal.tsx`, `src/app/pos/page.tsx`, `src/app/tables/page.tsx`, `src/components/shift/shift-workspace.tsx`, `src/components/admin/admin-shell.tsx`, `src/components/kds/kds-board.tsx`):**
  - Đưa `clearAllShiftPending(window.sessionStorage)` vào `performSharedLogout()` khi đăng xuất thành công (`res.ok`), giữ nguyên khóa khi đăng xuất thất bại, và bỏ toàn bộ lời gọi lặp ở 4 trang trước đó.
  - Bổ sung `getUncertainShiftCommandForUser` và `getLogoutPendingWarningsForUser` trong `logout-utils.ts`; mở rộng `LogoutWarningModal` cảnh báo trước khi đăng xuất ở cả 5 khu vực (`/pos`, `/tables`, `/shift`, `/admin/*`, `/kds`) khi còn lệnh ca chưa rõ kết quả, cho phép quay về `/shift` để gửi lại hoặc vẫn đăng xuất. Khi đồng thời còn giao dịch POS chưa rõ kết quả, hộp thoại hiển thị đầy đủ cả hai cảnh báo (gồm mã đơn và lưu ý VietQR trả trước) và cả hai nút quay lại tương ứng.

### 3. File sửa trong vòng sửa 1

- `src/modules/shifts/shift-client-rules.ts`
- `src/components/shift/shift-workspace.tsx`
- `src/components/shift/blind-close-shift-modal.tsx`
- `src/components/shift/shift-explanation-form.tsx`
- `src/components/shift/shift-receipt-card.tsx`
- `src/components/pos/open-shift-modal.tsx`
- `src/app/tables/page.tsx`
- `src/components/auth/logout-utils.ts`
- `src/components/auth/logout-warning-modal.tsx`
- `src/app/pos/page.tsx`
- `src/components/admin/admin-shell.tsx`
- `src/components/kds/kds-board.tsx`
- `tests/shift-client-rules.test.ts`
- `docs/ban-giao/T-041-ket-qua.md`

### 4. Lệnh kiểm tra vòng sửa 1 và bằng chứng

1. `node .local-db/qa-t041-repro-before.mjs` và `node .local-db/qa-t041-repro-056.mjs` (trình duyệt thật trước khi sửa) — mã thoát `0`, tái hiện đủ cả 4 lỗi BUG-056..059.
2. `node .local-db/qa-t041-verify-fixes.mjs` (trình duyệt thật Orca `1280×800` & `390×844`, 1m43s) — mã thoát `0`, `0` lỗi console:
   - **BUG-056:** GET chậm bắt đầu trước lúc mở ca bị hủy (`aborted: true`) cho cả `onOpened` lẫn gửi lại `open`, màn hình giữ `"Ca làm việc đang mở"`, nút `"Tải lại"` không kẹt, tải định kỳ chạy tiếp bình thường (`postOpenGets` tăng).
   - **BUG-057:** Chốt ca `250.000 đ` máy chủ lưu `200` nhưng mất phản hồi -> đóng hộp -> nút `"Chốt ca mù"` bị khóa kèm giải thích và thẻ khôi phục -> kiểm tra hộp mở ca ở `/pos` cũng bị khóa kèm liên kết `/shift` và `"Bỏ lệnh chờ"` -> quay về `/shift` bấm gửi lại cùng khóa cũ và nhận đúng biên bản `Khớp (0 đ)`. Chốt ca lệch `+15.000 đ` mất phản hồi -> tải lại trang -> `ShiftExplanationForm` bị khóa tới khi gửi lại xong lệnh chốt. **Mất phản hồi lệnh giải trình** (`POST /api/v1/shifts/:id/explanation` máy chủ lưu `200` nhưng bỏ phản hồi) -> tải lại trang (máy chủ trả `shift: null, pendingExplanation: null`) -> hiện thẻ khôi phục giải trình, khóa biểu mẫu mở ca inline, bấm `"Gửi lại cùng khóa"` gửi đúng khóa cũ và nhận `"Giải trình đã ghi nhận"`.
   - **BUG-058:** Lỗi mạng riêng `/api/v1/shifts/current` không làm `/tables` báo `"Mất kết nối"` (`hasDisconnect: false`, `floorOk: 2`); treo `/shifts/current` 4,5 giây không chặn các lượt tải sơ đồ bàn (`floorPollsDuringHang: 2`) và chỉ tối đa `1` yêu cầu ca chạy cùng lúc (`shiftMaxConcurrent: 1`); `401` từ `/shifts/current` vẫn chuyển ngay về `/login`.
   - **BUG-059:** Cảnh báo đăng xuất khi còn lệnh ca hiện đúng ở cả 5 màn hình `/pos`, `/tables`, `/shift`, `/admin/menu`, `/kds`; bấm `"Về màn hình Ca gửi lại"` từ `/tables` chuyển tới `/shift`; khi cùng lúc còn lệnh POS (kèm VietQR) và lệnh ca thì hiển thị đủ cả hai cảnh báo ở `1280px` và `390px`; đăng xuất lỗi `500` giữ nguyên khóa ca; đăng xuất thành công từ `/kds` xóa sạch cả khóa ca lẫn nháp POS.
   - **Hồi quy `390×844`:** `/tables`, `/pos` (mở ca từ hộp thoại), `/shift` (ca mở, hộp chốt ca mù, biên bản sau chốt) và hộp cảnh báo đăng xuất kết hợp đều `overflow = false`, mọi nút/ô nhập `>= 44px`, `0` lỗi console.
3. `node .local-db/qa-t041-verify-extra.mjs` (trình duyệt thật Orca `1280×800`, 18s) — mã thoát `0`:
   - Xác nhận nhánh gửi lại `open` trực tiếp từ thẻ khôi phục trên cùng (tab `Lịch sử ca`) cũng hủy GET chậm và giữ ca vừa mở (`aborted: true`).
   - Xác nhận `/tables` cập nhật sống bàn `B16` chuyển sang có khách (`ORD-20261223-0675`) ngay khi `GET /api/v1/shifts/current` lỗi mạng liên tục mà không báo `"Mất kết nối"`.
4. Dừng sạch `dev:local` (`PG=0`, không còn tiến trình giữ cổng `3217`) và chạy `node .local-db/check-nhanh.mjs` — mã thoát `0` (55s):
   - `generate`: exit `0`
   - `lint`: exit `0` (`0` cảnh báo, `0` lỗi)
   - `unit`: exit `0` (`12` file, `119/119` test đạt; riêng `tests/shift-client-rules.test.ts` tăng từ `7` lên `12` test)
   - `typecheck`: exit `0`
   - `build`: exit `0` (`40/40` trang)
   - `integration`: exit `0` (`20` file, `103/103` test đạt)
5. `git diff --check` — mã thoát `0`, `0` lỗi khoảng trắng cuối dòng (đã kiểm tra riêng `docs/ban-giao/T-041-ket-qua.md`: `0` dòng dư khoảng trắng cuối dòng).

### 5. Phần chưa thử ở vòng sửa 1

- Chưa thử trực tiếp tình huống `403` thuần từ `/api/v1/shifts/current` trên `/tables` (chỉ thử `401` trên trình duyệt; nhánh `403 -> handleForbidden -> reverifyRoleAfterForbidden` dùng cùng cơ chế với `/api/v1/floor`).
- Các kịch bản kiểm thử tạm `.local-db/qa-t041-repro-*.mjs` và `.local-db/qa-t041-verify-*.mjs` nằm trong `.local-db/` (đã nằm trong `.gitignore`).
