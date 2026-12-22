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
