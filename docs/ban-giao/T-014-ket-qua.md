# Phiếu bàn giao T-014

Task: T-014 | Từ: Antigravity (Gemini) | Đến: Codex (Review chéo) và Claude (Review bảo mật/phân quyền theo luồng riêng)

## Đã làm

Triển khai hoàn chỉnh phần giao diện (Frontend) cho **T-014 (Khu vực, bàn: màn hình)** trên cả giao diện di động (`390px`) và máy tính (`1280px`), sử dụng hợp đồng dữ liệu `FloorDto` (`API-14..16`) từ T-013:

1. **Màn hình Sơ đồ bàn bán hàng `/tables` (`SCR-02`, quyền `OWNER`, `MANAGER`, `CASHIER`):**
   - Bảo vệ truy cập bằng `RoleGuard` (`OWNER`, `MANAGER`, `CASHIER`); `BARISTA` tự chuyển về `/kds`.
   - Hiển thị 3 khu vực (`Tầng 1`, `Sân vườn`, `Tầng 2`) và 20 bàn hoạt động, đếm `Đang phục vụ: X/Y bàn`, nhóm theo khu vực kèm tổng số bàn có khách/tổng bàn mỗi khu.
   - Lọc theo **khu vực** (`Tất cả`, từng khu vực) và **trạng thái** (`Tất cả`, `Trống`, `Có khách`), kèm trạng thái rỗng rõ ràng.
   - Thẻ bàn hiển thị đúng trạng thái `EMPTY` (`Trống` — chạm mở `/pos?tableId=<id>&mode=dine-in`) và sẵn sàng hiển thị `OCCUPIED` (`Có khách` — tổng tiền, số phút mở, tiến độ `doneCount/itemCount` theo `DEC-022`, chạm mở `/pos?orderId=<id>`).
   - Nút `+ Đơn mang đi` giữ đúng URL hợp đồng `/pos?mode=takeaway`.
   - Tự cập nhật định kỳ **2 giây** gọi `GET /api/v1/floor` có chống chồng chéo (`inFlight`) và chống dữ liệu cũ ghi đè (`loadSeqRef` + `AbortController`), cộng nút `Tải lại` thủ công.
   - Xử lý mất mạng / lỗi kết nối (`online`/`offline` + lỗi `fetch`): giữ nguyên danh sách bàn gần nhất đang xem, hiển thị cảnh báo đỏ rõ ràng kèm nút `Kết nối lại`.
   - Đăng xuất an toàn: không chuyển trang khi `POST /api/v1/auth/logout` lỗi mạng hoặc HTTP lỗi, hiển thị cảnh báo phiên có thể còn hiệu lực và cho phép thử lại.
   - Không gọi các tuyến chưa triển khai (`API-50`, `API-43`, `/shift`, tạo đơn), không tự bịa trạng thái ca hay đơn hàng.

2. **Màn hình Quản trị khu vực và bàn `/admin/tables` (`SCR-07`, quyền `OWNER`, `MANAGER`):**
   - Bảo vệ truy cập bằng `RoleGuard` (`OWNER`, `MANAGER`) trong `AdminShell`; `CASHIER` tự chuyển về `/pos`, `BARISTA` về `/kds`.
   - Gọi `GET /api/v1/floor?includeInactive=1` có chống race (`loadSeqRef` + `AbortController`).
   - Bố cục 2 cột trên desktop (`1280px`: danh sách khu vực bên trái, bảng bàn bên phải) và chip khu vực cuộn ngang + thẻ dọc trên mobile (`390px`), toàn bộ nút/input đạt tối thiểu `44px`.
   - Lọc trạng thái hoạt động bàn (`Tất cả bàn`, `Đang dùng`, `Tạm ngưng`), thao tác nhanh `Tạm ngưng` / `Bật lại` ngay trên từng bàn trống.
   - Hiển thị banner lưu ý quy ước `DEC-023` khi khu vực đang `Tạm ngưng` (toàn bộ bàn trong khu ẩn khỏi `/tables` nhưng vẫn giữ cờ bật/tắt riêng từng bàn).
   - Modal thêm/sửa khu vực (`AreaModal`) và thêm/sửa bàn (`TableModal`): desktop hiển thị hộp thoại giữa màn hình, mobile hiển thị Bottom Sheet `max-h-[90vh]`, khóa đóng bằng nút/ESC/backdrop khi đang lưu.
   - Giữ nguyên giá trị người dùng nhập cho `sortOrder` và chặn gửi (0 request) khi sai định dạng (số âm, thập phân, ký tự lạ); không âm thầm sửa giá trị.
   - `PATCH` khu vực và bàn chỉ gửi các trường thực sự thay đổi so với lúc mở form, chặn `PATCH` rỗng (`"Chưa có thay đổi nào để lưu."`).
   - Xử lý đầy đủ mã lỗi hợp đồng (`409 NAME_TAKEN`, `409 TABLE_OCCUPIED`, `409 TABLE_CHANGED`, `404 NOT_FOUND`, `401`, `403`, `400`): giữ dữ liệu người dùng nhập khi lỗi và tự động tải lại sơ đồ khi gặp `TABLE_OCCUPIED`, `TABLE_CHANGED` hoặc `NOT_FOUND`.

3. **Điều hướng liên quan (`AdminShell` và `/pos`):**
   - `AdminShell`: bổ sung tab `Khu vực & Bàn` (`/admin/tables`) và nút điều hướng `Sơ đồ bàn` (`/tables`) trên thanh đầu trang.
   - `/pos`: bổ sung điều hướng sang `Sơ đồ bàn` (`/tables`) ở thanh đầu trang và thẻ nội dung, giữ nguyên phạm vi chưa làm luồng bán hàng của T-020/T-021, đồng thời bổ sung xử lý lỗi đăng xuất an toàn không tự chuyển trang.

## File đã sửa

- Tạo mới: [src/components/floor/floor-utils.ts](file:///C:/Users/TUYEN/orca/workspaces/Cafe/toan-bo-du-an/src/components/floor/floor-utils.ts)
- Tạo mới: [src/components/floor/floor-modals.tsx](file:///C:/Users/TUYEN/orca/workspaces/Cafe/toan-bo-du-an/src/components/floor/floor-modals.tsx)
- Tạo mới: [src/app/tables/page.tsx](file:///C:/Users/TUYEN/orca/workspaces/Cafe/toan-bo-du-an/src/app/tables/page.tsx)
- Tạo mới: [src/app/admin/tables/page.tsx](file:///C:/Users/TUYEN/orca/workspaces/Cafe/toan-bo-du-an/src/app/admin/tables/page.tsx)
- Cập nhật: [src/components/admin/admin-shell.tsx](file:///C:/Users/TUYEN/orca/workspaces/Cafe/toan-bo-du-an/src/components/admin/admin-shell.tsx)
- Cập nhật: [src/app/pos/page.tsx](file:///C:/Users/TUYEN/orca/workspaces/Cafe/toan-bo-du-an/src/app/pos/page.tsx)
- Tạo mới: [docs/ban-giao/T-014-ket-qua.md](file:///C:/Users/TUYEN/orca/workspaces/Cafe/toan-bo-du-an/docs/ban-giao/T-014-ket-qua.md)

(Không sửa backend, schema, test, `package.json`, hay các tệp điều phối `TASKS.md`, `DECISIONS.md`, `BUGS.md`, `TIEN-DO.md`.)

## Lệnh đã chạy và kết quả

1. **Kiểm tra mã nguồn tĩnh:**
   - `npm run lint` → **Đạt** (exit 0, `Checked 72 files in 106ms. No fixes applied.`, 0 lỗi, 0 cảnh báo).
   - `npm run typecheck` → **Đạt** (exit 0, `prisma generate && next typegen && tsc --noEmit` không lỗi).

2. **Kiểm thử thật trên trình duyệt Orca** với `npm run dev:local -- --port 3217` kết nối cụm PostgreSQL thử cục bộ trong `.local-db` (không dùng dữ liệu thật, không in bí mật, khôi phục nguyên trạng dữ liệu mẫu sau khi thử):
   - **Phân quyền 4 vai trò:**
     - `BARISTA`: vào `/tables` và `/admin/tables` đều bị chặn và chuyển về `/kds`.
     - `CASHIER`: xem được `/tables` (đủ 20 bàn `B01..B20`), vào `/admin/tables` bị chặn và chuyển về `/pos`.
     - `MANAGER`: truy cập được cả `/tables` và `/admin/tables`.
     - `OWNER`: truy cập được cả `/tables` và `/admin/tables`.
   - **`/tables` (`1280×800` và `390×844`):**
     - `1280×800`: `scrollWidth=1265 <= 1280`, chiều cao nút nhỏ nhất `44px`, lưới 5 cột, đủ 3 khu (`Tầng 1`, `Sân vườn`, `Tầng 2`) và 20 bàn; đường dẫn POS khớp hợp đồng (`/pos?mode=takeaway` và `/pos?tableId=<id>&mode=dine-in`).
     - Lọc khu vực `Sân vườn` → 6 bàn, quay về `Tất cả (20)` → 20 bàn; lọc trạng thái `Có khách` → 0 bàn kèm thông báo `"Hiện chưa có bàn nào đang phục vụ."`, lọc `Trống` → 20 bàn.
     - Giả lập mất kết nối khi tải `/api/v1/floor`: hiện cảnh báo đỏ `"Mất kết nối máy chủ — thông tin bàn có thể chưa phải mới nhất."` kèm nút `Kết nối lại`, vẫn giữ nguyên 20 bàn đang hiển thị; bấm `Kết nối lại` xóa cảnh báo; tự động polling 2 giây gọi `/api/v1/floor` và **0 request** tới `/shifts`, `/events`, `/orders`.
     - `390×844`: `scrollWidth=390 <= 390`, lưới 2 cột, nút nhỏ nhất `44px`, hiển thị gọn không tràn ngang (đã chụp và kiểm tra ảnh màn hình).
   - **`/admin/tables` (`1280×800` và `390×844`):**
     - `1280×800`: `scrollWidth=1265 <= 1280`, nút nhỏ nhất `44px`, hiển thị đủ 3 khu vực, 8 bàn `B01..B08` ở `Tầng 1`, tab `Thực đơn` / `Khu vực & Bàn` / `Nhân sự & PIN` và nút `Sơ đồ bàn`.
     - Chặn `PATCH` rỗng trên `B08`: hiện `"Chưa có thay đổi nào để lưu."`, **0 request**.
     - Nhập `sortOrder` sai (`-1`, `1.5`): giữ nguyên chuỗi thô trong ô nhập, báo lỗi rõ ràng, **0 request**.
     - Đổi tên `B08` → `B08-t14`: `PATCH` chỉ gửi `{"name":"B08-t14"}`, lưu thành công rồi đổi trả lại `B08`.
     - Trùng tên (`409 NAME_TAKEN`): thêm bàn tên `B01` và thêm khu vực tên `Tầng 1` đều nhận thông báo `"Tên này đã tồn tại. Vui lòng đặt tên khác."` và giữ nguyên chữ vừa nhập.
     - Tắt & bật lại bàn trống `B08`: `Tạm ngưng` gửi `{"active":false}`, `GET /api/v1/floor` giảm từ 20 xuống 19 bàn, lọc `Tạm ngưng` ra đúng 1 bàn `B08`; bấm `Bật lại` gửi `{"active":true}`, khôi phục 20 bàn.
     - Tắt & bật lại khu vực trống `Tầng 2` (`DEC-023`): gửi `{"active":false}`, hiện banner lưu ý khu vực đang tạm ngưng trong khi 6 bàn con vẫn giữ `Đang dùng`, `GET /api/v1/floor` còn 2 khu / 14 bàn; bật lại `Tầng 2` khôi phục nguyên 3 khu / 20 bàn.
     - `390×844`: `scrollWidth=390 <= 390`, nút nhỏ nhất `44px`, chip khu vực cuộn ngang + danh sách thẻ dọc + Bottom Sheet `+ Thêm bàn` vừa khung màn hình (đã chụp và kiểm tra ảnh màn hình).
   - **`/pos` (`390×844`):** hiển thị đủ 2 liên kết `Sơ đồ bàn` (`/tables`), không tràn ngang (`scrollWidth=390`); giả lập lỗi mạng khi bấm `Đăng xuất` → giữ nguyên trang `/pos`, hiện cảnh báo phiên có thể còn hiệu lực và nút `Thử đăng xuất lại`.
   - **Dọn dẹp máy chủ thử:** đã đóng tab trình duyệt và dừng sạch `dev:local` + PostgreSQL `.local-db` (cổng `3217` đóng, không còn `postmaster.pid`).

## Chưa làm / rủi ro

- **Chưa kiểm thử thực tế trên trình duyệt trạng thái bàn `OCCUPIED` và mã lỗi `409 TABLE_OCCUPIED` / `409 TABLE_CHANGED` từ máy chủ thật:** do `API` tạo đơn hàng thuộc **T-020** chưa triển khai, nên trong DB thử nghiệm hiện chưa có đơn `SUBMITTED` trả sau. Đã đối chiếu đúng cấu trúc `FloorTable`/`OrderSummary` (`DEC-022`), kiểm tra nhánh hiển thị thẻ `OCCUPIED` và nhánh `mapFloorError` tự tải lại sơ đồ khi nhận `TABLE_OCCUPIED`/`TABLE_CHANGED` ở tầng mã nguồn; cần kiểm thử lại E2E sau khi T-020 hoàn tất.
- **Các điểm chờ task sau (cố ý chưa gắn/không gọi tuyến chưa có):**
  - Chờ **T-020 / T-021**: xử lý query `/pos?mode=takeaway`, `/pos?tableId=<id>&mode=dine-in`, `/pos?orderId=<id>` trên màn hình `/pos` để tạo/mở đơn thực tế.
  - T-020 cung cấp API-50 `GET /api/v1/shifts/current` để hiển thị trạng thái ca. Gắn liên kết `/shift` khi có màn hình ở T-041.
  - T-030 bổ sung API-43 qua SSE `GET /api/v1/events/stream`. Giữ tải định kỳ 2 giây ngay cả khi SSE đang mở theo hợp đồng mục 6.3.10.

## Cần người nhận chú ý

- **Giả định đề xuất Codex cân nhắc ghi `DECISIONS.md` (nếu cần):**
  1. Trong giai đoạn trước khi có API-43 (SSE) và API-50 (ca hiện tại), `/tables` dùng polling `GET /api/v1/floor` mỗi 2 giây và ẩn badge ca/nút mở ca thay vì gọi tuyến chưa tồn tại hay giả lập trạng thái ca.
  2. Trên `/admin/tables`, nút thao tác nhanh `Tạm ngưng` / `Bật lại` chỉ gửi `{ active: boolean }` cho bàn trống; nếu bàn bất ngờ chuyển sang có khách từ máy khác, máy chủ trả `409 TABLE_OCCUPIED`, giao diện báo lỗi và tự động tải lại sơ đồ mới nhất.
- **Kiểm tra đặc biệt khi review:** đối chiếu xử lý `TABLE_OCCUPIED`, `TABLE_CHANGED`, `DEC-023`, tối thiểu hóa payload `PATCH`, không làm hỏng luồng `T-012` trong `AdminShell`.
- **Trạng thái duyệt:** Codex và Claude đã kiểm tra chéo.

## Codex kiểm tra chéo ngày 22/12/2026

Đã rà mã giao diện, cơ chế tải lại và điều hướng, sửa tham chiếu API-43 và API-50 trong phiếu. npm run check trả mã 0, lint và typecheck thành công, 8/8 đơn vị, 28/28 tích hợp, build 24/24 trang. Chạy riêng node --import tsx với assert trên floor-utils.ts qua 11/11 trường hợp về thống kê, thời gian, định dạng tiền, thứ tự và xử lý lỗi 409. Chưa mô phỏng thao tác trên bàn có khách ở trình duyệt. Claude đã duyệt quyền và bảo mật, đồng ý commit. Cần nhắc đăng xuất cuối ca vì trình duyệt tự tải sơ đồ có thể gia hạn phiên.

## Bổ sung sửa BUG-019, BUG-020, BUG-021 (Antigravity)

### Đã sửa
- **BUG-019 (Hạn chờ tải 5 giây và tự phục hồi polling khi yêu cầu treo):**
  - Thêm `FLOOR_FETCH_TIMEOUT_MS = 5000`, `FloorFetchTimeoutError` và `fetchFloorJsonWithTimeout` (kết hợp `AbortController` + hẹn giờ 5 giây, dọn timer/listener đầy đủ) trong [floor-utils.ts](file:///C:/Users/TUYEN/orca/workspaces/Cafe/toan-bo-du-an/src/components/floor/floor-utils.ts).
  - Áp dụng cho `GET /api/v1/floor` trên `/tables`, `GET /api/v1/floor?includeInactive=1` trên `/admin/tables`, và `GET /api/v1/auth/me` khi xác minh lại quyền. Khi quá 5 giây, hủy yêu cầu treo, báo lỗi quá thời gian kết nối, nhả cờ `pollingBusyRef` (trên `/tables`) / `loading` (trên `/admin/tables`) để polling 2 giây tự động tiếp tục và nút `Tải lại` dùng lại được ngay.
- **BUG-020 (Không hiện thông báo rỗng khi lần tải đầu thất bại):**
  - Tách rõ `initialLoading` / `loading` với `hasSucceededOnce` trên cả `/tables` và `/admin/tables`.
  - Khi lần tải đầu tiên lỗi (mất mạng, timeout, HTTP 5xx), chỉ hiển thị cảnh báo lỗi kèm nút thử lại; không hiển thị `"Quán chưa có bàn nào đang hoạt động."`, không hiển thị bộ lọc `Tất cả (0)` hay `"Chưa có khu vực nào..."` và không ghi số giả `(0 khu vực · 0 bàn)`.
- **BUG-021 (Xử lý 403 xóa dữ liệu nhạy cảm kể cả form, dừng hiển thị và xác minh lại vai):**
  - Bổ sung `reverifyRoleAfterForbidden` trong `floor-utils.ts` (gọi `GET /api/v1/auth/me` trong hạn chờ 5 giây, không thay đổi cơ chế phiên 12 giờ) và callback `onForbidden` trên `AreaModal` / `TableModal` trong [floor-modals.tsx](file:///C:/Users/TUYEN/orca/workspaces/Cafe/toan-bo-du-an/src/components/floor/floor-modals.tsx).
  - Khi nhận `403` trên `/tables` (`GET /api/v1/floor`) hoặc `/admin/tables` (`GET /api/v1/floor?includeInactive=1`, `PATCH /api/v1/tables/:id`, `POST/PATCH` trong `AreaModal`/`TableModal`): lập tức dừng polling, hủy yêu cầu đang chạy, xóa sạch dữ liệu bàn/khu và xóa dữ liệu form + đóng modal, dừng hiển thị toàn bộ sơ đồ/bảng quản trị (không gắn nhãn `"Mất kết nối"`), rồi xác minh lại vai qua `/api/v1/auth/me` để chuyển về đúng trang mặc định (`/kds` với `BARISTA`, `/pos` với `CASHIER`, `/login` nếu `401`). Nếu `/api/v1/auth/me` lỗi mạng hoặc trả lại cùng vai, giữ nguyên màn hình giới hạn không lộ dữ liệu cũ cùng nút `Kiểm tra lại quyền` và `Đăng nhập lại`.

### File đã sửa trong vòng này
- [src/components/floor/floor-utils.ts](file:///C:/Users/TUYEN/orca/workspaces/Cafe/toan-bo-du-an/src/components/floor/floor-utils.ts)
- [src/components/floor/floor-modals.tsx](file:///C:/Users/TUYEN/orca/workspaces/Cafe/toan-bo-du-an/src/components/floor/floor-modals.tsx)
- [src/app/tables/page.tsx](file:///C:/Users/TUYEN/orca/workspaces/Cafe/toan-bo-du-an/src/app/tables/page.tsx)
- [src/app/admin/tables/page.tsx](file:///C:/Users/TUYEN/orca/workspaces/Cafe/toan-bo-du-an/src/app/admin/tables/page.tsx)
- [docs/ban-giao/T-014-ket-qua.md](file:///C:/Users/TUYEN/orca/workspaces/Cafe/toan-bo-du-an/docs/ban-giao/T-014-ket-qua.md)

### Lệnh đã chạy và kết quả kiểm chứng vòng sửa lỗi
1. **Mã nguồn tĩnh:**
   - `npm run lint` → **Đạt** (exit 0, 0 cảnh báo, 0 lỗi trên 73 tệp).
   - `npm run typecheck` → **Đạt** (exit 0, `prisma generate && next typegen && tsc --noEmit`).
2. **Trình duyệt Orca với `npm run dev:local -- --port 3217` (`.local-db`):**
   - **BUG-020 (lỗi lần tải đầu):**
     - `/admin/tables` (mô phỏng HTTP 500 ở lần tải đầu khi chuyển SPA): chỉ hiện cảnh báo lỗi + nút `Tải lại`, không hiện `"Chưa có khu vực nào"` (`adminHasEmptyMsg=false`) và không hiện `(0 khu vực` (`adminHasFakeZero=false`); bấm `Tải lại` phục hồi 8 bàn/3 khu và xóa cảnh báo.
     - `/tables` (mô phỏng lỗi mạng ở lần tải đầu khi chuyển SPA): chỉ hiện cảnh báo lỗi + nút `Kết nối lại`, không hiện thông báo rỗng (`tablesHasEmptyMsg=false`), ẩn bộ lọc (`tablesHasFilterBar=false`), phụ đề `"Chưa tải được dữ liệu bàn"`; khi khôi phục mạng, lượt polling 2 giây tự nạp đủ 20 bàn và xóa cảnh báo.
   - **BUG-019 (fetch chậm/treo ~5 giây và phục hồi polling):**
     - `/tables`: mô phỏng 1 lượt tải `/api/v1/floor` treo vô hạn → bị hủy đúng sau `5004ms`, hiện cảnh báo `"Quá thời gian kết nối máy chủ — thông tin bàn có thể chưa phải mới nhất."` trong khi giữ 20 bàn; không cần bấm nút, lượt polling 2 giây kế tiếp tự chạy lại (`recoveryCalls=1`), xóa cảnh báo và cập nhật đồng hồ `"Tự cập nhật 2s"`.
     - `/admin/tables`: mô phỏng lượt tải lại treo vô hạn → bị hủy sau `5012ms`, hiện cảnh báo `"Quá thời gian kết nối máy chủ. Kiểm tra mạng rồi bấm Tải lại."`, nút `Tải lại` mở lại ngay (`retryEnabled=true`); bấm `Tải lại` phục hồi 8 bàn và xóa cảnh báo.
   - **BUG-021 (403 xóa dữ liệu nhạy cảm kể cả form, dừng hiển thị, xác minh vai chuyển đúng trang):**
     - `/admin/tables` (hai tab thật): Tab 1 (`OWNER`) mở `TableModal` sửa `B08` nhập `"B08-secret-403"`; Tab 2 đăng nhập `CASHIER`; Tab 1 bấm `Lưu thay đổi` → nhận `403` thật từ máy chủ, xóa/đóng modal, ẩn toàn bộ dữ liệu quản trị, xác minh `/api/v1/auth/me` và tự chuyển Tab 1 về `/pos` (`dlgText=null`, dữ liệu `B08` trong DB còn nguyên vẹn).
     - `/tables` (hai tab thật): Tab 1 (`CASHIER`) đang hiển thị 20 bàn; Tab 2 đăng nhập `BARISTA`; trong 2 giây lượt polling Tab 1 nhận `403` thật, xóa dữ liệu bàn, không hiện nhãn `"Mất kết nối"`, xác minh `/api/v1/auth/me` và tự chuyển Tab 1 về `/kds` (`hasB01=false`, `hasOfflineLabel=false`).
     - Nhánh dự phòng `403` khi `/api/v1/auth/me` lỗi mạng trên `/tables`: ẩn sạch 20 bàn (`hasB01After403=false`), không hiện nhãn `"Mất kết nối"` (`hasOfflineBadgeAfter403=false`), dừng hẳn polling 2 giây (`floorCallsAfter403=0` trong 2,4 giây), hiển thị màn hình `"Không có quyền truy cập"` với nút `Kiểm tra lại quyền` và `Đăng nhập lại`.
   - **Dọn dẹp:** đã đóng sạch tất cả tab trình duyệt, dừng sạch `dev:local` và PostgreSQL `.local-db` (`PORT_3217_OPEN=False`, `POSTMASTER_PID_EXISTS=False`).

### Giới hạn / chưa thử
- Không sửa backend, schema, test, tệp điều phối (`BUGS.md`, `TASKS.md`, `DECISIONS.md`, `TIEN-DO.md`) và không thay đổi cơ chế phiên 12 giờ.
- Chưa tự duyệt, chưa đóng `BUG-019..021`, chưa commit; chờ Codex kiểm tra chéo.
