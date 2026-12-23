# Phiếu bàn giao T-072: Màn hình thực đơn cho khách vãng lai (`/menu`)

Task: T-072 | Từ: Antigravity (UX/UI & Frontend) | Đến: Claude (Architect / Reviewer)
Ngày: 2026-12-23
Phục vụ: `SCR-11` (`/menu`), `E05-REQ-01..03`, `OQ-7`, `API-60` (`GET /api/v1/public/menu`).

## Đã làm

1. **Hàm thuần và kiểm thử đơn vị (`src/components/menu/public-menu-utils.ts`, `tests/public-menu-utils.test.ts`):**
   - Chuẩn hóa văn bản tìm kiếm không dấu tiếng Việt (`NFD`, bỏ dấu kết hợp, quy đổi `đ/Đ → d`, gom khoảng trắng).
   - Định dạng tiền VND số nguyên (`25.000 đ`), tính **giá cuối cùng theo từng cỡ** (`basePrice + extraPrice`, không bắt khách tự cộng) và định dạng nhãn cỡ (`Cỡ M`, `Cỡ L`, không lặp từ `Cỡ`).
   - Xử lý tên quán rỗng (dự phòng `"Thực đơn"` / tiêu đề tab `"Thực đơn quán"`) và ẩn dòng địa chỉ khi rỗng.
   - Lọc thực đơn không dấu trên cả danh sách món và khu topping, phát hiện thực đơn trống, kiểm tra bộ đếm thứ tự yêu cầu để chặn phản hồi cũ ghi đè phản hồi mới, và kiểm tra dữ liệu trả về từ `GET /api/v1/public/menu`.
   - 8 test đơn vị mới trong `tests/public-menu-utils.test.ts`.
2. **Màn hình công khai `/menu` (`src/app/menu/page.tsx`, `src/components/menu/public-menu-view.tsx`):**
   - Không cần đăng nhập, tiêu đề trang riêng cho khách (`Thực đơn quán` và tự cập nhật thành `[Tên quán] — Thực đơn` khi có tên quán).
   - Dùng đúng token màu ấm (`#FAF6F0`, `#FFFDF9`, `#4A2C20`, `#B4652A`, …) và phông có sẵn trong `src/app/globals.css`, tương phản đạt WCAG AA.
   - Hiển thị tên quán, địa chỉ, thanh cố định gồm ô tìm kiếm không dấu + nút xóa + dãy chip danh mục (và chip `"Topping"`) cuộn ngang để nhảy nhanh.
   - Món có cỡ hiện giá cuối cùng của từng cỡ; món không có cỡ hiện `basePrice`; topping và giá nằm ở khu riêng `"Topping thêm"`.
   - Món hoặc topping hết hàng hiển thị rõ chữ `"Tạm hết"` kèm nền phân biệt đạt tương phản AA (không chỉ dùng màu).
   - Tự tải lại mỗi 30 giây khi tab đang mở, tự tải lại khi quay lại tab (`visibilitychange`) và khi có mạng lại (`online`). Tải nền êm, không nhảy trang, không xóa hay mất focus ô tìm kiếm; chặn phản hồi cũ ghi đè phản hồi mới bằng bộ đếm thứ tự + `AbortController`.
   - Đủ các trạng thái: đang tải (skeleton), lỗi mạng khi chưa có dữ liệu (có nút `"Thử lại"`), lỗi mạng khi đã có dữ liệu (giữ nguyên thực đơn và báo có thể chưa mới nhất + nút `"Thử lại"`), thực đơn trống, không tìm thấy món (có nút `"Xóa tìm kiếm"` trả con trỏ về ô tìm kiếm), tên quán rỗng.
   - Không có liên kết nào dẫn vào khu nhân viên (`/login`, `/pos`, `/tables`, `/kds`, `/shift`, `/admin/*`), không hiển thị mã món, tài khoản ngân hàng hay nội dung tự chế ngoài dữ liệu API.
   - Từ `360px` không tràn ngang, mọi nút/liên kết/ô nhập đạt tối thiểu `44px`, thao tác được bằng bàn phím (`Tab`, `Enter`).
3. **Liên kết trên trang đăng nhập (`src/app/login/page.tsx`):**
   - Chỉ thêm liên kết nhỏ `"Xem thực đơn"` (`min-h-[44px]`) dẫn tới `/menu` ở cuối thẻ đăng nhập.
4. **Cập nhật đặc tả màn hình (`docs/thiet-ke/DAC-TA-MAN-HINH.md`):**
   - Bổ sung đặc tả `SCR-11: Thực đơn cho khách vãng lai (/menu)` và liệt kê thành phần mới.

## File đã sửa

### Tạo mới
- `src/app/menu/page.tsx`
- `src/components/menu/public-menu-view.tsx`
- `src/components/menu/public-menu-utils.ts`
- `tests/public-menu-utils.test.ts`
- `docs/ban-giao/T-072-ket-qua.md`

### Chỉnh sửa
- `src/app/login/page.tsx` (chỉ thêm liên kết `"Xem thực đơn"` tới `/menu`)
- `docs/thiet-ke/DAC-TA-MAN-HINH.md` (thêm `SCR-11`)

*(Ảnh chụp kiểm chứng trên trình duyệt thật lưu tại `.local-db/t072-menu-390.png` và `.local-db/t072-menu-1280.png`; kịch bản kiểm thử tạm lưu trong `.local-db/qa-t072-*.mjs`. Không sửa API, database, `TASKS.md`, `BUGS.md`, không thêm thư viện, không commit/push.)*

## Việc đã thử thật

1. **Khởi động ứng dụng cục bộ** với PostgreSQL trên máy và dữ liệu giả tại `http://127.0.0.1:3217` (không đụng cổng `3292` của Claude, không tạo/đọc `.env` hay `.local-db/supabase.env`).
2. **Thử trình duyệt thật Orca (hồ sơ khách tách biệt, chưa đăng nhập) — `qa-t072-1-ui-responsive-search.mjs`:**
   - Mở `/login`, kiểm tra liên kết `"Xem thực đơn"` (`href="/menu"`, cao `44px`), bấm chuyển sang `/menu` không cần đăng nhập.
   - Kiểm tra tiêu đề tab (`Cafe POS thử nghiệm — Thực đơn`), tên và địa chỉ quán, giá cuối theo cỡ (`Cà phê sữa`: `Cỡ M 25.000 đ`, `Cỡ L 30.000 đ`), món không cỡ (`Bánh ngọt`: `20.000 đ`), khu `"Topping thêm"` tách riêng (`Trân châu`: `5.000 đ`), `0` liên kết vào khu nhân viên, không lộ mã món/ngân hàng.
   - Kiểm tra bố cục ở 4 kích thước `360px`, `390px`, `768px`, `1280px`: `overflow = false` ở cả 4 kích thước (`scrollWidth <= innerWidth`), toàn bộ nút/ô nhập/liên kết đạt `>= 44px`.
   - Tìm không dấu `"ca phe sua"` → ra đúng `Cà phê sữa`; `"kem muoi"` → ra đúng topping `Kem muối`; `"mon khong co xyz"` → hiện `"Không tìm thấy món phù hợp"`, bấm `"Xóa tìm kiếm"` khôi phục thực đơn và trả focus về `#guest-menu-search`.
   - Điều hướng bàn phím `Tab` + `Enter` vào nút danh mục `"Espresso"` cập nhật đúng `aria-current="location"` và cuộn tới nhóm.
   - Thử mất mạng khi đã có dữ liệu → giữ nguyên thực đơn + hiện cảnh báo `"có thể chưa mới nhất"` + nút `"Thử lại"` → có mạng lại bấm `"Thử lại"` mất cảnh báo.
   - Thử mất mạng khi tải lần đầu từ `/login` → hiện thẻ lỗi `"Không tải được thực đơn"` + nút `"Thử lại"` (`44px`) → có mạng lại bấm `"Thử lại"` tải đủ thực đơn.
   - Thử chặn phản hồi cũ ghi đè phản hồi mới (yêu cầu #1 chậm hơn yêu cầu #2 nhưng không ghi đè trạng thái `"Tạm hết"` của #2).
   - Thử tên quán rỗng + thực đơn trống → tiêu đề dự phòng `"Thực đơn"`, tiêu đề tab `"Thực đơn quán"`, hiện `"Thực đơn hiện chưa có món"`.
   - Kiểm tra bảng điều khiển trình duyệt: `0` lỗi console.
   - Chụp ảnh kiểm chứng tại `.local-db/t072-menu-390.png` và `.local-db/t072-menu-1280.png` và đã xem trực quan cả 2 ảnh.
3. **Thử đồng bộ tồn kho thực tế từ tài khoản pha chế — `qa-t072-2-live-stock-sync.mjs`:**
   - Mở `/menu` ở hồ sơ khách chưa đăng nhập, gõ `"tra"` vào ô tìm kiếm.
   - Dùng tài khoản pha chế (`barista`) báo hết món `"Trà đào"` và topping `"Trân châu"` qua `PATCH /api/v1/catalog/.../availability`.
   - Không tải lại trang: trang khách tự cập nhật qua chu kỳ 30 giây sau **`28,2` giây** (trong hạn 40 giây), hiện chữ `"Tạm hết"` cho cả `"Trà đào"` và `"Trân châu"`, giữ nguyên từ khóa `"tra"` trong ô tìm kiếm và không nhảy vị trí cuộn (`scrollY: 0 → 0`).
   - Phục hồi còn hàng từ tài khoản pha chế, chờ quá TTL cache 5 giây rồi kích hoạt quay lại tab (`visibilitychange`): trang khách cập nhật ngay về trạng thái còn hàng, `0` lỗi console.
4. **Dọn dẹp sau khi thử:** Gửi lệnh dừng sạch `dev:local` và xác nhận cổng `3217` không còn tiến trình lắng nghe, PostgreSQL của `.local-db\dev\pg` đã dừng (`PG_DEV_COUNT=0`).

## Lệnh đã chạy và kết quả

| Lệnh | Mã thoát | Kết quả tóm tắt |
|---|---:|---|
| `npm run lint` | `0` | `0` cảnh báo, `0` lỗi trên 207 file |
| `npm run typecheck` | `0` | `prisma generate`, `next typegen`, `tsc --noEmit` đạt |
| `npm run test:unit` | `0` | `13/13` file test, `138/138` test đạt (gồm `8/8` test mới trong `tests/public-menu-utils.test.ts`) |
| `npm run dev:local -- --port 3217` | (đã dừng sạch) | Sẵn sàng tại `http://127.0.0.1:3217`, đã tắt ứng dụng và PostgreSQL sau khi thử (`PG_DEV_COUNT=0`) |
| `node .local-db/qa-t072-1-ui-responsive-search.mjs` | `0` | Đạt toàn bộ kiểm tra `/login → /menu`, 360/390/768/1280px, tìm không dấu, bàn phím, mất mạng/có lại, chặn phản hồi cũ, tên quán/thực đơn trống, `0` lỗi console, chụp ảnh 390px và 1280px (`35,8s`) |
| `node .local-db/qa-t072-2-live-stock-sync.mjs` | `0` | Báo hết `Trà đào` & `Trân châu` bằng tài khoản pha chế → trang khách tự đổi sang `"Tạm hết"` sau `28,2s` (`<= 40s`), giữ nguyên ô tìm kiếm, khôi phục khi quay lại tab, `0` lỗi console (`44,5s`) |

## Chưa làm / rủi ro (Phần chưa thử)

- Chưa thử trực tiếp trên thiết bị điện thoại iOS/Android vật lý (đã thử trên trình duyệt thật ở kích thước di động `360×740` và `390×844` kèm chế độ mobile).
- Các kịch bản mất mạng, phản hồi cũ về chậm và thực đơn/tên quán trống dùng mô phỏng phản hồi `fetch` trên trình duyệt thật (luồng chính, báo hết từ pha chế và tải thực đơn thật chạy 100% với PostgreSQL cục bộ).
- Chưa chạy `npm run build` / `npm run test:integration` (nhiệm vụ yêu cầu chạy song song `lint`, `typecheck`, `test:unit`; không sửa API hay backend).

## Cần người nhận chú ý

- `src/components/menu/public-menu-utils.ts` và `src/components/menu/public-menu-view.tsx` chỉ dùng `import type { PublicMenuDto }` từ `@/modules/catalog/public-menu` (xóa hoàn toàn ở thời điểm biên dịch, không kéo mã máy chủ vào client).
- Hai ảnh chụp màn hình kiểm chứng nằm tại `.local-db/t072-menu-390.png` và `.local-db/t072-menu-1280.png`.
- Đề nghị Claude review mã nguồn, đối chiếu tiêu chí `E05-REQ-01..03` và cập nhật `TASKS.md` / commit theo quy trình.

## Kiểm tra độc lập của Codex ngày 23/12/2026

Đã đối chiếu mã với SCR-11 và xem ảnh 390px. Giá theo cỡ cộng phụ thu một lần, món và topping có nhãn Tạm hết. Trang chỉ đọc API-60, giữ từ khóa khi làm mới, hủy lượt cũ và kiểm tra thứ tự phản hồi. Khi lỗi, trang báo dữ liệu có thể cũ. Đồng ý phần giao diện. Các phép đo trình duyệt phía trên do Antigravity thực hiện.

Codex chạy kiểm tra chung, 138/138 bài đơn vị đạt, gồm 8 bài thực đơn. `npm run lint` và `npm run build` đạt 41/41 trang. Chi tiết lượt tích hợp và cảnh báo đóng tiến trình tại T-071-review-codex.md.
