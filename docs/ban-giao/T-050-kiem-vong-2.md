# Kiểm thử độc lập bản sửa sau UAT vòng 2 (BUG-069 đến BUG-073)

Task: T-050 | Từ: Antigravity | Đến: Claude | 23/12/2026

## Tổng kết

| Mã lỗi | Kết luận | Số lượt thử | Tóm tắt ngắn |
|---|---|---|---|
| BUG-069 | Đạt | 1 lượt trọn bộ (2 đổi vai, 1 khóa, 1 đăng xuất tab khác, 1 lỗi 403) | Không có trang lỗi, không có `Rendered fewer hooks` trong nhật ký máy chủ và console, đăng nhập lại dùng bình thường |
| BUG-071 | Đạt (có 1 ghi nhận nhỏ ở nhánh Gộp bàn) | 2 lượt đầy đủ với `/api/v1/floor` chậm ~2 giây | Chuyển → mở Tách trong 33–51 ms đạt 2/2; Tách → mở lại trong 28 ms đạt 2/2; Gộp xong sơ đồ `/tables` khớp API 2/2. Ghi nhận nhỏ: ngay trong 23–37 ms sau Gộp khi `/api/v1/floor` đang chậm 2 giây thì bàn cũ chưa trống ngay |
| BUG-070 | Đạt | 1 lượt (20 dòng mỗi loại + 6 dòng nhân sự mới) | Hủy món cũ và mới sạch mã nội bộ, đủ mã đơn/bàn/lý do/tiền; tạo, đổi vai và khóa nhân sự mới hoàn toàn tiếng Việt |
| BUG-072 | Đạt | 1 lượt (chặn mạng, quá hạn thật và rỗng thật cho cả 2 màn hình) | Lịch sử ca và Nhật ký khi lỗi chỉ hiện hộp báo lỗi, không hiện câu rỗng; khi rỗng thật vẫn hiện câu rỗng |
| BUG-073 | Đạt | 1 lượt desktop + 4 màn hình 390×844 | Không còn `SizeOption`, `AuditLog`, `INV-6`; cả 4 màn hình 390×844 không tràn ngang (`overflowPx = 0`) |

## Đã làm và bằng chứng chi tiết

Môi trường thử: máy chủ cục bộ `npm run dev:local -- --port 3217`, trình duyệt thật của Orca với các hồ sơ tách biệt (`kiem2-b69-owner`, `kiem2-b69-staff`, `kiem2-b71-cashier`, `kiem2-b72-73-owner`, `kiem2-b70-owner`). Mở ca thử `cmxz9dg420025v8udaranhc45` với tiền đầu ca `500.000 đ` (do trước đó chưa có ca mở), dọn sạch bàn thử (`V01`, `V03`, `V04`, `V05` về Trống), chốt ca đúng số `500.000 đ` (`variance = 0`, `explanationRequired = false`), rồi tắt sạch máy chủ và PostgreSQL (`pg_ctl status` trả mã 3: không còn máy chủ chạy, cổng 3217 trống). Không đọc `.env`, không in mật khẩu hay PIN.

### 1. BUG-069: Đổi vai, khóa tài khoản, đăng xuất tab khác và 403 trên `/pos` đang có món trong giỏ

- **Kết luận**: Đạt.
- **Chuẩn bị**: Từ hồ sơ Chủ quán (`kiem2-b69-owner`), tạo tài khoản thử mới `@uat2b_be6018` (vai Thu ngân, mật khẩu ngẫu nhiên). Mở `/pos` bằng hồ sơ riêng (`kiem2-b69-staff`) và thêm món vào giỏ trước mỗi phép thử.
- **Kết quả từng ca (tổng 5 tình huống)**:
  1. Đổi vai lần 1 (Thu ngân → Quản lý, 1/1): `/pos` chuyển về `/login`, không có trang lỗi tiếng Anh. Đăng nhập lại mở `/pos` và thêm món bình thường.
  2. Đổi vai lần 2 (Quản lý → Pha chế, 1/1): `/pos` chuyển về `/login`, không có trang lỗi. Đăng nhập lại vào thẳng `/kds`; mở trực tiếp `/pos` tự điều hướng về `/kds`, không văng lỗi.
  3. Phản hồi 403 trên `/pos` đang có món (1/1): trả về 403 cho `/api/v1/floor` và vai `BARISTA` cho `/api/v1/auth/me` để đi qua nhánh `handleForbidden` → `verifying` → `denied`. Màn hình hiển thị tiếng Việt: `"Không có quyền truy cập — Bạn không còn quyền xem dữ liệu hoặc thực hiện thao tác trên màn hình này."` kèm nút `"Kiểm tra lại quyền"` và `"Đăng nhập lại"` (ảnh `.local-db/uat-v2/kiem2-bug069-403.png`). Khôi phục phản hồi và bấm `"Kiểm tra lại quyền"` thì `/pos` hoạt động lại bình thường.
  4. Đăng xuất ở tab thứ hai cùng hồ sơ (1/1): tab `/pos` đang có món chuyển về `/login` sạch sẽ, không trang lỗi. Đăng nhập lại dùng bình thường.
  5. Khóa tài khoản từ hồ sơ Chủ quán (1/1): `/pos` đang có món chuyển về `/login`, không trang lỗi. Mở khóa xong đăng nhập lại mở `/pos` thêm món bình thường.
- **Nhật ký**: Quét toàn bộ 623 dòng nhật ký máy chủ và 100 dòng console trình duyệt của tab thử: `0` dòng `Rendered fewer hooks`, `0` lỗi HTTP 500. `npm run lint` (có bật `react/rules-of-hooks`) qua 0 lỗi.

### 2. BUG-071: Chuyển bàn, tách bàn, gộp bàn khi `/api/v1/floor` chậm ~2 giây

- **Kết luận**: Đạt theo yêu cầu chuyển/tách tức thì và sơ đồ sau gộp; có 1 ghi nhận nhỏ ở khoảng 23–37 ms ngay sau khi gộp bàn.
- **Cách thử**: Chạy **2 lượt** (đơn `ORD-20261223-0748` và `ORD-20261223-0750` trên `V01`, 3 món). Làm chậm mọi yêu cầu `GET /api/v1/floor` đúng 2.000 ms (đo thực tế 2.035–2.037 ms) để chắc chắn hộp thao tác bàn không phụ thuộc vào may rủi mạng nhanh.
- **Kết quả đo**:
  - Chuyển `V01 → V04` rồi mở ngay hộp **Tách bàn**: lượt 1 mất **33 ms**, lượt 2 mất **51 ms** (khi `GET /api/v1/floor` vẫn đang chờ phản hồi, `inFlightFloor = 1`). Cả **2/2** lượt tiêu đề đã là `Thao tác bàn V04`, danh sách bàn trống có `V01`, không có `V04` (`["B19", "B20", "V01", "V03", "V05"]`, ảnh `.local-db/uat-v2/kiem2-bug071-after-transfer-split-modal.png`).
  - Tách 1 món `V04 → V03` rồi mở lại ngay hộp **Tách bàn** và tab **Gộp bàn**: mở lại Tách bàn trong **28 ms** (cả 2 lượt), sang tab Gộp bàn trong **116–117 ms** (khi `GET /api/v1/floor` vẫn đang chờ). Cả **2/2** lượt `V03` không còn trong bàn trống (`["B19", "B20", "V01", "V05"]`) và xuất hiện ngay ở tab Gộp bàn với đơn mới (`Bàn V03 · ORD-20261223-0749 / 0751 · 20.000 đ · 1 món`, ảnh `.local-db/uat-v2/kiem2-bug071-after-split-merge-modal.png`).
  - Gộp `V04` vào `V03` và đối chiếu `/tables` với `GET /api/v1/floor`: sau khi `/api/v1/floor` trả về, cả **2/2** lượt hộp bàn trống đã có `V04`, màn hình `/tables` (tab Sân UAT2, ảnh `.local-db/uat-v2/kiem2-bug071-tables-after-merge.png`) hiện `V01 Trống`, `V02 Có khách (ORD-20261223-0731 · 2 món)`, `V03 Có khách (ORD-20261223-0751 · 65.000 đ · 3 món)`, `V04 Trống`, `V05 Trống`, khớp 100% với phản hồi API `GET /api/v1/floor`.
- **Ghi nhận nhỏ (không làm sai dữ liệu)**: Trong **23 ms** (lượt 1) và **37 ms** (lượt 2) ngay sau khi gộp `V04 → V03` khi `GET /api/v1/floor` đang bị làm chậm 2 giây, nếu mở ngay hộp Chuyển bàn thì `V04` chưa hiện trong bàn trống (`hasV04InEmptyImmediately = false`) cho tới khi `/api/v1/floor` phản hồi xong. Đọc `src/app/pos/page.tsx:2084` cho thấy nhánh `submission.kind === 'merge'` chưa gọi cập nhật `setFloor(...)` ngay như `transfer` và `split`.

### 3. BUG-070: Nhật ký hủy món và nhật ký nhân sự

- **Kết luận**: Đạt.
- **Bằng chứng trên `/admin/reports` tab Nhật ký (20/12–23/12/2026)**:
  - `ORDER_ITEM_VOID` (20 dòng, gồm cả dòng mới tạo `ORD-20261223-0749` và các dòng cũ từ UAT 2 như `ORD-20261223-0738`, `ORD-20261223-0730`, `ORD-20261223-0724`): `0/20` dòng có mã nội bộ (`orderId`, `targetOrderId`, `itemId`, `ID đơn hàng`, `ID dòng món`, chuỗi cuid/uuid). Mọi dòng đều đủ `Mã đơn`, `Bàn`, `Lý do`, `Tạm tính`, `Tổng cộng`, `Số tiền`, `Số lượng`, `Thời điểm hủy` (ảnh `.local-db/uat-v2/kiem2-bug070-order-item-void.png`).
  - Kiểm tra thêm `ORDER_VOID` (20 dòng), `ORDER_SPLIT` (20 dòng), `ORDER_MERGE` (20 dòng): `0` dòng lộ mã nội bộ.
  - Dòng nhân sự mới của `@uat2b_be6018` (ảnh `.local-db/uat-v2/kiem2-bug070-user-updated.png`):
    - `USER_CREATED` (1 dòng): `"Tạo nhân sự @uat2b_be6018 vai trò Thu ngân"`.
    - `USER_UPDATED` (4 dòng): `"Cập nhật nhân sự @uat2b_be6018: vai trò Thu ngân thành Quản lý."`, `"vai trò Quản lý thành Pha chế."`, `"vai trò Pha chế thành Thu ngân."`, `"trạng thái Đã khóa thành Đang hoạt động."`.
    - `USER_LOCKED` (1 dòng): `"Khóa tài khoản @uat2b_be6018 và thu hồi mọi phiên hoạt động. Thay đổi: trạng thái Đang hoạt động thành Đã khóa."`.
    - Không còn tên vai trò/trạng thái tiếng Anh (`OWNER`, `MANAGER`, `CASHIER`, `BARISTA`, `ACTIVE`, `LOCKED`).

### 4. BUG-072: Phân biệt trạng thái lỗi tải và danh sách rỗng ở Lịch sử ca và Nhật ký

- **Kết luận**: Đạt.
- **Bằng chứng**:
  - Tab **Nhật ký** (`/admin/reports`):
    - Rỗng thật (lọc `2020-01-01` đến `2020-01-02`, 1/1): `0` cảnh báo lỗi, hiện câu `"Không có bản ghi nhật ký nào khớp bộ lọc."`.
    - Chặn mạng (`TypeError: Failed to fetch`, 1/1): hiện `"Mất kết nối máy chủ khi tải nhật ký."` + nút `"Tải lại"`, **không** hiện câu rỗng (ảnh `.local-db/uat-v2/kiem2-bug072-audit-blocked.png`).
    - Quá hạn thật (treo yêu cầu cho tới khi `fetchFloorJsonWithTimeout` ngắt, 1/1): hiện `"Quá thời gian chờ tải nhật ký. Vui lòng thử lại."` + nút `"Tải lại"`, **không** hiện câu rỗng.
  - Tab **Lịch sử ca** (`/shift`):
    - Rỗng thật (lọc `2020-01-01` đến `2020-01-02`, 1/1): `0` cảnh báo lỗi, hiện `"Chưa có ca làm việc nào được ghi nhận trong khoảng thời gian đã chọn."`.
    - Chặn mạng (`TypeError: Failed to fetch`, 1/1): hiện `"Mất kết nối máy chủ khi tải lịch sử ca."` + nút `"Tải lại"`, **không** hiện câu `"Chưa có ca làm việc nào..."` (ảnh `.local-db/uat-v2/kiem2-bug072-shift-blocked.png`).
    - Quá hạn thật (1/1): hiện `"Quá thời gian chờ tải lịch sử ca. Vui lòng thử lại."` + nút `"Tải lại"`, **không** hiện câu rỗng.

### 5. BUG-073: Bỏ thuật ngữ kỹ thuật ở tiêu đề Kích cỡ, Nhật ký và kiểm tra 390×844

- **Kết luận**: Đạt.
- **Bằng chứng**:
  - Hộp **Thêm món mới** (`/admin/menu`, ảnh `.local-db/uat-v2/kiem2-bug073-menu-modal.png`): tiêu đề là `"Kích cỡ"`, không còn `"SizeOption"`.
  - Màn hình **Báo cáo** (`/admin/reports`, ảnh `.local-db/uat-v2/kiem2-bug073-reports-audit-tab.png`): tab là `"Nhật ký"`, dòng phụ là `"Nhật ký chỉ xem, không sửa được"`, không còn `"AuditLog"` hay `"INV-6"`.
  - Khung điện thoại **390×844** (1/1 mỗi màn hình): `/admin/menu`, hộp Thêm món mới, `/admin/reports` (tab Nhật ký), `/shift` đều đo `innerWidth = 390`, `scrollWidth = 390`, `overflowPx = 0` (ảnh `.local-db/uat-v2/kiem2-bug073-390-*.png`).
- **Ghi nhận nhỏ ngoài phạm vi BUG-073**: Chú thích phụ trong hộp Thêm món mới vẫn còn mã `(BR-08)` và trong hộp Gộp bàn còn `(DEC-011, BR-0...)`.

## File đã sửa

Chỉ tạo `docs/ban-giao/T-050-kiem-vong-2.md`. Không sửa mã nguồn, không sửa `BUGS.md` hay `UAT.md`, không commit.
(Lưu ý: `next-env.d.ts` bị Next.js dev tự đổi đường dẫn sang `./.next/dev/types/...` khi khởi chạy `npm run dev:local`; không tự chạy `git restore` theo quy định dự án.)

## Lệnh đã chạy và kết quả

| Lệnh | Mã thoát | Kết quả |
|---|---|---|
| `git status; git log -n 5 --oneline; git diff --stat` và `git diff -- src/ tests/ .oxlintrc.json BUGS.md` | 0 | Xác nhận 17 tệp đang sửa từ Claude cho BUG-069 đến BUG-073 |
| `npm run lint` | 0 | 0 cảnh báo, 0 lỗi (196 tệp, 115 luật, gồm `react/rules-of-hooks`) |
| `npx vitest run tests/pos-edit-rules.test.ts tests/report-client-rules.test.ts` | 0 | 2 tệp, 33/33 test đạt |
| `npm run dev:local -- --port 3217` (chạy nền rồi tắt sạch) | — | Khởi động thành công, 623 dòng log, 0 lỗi `Rendered fewer hooks`, 0 lỗi HTTP 500 |
| `node .local-db/uat-v2/kiem2-bug069.mjs` | 0 | 11/11 bước đạt (BUG-069) |
| `node .local-db/uat-v2/kiem2-bug072-73.mjs` (lượt 1 lỗi kịch bản do ném `AbortError` bị bỏ qua; lượt 2 sửa ném `TypeError` và treo quá hạn thật) | 1 (lượt 1), 0 (lượt 2) | Lượt 2: 9/9 bước đạt (BUG-072 và BUG-073) |
| `node .local-db/uat-v2/kiem2-bug071.mjs` (lượt 1 lỗi chọn nhầm tab trong hộp thoại; lượt 2 sửa bộ chọn nút xác nhận nhưng lỗi chọn thẻ `/tables`; lượt 3 chọn đúng tab Sân UAT2) | 1 (lượt 1, 2), 0 (lượt 3) | Chuyển→Tách và Tách→Mở lại đạt 2/2 lượt thực thi thật; lượt cuối 5/5 bước đạt, đối chiếu API khớp 100% |
| `node .local-db/uat-v2/kiem2-bug070.mjs` (lượt 1 biểu thức regex không khớp xuống dòng giữa nhãn và số tiền; lượt 2 sửa regex `\s*`) | 1 (lượt 1), 0 (lượt 2) | Lượt 2: 7/7 bước đạt (BUG-070) |
| Chốt ca `POST /api/v1/shifts/current/close` cho `cmxz9dg420025v8udaranhc45` với `500000` | 0 | HTTP 200, `status = CLOSED`, `variance = 0` |
| Dừng và kiểm tra PostgreSQL qua `pg_ctl stop -m fast -D .local-db/dev/pg` và `pg_ctl status -D .local-db/dev/pg` + `netstat -ano` | 0 (script), `pg_ctl status` trả 3 | `pg_ctl: no server running`, cổng 3217 không còn tiến trình lắng nghe |

## Phần chưa thử / rủi ro

- Chưa chạy lại toàn bộ `npm run typecheck`, `npm run test:integration` và `npm run build` (ngoài phạm vi kiểm nhanh trên trình duyệt thật).
- Chưa thử thao tác gộp bàn xong mở hộp bàn ngay lập tức khi có hai thu ngân cùng thao tác đồng thời.
- Chưa thử hiển thị 390×844 cho toàn bộ các trang khác ngoài `/admin/menu`, hộp Thêm món mới, `/admin/reports` (tab Nhật ký) và `/shift`.

## Cần người nhận chú ý

1. Cả 5 lỗi BUG-069, BUG-070, BUG-071, BUG-072, BUG-073 đều **đạt** tiêu chí kiểm tra trên trình duyệt thật.
2. Nên cân nhắc bổ sung cập nhật cục bộ `setFloor(...)` ở nhánh `submission.kind === 'merge'` trong `src/app/pos/page.tsx:2084` để đồng nhất trải nghiệm tức thì (dưới 300 ms khi mạng chậm) với `transfer` và `split`.
3. `next-env.d.ts` có thay đổi tự sinh từ Next.js dev (`./.next/dev/types/...`), Claude có thể xử lý khi dọn bản sửa trước khi commit.
