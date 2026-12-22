# Phiếu bàn giao T-021: Màn hình POS, thu tiền, hóa đơn 80mm

Task: T-021 | Từ: Antigravity (UX/UI & Frontend) | Đến: Codex (Review kỹ thuật & QR) và Claude (Review logic tiền & Điều phối)

## Đã làm

1. **Hàm thuần tách khỏi giao diện (không thêm thư viện, theo DEC-028):**
   - `src/modules/store/qr-encoder.ts`: bộ mã hóa QR Code chuẩn ISO/IEC 18004 (Model 2, Byte mode, phiên bản 1..15, mức sửa lỗi L/M, Reed-Solomon trên GF(256), đủ 8 mặt nạ + 4 luật phạt + thông tin định dạng/phiên bản) và xuất đường dẫn SVG (`qrMatrixToSvgPath`).
   - `src/modules/store/vietqr.ts`: dựng chuỗi EMVCo VietQR (NAPAS `A000000727`, `QRIBFTTA`, tiền tệ `704`, số tiền nguyên VND, mã `ORD-...` trong `62.08`), tính `CRC16-CCITT-FALSE` (`0x1021` / `0xFFFF`), kiểm tra cấu hình ngân hàng (`isValidVietQrConfig`), không vẽ mã giả khi thiếu cấu hình.
   - `src/modules/orders/pos-utils.ts`: tính tạm tính giỏ hàng bằng `BigInt` khớp `BR-01`, gộp/cập nhật dòng giỏ hàng (giới hạn 1..50/dòng, tối đa 30 dòng, ghi chú ≤ 150 ký tự), đồng bộ giỏ với thực đơn mới (phát hiện đổi giá và món/size/topping hết hàng), kiểm tra khoản thu đơn lẻ và kết hợp (mỗi phương thức tối đa một khoản, tổng khớp, tiền thối, mã tham chiếu thẻ bắt buộc, tổng 0 đ), lưu nháp giỏ hàng theo từng `userId` vào `sessionStorage` (không lưu mật khẩu/PIN, xóa khi đổi người hoặc đăng xuất, giữ nguyên `orderCode`, `draftStartedAt`, `idempotencyKey` và trạng thái `uncertain` khi mất phản hồi), ánh xạ đầy đủ mã lỗi `SCR-03` trong phạm vi.
2. **Thành phần giao diện POS và hóa đơn 80mm:**
   - `src/components/pos/pos-menu-panel.tsx`: tìm kiếm theo tên/mã món (không phân biệt dấu), lọc nhóm thực đơn, hiển thị món hết hàng mờ và khóa bấm, thêm 1 chạm cho món không có size.
   - `src/components/pos/pos-order-panel.tsx`: giỏ nháp tạm tính, đơn đang mở (`SUBMITTED`) phân tách rõ món đã gửi pha chế và món gọi thêm, chọn `Mang đi (Trả trước)` / `Tại bàn` (`Trả sau` hoặc `Trả trước tại bàn` chỉ chọn bàn trống theo DEC-027), khóa chỉnh sửa khi đang gửi hoặc chưa rõ kết quả kèm nút `"Gửi lại cùng khóa"`.
   - `src/components/pos/item-config-modal.tsx`: chọn size `ACTIVE` mặc định, chọn topping (khóa topping hết hàng), tăng/giảm số lượng, chip ghi chú nhanh và ô ghi chú ≤ 150 ký tự.
   - `src/components/pos/table-picker-modal.tsx`: chọn bàn trống đang hoạt động cho đơn mới hoặc mở nhanh bàn đang có khách.
   - `src/components/pos/payment-modal.tsx`: thu tiền `Tiền mặt` (nút mệnh giá nhanh `Đủ tiền`, `50k`, `100k`, `200k`, `500k` và tính tiền thối), `VietQR` (tự gọi `POST /api/v1/orders/reserve-code` cho đơn trả trước mới), `Thẻ` (bắt buộc mã tham chiếu), và trả kết hợp tối đa 3 phương thức. Khi tổng máy chủ lệch tạm tính, tải lại thực đơn và yêu cầu xem lại, không tự thu.
   - `src/components/pos/vietqr-card.tsx`: hiển thị mã QR SVG và thông tin chuyển khoản; báo lỗi rõ và không vẽ mã giả khi thiếu cấu hình VietQR.
   - `src/components/pos/open-shift-modal.tsx`: hộp thoại mở ca trực tiếp tại POS qua `API-51` (`POST /api/v1/shifts/open`) theo DEC-029, xử lý `SHIFT_ALREADY_OPEN`, `EXPLANATION_REQUIRED` và giữ `idempotencyKey` khi mất mạng; không liên kết tới `/shift`.
   - `src/components/pos/paid-orders-drawer.tsx`: ngăn `"Đơn đã thu hôm nay"` (`API-22 GET /orders?status=PAID&date=<hôm nay VN>&q=...`), ẩn tổng tiền trong danh sách đối với `CASHIER` theo DEC-024, mở xem trước để in lại.
   - `src/components/print/receipt-80mm.tsx` và `src/app/globals.css`: thành phần hóa đơn nhiệt 80mm (`@page { size: 80mm auto; margin: 0; }`, khung `72mm`, nền trắng chữ đen, đầy đủ thông tin đơn/món/topping/ghi chú/giảm giá/khoản thu/tiền thối/`(Bản in lại)`).
   - `src/app/pos/page.tsx`: ghép hoàn chỉnh `/pos` ở 1280px (2 cột) và 390px (1 cột + thanh tóm tắt đáy + bottom sheet), nhận đúng `orderId`/`tableId`/`mode` từ `/tables`, polling 2 giây không chồng nhau và không ghi đè giỏ đang sửa, xử lý 401 (giữ nháp theo người dùng về `/login`) và 403 (xóa dữ liệu nhạy cảm, xác minh lại vai như `/tables`). Không hiện nút giảm giá, hủy, chuyển/tách/gộp hay liên kết `/shift`.
3. **Unit test hàm thuần:**
   - `tests/vietqr.test.ts` (6 test): kiểm vector chuẩn `CRC16-CCITT`, cấu trúc EMVCo TLV NAPAS, phát hiện sửa chuỗi/sai cấu hình, và bộ giải mã QR độc lập đọc ngược toàn bộ ma trận (format BCH, version BCH, unmask, de-interleave, kiểm chứng syndrome Reed-Solomon trên GF(256), giải mã UTF-8) qua nhiều kích cỡ V1..V10 ở cả mức L và M.
   - `tests/pos-utils.test.ts` (7 test): kiểm tạm tính BR-01, gộp/sửa dòng giỏ, đồng bộ đổi giá/hết hàng, kiểm chứng thanh toán đơn lẻ & kết hợp, lưu/xóa `sessionStorage` theo `userId` và chuyển `submitting` sang `uncertain` khi tải lại, ánh xạ lỗi SCR-03.

## File đã sửa

- Sửa:
  - `src/app/pos/page.tsx`
  - `src/app/globals.css`
- Tạo mới:
  - `src/modules/store/qr-encoder.ts`
  - `src/modules/store/vietqr.ts`
  - `src/modules/orders/pos-utils.ts`
  - `src/components/pos/vietqr-card.tsx`
  - `src/components/pos/open-shift-modal.tsx`
  - `src/components/pos/item-config-modal.tsx`
  - `src/components/pos/table-picker-modal.tsx`
  - `src/components/pos/payment-modal.tsx`
  - `src/components/pos/paid-orders-drawer.tsx`
  - `src/components/pos/pos-menu-panel.tsx`
  - `src/components/pos/pos-order-panel.tsx`
  - `src/components/print/receipt-80mm.tsx`
  - `tests/vietqr.test.ts`
  - `tests/pos-utils.test.ts`
  - `docs/ban-giao/T-021-ket-qua.md`
- Ghi chú: `src/app/tables/page.tsx` đã có sẵn đầy đủ liên kết `/pos?orderId=...`, `/pos?tableId=...&mode=dine-in`, `/pos?mode=takeaway` và `/pos` nên không cần chỉnh sửa.

## Lệnh đã chạy và kết quả

1. `node .local-db/check-nhanh.mjs` (sau khi đã dừng `dev:local` và PostgreSQL): **mã thoát 0**
   - `generate`: exit 0 (11s)
   - `lint` (`oxlint --deny-warnings`): exit 0 (2s) — 0 warning, 0 error
   - `typecheck` (`tsc --noEmit`): exit 0 (11s)
   - `unit` (`npm run test:unit`): exit 0 (8s) — **4 test file, 23/23 test đạt** (gồm 13 test mới: 6 trong `vietqr.test.ts`, 7 trong `pos-utils.test.ts`)
   - `integration` (`npm run test:integration`): exit 0 (55s) — **13 test file, 55/55 test đạt**
   - `build` (`npx next build`): exit 0 (33s) — Generating static pages 29/29
2. Kiểm thử trình duyệt Orca trên `npm run dev:local -- --port 3217` (đăng nhập bằng `cashier` từ `.local-db/tai-khoan-thu.json`, 0 lỗi console):
   - **1280×800px**: `scrollWidth === 1280` (không tràn ngang), 29/29 điều khiển hiển thị đạt chiều cao `≥ 44px`, 0 liên kết `/shift`.
   - **390×844px (mobile)**: `scrollWidth === 390` (không tràn ngang), 29/29 điều khiển hiển thị đạt `≥ 44px`, mở Bottom Sheet giỏ hàng không tràn ngang.
   - **NFR-01 đơn 3 món trả trước mang đi + trả kết hợp (Tiền mặt có tiền thối 50.000 đ + Thẻ `CARD-E2E-01`)**: hoàn tất và mở hóa đơn 80mm (`ORD-20261222-0009`) trong **8,41 giây** (đạt ≤ 30 giây).
   - **VietQR trả trước** (`Cà phê sữa` Size L + `Trân châu` + ghi chú `Ít đá`, 35.000 đ): tự gọi `reserve-code` nhận `ORD-20261222-0010`, dựng chuỗi EMVCo đúng CRC (`...540535000...ORD-20261222-00106304DD93`) và vẽ SVG QR (`pathLen: 8678`), tạo đơn đúng mã `ORD-20261222-0010`.
   - **Ngăn "Đơn đã thu hôm nay" & In lại 80mm**: danh sách `CASHIER` không hiện số tiền tổng theo DEC-024, bấm `"In lại"` hiển thị hóa đơn 80mm có `(Bản in lại)` và vùng in `.pos-receipt-print-root`.
   - **Trả sau từ `/tables` (`B01`) → Gọi thêm món (`Lượt 2`) → Máy khác thêm món (`version` tăng, tổng 60k → 80k) → Thu tiền mặt (đưa 100k thối 20k)**: POS cập nhật đúng thông báo máy khác sửa, thu tiền xong `B01` trở về `EMPTY`.
   - **Trả trước tại bàn trống (`B02`, DEC-027)**: hóa đơn in `Bàn B02 (Trả trước)`, sau thu `B02` vẫn giữ trạng thái `EMPTY`.
   - **Tải lại trang còn giỏ & Món vừa hết hàng (`409 ITEM_UNAVAILABLE`)**: sau `reload` giỏ hàng 20.000 đ vẫn giữ nguyên từ `sessionStorage`; khi tắt `BN01` phía máy chủ rồi gửi đơn, POS báo lỗi món hết hàng, tải lại thực đơn và khóa nút `BN01`.
   - **Mất mạng khi gửi rồi gửi lại cùng khóa**: giả lập rớt phản hồi sau khi máy chủ đã ghi đơn → khóa ô nhập tiền & lưu `pendingSubmission.status = "uncertain"` kèm `idempotencyKey` → bấm `"Gửi lại cùng khóa"` gửi lại đúng cùng `idempotencyKey` (`capturedKeyCount: 2`, `sameKeyUsed: true`) và `orderDelta === 1` (chỉ tạo đúng 1 đơn).
   - **Hộp thoại mở ca (`API-51`, DEC-029)**: kiểm chứng xử lý lỗi thật `409 SHIFT_ALREADY_OPEN` và tải lại trạng thái ca.
   - **Đăng xuất xóa giỏ**: sau đăng xuất, khóa nháp `cafe-pos:draft:v1:*` trong `sessionStorage` bằng rỗng.
   - Đã đóng tab trình duyệt Orca, dừng `dev:local` và xác nhận `PG_COUNT=0`, `LISTEN3217=0`.

## Assumption (Giả định đã chọn)

- **A-T021-01 (Mở xem trước hóa đơn 80mm ngay sau thu tiền):** Thay vì gọi `window.print()` chặn hộp thoại in hệ điều hành ngay lập tức, sau khi thu tiền thành công POS mở ngay `ReceiptPreviewModal` khổ 80mm kèm nút `"In hóa đơn 80mm"` 1 chạm (và nút `"Xem & In lại"` trên toast). Điều này giúp thu ngân xem lại tiền thối và tránh treo trình duyệt nhúng khi kiểm thử tự động.
- **A-T021-02 (Danh sách "Đơn đã thu hôm nay" cho vai `CASHIER` theo DEC-024):** API `GET /api/v1/orders` hiện trả trường `total` trong `OrderSummary`, nhưng giao diện ngăn `"Đơn đã thu hôm nay"` ẩn cột tổng tiền đối với vai `CASHIER` (chỉ hiện mã đơn, bàn/mang đi, giờ, số món và nút `In lại`) để tránh lộ tổng tiền két trong ca; vai `OWNER`/`MANAGER` vẫn thấy tổng tiền từng đơn.
- **A-T021-03 (Chế độ QR EMVCo VietQR):** Sử dụng Point of Initiation Method `12` (động, có kèm số tiền tại thẻ `54` và mã `ORD-...` tại thẻ `62.08`), mã dịch vụ `QRIBFTTA`, mức sửa lỗi QR mặc định `M`.

## Chưa làm / phần chưa thử và rủi ro

- **Chưa thử in ra máy in nhiệt vật lý 80mm thật** (chỉ kiểm tra cấu trúc DOM, CSS `@media print` / `@page { size: 80mm auto }`, và xem trước trên trình duyệt).
- **Chưa thử nhánh `409 EXPLANATION_REQUIRED` trên trình duyệt sống** vì API chốt ca (`API-52`) thuộc T-040 chưa có để tạo ca lệch > 10.000 đ; nhánh xử lý mã lỗi và giao diện cảnh báo đã được cài đặt trong `OpenShiftModal` + `PosPage` và kiểm thử ánh xạ lỗi trong `tests/pos-utils.test.ts`.
- **Chưa thử trạng thái thiếu biến môi trường `VIETQR_*` trên `dev:local`** vì `scripts/dev-local.ts` luôn nạp sẵn cấu hình VietQR thử nghiệm; hành vi từ chối và không vẽ mã giả đã được kiểm tra qua unit test (`isValidVietQrConfig`, `validatePaymentDrafts`) và `VietQrCard`.
- **Chưa thử kịch bản `403 FORBIDDEN` khi bị hạ vai giữa phiên trên trình duyệt sống** (đã tái sử dụng cùng hàm `reverifyRoleAfterForbidden` và cơ chế xóa dữ liệu nhạy cảm như `/tables`).
- **Hạng mục ngoài phạm vi T-021 (chưa làm theo yêu cầu):** Giảm giá, hủy món/đơn, chuyển/tách/gộp bàn (T-022/T-023), KDS/SSE (T-030), trang `/shift` đầy đủ (T-041).

## Cần người nhận chú ý

- **Codex:** Kiểm tra bộ mã hóa QR thuần TypeScript (`src/modules/store/qr-encoder.ts`) và bộ dựng chuỗi EMVCo VietQR (`src/modules/store/vietqr.ts`) bằng bộ đọc ngược độc lập; kiểm tra `tests/vietqr.test.ts` và `tests/pos-utils.test.ts`.
- **Claude:** Kiểm tra luồng tiền tạm tính so với số máy chủ trả về, khóa giỏ/khoản thu khi `pendingSubmission.status === "uncertain"`, giữ nguyên `idempotencyKey` / `orderCode` / `draftStartedAt` trong `sessionStorage` theo người dùng, nhắc kiểm tra khoản nhận với VietQR trả trước, và cách xử lý `PAYMENT_MISMATCH` / `ORDER_VERSION_CONFLICT` trong `src/app/pos/page.tsx` và `src/components/pos/payment-modal.tsx`.


---

## Vòng sửa 1 (Khắc phục BUG-024..032 theo review của Codex và Claude)

Task: T-021 (Vòng sửa 1) | Từ: Antigravity | Đến: Codex, Claude

### Đã sửa

1. **Tách hàm thuần quy tắc chuyển trạng thái (`src/modules/orders/pos-state.ts`) và viết 12 unit test mới (`tests/pos-state.test.ts`):**
   - `resolveSubmissionHttpError`, `shouldClearPosDraftAfterForbidden` (`BUG-024`, `DEC-030`)
   - `shouldAutoOpenTableOrder`, `detectSelectedTableOccupiedByOther`, `buildPosUrlForContext` (`BUG-025`)
   - `shouldWarnBeforeLogout` (`BUG-026`)
   - `evaluateContextSwitch`, `planPosHydration` (`BUG-027`, `BUG-028`)
   - `shouldAcceptReservedCode` (`BUG-030`)
   - `computeAutoSecondRowAmount` (`BUG-032`)
2. **`BUG-024` (Cao):**
   - Khi gửi lại yêu cầu đang ở trạng thái `uncertain` mà gặp `401`, giữ nguyên `pendingSubmission` (đúng `idempotencyKey`, nội dung `payload`, `orderCode`) trong `sessionStorage` để đăng nhập lại cùng tài khoản vẫn thấy trạng thái cần gửi lại. `401` ở lần gửi đầu tiên vẫn được bỏ khóa an toàn.
   - Nhánh `403`: giữ nguyên `sessionStorage` trong lúc gọi `GET /api/v1/auth/me` xác minh lại vai trò; chỉ xóa nháp khi `/auth/me` xác nhận thật sự mất vai POS (`shouldClearPosDraftAfterForbidden`), không xóa khi `/auth/me` trả vẫn đủ quyền, `401` hoặc lỗi mạng.
3. **`BUG-025` (Cao):**
   - Tải nền (polling 2s) và làm mới thủ công không bao giờ tự mở hoặc tự đổi đơn/bàn đang làm. Chỉ tự mở đơn theo `tableId` ở lần tải đầu khi giỏ trống, chưa giữ mã và chưa có yêu cầu đang khóa.
   - Khi bàn trống đang chọn bị máy khác mở đơn, POS giữ nguyên giỏ hàng, hiển thị cảnh báo rõ kèm 2 lựa chọn `"Chọn bàn trống khác"` và `"Mở đơn bàn ..."`.
   - Kiểm tra lại `contextEpochRef` sau mỗi `await`; đồng bộ URL (`/pos?orderId=...`, `/pos?tableId=...&mode=dine-in`, `/pos?mode=takeaway`) ngay khi đổi bàn hoặc đổi chế độ.
4. **`BUG-028` (Cao):**
   - Theo dõi tường minh `linkedOrderId` (tách khỏi `activeOrder` đang chờ tải) khi lưu `sessionStorage`, đảm bảo tải lại nhiều lần liên tiếp vẫn giữ nguyên món gọi thêm và liên kết `orderId`, kể cả khi `GET /orders/:id` chưa xong hoặc gặp lỗi.
5. **`BUG-026` & `BUG-029` (Trung bình):**
   - Tạo hàm đăng xuất dùng chung `performSharedLogout`, `getUncertainPosDraftForUser` (`src/components/auth/logout-utils.ts`) và hộp thoại cảnh báo `LogoutWarningModal` (`src/components/auth/logout-warning-modal.tsx`).
   - Áp dụng đồng bộ cho mọi nút đăng xuất ở `/pos`, `/tables`, khu quản trị (`AdminShell`) và `/kds`: luôn xóa nháp POS khi đăng xuất thành công; nếu còn yêu cầu chưa rõ kết quả thì chặn và cảnh báo rõ, cho chọn quay lại POS gửi lại hoặc xác nhận `"Vẫn đăng xuất và xóa nháp"`.
6. **`BUG-027` (Trung bình):**
   - Tạo `ConfirmDiscardModal` (`src/components/pos/confirm-discard-modal.tsx`): khi giỏ còn món hoặc đã giữ mã VietQR mà người dùng chọn bàn/đơn khác, đổi `PAY_FIRST → PAY_LATER`, bấm `+ Đơn mới`, hoặc vào từ URL khác, hệ thống hỏi xác nhận trước. Khi mở đơn mới, luôn gọi `GET /orders/:id` trước và chỉ bỏ giỏ cũ sau khi đơn mới tải thành công.
7. **`BUG-030` (Trung bình):**
   - Phản hồi `POST /api/v1/orders/reserve-code` đối chiếu `reserveCodeKeyRef`, `contextEpochRef`, chế độ `PAY_FIRST` và `linkedOrderId` qua `shouldAcceptReservedCode`, đồng thời hủy `AbortController` khi xóa/đổi nháp để bỏ qua phản hồi muộn của giỏ cũ.
8. **`BUG-031` & `DEC-031` (Trung bình):**
   - Tạo hook bẫy tiêu điểm dùng chung `useModalFocus` (`src/components/pos/use-modal-focus.ts`) và gắn vào toàn bộ hộp thoại POS (`PaymentModal`, `ReceiptPreviewModal`, `ItemConfigModal`, `TablePickerModal`, `OpenShiftModal`, `PaidOrdersDrawer`, `ConfirmDiscardModal`, `LogoutWarningModal`, ngăn kéo giỏ hàng mobile).
   - Đặt sẵn tiêu điểm vào nút `"In hóa đơn 80mm"` khi mở `ReceiptPreviewModal` (`DEC-031`), giữ `Tab`/`Shift+Tab` trong hộp thoại và trả tiêu điểm khi đóng.
9. **`BUG-032` (Thấp):**
   - Trong `PaymentModal`, khi có đúng 2 dòng thanh toán và người dùng chưa tự sửa dòng 2, chỉnh số tiền dòng 1 tự động cập nhật phần còn thiếu cho dòng 2 (ngừng ghi đè ngay khi người dùng tự chỉnh dòng 2).
10. Giữ nguyên `paidByName || createdByName` trên hóa đơn (`DEC-032`), giữ nguyên việc tạo khóa mới sau lỗi nghiệp vụ 4xx (`DEC-030`), không đụng `tests/t021-review.test.ts`.

### File đã sửa / tạo thêm ở Vòng sửa 1

- Tạo mới:
  - `src/modules/orders/pos-state.ts`
  - `tests/pos-state.test.ts`
  - `src/components/pos/use-modal-focus.ts`
  - `src/components/pos/confirm-discard-modal.tsx`
  - `src/components/auth/logout-utils.ts`
  - `src/components/auth/logout-warning-modal.tsx`
- Sửa:
  - `src/app/pos/page.tsx`
  - `src/components/pos/pos-order-panel.tsx`
  - `src/components/pos/payment-modal.tsx`
  - `src/components/print/receipt-80mm.tsx`
  - `src/components/pos/item-config-modal.tsx`
  - `src/components/pos/table-picker-modal.tsx`
  - `src/components/pos/open-shift-modal.tsx`
  - `src/components/pos/paid-orders-drawer.tsx`
  - `src/app/tables/page.tsx` (chỉ phần đăng xuất)
  - `src/components/admin/admin-shell.tsx` (chỉ phần đăng xuất)
  - `src/app/kds/page.tsx` (chỉ phần đăng xuất)
  - `docs/ban-giao/T-021-ket-qua.md`

### Lệnh đã chạy và kết quả (Vòng sửa 1)

1. `node .local-db/check-nhanh.mjs` (sau khi dừng `dev:local` và PostgreSQL, `PG_COUNT=0`, `LISTEN3217=0`): **mã thoát 0**
   - `generate`: exit 0 (4s)
   - `lint`: exit 0 (1s) — 0 warning, 0 error trên 121 file
   - `typecheck`: exit 0 (6s)
   - `unit`: exit 0 (3s) — **6 test file, 42/42 test đạt** (gồm 12 test mới ở `tests/pos-state.test.ts` và 7/7 test `tests/t021-review.test.ts` của Codex)
   - `integration`: exit 0 (46s) — **13 test file, 55/55 test đạt**
   - `build`: exit 0 (23s) — Generating static pages 29/29
2. Kiểm thử trình duyệt Orca (`dev:local` cổng `3217`, 1280px & 390px, 0 lỗi console) — so sánh Trước / Sau:
   - **`BUG-024`**: *Trước:* 401 khi gửi lại yêu cầu uncertain xóa mất `pendingSubmission`. *Sau:* giả lập rớt phản hồi rồi 401 ở lần gửi lại → về `/login` nhưng `sessionStorage` vẫn giữ nguyên `status: "uncertain"` và đúng `idempotencyKey`; đăng nhập lại `cashier` thấy ngay `"Gửi lại cùng khóa"`, bấm gửi lại tạo đúng 1 đơn (`orderDelta: 1`).
   - **`BUG-025`**: *Trước:* đổi bàn không đổi URL, polling tự lấy đơn bàn cũ làm `activeOrder`. *Sau:* đổi từ bàn A sang bàn B cập nhật URL khớp bàn B; máy khác mở đơn trên cả bàn A và B, sau polling 2,6s POS vẫn giữ giỏ 1 món ở bàn B, không tự đổi đơn, hiện cảnh báo `"vừa được máy khác mở đơn"` kèm 2 nút chọn.
   - **`BUG-026` & `BUG-029`**: *Trước:* đăng xuất ở POS xóa cả khóa uncertain; đăng xuất ở `/tables` không dọn `sessionStorage`. *Sau:* bấm Đăng xuất ở POS lẫn `/tables` khi còn `uncertain` đều bật `LogoutWarningModal`; xác nhận `"Vẫn đăng xuất và xóa nháp"` hoặc đăng xuất bình thường từ `/tables` đều xóa sạch khóa `cafe-pos:draft:v1:*`.
   - **`BUG-027`**: *Trước:* đổi bàn/đơn hoặc vào URL khác bỏ giỏ ngay cả khi `GET` lỗi. *Sau:* bấm mở đơn khác khi giỏ còn 1 món bật `ConfirmDiscardModal`; giả lập `GET` trả 500 → báo lỗi trong modal và giỏ vẫn còn 1 món; vào từ URL khác (`/pos?orderId=...`) bật hộp xác nhận và chỉ đổi sau khi xác nhận + tải thành công.
   - **`BUG-028`**: *Trước:* tải lại 2 lần liên tiếp trên `/pos?orderId=...` mất món gọi thêm. *Sau:* thêm `BN02` vào đơn mở rồi `reload` 2 lần liên tiếp cách nhau 120ms → `linkedOrderIdKept: true`, `itemCountKept: true`, UI giữ nguyên `MÓN GỌI THÊM CHƯA GỬI (1)`.
   - **`BUG-030`**: *Trước:* phản hồi `reserve-code` chậm gắn mã cũ vào giỏ mới. *Sau:* giả lập `reserve-code` trễ 700ms, bấm `Esc` + `"Xóa nháp"` + thêm `BN02`, sau 900ms kiểm tra `orderCodeIsNull: true`, giỏ mới không bị gắn mã cũ.
   - **`BUG-031` & `DEC-031`**: *Trước:* `Tab`/`Shift+Tab` thoát ra nền; nút In không tự nhận tiêu điểm. *Sau:* mở `PaymentModal` và `ReceiptPreviewModal` tiêu điểm vào ngay trong hộp, `Tab`/`Shift+Tab` giữ chặt trong hộp (`paymentFocusTrapped: true`, `receiptFocusTrapped: true`), mở hóa đơn tiêu điểm đặt sẵn tại `"In hóa đơn 80mm"`.
   - **`BUG-032`**: *Trước:* sửa dòng 1 không cập nhật dòng 2. *Sau:* đơn 45.000 đ thêm dòng 2, sửa dòng 1 thành `20000` → dòng 2 tự cập nhật `25000`; sau khi tự sửa dòng 2 thành `15000` và sửa dòng 1 thành `10000` → dòng 2 giữ nguyên `15000`.
   - **390px**: `overflow: false`, mở bottom sheet giỏ hàng bẫy tiêu điểm `sheetFocusTrapped: true`, `consoleErrors: 0`.

### Phần chưa tái hiện trên trình duyệt sống (Vòng sửa 1)

- Nhánh `403 FORBIDDEN` trong lúc có `uncertain` trên trình duyệt sống (đã kiểm thử logic bằng unit test `tests/pos-state.test.ts`: `resolveSubmissionHttpError` + `shouldClearPosDraftAfterForbidden`).
- Nút đăng xuất cảnh báo trên `/admin/*` và `/kds` không mở lặp lại trên trình duyệt vì dùng chung đúng cùng `performSharedLogout` + `getUncertainPosDraftForUser` + `LogoutWarningModal` đã xác minh sống trên `/pos` và `/tables`.
- Máy in nhiệt 80mm vật lý và nhánh `409 EXPLANATION_REQUIRED` sống trên trình duyệt (chưa có API chốt ca T-040).


---

## Vòng sửa 2 (Khắc phục BUG-033 và BUG-034)

Task: T-021 (Vòng sửa 2) | Từ: Antigravity | Đến: Codex, Claude

### Đã sửa

1. **Hàm thuần và unit test (`src/modules/orders/pos-state.ts`, `tests/pos-state.test.ts`):**
   - Thêm `derivePosOrderMode` phân loại nghiêm ngặt 5 trạng thái (`new_draft`, `linked_loading`, `linked_error`, `linked_open`, `linked_closed`), cùng `canRunNewDraftAction`, `canOpenPaymentInMode`, `shouldClosePaymentModalForMode` và `evaluateMenuItemSelection`.
   - Thêm 2 bộ unit test mới trong `tests/pos-state.test.ts` (nâng tổng `pos-state.test.ts` lên 14 test), phủ đủ trạng thái `linkedOrderId !== null` khi đang tải / lỗi / 404 rồi tải lại thành công, đóng hộp thu tiền khi đơn mất dữ liệu hoặc đổi sang `PAID`/`VOIDED`/`MERGED`, và hỏi xác nhận khi còn món gọi thêm trên đơn đã kết thúc.
2. **`BUG-034` (Cao):**
   - `PosOrderPanel`: khi `linkedOrderId !== null` mà `activeOrder === null` (đang tải, 404, 5xx, lỗi mạng, hết giờ), hiển thị màn hình trạng thái riêng (`Đang tải đơn đang mở...` / `Chưa tải được đơn đang mở`), giữ nguyên danh sách món gọi thêm đã soạn, chỉ hiện nút `"Tải lại đơn"` và `"Đơn mới"` (đi qua `ConfirmDiscardModal`). Ẩn toàn bộ nút đổi hình thức, đổi cách trả, chọn bàn mới, gửi pha chế và thu tiền.
   - `src/app/pos/page.tsx`: chặn chặt ngay trong các hàm xử lý (`handleSubmitPayLater`, `handleOpenPayment`, `handleConfirmPayment`, `handleSwitchServiceType`, `handleSwitchPaymentMode`, `handleRequestReserveCode`, `handleSelectMenuItem`), khóa chọn món từ thực đơn khi đơn liên kết chưa tải được, tách `paymentModalContext` có `mode`/`orderId` và tự đóng hộp thu tiền nếu đơn liên kết mất dữ liệu hoặc kết thúc (không bao giờ chuyển sang `PAY_FIRST`).
   - Thanh đáy trên điện thoại (`390px`) khi đơn liên kết chưa tải được hiển thị trạng thái tải/lỗi + số món đang giữ và nút `"Xem trạng thái đơn"`, không mở đường thu tiền mới.
   - Khi đơn liên kết chuyển sang `PAID`/`VOIDED`/`MERGED` ở máy khác mà vẫn còn món gọi thêm chưa gửi, chọn món từ thực đơn bật hộp xác nhận (`"Đơn liên kết đã kết thúc"`: `"Ở lại xem đơn cũ"` hoặc `"Bỏ món nháp và tạo đơn mới"`). Khi không còn món nháp vẫn tạo đơn mới ngay như cũ.
3. **`BUG-033` (Thấp):**
   - Tách `PendingSwitchConfirmState` thành discriminated union theo trường `kind` (`'switch_context' | 'drop_vietqr_to_pay_later' | 'discard_closed_order_add_items'`), bỏ hoàn toàn việc so chuỗi `targetLabel`.
   - `ConfirmDiscardModal` thêm `variant="drop_vietqr_to_pay_later"` hiển thị rõ: chỉ bỏ mã VietQR đã giữ, toàn bộ món trong giỏ vẫn giữ nguyên, với nút xác nhận đúng nhãn `"Bỏ mã và chuyển sang Trả sau"`.

### File đã sửa ở Vòng sửa 2

- `src/modules/orders/pos-state.ts`
- `tests/pos-state.test.ts`
- `src/components/pos/confirm-discard-modal.tsx`
- `src/components/pos/pos-order-panel.tsx`
- `src/app/pos/page.tsx`
- `docs/ban-giao/T-021-ket-qua.md`

### Lệnh đã chạy và kết quả (Vòng sửa 2)

1. `npm run lint`: **mã thoát 0** — 0 warning, 0 error trên 121 file.
2. `npm run typecheck`: **mã thoát 0** (`prisma generate && next typegen && tsc --noEmit`).
3. `npm run test:unit`: **mã thoát 0** — **6 test file, 44/44 test đạt** (gồm 14 test trong `tests/pos-state.test.ts` và 7/7 test `tests/t021-review.test.ts` của Codex không đổi).
4. Kiểm thử trình duyệt Orca dùng chung máy chủ `dev:local` cổng `3217` của Codex (tab riêng, đã đóng tab, không dừng máy chủ hay PostgreSQL, 0 lỗi console):
   - **`BUG-034` (404 / chưa tải được đơn liên kết — 1280px & 390px):**
     - *Trước:* ở 1280px hiện `GIỎ HÀNG TẠM TÍNH (1)` kèm nút `Mang đi (Trả trước)` / `Tại bàn`; ở 390px thanh đáy hiện `"Tại bàn · 1 món 20.000 đ Xem đơn / Thanh toán"`.
     - *Sau:* ở 1280px hiện `"Chưa tải được đơn đang mở"`, giữ `Bánh ngọt` (`ĐANG GIỮ NGUYÊN`), khóa thực đơn (`menuDisabled: true`), không hiện nút đổi chế độ/thu tiền (`noNewDraftToggles: true`, `noPayButton: true`), có `"Tải lại đơn"` và `"Đơn mới"` (bấm `"Đơn mới"` mở `ConfirmDiscardModal`), `overflow1280: false`; ở 390px thanh đáy hiện `"Chưa tải được đơn đang mở Đang giữ 1 món gọi thêm Xem trạng thái đơn"`, `noPayPathInBar: true`, `overflow390: false`, ngăn kéo có `"Tải lại đơn"` và không có nút thu tiền.
   - **`BUG-034` (đơn liên kết bị máy khác thu `PAID` khi còn món gọi thêm `BN01`):**
     - *Sau:* chọn `BN02` mở hộp `"Đơn liên kết đã kết thúc"` với 2 nút `"Ở lại xem đơn cũ"` và `"Bỏ món nháp và tạo đơn mới"`; chọn ở lại vẫn giữ nguyên màn hình đơn đã đóng; chọn bỏ món nháp và tạo đơn mới tạo giỏ mới chỉ có đúng 1 món `BN02` (không mang `BN01` sang).
   - **`BUG-033` (đã giữ mã VietQR, chuyển sang Trả sau):**
     - *Sau:* hộp thoại ghi rõ `"chỉ bỏ mã VietQR đã giữ"`, `"vẫn được giữ nguyên"` và nút `"Bỏ mã và chuyển sang Trả sau"`; sau khi bấm xác nhận: `orderCodeCleared: true`, `paymentModePayLater: true`, `cartKept: true` (giữ nguyên `BN02`).

### Phần chưa chạy ở Vòng sửa 2

- **Integration test (`npm run test:integration`) và `next build` (`check-nhanh.mjs`):** chưa chạy ở vòng này theo chỉ dẫn vì máy chủ `dev:local` cổng `3217` của Codex đang chạy dùng chung `.next`. Codex sẽ chạy kiểm tra đầy đủ sau khi nhận lại.
- Nhánh đóng hộp thu tiền đang mở ngay lúc đơn liên kết lỗi/404 chưa dựng trực tiếp trên trình duyệt sống (đã kiểm thử logic bằng unit test `shouldClosePaymentModalForMode` và khóa kết xuất bằng `canShowPaymentModal`).

## Kiểm tra vòng 3

- **Task:** T-021 (kiểm tra trình duyệt cho `BUG-027` và `BUG-035` do Codex sửa ở Vòng 3)
- **Từ:** Antigravity | **Đến:** Claude, Codex
- **Phạm vi file:** chỉ nối thêm mục này vào `docs/ban-giao/T-021-ket-qua.md`; không sửa `src/*`, `tests/*`, `BUGS.md`, `TASKS.md`, `DECISIONS.md`, `TIEN-DO.md`; không commit.
- **Môi trường & dọn dẹp:** chạy `npm run dev:local -- --port 3217` (PostgreSQL cục bộ `.local-db`), kiểm thử trên trình duyệt Orca tài khoản `cashier` (dùng tài khoản `owner` qua API cục bộ để tạo/thu dọn đơn mẫu). Sau khi xong đã đăng xuất về `/login`, đóng tab trình duyệt (`closed: true`), gửi `stop` qua stdin dừng `dev:local` và xác minh `PG_COUNT=0 LISTEN3217=0`.

### Kết quả từng mục (1..6)

1. **Mục 1 — Giỏ trống, mở bàn có khách khi GET đơn chậm, thêm món trong lúc chờ (1280px & 390px): Đạt**
   - **1280px:** Giỏ trống, bấm bàn có khách `B01` khi giữ chậm `GET /api/v1/orders/<orderA>`, thêm `BN02` (`Bánh chuối`) lúc chờ rồi thả GET. Kết quả: giỏ giữ nguyên `GIỎ HÀNG TẠM TÍNH (1)` có `Bánh chuối`, URL giữ `/pos?mode=dine-in` (không nhảy sang `orderA`), hiện thông báo hủy chuyển (`"Đã hủy chuyển bàn vì thông tin đơn thay đổi trong lúc tải. Giỏ hiện tại được giữ nguyên."`). Bấm mở `B01` lại lần nữa thì hộp `"Bỏ giỏ hàng đang soạn?"` mở ra hỏi rõ `"1 món chưa gửi"` (`autoOpenedConfirmModal: false` khi GET trả về muộn, hỏi qua hộp xác nhận khi người dùng bấm mở lại — đúng thiết kế Codex ở Vòng 3).
   - **390px:** Mở ngăn giỏ, chọn `B01` khi giữ chậm GET, đóng ngăn giỏ, thêm `BN02` rồi thả GET. Kết quả: thanh đáy giữ `"Tại bàn · 1 món 25.000 đ Xem đơn / Thanh toán"`, URL giữ `/pos?mode=dine-in`, toast `"Đã hủy chuyển bàn..."` hiện rõ ngay cả khi ngăn giỏ đang đóng, không tràn ngang (`overflow390: false`). Mở lại ngăn giỏ thấy `Bánh chuối` + cảnh báo hủy chuyển, bấm lại `B01` mở hộp xác nhận hỏi rõ `"1 món chưa gửi"`.

2. **Mục 2 — Trong lúc chờ GET đơn chậm: tăng số lượng, sửa ghi chú, giữ mã VietQR, đổi cách trả (1280px): Đạt**
   - **Tăng số lượng:** thêm `BN01` rồi bấm `+` (SL 1 → 2) lúc GET `orderA` bị giữ, thả GET → giữ `GIỎ HÀNG TẠM TÍNH (2)`, không đổi URL, báo hủy chuyển.
   - **Sửa ghi chú:** thêm `BN01`, mở `Sửa / Topping`, lưu ghi chú `"Ít đường vòng 3"` lúc GET bị giữ, thả GET → giữ `"Ghi chú: Ít đường vòng 3"`, không đổi URL, báo hủy chuyển.
   - **Giữ mã VietQR:** chuyển Mang đi, thêm `BN01`, mở hộp thanh toán chọn `VietQR` đến khi hiện SVG mã QR (`orderCode: "ORD-20261222-0030"`), đóng hộp rồi thả GET → giữ nguyên `orderCode` và 1 món trong `sessionStorage`, không đổi URL, báo hủy chuyển.
   - **Đổi cách trả (giỏ vẫn trống):** đang chọn bàn trống `B03` (Trả sau), bấm mở `B01` khi giữ GET, đổi sang `Trả trước tại bàn` (giỏ 0 món) rồi thả GET → giữ nguyên bàn `B03` (`?tableId=...&mode=dine-in`) và trạng thái `Trả trước tại bàn`, báo hủy chuyển.

3. **Mục 3 — Mở đơn từ cảnh báo bàn vừa bị máy khác mở và từ URL `/pos?orderId=...` khi đang có nháp (1280px): Đạt**
   - **Nút mở đơn trong cảnh báo tranh bàn:** chọn bàn trống `B03`, máy khác mở đơn `orderC` trên `B03`, polling hiện cảnh báo `"vừa được máy khác mở đơn"`, giữ chậm GET `orderC`, bấm `"Mở đơn bàn B03"`, thêm `BN02` lúc chờ rồi thả GET → giữ `GIỎ HÀNG TẠM TÍNH (1)` (`Bánh chuối`), URL không đổi sang `orderC`, báo hủy chuyển.
   - **URL `/pos?orderId=<orderA>` khi đang có nháp (`BN02`):** vào thẳng URL mở hộp `"Bỏ giỏ hàng đang soạn?"` báo `"1 món chưa gửi"`. Chọn `"Giữ giỏ cũ"` → giữ `BN02`, URL khôi phục không trỏ `orderA`. Vào lại URL, chọn `"Bỏ giỏ cũ và chuyển"` khi giả lập GET trả 500 → hộp thoại giữ mở kèm lỗi `"Lỗi tải đơn giả lập 500"` và giỏ `BN02` chưa bị xóa. Bỏ lỗi 500 và xác nhận lại → chuyển sang `orderA` (Bàn `B01`), URL khớp `orderA`.

4. **Mục 4 — Mở đơn A chậm rồi mở đơn B; gửi hoặc thu tiền trong lúc chờ GET A (1280px): Đạt**
   - **A chậm rồi B nhanh:** giữ GET `orderA`, bấm mở `orderB` → hiện ngay Bàn `B02` và URL khớp `orderB`. Thả GET `orderA` muộn → màn hình vẫn chỉ hiện Bàn `B02`, URL giữ nguyên `orderB` (`notOrderAInUrl: true`).
   - **Gửi pha chế trong lúc chờ GET A:** giữ GET `orderA`, chọn bàn trống `B04`, thêm `BN01`, bấm `"Gửi pha chế (Mở bàn B04)"` → mở thành công đơn `B04`, URL trỏ đơn `B04`. Thả GET `orderA` muộn → giữ nguyên đơn Bàn `B04` và đúng URL đơn `B04`.
   - **Thu tiền trong lúc chờ GET A:** giữ GET `orderA`, chuyển Mang đi, thêm `BN01`, thu tiền mặt → hiện hộp xem trước hóa đơn 80mm. Thả GET `orderA` muộn → hóa đơn 80mm vẫn hiển thị nguyên vẹn, URL không bị nhảy về `orderA`.

5. **Mục 5 — Đơn mới chọn Tại bàn, đóng hộp chọn bàn, thử tải bàn lỗi (1280px & 390px): Đạt**
   - **1280px:** từ `/pos?mode=takeaway` bấm `Tại bàn` → URL chuyển ngay sang `/pos?mode=dine-in` lúc hộp chọn bàn mở và giữ nguyên `/pos?mode=dine-in` sau khi nhấn `Escape` đóng hộp. Tải lại khi giỏ trống vẫn giữ `/pos?mode=dine-in`, `Tại bàn` đang chọn, không có hộp xác nhận thừa. Thêm `BN01`, giả lập `/api/v1/floor` trả `500` rồi bấm `Làm mới` → hiện lỗi tải bàn, URL vẫn `/pos?mode=dine-in`, giữ `Tại bàn` và `GIỎ HÀNG TẠM TÍNH (1)`, không bật hộp xác nhận. Tải lại trang → URL vẫn `/pos?mode=dine-in`, giữ `Tại bàn` và 1 món `BN01`, không có hộp xác nhận thừa.
   - **390px:** từ `/pos?mode=takeaway` mở ngăn giỏ, chọn `Tại bàn`, nhấn `Escape` đóng hộp → URL `/pos?mode=dine-in`. Đóng ngăn giỏ, thêm `BN01`, giả lập `/api/v1/floor` trả `500` và bấm `Làm mới` → thanh đáy giữ `"Tại bàn · 1 món"`, URL `/pos?mode=dine-in`, không hộp xác nhận thừa, `overflow390: false`. Tải lại trang ở 390px → giữ `"Tại bàn · 1 món"`, URL `/pos?mode=dine-in`, không hộp xác nhận thừa, `overflow390: false`.

6. **Mục 6 — Hồi quy nhanh (1280px): Đạt**
   - Từ `/tables` bấm bàn trống `B03` → sang `/pos?tableId=...`, thêm `BN01`, bấm `Gửi pha chế (Mở bàn B03)` → `Đang phục vụ`.
   - Về `/tables` bấm bàn có khách `B03` → sang `/pos?orderId=...`, thêm `BN02`, bấm `Gọi thêm 1 món` → hiện `Lượt 2`, thu tiền trả sau `45.000 đ` → hiện hóa đơn 80mm, kiểm tra `/api/v1/floor` thấy `B03` về trạng thái `EMPTY`.
   - Bán mang đi 3 món (`BN01` + `BN02` + `BN03` = `80.000 đ`, khách đưa `100.000 đ`, thối `20.000 đ`): hóa đơn 80mm hiển thị đủ `80.000 đ` và tiền thối `20.000 đ`, tổng thời gian thao tác **3.485 ms (~3,5 giây)** (< 15 giây theo NFR-01).

### Lỗi mới phát hiện

- **Không có lỗi mới.** (Trong lượt chạy đầy đủ không phát sinh lỗi console ứng dụng; 2 lỗi `Failed to fetch RSC payload` xuất hiện ở lần thử đầu trước đó là do hàm bọc `window.fetch` của kịch bản thử đọc `input.url` trên `URL` object của Next.js, đã sửa trong kịch bản thử trước khi chạy lại lượt chính thức.)

### Phần chưa thử

- Các mục 2, 3, 4, 6 chỉ chạy ở `1280px` (chỉ chạy thêm `390px` cho mục 1 và 5 theo yêu cầu).
- Nhánh `/api/v1/floor` trả 500 ngay lúc tải trang đầu sau reload (chỉ chặn được `fetch` sau khi trang đã nạp xong qua nút `Làm mới`; lúc reload `/api/v1/floor` chạy qua máy chủ thật trả 200).
- Với mục 2a/2b/2c (tăng số lượng, sửa ghi chú, giữ mã VietQR), trên UI thực tế khi giỏ đã có món thì bấm bàn có khách sẽ mở `ConfirmDiscardModal` (và khóa nền khi `busy=true`), nên kịch bản dựng từ giỏ trống rồi thêm món và thực hiện tiếp tăng SL / sửa ghi chú / giữ mã VietQR trong lúc GET bị giữ; riêng 2d (đổi cách trả) đã thử khi giỏ giữ nguyên 0 món.

### Kết luận vòng 3

- **Đạt** (cả `BUG-027` và `BUG-035` đều hoạt động đúng trên trình duyệt ở 1280px và 390px, không phát hiện lỗi mới).

