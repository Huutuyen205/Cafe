---
title: "Hệ thống quản lý bán hàng quán cafe & đồ uống — Architecture Spine"
template: arch-spine
label: "Architecture Spine"
version: 1.0.0
status: final
created: "2026-12-15"
updated: "2026-12-15"
sources:
  - ../prd-cafe-pos/prd-cafe-pos.md
  - ../initiative-cafe-pos.md
---

# Hệ thống quản lý bán hàng quán cafe & đồ uống — Architecture Spine

## Table of Contents

- [Context and inherited invariants](#context-and-inherited-invariants) — Ngữ cảnh sáng kiến, OKR và 6 bất biến từ PRD
- [Coupling radar](#coupling-radar) — Điểm cắt chéo liên Epic trích xuất từ PRD
- [Design paradigm and boundaries](#design-paradigm-and-boundaries) — Mô hình Modular Monolith và ranh giới phụ thuộc
- [Invariants and decisions](#invariants-and-decisions) — 8 quyết định kiến trúc cốt lõi (AD-1..AD-8)
- [Consistency conventions](#consistency-conventions) — Quy ước đặt tên, dữ liệu, lỗi và logging thống nhất
- [Stack](#stack) — Các công nghệ và phiên bản đã kiểm chứng thực tế
- [Structural seed and operations](#structural-seed-and-operations) — Vận hành Local + Vercel/Supabase, sao lưu, thư mục và ERD lõi
- [Contract index](#contract-index) — Mục lục hợp đồng API/Schema cấp Epic
- [Capability map](#capability-map) — Ánh xạ E01..E04 vào module và AD-n
- [Explicitly deferred decisions](#explicitly-deferred-decisions) — Quyết định nhường cho arch-epic của từng Epic
- [Open questions](#open-questions) — Thông số môi trường cần cung cấp trước khi migrate DB

## Context and inherited invariants

Tài liệu này xác lập xương sống kỹ thuật cho sáng kiến tại [initiative-cafe-pos.md](../initiative-cafe-pos.md) và bản đặc tả sản phẩm đã chốt tại [prd-cafe-pos.md](../prd-cafe-pos/prd-cafe-pos.md). Toàn hệ thống chạy trên **1 ứng dụng Next.js App Router kết nối Supabase PostgreSQL (Prisma 7)** — không cần Docker trên máy và sẵn sàng deploy lên Vercel cho nhiều thiết bị truy cập.

**Mục tiêu định lượng kế thừa từ PRD:**
- **Tốc độ lên đơn & thanh toán (`OKR-1`):** Ngưỡng `Passable <= 45 giây`, `Good <= 30 giây` cho đơn 3 món.
- **Độ trễ đồng bộ KDS (`OKR-2`):** Ngưỡng `Passable >= 98%` phiếu `<= 3 giây`, `Good >= 99.5%` phiếu `<= 2 giây`.
- **Chính xác đối soát tiền mặt (`OKR-3`):** Ngưỡng `Passable >= 90%` ca, `Good >= 97%` ca có chênh lệch `<= 10.000 đ`.
- **Truy vết hủy đơn & giảm giá (`OKR-4`):** Đạt `100%` ghi nhận lý do và người duyệt PIN.

**6 bất biến kế thừa (`INV-1`..`INV-6`):** Mở ca trước khi bán (`INV-1`), tiền nguyên VND và ảnh chụp giá (`INV-2`), chặn món hết hàng (`INV-3`), duyệt PIN và lý do hủy/giảm (`INV-4`), cô lập quyền pha chế HTTP 403 (`INV-5`), và bảo toàn sổ sách không xóa cứng (`INV-6`).

**11 danh từ dùng chung:** `User`, `Category`, `MenuItem`, `SizeOption`, `Modifier`, `Table`, `Shift`, `Order`, `OrderItem`, `Payment`, và `AuditLog`.

## Coupling radar

Quét các ghi chú liên Epic trong [prd-cafe-pos.md](../prd-cafe-pos/prd-cafe-pos.md) cho thấy 5 trục cắt chéo phải khóa ngay ở cấp kiến trúc nền:

| Tín hiệu liên Epic | Epic liên quan | Cơ chế khóa chung |
| --- | --- | --- |
| **Một ứng dụng Next.js + Supabase PostgreSQL duy nhất** | `E01`..`E04` | Chạy chung 1 project Next.js với Prisma `@prisma/adapter-pg`, tách kết nối pooler (`DATABASE_URL`) và migration (`DIRECT_DATABASE_URL`), khóa RLS deny-all. |
| **Xác thực phiên 4 vai trò + PIN 6 số + `AuditLog`** | `E01`, `E02`, `E04` | Dùng chung cookie phiên `HttpOnly`, bảng `sessions` thu hồi tức thì, bộ xác thực PIN 6 số chống thử sai và helper ghi `AuditLog`. |
| **Đồng bộ tức thì POS ↔ KDS cả local lẫn Vercel** | `E01`, `E02`, `E03` | In-process SSE Hub cho máy đơn kèm fallback incremental polling `2 giây` (`GET /api/v1/kds/queue?since=...`) tương thích Vercel Serverless. |
| **Bàn giao bàn mở khi đóng ca (`Shift`)** | `E02`, `E04` | `Shift` đóng cho phép giữ nguyên `Order` trạng thái `SUBMITTED` của bàn trả sau và chụp snapshot bàn giao sang ca kế tiếp. |
| **Hai bề mặt giao diện chia sẻ token thiết kế** | `E01`, `E02`, `E03` | POS/Admin/Báo cáo dùng bảng màu nâu cà phê & kem sáng; KDS dùng giao diện tối tương phản cao tách biệt. |

## Design paradigm and boundaries

Hệ thống áp dụng kiến trúc **Modular Monolith** bên trong một ứng dụng Next.js 16 App Router duy nhất. Mỗi năng lực nghiệp vụ nằm gọn trong một module tại `src/modules/<domain>/` và chỉ truy cập cơ sở dữ liệu thông qua lớp dịch vụ dùng chung tại `src/server/`.

**Ranh giới phụ thuộc và telemetry:**
- Giao diện (`src/app/` và `src/components/`) chỉ đọc qua Server Components hoặc gọi REST Route Handlers (`/api/v1/*`); tuyệt đối không nhập `prisma` trực tiếp trong Client Component.
- Mọi thay đổi trạng thái tiền, đơn hàng, ca và nhân sự đi qua lớp Service + `AuditWriter` + `EventPublisher`.
- Telemetry đo `OKR-1` (`submittedAt - draftStartedAt`), `OKR-2` (`kdsAckAt - orderSentAt`), `OKR-3` (`variance`) và `OKR-4` (`AuditLog`) được ghi đồng bộ trong các transaction tương ứng.

```mermaid
flowchart TD
  UI["App Router UI (POS, Tables, KDS, Admin, Reports)"] --> API["REST Route Handlers (/api/v1/*) + Zod"]
  API --> GUARD["Session & Role Guard (INV-4, INV-5)"]
  GUARD --> MOD["Domain Modules (catalog, tables, orders, kds, shifts, reports)"]
  MOD --> KERNEL["Server Kernel (Prisma PG Client, AuditWriter, EventPublisher)"]
  KERNEL --> DB["Supabase PostgreSQL (RLS Deny-All for anon/authenticated)"]
  KERNEL --> SSE["SSE Stream + 2s Incremental KDS Polling"]
  SSE --> UI
```

## Invariants and decisions

### AD-1 — Ứng dụng đơn khối Next.js App Router [ADOPTED]
- **Binds:** `all` (`E01`..`E04`).
- **Prevents:** Tách hai server Frontend/Backend riêng biệt gây phức tạp khi triển khai nhiều tiến trình và cấu hình CORS chéo miền.
- **Rule:** Toàn bộ UI (`POS`, `KDS`, `Admin`, `Reports`) và API (`/api/v1/*`) chạy chung trong một project Next.js App Router, deploy mặc định trên Vercel (vùng Singapore `sin1`).
- **Why:** Tối giản vận hành bằng 1 codebase, vừa chạy 1 lệnh ở máy local vừa đẩy thẳng lên Vercel khi cần nhiều thiết bị.

### AD-2 — Supabase PostgreSQL qua Prisma 7 & Khóa biên giới RLS [ADOPTED]
- **Binds:** `all` (`E01`..`E04`).
- **Prevents:** Yêu cầu cài Docker Desktop trên máy hoặc rò rỉ dữ liệu qua API PostgREST công khai mặc định của Supabase.
- **Rule:** Sử dụng Prisma `7.10.1` với `@prisma/adapter-pg@7.10.1` và `pg@^8.23.1`; tách `DATABASE_URL` (Supabase Pooler) cho runtime và `DIRECT_DATABASE_URL` cho migration; bật RLS deny-all trên mọi bảng đối với vai trò `anon` và `authenticated`.
- **Why:** Chạy database thật trên cloud ngay từ ngày đầu không cần Docker, đồng thời đảm bảo mọi truy vấn bắt buộc đi qua kiểm tra quyền phía server Next.js.

### AD-3 — Xác thực phiên HttpOnly + Hash scrypt & Cô lập 4 vai trò
- **Binds:** `E01`..`E04` (`INV-5`).
- **Prevents:** Lộ token phiên qua JavaScript phía client hoặc để tài khoản `BARISTA` truy cập tuyến thu tiền, quản trị và báo cáo tài chính.
- **Rule:** Mật khẩu và PIN 6 số băm bằng `crypto.scrypt` tích hợp sẵn của Node.js; phiên đăng nhập lưu dạng HMAC-SHA256 trong bảng `sessions` kèm cookie `HttpOnly` trượt 12 giờ; mọi API kiểm tra vai trò phía server và trả HTTP `403` khi trái quyền.
- **Why:** Không phụ thuộc cấu hình Supabase Auth UI bên ngoài, thu hồi phiên tức thì khi khóa nhân viên và thực thi cứng `INV-5` tại server.

### AD-4 — Duyệt PIN 6 số phân cấp & Khóa thử sai bền vững
- **Binds:** `E01`, `E02`, `E04` (`INV-4`, `OKR-4`).
- **Prevents:** Thu ngân tự ý giảm giá hoặc hủy đơn sau pha chế mà không có người duyệt, hoặc dò mã PIN bằng thử lặp.
- **Rule:** `CASHIER` bắt buộc chọn người duyệt và nhập PIN 6 số cho mọi thao tác giảm giá/hủy đơn đã gửi; `MANAGER` tự duyệt giảm giá `<= 20%` (trên `20%` cần PIN `OWNER`); thử sai PIN 5 lần liên tiếp khóa kiểm tra PIN trong 5 phút ở DB và ghi `AuditLog`.
- **Why:** Bảo toàn tốc độ `<= 30 giây` tại quầy (`OKR-1`) không cần đăng xuất chuyển tài khoản trong khi khóa chặt thất thoát (`OKR-4`).

### AD-5 — Tiền nguyên VND, Ảnh chụp giá & Khóa Idempotency
- **Binds:** `E01`, `E02`, `E04` (`INV-2`, `OKR-1`).
- **Prevents:** Sai số dấu phẩy động, biến động giá thực đơn làm sai hóa đơn cũ, hoặc mạng Wi-Fi chập chờn gây bấm đúp tạo 2 đơn.
- **Rule:** Mọi cột tiền lưu kiểu số nguyên (`Int`) theo đơn vị đồng VND; khi tạo `OrderItem` sao chép nguyên giá gốc, phụ phí size và danh sách topping vào bản ghi đơn; mọi lệnh tạo đơn và thu tiền yêu cầu `idempotencyKey` duy nhất trên DB.
- **Why:** Đảm bảo chính xác tuyệt đối số tiền mặt và độ tin cậy khi thao tác giờ cao điểm.

### AD-6 — Đồng bộ KDS/POS qua SSE nội bộ & Fallback Polling 2 giây
- **Binds:** `E01`, `E02`, `E03` (`OKR-2`).
- **Prevents:** Cài đặt Redis/broker ngoài cho quy mô 1 quán, hoặc mất đồng bộ khi chạy Vercel Serverless nhiều instance.
- **Rule:** Dùng in-process SSE Hub (`GET /api/v1/events/stream`) khi chạy cùng tiến trình Node.js kết hợp incremental polling nhẹ mỗi `2 giây` (`GET /api/v1/kds/queue?since=...`) để hoạt động ổn định trên cả Vercel Serverless.
- **Why:** Đáp ứng ngưỡng `Good <= 2 giây` của `OKR-2` trên cả máy local và môi trường deploy cloud Vercel.

### AD-7 — Chốt ca mù & Bàn giao bàn mở sang ca kế tiếp
- **Binds:** `E02`, `E04` (`INV-1`, `OKR-3`).
- **Prevents:** Nhân viên nhìn trước tiền sổ sách để khai khớp giả tạo, hoặc mất dấu các bàn trả sau khi đổi ca.
- **Rule:** Chỉ cho phép tối đa 1 `Shift` ở trạng thái `OPEN` tại một thời điểm (`INV-1`); khi chốt ca mù phải ghi nhận `countedCash` trước khi tính `expectedCash` và `variance`; cho phép đóng ca khi vẫn còn bàn trả sau `SUBMITTED` và lưu danh sách bàn mở bàn giao sang ca sau.
- **Why:** Khớp đúng yêu cầu vận hành thực tế đã chốt của Chủ dự án.

### AD-8 — Bảo toàn sổ sách bất biến & Sao lưu PostgreSQL hằng ngày
- **Binds:** `E02`, `E04` (`INV-6`).
- **Prevents:** Xóa dấu vết đơn đã thu tiền, ca đã đóng hoặc nhật ký `AuditLog`, và tránh mất dữ liệu sự cố.
- **Rule:** Chặn mọi thao tác `DELETE` trên `Order` đã `PAID`, `Shift` đã `CLOSED` và `AuditLog` (`INV-6`) ở cả lớp service lẫn PostgreSQL database trigger; sao lưu định kỳ bằng lịch backup Supabase hoặc lệnh xuất dữ liệu JSON/SQL hằng ngày.
- **Why:** Giữ lịch sử tài chính minh bạch và bảo vệ sổ sách ngay cả khi có lỗi thao tác ở DB.

## Consistency conventions

| Nhóm quy ước | Quy ước bắt buộc xuyên suốt các Epic |
| --- | --- |
| **Đặt tên thực thể & bảng** | Model Prisma dùng `PascalCase` số ít (`MenuItem`); tên bảng PostgreSQL map sang `snake_case` số nhiều (`menu_items`). |
| **Đặt tên file & route** | Thư mục và file TypeScript dùng `kebab-case` (`pin-approval.ts`); API nằm dưới `/api/v1/<resource>`. |
| **Định danh & thời gian** | Khóa chính dùng `cuid()` chuỗi không đoán trước; mọi ngày giờ xử lý và hiển thị theo múi giờ `Asia/Ho_Chi_Minh`. |
| **Tiền tệ & làm tròn** | Số nguyên VND (`Int`), hiển thị phân cách dấu chấm (`35.000 đ`); giảm giá phần trăm làm tròn nửa lên đến `1.000 đ`. |
| **Kiểm chứng dữ liệu & lỗi** | Mọi body/query API parse bằng `Zod`; phản hồi lỗi chuẩn `{ "error": { "code": "UPPER_SNAKE", "message": "Tiếng Việt" } }`. |
| **Logging bảo mật** | Logger tuyệt đối không in mật khẩu, mã PIN 6 số, cookie phiên, `DATABASE_URL` hoặc chuỗi `SESSION_SECRET`. |
| **Giao diện 2 bề mặt** | Biến CSS POS/Admin/Báo cáo dùng tông ấm nâu cà phê & kem (`--color-brand-*`); KDS dùng tiền tố `--color-kds-*` nền tối. |

## Stack

Các phiên bản dưới đây đã được kiểm chứng trực tiếp trên npm và môi trường máy cục bộ (`Node.js v24.18.0`, `npm 11.16.0`):

| Thành phần | Phiên bản chốt | Vai trò & ghi chú |
| --- | --- | --- |
| **Runtime** | `Node.js v24.18.0` | Chạy Next.js server và cung cấp `node:crypto` (`scrypt`, `timingSafeEqual`) |
| **Fullstack Framework** | `next@^16.5.1`, `react@^19.3.1` | 1 ứng dụng duy nhất cho cả UI và REST/SSE Route Handlers, deploy trực tiếp Vercel |
| **Database & ORM** | `prisma@7.10.1`, `@prisma/client@7.10.1` | ORM cho Supabase PostgreSQL; cấu hình kết nối tại `prisma.config.ts` |
| **Postgres Driver Adapter** | `@prisma/adapter-pg@7.10.1`, `pg@^8.23.1` | Driver kết nối Supabase Pooler và Direct URL kèm `@types/pg@^8.23.1` |
| **Styling UI** | `tailwindcss@^4.3.5` | Dựng giao diện responsive mobile/tablet/desktop |
| **Validation & Auth** | `zod@^4.6.7` | Validate đầu vào thống nhất giữa client form và API route |
| **Testing** | `vitest@^5.1.2`, `@playwright/test` | Unit/Integration test dịch vụ PostgreSQL và E2E trình duyệt (Chrome cục bộ) |

## Structural seed and operations

**Mô hình vận hành (Local & Vercel + Supabase):**
- Khi phát triển/chạy tại quầy không cần Docker: chạy 1 lệnh `npm run dev` trên máy quầy (`http://localhost:3000`), kết nối thẳng tới **Supabase PostgreSQL** qua `DATABASE_URL`.
- Khi deploy chính thức: đẩy code lên Vercel (cấu hình vùng Singapore `sin1` gần cụm Supabase `ap-southeast-1`); máy tính quầy thu ngân và máy tính bảng KDS đều truy cập trực tiếp cùng URL web HTTPS.
- Máy in nhiệt 80mm in qua trình duyệt bằng `@media print` (`--kiosk-printing`).

**Khung thư mục tối thiểu:**

```text
.
├── prisma/
│   ├── migrations/
│   ├── schema.prisma
│   └── seed.ts
├── prisma.config.ts
├── src/
│   ├── app/
│   │   ├── (pos)/pos/page.tsx
│   │   ├── (pos)/tables/page.tsx
│   │   ├── (kds)/kds/page.tsx
│   │   ├── (admin)/admin/{menu,staff,reports,shift}/page.tsx
│   │   └── api/v1/...
│   ├── modules/          # auth, catalog, tables, orders, kds, shifts, reports
│   └── server/           # db.ts, session.ts, audit.ts, events.ts, env.ts
└── tests/
```

**Sơ đồ thực thể cốt lõi (tên thực thể và quan hệ):**

```mermaid
erDiagram
  User ||--o{ Session : "holds"
  User ||--o{ Shift : "opens / closes"
  User ||--o{ Order : "creates"
  User ||--o{ AuditLog : "acts"
  Shift ||--o{ Order : "records"
  Shift ||--o{ ShiftHandoverSnapshot : "hands over"
  Category ||--o{ MenuItem : "groups"
  MenuItem ||--o{ SizeOption : "prices"
  Table ||--o{ Order : "hosts"
  Order ||--|{ OrderItem : "contains"
  MenuItem ||--o{ OrderItem : "references"
  OrderItem }o--o{ Modifier : "applies"
  Order ||--o{ Payment : "settles"
```

## Contract index

| Hợp đồng kỹ thuật | Trạng thái | Epic sở hữu | Đường dẫn chuẩn |
| --- | --- | --- | --- |
| **Auth, Users, PIN, Catalog & Tables Contract** | Planned | `E01` | `tickets/epic-01-foundation-menu-tables/arch-epic-01/contract.md` |
| **POS Orders, Table Transfer/Split & Payment Contract** | Planned | `E02` | `tickets/epic-02-pos-payment/arch-epic-02/contract.md` |
| **KDS Queue & Real-Time SSE Events Contract** | Planned | `E03` | `tickets/epic-03-kds-sync/arch-epic-03/contract.md` |
| **Shift Blind Close & Control Reports Contract** | Planned | `E04` | `tickets/epic-04-shift-reports/arch-epic-04/contract.md` |

## Capability map

| Epic | Năng lực (`CAP-N`) | Vị trí module trong code | Quyết định & quy ước ràng buộc |
| --- | --- | --- | --- |
| **E01** | `CAP-1` — Nền tảng, Auth 4 vai trò, Thực đơn & 20 bàn | `src/server/*`, `src/modules/{auth,catalog,tables}` | `AD-1`, `AD-2`, `AD-3`, `AD-4`, `AD-5`, `INV-3`, `INV-5` |
| **E02** | `CAP-2` — Bán hàng POS, Tách/Gộp bàn & Bill 80mm | `src/modules/orders` | `AD-4`, `AD-5`, `AD-6`, `INV-1`, `INV-2`, `INV-4`, `INV-6` |
| **E03** | `CAP-3` — Quầy pha chế KDS & Đồng bộ thời gian thực | `src/modules/kds`, `src/server/events.ts` | `AD-6`, `INV-3`, `INV-5`, `OKR-2` |
| **E04** | `CAP-4`, `CAP-5` — Ca làm việc, Chốt ca mù & Báo cáo | `src/modules/{shifts,reports}` | `AD-7`, `AD-8`, `INV-1`, `INV-5`, `INV-6`, `OKR-3`, `OKR-4` |

## Explicitly deferred decisions

Các chi tiết kỹ thuật tầng dưới được chủ ý nhường lại cho tài liệu `arch-epic` và Story của từng Epic để tránh phình đặc tả sớm:
- **Danh sách cột PostgreSQL chi tiết, migration RLS deny-all và trigger `INV-6`:** Thiết kế cụ thể ở `arch-epic` khi khởi công `E01`.
- **Schema payload chi tiết của từng endpoint `/api/v1/*` (`E01`–`E04`):** Định nghĩa cụ thể bằng Zod và tài liệu hợp đồng ở `arch-epic` tương ứng.
- **Mẫu CSS chi tiết khổ in 80mm và bố cục VietQR tĩnh (`E02`):** Quyết định chi tiết khi thi công `E02`.
- **Ngưỡng màu cảnh báo SLA thẻ KDS (`OQ-3`, mặc định 5p/10p) và cơ chế telemetry ACK KDS (`E03`):** Chốt trước khi khởi công `E03`.

## Open questions

- **Chuỗi kết nối Supabase PostgreSQL (`DATABASE_URL` & `DIRECT_DATABASE_URL`):** Cần Chủ dự án cung cấp chuỗi kết nối Supabase (hoặc xác nhận đăng nhập Supabase CLI) trong file `.env` cục bộ khi **Amelia** bắt đầu chạy migration ở `E01`.
