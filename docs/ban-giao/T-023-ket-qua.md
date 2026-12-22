# Phiếu bàn giao T-023 (kèm BUG-036) ngày 22/12/2026

**Task:** T-023 (kèm sửa BUG-036) | **Từ:** Antigravity | **Đến:** Codex (review & kiểm thử) và Claude (đọc phần tiền và quyền)

## Đã làm

- **Tách quy tắc thuần & kiểm thử đơn vị (`src/modules/orders/pos-edit-rules.ts`):**
  - Tính giảm giá dự kiến (`PERCENT` làm tròn nửa lên 1.000 đ bằng `BigInt`, kẹp không vượt tạm tính, giữ quy tắc DEC-035 khi giảm 100% có phần lẻ dưới 500 đ; `AMOUNT` theo số tiền), tính `ownerRequired` (`> 20%` hoặc `value * 100 > subtotal * 20`) khớp 100% với `src/modules/orders/discount.ts` và có unit test đối chiếu trực tiếp hai bên.
  - Phân quyền duyệt theo DEC-033 (`OWNER` tự duyệt mọi mức giảm và hủy; `MANAGER` tự duyệt hủy và giảm `<= 20%`, trên `20%` cần PIN `OWNER`; `CASHIER` luôn cần PIN).
  - Kiểm tra lý do `3..200` ký tự Unicode, định dạng PIN 6 số, kiểm tra dòng cuối chưa hủy (BR-06), tính tạm tính khi tách bàn bằng `BigInt` và kiểm tra giữ lại ít nhất 1 món (BR-11), tính tạm tính khi gộp bàn (DEC-011), bộ dựng payload gửi lên máy chủ tách riêng PIN tạm thời khỏi dữ liệu lưu trữ.
- **Phân biệt mã lỗi PIN/duyệt & cơ chế `pendingSubmission` (`pos-state.ts`, `pos-utils.ts`, `use-pos-edit-actions.ts`, `use-approvers.ts`):**
  - `resolveSubmissionHttpError` phân biệt rạch ròi: `401 PIN_INVALID` ở lại hộp thoại và báo số lần thử còn lại (không đăng xuất); `403 APPROVAL_REQUIRED`, `APPROVER_ROLE_INSUFFICIENT`, `APPROVER_LOCKED_OR_NO_PIN`, `APPROVER_NOT_FOUND` ở lại hộp thoại và tải lại danh sách người duyệt khi cần (không thu hồi quyền POS); `429 PIN_LOCKED` đếm ngược theo `details.lockedUntil`.
  - Mở rộng `pendingSubmission` dùng chung cho đủ 9 thao tác (gồm 6 thao tác T-023: giảm/gỡ giảm, hủy món, hủy đơn, chuyển, tách, gộp). Lưu vào `sessionStorage` trước khi gọi `fetch`, tuyệt đối không lưu PIN (chỉ lưu `approverId`, có bước lọc bỏ mọi khóa `pin` trước khi ghi `sessionStorage`).
  - Gửi lại trạng thái `uncertain` dùng đúng `idempotencyKey` và nội dung gốc: lần thăm dò đầu không gửi PIN (`pin: ''`) để máy chủ trả ngay kết quả cũ nếu lần trước đã ghi; nếu máy chủ trả `400 VALIDATION_ERROR` về PIN (xác nhận chưa ghi) thì hiện `UncertainPinRetryBox` để nhập lại PIN và gửi lại đúng cùng khóa, cùng `approverId`.
- **Các thành phần giao diện mới trong `src/components/pos/`:**
  - `PinApprovalFields`: chọn người duyệt từ `GET /api/v1/auth/approvers` (tự lọc chỉ `OWNER` khi cần), ô PIN 6 số tắt tự động điền (`autoComplete="off"`), đếm ngược khóa `429 PIN_LOCKED`.
  - `DiscountModal`: dùng cho cả đơn đang mở (`API-24`) và giỏ trả trước (`API-21`), tính thử giảm giá, cảnh báo phần lẻ DEC-035 và nút chuyển sang giảm theo số tiền.
  - `RemoveDiscountModal`: xác nhận gỡ giảm giá đơn đang mở không cần PIN.
  - `VoidModal`: hủy 1 dòng món (`API-25`) hoặc cả đơn (`API-26`), cảnh báo đỏ khi hủy món cuối cùng (hủy cả đơn, trả bàn trống), cảnh báo vàng khi hủy món sẽ gỡ giảm giá cũ (BR-05).
  - `TableOperationModal`: 3 tab Chuyển bàn (`API-27`, giữ giảm giá), Tách bàn (`API-28`, kiểm tra BR-11, bảo toàn tạm tính, cảnh báo gỡ giảm giá), Gộp bàn (`API-29`, gọi `GET /orders/:targetOrderId` lấy `targetVersion` mới nhất có chống ghi đè phản hồi chậm, hiện tạm tính từng đơn và tạm tính sau gộp, cảnh báo gỡ giảm giá).
  - Tất cả hộp thoại quan trọng không đóng khi bấm ra ngoài, dùng `useModalFocus`, vùng chạm tối thiểu `44px`, bố cục đáy màn hình gọn trên `390px` không tràn ngang.
- **Giỏ trả trước có giảm giá, hóa đơn 80mm, đồng bộ & BUG-036 (`payment-modal.tsx`, `pos-order-panel.tsx`, `receipt-80mm.tsx`, `src/app/pos/page.tsx`):**
  - Giỏ trả trước có giảm giá: tổng phải thu, gợi ý khoản tiền và mã VietQR dùng tổng sau giảm; đổi món/số lượng/giá tự gỡ giảm tạm và báo phải duyệt lại; giảm 100% về `0 đ` gửi `payments` rỗng; đổi giảm giá ngay sau khi đã hiện mã VietQR cập nhật số tiền trực tiếp trên mã mà giữ nguyên mã đơn đã giữ; PIN chỉ nhập và gửi lúc tạo đơn trong `PaymentModal`, nếu PIN bị từ chối thì giữ nguyên giỏ, mã VietQR và các khoản đã nhập.
  - Đơn đang mở còn món gọi thêm chưa gửi: khóa toàn bộ 6 thao tác (giảm giá, gỡ giảm, hủy món, hủy đơn, chuyển/tách/gộp) kèm dòng giải thích yêu cầu gửi thêm hoặc xóa nháp trước.
  - Chống ghi đè bởi phản hồi `GET` chậm (`shouldApplyFetchedOrder` theo `epoch` và phiên bản tăng dần; hủy `AbortController` khi gửi lệnh mới); giữ `baseVersion` lúc mở hộp thoại sửa đơn để phát hiện đúng `409 ORDER_VERSION_CONFLICT` khi hai máy sửa cùng đơn.
  - Máy khác gộp đơn: hiện thông báo tiếng Việt `"Đã gộp"` và mời bấm `"Mở đơn đích sau khi gộp"` qua `mergedIntoOrderId`, không tự nhảy khi còn nháp gọi thêm.
  - Hóa đơn nhiệt 80mm (`receipt-80mm.tsx`): hiện dòng giảm giá (`Giảm giá (X%)` / `Giảm giá`, `-số tiền đ`) kèm lý do rút gọn.
  - **Sửa BUG-036:** chuẩn hóa `formatOrderStatusVn` và `formatExternalOrderStatusNotice`, mọi trạng thái đơn hiển thị tiếng Việt đầy đủ (`Đang phục vụ`, `Đã thanh toán`, `Đã hủy`, `Đã gộp`), không còn hiện mã tiếng Anh `VOIDED` hay `MERGED`.

## File đã sửa

- Sửa:
  - `src/app/pos/page.tsx`
  - `src/components/pos/payment-modal.tsx`
  - `src/components/pos/pos-order-panel.tsx`
  - `src/components/print/receipt-80mm.tsx`
  - `src/modules/orders/pos-state.ts`
  - `src/modules/orders/pos-utils.ts`
- Tạo mới:
  - `src/modules/orders/pos-edit-rules.ts`
  - `src/components/pos/use-approvers.ts`
  - `src/components/pos/use-pos-edit-actions.ts`
  - `src/components/pos/pin-approval-fields.tsx`
  - `src/components/pos/uncertain-pin-retry-box.tsx`
  - `src/components/pos/discount-modal.tsx`
  - `src/components/pos/remove-discount-modal.tsx`
  - `src/components/pos/void-modal.tsx`
  - `src/components/pos/table-operation-modal.tsx`
  - `tests/pos-edit-rules.test.ts`
  - `docs/ban-giao/T-023-ket-qua.md`

## Lệnh đã chạy và kết quả

1. **Kiểm tra nhanh lint, typecheck và unit test trước khi thử trình duyệt:**
   - `npm run lint; npx tsc --noEmit; npm run test:unit` → mã thoát `0` (0 lỗi, 0 cảnh báo; 7 tệp, 70/70 unit test đạt).
2. **Kiểm thử trực tiếp trên trình duyệt thật (`npm run dev:local -- --port 3217`, dùng PostgreSQL thử nghiệm cục bộ `.local-db`, không in mật khẩu hay PIN):**
   - Vai **Thu ngân (C) ở 1280px**:
     - Hồi quy bán thường 3 món (1 món không size + 2 món có size) thu tiền mặt và mở xem trước hóa đơn 80mm: **2.917 ms (< 15 giây)**.
     - Giỏ trả trước có giảm giá: đổi món tự gỡ giảm tạm và báo; mở VietQR với tổng sau giảm (`90.000 đ`), đổi giảm ngay khi đã hiện QR (`10% → 20%`) cập nhật mã VietQR sang `80.000 đ` giữ nguyên mã đơn `ORD-...`; nhập PIN sai trả `401 PIN_INVALID` ở lại `PaymentModal` (không đăng xuất, giữ giỏ/VietQR/khoản thu, xóa ô PIN, `autocomplete="off"`, không lưu PIN trong `sessionStorage`, báo số lần thử còn lại); nhập PIN Quản lý đúng → tạo đơn và hóa đơn 80mm hiện đủ `Giảm giá (20%)`, `-20.000 đ`, lý do và tổng `80.000 đ`.
     - Giảm 100% giỏ trả trước: danh sách duyệt chỉ hiện Chủ quán, `payments` rỗng, tổng `0 đ`, hóa đơn 80mm hiện đúng `0 đ`.
     - Đơn đang mở (`PAY_LATER`): có món gọi thêm chưa gửi → khóa đủ 6 thao tác kèm giải thích; xóa nháp → mở khóa; áp dụng giảm giá 10% có PIN Quản lý (`-10.000 đ → 85.000 đ`); gỡ giảm giá không cần PIN (`95.000 đ`); áp dụng lại giảm giá rồi Chuyển bàn → giữ nguyên giảm giá; Tách bàn → cảnh báo gỡ giảm giá, kiểm tra BR-11 chặn tách hết toàn bộ món, tách 1 phần bảo toàn tạm tính (`70.000 đ` + `25.000 đ`); Gộp bàn → tải `targetVersion` đơn đích, hiện tạm tính từng đơn và sau gộp (`70.000 đ + 25.000 đ = 95.000 đ`), gộp và chuyển sang đơn đích; Hủy 1 món có PIN; Hủy món cuối cùng hiện cảnh báo đỏ hủy cả đơn và chuyển đơn sang `Đã hủy`.
     - Mất phản hồi rồi gửi lại: (a) máy chủ đã ghi nhưng rớt phản hồi → lưu `approverId` không lưu PIN → bấm `"Gửi lại cùng khóa"` không cần PIN trả ngay kết quả cũ (`63.000 đ`); (b) rớt mạng trước khi tới máy chủ → thăm dò không PIN nhận `400` → mở `UncertainPinRetryBox` → nhập lại PIN và gửi đúng cùng `idempotencyKey` và cùng `approverId` → thành công (`56.000 đ`).
     - Hai máy cùng sửa 1 đơn: máy 2 đổi đơn trong lúc máy 1 đang mở hộp giảm giá → máy 1 nhận `409 ORDER_VERSION_CONFLICT`, đóng hộp cũ và tải bản mới; máy 2 hủy đơn → máy 1 hiện tiếng Việt `"Đã hủy"` (BUG-036); máy 2 gộp đơn trong lúc máy 1 còn món gọi thêm → máy 1 hiện tiếng Việt `"Đã gộp"`, không tự nhảy mất nháp, mời bấm `"Mở đơn đích sau khi gộp"`, hỏi xác nhận rồi mới mở đơn đích.
   - Vai **Quản lý (M) ở 1280px**: tự duyệt giảm `15%` và hủy món không cần nhập PIN; khi đổi lên `25%` (`> 20%`) hiện khung PIN chỉ lọc Chủ quán.
   - Vai **Chủ quán (O) ở 1280px và 390px**: tự duyệt giảm `50%` và hủy cả đơn không cần PIN; kiểm tra bố cục `390×844` ở màn POS chính, ngăn kéo giỏ hàng, `DiscountModal`, `TableOperationModal` (Tách & Gộp), `VoidModal` đều `scrollWidth = 390/390` (0 tràn ngang) và mọi nút/ô nhập/ô chọn hiển thị có chiều cao `>= 44px`.
   - Kiểm tra console trình duyệt: 0 lỗi console.
3. **Dừng máy chủ `dev:local` và chạy kiểm tra đầy đủ:**
   - `node .local-db/check-nhanh.mjs` → **mã thoát `0`**:
     - `generate`: exit 0
     - `lint`: exit 0
     - `typecheck`: exit 0
     - `build`: exit 0 (`Generating static pages using 11 workers (29/29)`)
     - `unit`: exit 0 — **7 tệp, 70/70 test đạt** (gồm 21 test mới trong `tests/pos-edit-rules.test.ts`)
     - `integration`: exit 0 — **16 tệp, 70/70 test đạt**
     - Tổng tự động: **140/140 test đạt**.
   - `git diff --check` → mã thoát `0` (không lỗi khoảng trắng).

## Chưa làm / rủi ro / Assumption

- **Không cần đổi backend:** toàn bộ API-05, API-21, API-24..29 của T-022 đáp ứng đủ, kể cả cơ chế kiểm tra replay idempotency trước khi kiểm tra định dạng PIN.
- **Assumption đã chọn:**
  1. **Tách hàm tính thuần cho client (`src/modules/orders/pos-edit-rules.ts`):** `src/modules/orders/discount.ts` đang import `@/server/*` và Prisma nên Client Component không thể import trực tiếp theo kiến trúc mục 1 `HOP-DONG-API.md` và phạm vi T-023 không sửa backend. Đã giữ nguyên công thức `BigInt` giống hệt máy chủ và thêm unit test đối chiếu trực tiếp kết quả giữa `pos-edit-rules.ts` và `discount.ts`.
  2. **Thời điểm nhập PIN cho giỏ trả trước có giảm giá:** Để đảm bảo tuyệt đối không lưu PIN trong state sau khi đóng `DiscountModal` (quy tắc 2) và PIN chỉ gửi kèm lúc tạo đơn (quy tắc 5), `DiscountModal` ở chế độ giỏ trả trước chỉ chọn loại/mức/lý do giảm, còn nhập PIN được đặt ngay trong `PaymentModal` khi xác nhận thu tiền.
  3. **Thăm dò gửi lại trạng thái chưa rõ khi có PIN:** Khi bấm `"Gửi lại cùng khóa"` cho yêu cầu có duyệt PIN, giao diện gửi `pin: ''` cùng `idempotencyKey` và `approverId` cũ; nếu máy chủ đã ghi thì trả ngay kết quả cũ (không chạm bộ đếm sai PIN), nếu chưa ghi máy chủ trả `400 VALIDATION_ERROR` nhắc PIN 6 số (trước giao dịch khóa PIN) và giao diện mở khung nhập lại PIN giữ nguyên khóa và `approverId`.
- **Phần chưa thử:**
  - Chưa kích hoạt khóa 5 phút `429 PIN_LOCKED` trực tiếp trên trình duyệt thật (tránh khóa tài khoản thử nghiệm 5 phút trong chuỗi kiểm); luồng đếm ngược theo `lockedUntil`, xử lý mã `429 PIN_LOCKED` đã được phủ trong unit test `tests/pos-edit-rules.test.ts` và integration test `tests/integration/discount.test.ts`.
  - Chưa thử in vật lý trên máy in nhiệt 80mm thật (đã kiểm tra HTML/CSS bản xem trước 80mm có đầy đủ dòng giảm giá và lý do).

## Cần người nhận chú ý

- **Codex:** review mã frontend mới tách (`src/components/pos/*`, `src/modules/orders/pos-edit-rules.ts`), kiểm thử độc lập các kịch bản 3 vai O/M/C, mất phản hồi gửi lại, PIN sai/khóa, và BUG-036.
- **Claude:** đối chiếu công thức tính tiền/làm tròn/ngưỡng 20%/DEC-035 trong `src/modules/orders/pos-edit-rules.ts`, quy tắc phân quyền tự duyệt theo DEC-033, và luồng giữ giỏ/VietQR/không lưu PIN khi thu trả trước có giảm giá.
- Chưa commit, chưa push, chưa sửa `TASKS.md` / `BUGS.md` / `DECISIONS.md` / `TIEN-DO.md`.

---

## Vòng sửa 1 (BUG-037..044) — ngày 23/12/2026

**Phạm vi:** Sửa triệt để 8 lỗi `BUG-037..044` theo phiếu review `docs/ban-giao/T-023-review-codex.md` và `BUGS.md`, không sửa backend/database/KDS, không sửa `tests/pos-discount-parity.test.ts` hay nới lỏng bất kỳ test sẵn có nào.

### Đã sửa theo từng lỗi

1. **BUG-037 (Cao — PIN gắn chặt nội dung duyệt và xóa thật khỏi state):**
   - Tạo hook dùng chung `src/components/pos/use-scoped-pin.ts` cùng các hàm thuần `buildDraftItemsFingerprint`, `buildApprovalScopeKey`, `reconcileScopedPinState` trong `src/modules/orders/pos-edit-rules.ts`.
   - Áp dụng thống nhất cho cả 4 nơi nhập PIN: `PaymentModal`, `DiscountModal`, `VoidModal`, và `UncertainPinRetryBox` (không sao chép logic).
   - Mọi thay đổi về loại giảm, mức giảm, lý do, tạm tính/tổng tiền/giá món, danh sách món trong giỏ, người duyệt, cờ `requireOwner`, `version` đơn, món/đơn bị hủy, hoặc khi ô PIN bị ẩn / hộp bị che (`paused`) / hộp đóng đều ghi đè thật `pinState.value = ''` trong React state (quay lại đúng mức cũ như `21% → 20% → 21%` hoặc đóng hộp đè mà không đổi giảm giá thì ô PIN vẫn rỗng).
2. **BUG-040 (Cao — Xác minh ghi `sessionStorage` trước khi gửi đủ 9 lệnh):**
   - `savePosDraft` (`src/modules/orders/pos-utils.ts`) ghi và đọc lại để xác minh, trả về `boolean`.
   - Thêm hàm thuần `decideSubmissionPersistence` (`src/modules/orders/pos-state.ts`) áp dụng trong `executeSubmission` cho cả 9 lệnh ghi: nếu lần gửi mới không lưu được `pendingSubmission` thì **không gọi máy chủ** (`fetch` = 0), khôi phục trạng thái trước khi gửi và báo rõ cần giải phóng bộ nhớ trình duyệt hoặc tải lại trang.
   - Khi gửi lại một yêu cầu đã ở trạng thái `uncertain` mà bộ nhớ đầy, vẫn cho gửi lại bằng khóa đang giữ trong bộ nhớ và hiển thị cảnh báo mạnh `"Tuyệt đối không đóng hoặc tải lại trang cho tới khi có kết quả"` (đồng bộ không bị ghi đè bởi effect lưu nháp).
   - Khi soạn giỏ mà không lưu được bản nháp thì hiện cảnh báo nhẹ không chặn soạn món.
3. **BUG-041 (Cao — Trả kết hợp khi đổi tổng & an toàn hiển thị mã VietQR):**
   - Thêm hàm thuần `reconcilePaymentRowsForNewTotal` và `evaluateVietQrDisplay` (`src/modules/orders/pos-state.ts`), nối vào `PaymentModal`.
   - Khi tổng thay đổi trong lúc trả kết hợp, khoản tự gợi ý (khoản 2 chưa bị người dùng tự sửa) tự cập nhật theo phần còn thiếu và giữ nguyên khoản người dùng đã nhập; nếu phần còn thiếu bằng `0` thì bỏ luôn khoản `VIETQR`.
   - Ẩn hoàn toàn mã SVG VietQR (`data-vietqr-hidden="true"`) kèm lời giải thích tiếng Việt bất cứ khi nào tổng các khoản chưa khớp tổng phải thu hoặc có khoản không hợp lệ.
4. **BUG-038 (Trung bình — Lỗi 403 người duyệt khi không còn hộp mở):**
   - Thêm hàm thuần `resolveApprovalErrorDisplay` (`src/modules/orders/pos-edit-rules.ts`) và gọi trong `page.tsx`.
   - Khi bị `403` liên quan người duyệt (`APPROVAL_REQUIRED`, `APPROVER_ROLE_INSUFFICIENT`, `APPROVER_LOCKED_OR_NO_PIN`, `APPROVER_NOT_FOUND`) mà không còn hộp duyệt nào mở (ví dụ sau tải lại trang rồi gửi lại từ `PosOrderPanel`), hiển thị rõ lý do ở `actionError` của bảng đơn, giữ nguyên giỏ/đơn và nêu rõ yêu cầu trước chưa được ghi để thực hiện lại với người duyệt khác.
5. **BUG-039 (Thấp — Nhận diện `pin_reentry_required` theo cấu trúc):**
   - Bỏ hoàn toàn nhận diện bằng câu chữ `/PIN/i` trong `resolveSubmissionHttpError` (`src/modules/orders/pos-state.ts`) và `isPinValidationPromptError`.
   - Mọi lần gửi lại `wasPreviouslyUncertain && sentWithoutPin` nhận `400 VALIDATION_ERROR` đều phân loại là `pin_reentry_required` (giữ khóa chống trùng); nếu đã gửi kèm PIN (`sentWithoutPin: false`) mà vẫn nhận `400 VALIDATION_ERROR` thì từ chối và bỏ khóa. Không sửa backend.
6. **BUG-042 (Thấp — Nội dung hộp xác nhận chuyển sang Trả sau):**
   - Thêm `formatDropVietQrConfirmCopy` (`src/modules/orders/pos-edit-rules.ts`) và truyền cờ `hasDiscount` vào `ConfirmDiscardModal`.
   - Chỉ khi giỏ thật sự đang có giảm giá mới nêu rõ việc chuyển sang Trả sau sẽ gỡ cả giảm giá và cần áp dụng/duyệt lại sau khi mở bàn.
7. **BUG-043 (Thấp — Phân biệt đơn có giảm giá theo `discountType !== null`):**
   - Thêm `hasOrderDiscount` (`order.discountType !== null`) và áp dụng ở mọi điểm kiểm tra đơn đang có giảm giá (`PosOrderPanel`, `VoidModal`, `TableOperationModal` tab Chuyển & Tách, `use-pos-edit-actions.ts`, `calculateMergePreview`).
   - Giữ nguyên kiểm tra `order.discountAmount > 0` trên hóa đơn nhiệt 80mm (`src/components/print/receipt-80mm.tsx`) nên giảm giá làm tròn về `0 đ` (ví dụ 1% trên đơn `40.000 đ`) vẫn hiện đủ nút `Đổi giảm`, `Gỡ` và các cảnh báo nghiệp vụ nhưng không in dòng giảm `0 đ` lên hóa đơn.
8. **BUG-044 (Thấp — Vùng chạm `>= 44×44`, `useId()`, duy nhất 1 `UncertainPinRetryBox`):**
   - Bổ sung `min-w-[44px]` cho các nút `Gỡ` và chip nhanh (`44 × 44 px` đo thực tế trên cả 1280px và 390px).
   - Chuyển các ID nhập liệu trong `PinApprovalFields` và `UncertainPinRetryBox` sang `useId()` (0 ID trùng lặp trên toàn DOM).
   - Thêm `selectUncertainPinHost` (`src/modules/orders/pos-state.ts`) bảo đảm tại mọi thời điểm chỉ dựng tối đa **1** `UncertainPinRetryBox` trong DOM (kể cả khi mở modal hay ngăn kéo mobile 390px).

### File đã sửa / tạo mới trong Vòng sửa 1

- Sửa:
  - `src/modules/orders/pos-edit-rules.ts`
  - `src/modules/orders/pos-state.ts`
  - `src/modules/orders/pos-utils.ts`
  - `src/components/pos/confirm-discard-modal.tsx`
  - `src/components/pos/discount-modal.tsx`
  - `src/components/pos/payment-modal.tsx`
  - `src/components/pos/pin-approval-fields.tsx`
  - `src/components/pos/pos-order-panel.tsx`
  - `src/components/pos/remove-discount-modal.tsx`
  - `src/components/pos/table-operation-modal.tsx`
  - `src/components/pos/uncertain-pin-retry-box.tsx`
  - `src/components/pos/use-pos-edit-actions.ts`
  - `src/components/pos/void-modal.tsx`
  - `src/app/pos/page.tsx`
  - `docs/ban-giao/T-023-ket-qua.md`
- Tạo mới:
  - `src/components/pos/use-scoped-pin.ts`
  - `tests/t023-bugfixes.test.ts`

### Lệnh đã chạy và kết quả (Vòng sửa 1)

1. **Xác nhận unit test đỏ trên mã cũ trước khi sửa:**
   - `npm run test:unit -- tests/t023-bugfixes.test.ts` (trên mã cũ) → **9 failed | 1 passed** (đỏ đúng trên cả 8 lỗi).
2. **Tái hiện trước khi sửa trên trình duyệt (`dev:local` cổng 3217, 1280px):**
   - Xác nhận tái hiện thành công cả 8 lỗi trên mã cũ trước khi chỉnh `src/`: `BUG-037` (PIN còn 6 ký tự khi đổi 10%→100%), `BUG-038` (403 sau reload biến mất không hiện lỗi ở bảng đơn), `BUG-039` (400 không có chữ `"PIN"` bỏ mất khóa), `BUG-040` (`QuotaExceededError` vẫn gọi `POST /api/v1/orders` = 1), `BUG-041` (trả kết hợp 25k+45k giảm 10% còn 63k nhưng QR vẫn giữ `45000`), `BUG-042` (hộp đổi sang Trả sau không báo gỡ giảm giá), `BUG-043` (đơn 40k giảm 1% = 0 đ bị ẩn nút `Gỡ`), `BUG-044` (nút `Gỡ` kích thước `39 × 44 px` và trùng 2 `#uncertain-retry-pin` trong DOM).
3. **Kiểm thử sau khi sửa trên trình duyệt (`dev:local` cổng 3217):**
   - **Tại `1280×800` (đủ cả 8 lỗi):**
     - `BUG-037`: `PaymentModal` (đè `DiscountModal` rồi bấm Hủy → PIN từ 6 về 0; đổi 10%→100% → 0); `DiscountModal` vai Quản lý (`21%` gõ 6 số → về `20%` ẩn ô → quay lại `21%` về 0; đổi lý do A→B về 0); `VoidModal` vai Thu ngân (đổi lý do về 0).
     - `BUG-038`: tải lại trang không mở hộp thoại, gửi lại nhận `403 APPROVER_LOCKED_OR_NO_PIN` → bảng đơn hiện rõ lý do tiếng Việt, nêu rõ yêu cầu trước chưa được ghi và hướng dẫn chọn người duyệt khác, giữ nguyên đơn/bàn.
     - `BUG-039`: gửi lại thăm dò không PIN nhận `400 VALIDATION_ERROR` với câu chữ không chứa `"PIN"` (`"Mã duyệt phải gồm 6 chữ số."`) → giữ nguyên khóa chống trùng và mở `UncertainPinRetryBox`.
     - `BUG-040`: `QuotaExceededError` khi soạn giỏ → hiện cảnh báo nhẹ không chặn soạn; khi gửi lệnh mới → **0 lệnh `fetch`** gọi máy chủ và hiện lỗi yêu cầu giải phóng bộ nhớ trình duyệt; khi gửi lại lệnh đã `uncertain` trong lúc bộ nhớ đầy → gửi lại đúng cùng `idempotencyKey` (`sameKey: true`, `retryFetchCalls: 2`) và hiện cảnh báo `"Tuyệt đối không đóng hoặc tải lại trang"`.
     - `BUG-041`: tách `25.000` tiền mặt + `45.000` VietQR tự gợi ý (`540545000`) → áp giảm 10% (`63.000`) → tiền mặt giữ `25.000`, VietQR tự cập nhật `38.000` (`540538000`); tự sửa VietQR thành `40.000` (lệch tổng) → ẩn SVG (`svgCount: 0`, hiện giải thích `[data-vietqr-hidden="true"]`); đổi giảm `45.000 đ` (còn thiếu `0`) → bỏ hẳn dòng `VIETQR` (còn 1 dòng `CASH`, `svgCount: 0`).
     - `BUG-042`: có giảm giá trên giỏ + mã QR giữ chỗ → hộp chuyển sang Trả sau nêu rõ `"gỡ giảm giá"` và `"duyệt lại"`; gỡ giảm giá xong thử lại → không còn nhắc giảm giá.
     - `BUG-043`: đơn `40.000 đ` giảm 1% (`discountType: "PERCENT"`, `discountAmount: 0`) → `PosOrderPanel` hiện `Đổi giảm`, `Gỡ` và cảnh báo gọi thêm; `VoidModal` (đơn 2 dòng món) hiện cảnh báo gỡ giảm giá; `TableOperationModal` tab Chuyển báo giữ nguyên và tab Tách báo gỡ giảm giá; sau khi thu tiền, xem trước hóa đơn 80mm **không** in dòng giảm `0 đ`.
     - `BUG-044`: nút `Gỡ` đo được **`44 × 44 px`**; khi `DiscountModal` đang mở với trạng thái nhập lại PIN → chỉ có đúng **`1`** `UncertainPinRetryBox` (`pinBoxes: 1`, `pinInputs: 1`), **`0`** ID trùng lặp trên toàn DOM (`dupIds: []`).
   - **Tại `390×844` (`--mobile`) cho `BUG-037, 040, 041, 044`:**
     - Không tràn ngang (`scrollWidth <= 390`) ở màn hình chính, ngăn kéo giỏ hàng, `PaymentModal` và khung `UncertainPinRetryBox`.
     - Nút `Gỡ` đo được `44 × 44 px`; PIN bị xóa khi bị che (`pinCleared390: true`); trả kết hợp cập nhật VietQR sang `38.000` (`qrUpdated38k: true`) và ẩn QR khi lệch tổng (`qrHidden390: true`); `QuotaExceededError` chặn gửi mới với 0 lệnh `fetch` (`blocked40_390: true`); chỉ dựng đúng 1 `UncertainPinRetryBox` và 0 ID trùng (`inModalBoxes: 1`, `dupIds: []`).
   - **Hồi quy thực tế cuối-đến-cuối tại `1280×800` (backend thật, không mock):**
     - Bán mang đi tiền mặt → thu tiền & xem trước hóa đơn 80mm đạt.
     - Bán VietQR 1 khoản → giữ mã, dựng SVG và thu tiền đạt.
     - Mở bàn Trả sau (3 món) → tạo đơn `SUBMITTED` đạt.
     - Giảm giá `10%` có PIN Quản lý (nhập qua `stdin`, không in bí mật) → áp dụng thành công.
     - Hủy 1 dòng món có PIN Quản lý → còn 2 món, gỡ giảm giá đúng BR-05.
     - Tách 1 món sang bàn trống `B12` → bàn cũ còn 1 món, tạo đơn mới ở `B12`.
     - Gộp bàn vào `B12` → chuyển sang đơn đích `B12` đủ 2 món, tổng `60.000 đ`.
     - Kiểm tra `orca console`: **0 lỗi console**.
4. **Dừng máy chủ `dev:local` và chạy kiểm tra đầy đủ:**
   - `node .local-db/check-nhanh.mjs` → **mã thoát `0`**:
     - `generate`: exit 0 (36s)
     - `lint`: exit 0 (3s — 0 cảnh báo, 0 lỗi)
     - `unit`: exit 0 (10s — **9 tệp, 81/81 test đạt**, gồm 10 test mới ở `tests/t023-bugfixes.test.ts` và giữ nguyên `tests/pos-discount-parity.test.ts`)
     - `typecheck`: exit 0 (25s)
     - `integration`: exit 0 (62s — **16 tệp, 70/70 test đạt**)
     - `build`: exit 0 (38s — `Generating static pages using 11 workers (29/29)`)
   - Tổng tự động: **151/151 test đạt**.
   - `git diff --check` → mã thoát `0`.

### Phần chưa thử trong Vòng sửa 1

- Chưa kích hoạt khóa 5 phút `429 PIN_LOCKED` trực tiếp trên trình duyệt thật (tránh khóa tài khoản thử nghiệm trong chuỗi chạy; đã được kiểm trong unit test và integration test).
- Chưa thử in vật lý trên máy in nhiệt 80mm thật (đã xác minh DOM bản xem trước 80mm không in dòng giảm `0 đ`).
- Trong các kịch bản `BUG-040` ở trình duyệt, kiểm tra thực tế tập trung trên lệnh `create` (trả trước), còn cả 9 lệnh ghi đều dùng chung 1 đường `executeSubmission` + `decideSubmissionPersistence` đã được kiểm đơn vị đầy đủ cho cả 9 `kind`.
