# Kiến trúc
> Vị trí viết: Tech Lead · Cập nhật: 2026-12-12 · Phụ thuộc: 01, 02, 10, 11, 12

## 1. Tổng quan
```mermaid
flowchart LR
    POS["Quầy thu ngân\n(Máy tính bảng / Laptop + Máy in 80mm)"]
    KDS["Quầy pha chế\n(Máy tính bảng)"]
    Proxy["src/proxy.ts\n(Xác thực phiên & Bảo vệ tuyến)"]
    NextApp["Next.js 16 App Router\n(SSR Pages + Route Handlers /api/v1/* + SSE)"]
    PG["PostgreSQL 17\n(14 bảng + Transaction FOR UPDATE)"]
    Backup["Cron Backup\n(pg_dump hằng ngày 03:00)"]

    POS <-->|"HTTPS + JSON / SSE"| Proxy
    KDS <-->|"HTTPS + JSON / SSE"| Proxy
    Proxy <--> NextApp
    NextApp <-->|"Driver pg (SQL tham số hóa)"| PG
    PG -->|"Sao lưu tự động"| Backup
```

## 2. Công nghệ
| Lớp | Công nghệ | Phiên bản (major) | Lý do chọn | Phương án đã loại và lý do |
|---|---|---|---|---|
| Ngôn ngữ | TypeScript (`strict: true`) | 5.x | An toàn kiểu dữ liệu từ truy vấn DB, Zod validator tới giao diện React; rất phổ biến, dễ tìm người bảo trì | JavaScript thuần: dễ sót lỗi sai kiểu dữ liệu tiền tệ và trạng thái khi mở rộng |
| Framework Fullstack | Next.js (App Router) + React | Next.js 16 / React 19 | Một mã nguồn duy nhất cho cả giao diện và API Route Handlers + SSE realtime; hỗ trợ `src/proxy.ts` mới thay `middleware.ts` trên Node.js runtime; kế thừa định hướng từ `docs-cu/07-ARCHITECTURE.md` | Tách riêng NestJS + React SPA: phải vận hành 2 dịch vụ riêng và tăng chi phí hosting cho 1 quán nhỏ |
| Giao diện & CSS | Tailwind CSS + Lucide React | Tailwind 4 / Lucide 0.x | Dựng giao diện quầy thu ngân/pha chế tốc độ cao với CSS tokens chuẩn nâu kem, không phụ thuộc thư viện nặng | Material UI: kích thước bundle lớn và khó tinh chỉnh bảng in 80mm |
| Cơ sở dữ liệu | PostgreSQL (qua thư viện `pg`) | PostgreSQL 17 / `pg` 8.x | Ổn định, hỗ trợ mạnh giao dịch `SERIALIZABLE` / khóa dòng `FOR UPDATE`, JSONB và truy vấn thống kê báo cáo; dễ tự host VPS chi phí thấp hoặc PaaS miễn phí | SQLite: hạn chế khi đồng thời nhiều thiết bị ghi (thu ngân + pha chế) và tách dịch vụ khi lên VPS |
| Kiểm tra dữ liệu | Zod | 3.x | Khai báo schema một lần, kiểm tra đầu vào tại Route Handlers và biểu mẫu trình duyệt | Joi / Yup: tích hợp TypeScript kém gọn hơn Zod |
| Bảo mật mật khẩu & PIN | `bcryptjs` | 2.x | Thuật toán bcrypt chuẩn (cost 12 cho mật khẩu, cost 10 cho PIN), không cần biên dịch native C++ khi deploy Docker/VPS | Lưu SHA-256 thuần: dễ bị tấn công vét cạn không an toàn |
| Tạo mã VietQR | Chuẩn NAPAS EMVCo (`qrcode`) | `qrcode` 1.x | Sinh chuỗi QR chuẩn EMVCo (CRC16-CCITT) ngay trên máy chủ/trình duyệt từ `VIETQR_BANK_BIN`, `VIETQR_ACCOUNT_NO`, `total_vnd`, `order_number`, không tốn phí cổng thanh toán | Tích hợp cổng thanh toán trả phí: tốn phí giao dịch và ngoài phạm vi bản đầu |
| Kiểm thử | Vitest + Playwright | Vitest 3.x / Playwright 1.x | Vitest chạy unit/integration test; Playwright chạy E2E luồng 30 giây, SSE 2 giây và giao diện máy tính bảng | Jest + Cypress: nặng hơn và khởi động chậm hơn trên CI/local |

## 3. Cấu trúc thư mục
```text
.
├── docs/                          # Bộ tài liệu đặc tả dự án
├── migrations/                    # File SQL migration đánh số tăng dần (0001_init.sql, ...)
├── seeds/                         # File SQL dữ liệu mẫu (0001_seed.sql)
├── scripts/
│   ├── migrate.ts                 # Chạy migration có lưu lịch sử phiên bản
│   ├── seed.ts                    # Nạp dữ liệu mẫu 4 vai trò, 20 bàn, menu
│   ├── create-owner.ts            # Tạo tài khoản Chủ quán thật trên production
│   └── backup-db.sh               # Script pg_dump nén hằng ngày cho cronjob
├── src/
│   ├── proxy.ts                   # Làm mới/kiểm tra cookie phiên ở biên mạng
│   ├── app/
│   │   ├── layout.tsx             # Font Be Vietnam Pro, Fraunces, error boundary gốc
│   │   ├── error.tsx              # Error boundary toàn trang (OD-04)
│   │   ├── dang-nhap/page.tsx     # SCR-01: Đăng nhập
│   │   ├── ban/page.tsx           # SCR-02: Sơ đồ bàn
│   │   ├── pos/page.tsx           # SCR-03: Quầy bán hàng
│   │   ├── hoa-don/[id]/page.tsx  # SCR-04: Giao diện in nhiệt 80mm
│   │   ├── pha-che/page.tsx       # SCR-05: Màn hình quầy pha chế (KDS)
│   │   ├── ca-lam-viec/page.tsx   # SCR-06: Mở ca, chốt ca & đối soát
│   │   ├── quan-ly/
│   │   │   ├── menu/page.tsx      # SCR-07: Quản lý món & giá size
│   │   │   ├── danh-muc/page.tsx  # SCR-08: Quản lý danh mục & topping
│   │   │   ├── ban/page.tsx       # SCR-09: Quản lý sơ đồ bàn
│   │   │   └── nhan-vien/page.tsx # SCR-10: Quản lý nhân viên & PIN
│   │   ├── bao-cao/
│   │   │   ├── page.tsx           # SCR-11: Doanh thu & món bán chạy
│   │   │   └── don-huy/page.tsx   # SCR-12: Danh sách đơn và món đã hủy
│   │   └── api/v1/                # 39 Route Handlers (API-01 .. API-39)
│   ├── components/
│   │   ├── layout/                # Thanh điều hướng theo vai trò, chỉ báo trạng thái ca/mạng
│   │   ├── pos/                   # Sơ đồ bàn, lưới món, giỏ đơn, modal tách/gộp/giảm giá/thanh toán
│   │   ├── kds/                   # Thẻ phiếu pha chế, nút trạng thái món
│   │   └── shared/                # Bảng dữ liệu, hộp xác nhận, toast, format tiền/ngày
│   ├── lib/
│   │   ├── db.ts                  # Pool kết nối PostgreSQL & helper transaction
│   │   ├── auth.ts                # Kiểm tra phiên cookie, băm/kiểm mật khẩu & PIN, phân quyền
│   │   ├── env.ts                 # Kiểm tra đủ biến môi trường lúc khởi động
│   │   ├── logger.ts              # Ghi log JSON có requestId, lọc bỏ trường nhạy cảm
│   │   ├── events.ts              # EventEmitter trên globalThis phân phối SSE tới quầy pha chế/thu ngân
│   │   ├── format.ts              # Hàm formatVnd, formatDateVn, removeVietnameseAccents
│   │   ├── money.ts               # Hàm tính dòng món, làm tròn giảm giá 1.000đ, tính tiền thối
│   │   ├── vietqr.ts              # Sinh chuỗi TLV chuẩn NAPAS EMVCo (CRC-16/CCITT-FALSE)
│   │   └── validators/            # Zod schemas dùng chung cho API và form
│   └── types/                     # Kiểu dữ liệu TypeScript cho toàn hệ thống
├── tests/
│   ├── unit/                      # Unit test hàm tính tiền, làm tròn, validation, trạng thái
│   ├── integration/               # Integration test API với DB test riêng
│   └── e2e/                       # Playwright E2E test luồng POS, KDS, tách/gộp bàn, chốt ca
├── .env.example                   # Danh sách tên biến môi trường mẫu (không giá trị thật)
├── Dockerfile                     # Đóng gói Next.js sản xuất chi phí thấp
├── docker-compose.yml             # Chạy app + PostgreSQL 17 cho local và VPS
└── package.json
```

## 4. Quy ước code
- **Đặt tên:** File component React viết `PascalCase.tsx`, file thư viện/API viết `kebab-case.ts`; bảng và cột DB viết `snake_case`; JSON API và biến TypeScript giữ `snake_case` khớp trực tiếp cột dữ liệu để tránh ánh xạ thừa gây lệch tên (ngoại trừ component React props chuẩn).
- **Format & Lint:** ESLint 9 (`eslint-config-next`) + Prettier; TypeScript `strict: true`, `noUncheckedIndexedAccess: true`.
- **Commit & Nhánh:** Nhánh chính `main`; commit theo chuẩn `<type>(<scope>): <description>` (ví dụ `feat(M2): add POS order creation`).
- **Quy tắc cấm:** Cấm dùng `any`, cấm dùng số thực (`float`/`Number` không làm tròn) cho phép tính tiền tệ, cấm ghép chuỗi SQL (chỉ dùng tham số `$1, $2` qua thư viện `pg`), cấm để lại `console.log` trong mã nguồn giao (dùng `logger.ts`), cấm `dangerouslySetInnerHTML`.

## 5. Xử lý lỗi và log
- **Định dạng lỗi API chung:** Mọi lỗi từ `/api/v1/*` đều trả JSON thống nhất gồm các trường `error.code`, `error.message`, `error.details`, `error.requestId` (chi tiết cấu trúc và bảng mã trong `07-API.md`).
- **Lỗi không lường trước (`OD-04`):** Bắt ngoại lệ ở tầng bao bọc Route Handler, ghi log chi tiết (kèm stack trace) vào stdout dạng JSON ở máy chủ, nhưng chỉ trả về client mã HTTP `500`, `ERR-500` và thông báo chung `"Có lỗi hệ thống xảy ra. Vui lòng thử lại."` (không lộ stack trace hay câu lệnh SQL).
- **Frontend:** Đặt `src/app/error.tsx` làm error boundary toàn trang và hàm `apiClient()` tập trung để tự động nhận diện `ERR-401` (đẩy về SCR-01 giữ nguyên giỏ nháp cục bộ), `ERR-409` (tải lại dữ liệu mới) và lỗi mất mạng (giữ dữ liệu đang nhập và cho phép thử lại).
- **Log có cấu trúc (`CLV-19`, `OD-07`):** Mọi bản ghi log xuất ra stdout dưới dạng JSON gồm `{ timestamp, level, requestId, userId, method, path, status, durationMs, message }`. Hàm `sanitizeLog()` tự động che dấu các khóa `password`, `approval_pin`, `pin`, `session_token`, `cookie`, `authorization` thành `"[REDACTED]"`.

## 6. Thời gian, tiền, ngôn ngữ
- **Thời gian (`CLV-06`):** PostgreSQL lưu toàn bộ thời gian ở dạng `timestamptz` (UTC). Máy chủ chuẩn hóa ngày kinh doanh theo `Asia/Ho_Chi_Minh` (`UTC+7`). Giao diện dùng hàm `formatDateVn()` hiển thị `dd/MM/yyyy HH:mm`.
- **Tiền (`CLV-05`):** Lưu dưới dạng số nguyên `BIGINT` (đơn vị đồng VND). Hàm `formatVnd()` định dạng chuẩn dấu chấm phân tách hàng nghìn và hậu tố ` đ` (`45.000 đ`). Công thức làm tròn giảm giá `%` dùng phép toán số nguyên nửa lên đến `1.000 đ` theo BR-01.
- **Ngôn ngữ (`CLV-18`):** Toàn bộ chuỗi kiểm tra độ dài chạy `.trim()` và tính theo độ dài chuỗi Unicode chuẩn NFC; tìm kiếm món ăn dùng cột/hàm bỏ dấu tiếng Việt.

- **Cấu trúc chuỗi VietQR (`src/lib/vietqr.ts`):** Tuân thủ EMVCo QRCode NAPAS247: Tag `00=01`, Tag `01=12` (QR động có số tiền), Tag `38` chứa `00=A000000727`, `01` (`00=VIETQR_BANK_BIN`, `01=VIETQR_ACCOUNT_NO`), `02=QRIBFTTA`; Tag `53=704` (VND); Tag `54` = `total_vnd` (bỏ qua nếu bằng `0`); Tag `58=VN`; Tag `62` (`08=order_number`); Tag `6304` + mã kiểm tra CRC-16/CCITT-FALSE (`0x1021`, giá trị khởi tạo `0xFFFF`).
- **Môi trường & Cấu hình (`src/lib/env.ts`):** Tệp `src/lib/env.ts` kiểm tra các biến môi trường bắt buộc khi khởi động theo ngữ cảnh: ứng dụng Next.js bắt buộc `DATABASE_URL`, `SESSION_SECRET`, `APP_URL`, `VIETQR_BANK_BIN`, `VIETQR_ACCOUNT_NO`, `VIETQR_ACCOUNT_NAME`, `SHOP_NAME`, `SHOP_ADDRESS`, `TRUSTED_PROXY`, `TZ`; biến `DATABASE_URL_TEST` chỉ kiểm tra khi chạy test; biến `BACKUP_DIR` chỉ kiểm tra trong `scripts/backup-db.sh`. Thiếu biến bắt buộc sẽ dừng ngay và in tên biến thiếu.

## 8. Lệnh chuẩn
| Mục đích | Lệnh |
|---|---|
| Cài đặt thư viện | `npm ci` |
| Chạy môi trường phát triển | `npm run dev` |
| Chạy migration / nạp dữ liệu mẫu | `npm run db:migrate` / `npm run db:seed` |
| Tạo tài khoản Chủ quán (production) | `npm run db:create-owner -- --username=<user> --name="<ten>"` |
| Lint / Kiểm tra kiểu / Test / Build | `npm run lint` / `npm run typecheck` / `npm test` / `npm run build` |
| **CHECK (chạy lần lượt 4 bước trên trước mỗi commit, tương thích cả Windows và Linux)** | `npm run check` |
| Chạy kiểm thử E2E | `npm run test:e2e` |

## 9. Chiến lược kiểm thử
- **Unit test (Vitest):** Kiểm tra 100% hàm tính tiền (`money.ts`), làm tròn giảm giá, công thức đối soát tiền mặt chốt ca, Zod schemas và chuyển đổi trạng thái.
- **Integration test (Vitest):** Chạy trên cơ sở dữ liệu PostgreSQL test riêng (`DATABASE_URL_TEST`), xóa sạch dữ liệu và chạy lại migration + seed trước khi chạy bộ test; kiểm tra phân quyền, transaction, khóa dòng `FOR UPDATE`, `Idempotency-Key` và mã lỗi `ERR-xxx` cho toàn bộ API ghi.
- **E2E test (Playwright):** Chạy trên bản build production (`npm run build && npm run start`) với 2 kích thước quầy thu ngân (`1280×800`) và quầy pha chế (`1024×768`) kiểm thử luồng tạo đơn 3 món + thanh toán ≤ 30 giây, SSE đồng bộ KDS ≤ 2 giây, tách/gộp bàn và đóng/mở ca.

## 10. Quyết định kiến trúc
### ADR-01: Chọn Next.js 16 (App Router) + PostgreSQL 17 làm nền tảng hợp nhất
- **Bối cảnh:** Sếp yêu cầu công nghệ phổ biến, dễ tìm người bảo trì, chi phí hosting thấp và phục vụ tốt giờ cao điểm cho 1 quán cafe có quầy thu ngân và quầy pha chế.
- **Quyết định:** Dùng Next.js 16 App Router (TypeScript) kết hợp PostgreSQL 17 qua thư viện `pg` (không dùng microservice, không dùng Firebase/NoSQL). Kế thừa định hướng stack từ `docs-cu/07-ARCHITECTURE.md` nhưng thay Supabase cloud bằng PostgreSQL chuẩn để chạy gọn trong 1 VPS giá thấp hoặc kết hợp PaaS miễn phí.
- **Hệ quả:** Một kho mã nguồn duy nhất, dễ tuyển lập trình viên Next.js/Postgres sửa chữa, triển khai đơn giản qua Docker Compose hoặc VPS chỉ khoảng 150.000 đ/tháng.

### ADR-02: Dùng Server-Sent Events (SSE) kèm đồng bộ dự phòng cho quầy pha chế
- **Bối cảnh:** Quầy pha chế cần thấy đơn mới trong ≤ 2 giây và Thu ngân cần thấy ngay khi món chuyển sang `Xong`, trong điều kiện mạng Wi-Fi quán có thể chập chờn.
- **Quyết định:** Cung cấp endpoint SSE (`API-21`) dùng `EventEmitter` gắn trên `globalThis` đẩy sự kiện ngay khi có đơn mới hoặc đổi trạng thái món, tách payload không chứa trường tiền cho vai trò `barista`, kết hợp tự động kết nối lại của `EventSource` và đồng bộ bổ sung mỗi 5 giây khi phát hiện mất/khôi phục kết nối.
- **Hệ quả:** Không cần vận hành thêm Redis hoặc máy chủ WebSocket riêng biệt mà vẫn đảm bảo độ trễ ≤ 2 giây cho quy mô 1 quán (5–10 thiết bị kết nối đồng thời); yêu cầu triển khai trên đúng 1 tiến trình Node.js (single-instance).

### ADR-03: Quản lý phiên server-side qua bảng `sessions` và cookie `HttpOnly`
- **Bối cảnh:** Nhân viên đăng nhập bằng `username` + `password`, cần thu hồi phiên ngay lập tức khi khóa tài khoản nhân viên nghỉ việc và bảo vệ chống XSS.
- **Quyết định:** Lưu mã phiên ngẫu nhiên 32 byte đã băm SHA-256 trong bảng `sessions`, cấp cookie `HttpOnly; SameSite=Lax` (bật `Secure` khi `APP_URL` dùng `https://`, tắt khi `http://` ở local; hạn 12 giờ cho 1 ngày bán hàng, hết hạn nếu không có thao tác chủ động quá 4 giờ) và kiểm tra trực tiếp trạng thái `is_active` của nhân viên.
- **Hệ quả:** Khóa tài khoản là mất quyền ngay lập tức ở mọi thiết bị; đơn giản hơn JWT xoay vòng và phù hợp quy mô 1 quán.

### ADR-04: Dùng khóa dòng `FOR UPDATE` + `Idempotency-Key` + `version` chống bấm đúp và xung đột đồng thời
- **Bối cảnh:** Giờ cao điểm có thể 2 nhân viên mở cùng 1 bàn hoặc thu ngân bấm đúp 2 lần khi mạng chậm.
- **Quyết định:** Mọi API ghi giao dịch nhận `Idempotency-Key` lưu DB 24 giờ; bên trong transaction PostgreSQL khóa bản ghi đơn/bàn bằng `FOR UPDATE` và kiểm tra cột `version`.
- **Hệ quả:** Đảm bảo 0 đơn trùng, 0 hóa đơn bị thanh toán 2 lần, tuyệt đối không sai lệch tiền.
