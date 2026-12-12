# 07 — Kiến trúc hệ thống (Architecture)

- **Phiên bản:** v1.0
- **Trạng thái:** Đã chốt
- **Vai trò phụ trách:** `[TL]` `[OPS]`
- **Cập nhật lần cuối:** 2026-12-12

---

## 1. ADR-01: Quyết định chọn Stack công nghệ

| Tiêu chí | Lựa chọn đã chốt | Lý do kỹ thuật & vận hành |
|---|---|---|
| **Ngôn ngữ & Runtime** | **TypeScript (strict)** trên **Node.js LTS (v22/v24)** | An toàn kiểu dữ liệu xuyên suốt từ schema DB, Zod validator, Route Handlers đến React components; tương thích hoàn toàn với Vercel và Supabase SDK. |
| **Framework** | **Next.js 16 (App Router)** | Yêu cầu website bán cà phê có danh mục, bộ lọc, giỏ hàng, thanh toán, tài khoản khách và trang quản trị (`/admin`). App Router hỗ trợ React Server Components (RSC) mặc định giúp tối ưu SEO/LCP trên mobile, Route Handlers cho API bảo mật, và quy ước `src/proxy.ts` mới thay `middleware.ts` để làm mới phiên Supabase trên Node.js runtime. |
| **UI & Styling** | **Tailwind CSS v4** + **shadcn/ui** + **Lucide React** | Thiết kế nhanh giao diện tối giản, ấm áp với CSS tokens chuẩn, dễ kiểm soát độ tương phản WCAG AA và kích thước bundle nhỏ gọn. |
| **Database, Auth & Storage** | **Supabase** (PostgreSQL 17, `@supabase/supabase-js`, `@supabase/ssr`) | Cung cấp Postgres kèm Row Level Security (RLS), hàm RPC giao dịch nguyên tử (`place_order`, `cancel_order`), Auth Email+Mật khẩu qua HTTP-only cookies và Storage lưu ảnh sản phẩm miễn phí gói khởi đầu. |
| **Kiểm tra dữ liệu (Validation)** | **Zod** | Chia sẻ schema validate giữa form trình duyệt và Route Handlers máy chủ, đảm bảo thông báo lỗi tiếng Việt đồng nhất. |
| **Kiểm thử** | **Vitest** (Unit) + **Playwright** (E2E) + **`@axe-core/playwright`** (A11y) + **Lighthouse** | Bao phủ đầy đủ kiểm thử hàm nghiệp vụ, luồng E2E 390px/1440px, kiểm tra RLS và chuẩn tiếp cận/hiệu năng trước khi deploy. |
| **Hosting & Khu vực** | **Vercel** (`regions: ["sin1"]` — Singapore) | Cấu hình build mặc định cho Next.js, kết nối độ trễ thấp tới Supabase khu vực `ap-southeast-1` (Singapore). |

---

## 2. Sơ đồ kiến trúc hệ thống

```mermaid
flowchart TD
    User["Khách hàng & Quản trị viên\n(Mobile 360-390px / Desktop 1280-1440px)"]
    CartLS["localStorage\n(moc_cart_v1)"]

    subgraph Vercel["Vercel (sin1 - Singapore)"]
        Proxy["src/proxy.ts\n(Refresh Supabase Session Cookie & Route Guard)"]
        RSC["Next.js 16 App Router (RSC)\nTrang công khai, Tài khoản, Admin"]
        API["Route Handlers (/api/*)\nZod Validation + Auth getUser()"]
    end

    subgraph Supabase["Supabase (ap-southeast-1 - Singapore)"]
        Auth["Supabase Auth\n(Email + Password, JWT)"]
        DB["PostgreSQL 17\n(Tables + RLS + RPC Transactions)"]
        Storage["Supabase Storage\n(Bucket: product-images)"]
    end

    User <--> CartLS
    User -->|"HTTPS"| Proxy
    Proxy --> RSC
    Proxy --> API
    RSC -->|"SSR Read (@supabase/ssr)"| Auth
    RSC -->|"SSR Read (RLS)"| DB
    API -->|"auth.getUser()"| Auth
    API -->|"Query / RPC (RLS)"| DB
    API -->|"Upload ảnh (Admin)"| Storage
    User -->|"Tải ảnh công khai (next/image)"| Storage
```

### Luồng xác thực & bảo mật phiên (`@supabase/ssr`)
1. `src/proxy.ts` chạy ở biên mạng (Node.js runtime), làm mới access token hết hạn qua cookie và bảo vệ sơ bộ các tuyến `/tai-khoan/*`, `/thanh-toan`, `/admin/*`.
2. Trên Server Components (hiển thị UI), dùng `supabase.auth.getClaims()` hoặc `supabase.auth.getUser()` để xác minh chữ ký JWT; **tuyệt đối không tin `getSession()`** để phân quyền.
3. Trên mọi Route Handler (`API-xx`) có thay đổi dữ liệu hoặc đọc dữ liệu riêng tư/admin, bắt buộc gọi `supabase.auth.getUser()` để xác minh trực tiếp với Supabase Auth Server, sau đó mới truy vấn/gọi RPC hoặc kiểm tra `profiles.role === 'admin'`.
4. `SUPABASE_SECRET_KEY` **không bao giờ** được import trong mã frontend hay Route Handler phục vụ khách; chỉ dùng trong script CLI quản trị (`scripts/make-admin.ts`) và bộ test E2E để tạo/xóa tài khoản test.

---

## 3. Cấu trúc thư mục dự án

```text
.
├── docs/                               # Bộ tài liệu đặc tả & kiểm thử
├── public/
│   ├── images/                         # Ảnh tĩnh mặc định / hero / giới thiệu (giấy phép mở)
│   └── og-image.jpg                    # Ảnh Open Graph mặc định (1200x630)
├── scripts/
│   └── make-admin.ts                   # CLI cấp quyền admin cho tài khoản theo email
├── supabase/
│   ├── config.toml                     # Cấu hình Supabase CLI
│   ├── seed.sql                        # Dữ liệu mẫu danh mục & sản phẩm (theo 05-DATABASE.md)
│   └── migrations/
│       └── 20261212000001_init.sql     # Migration đầu tiên lấy nguyên văn từ 05-DATABASE.md
├── src/
│   ├── proxy.ts                        # Next.js 16 request proxy (refresh session + route guard)
│   ├── app/
│   │   ├── layout.tsx                  # Root layout, Google Fonts (Fraunces + Be Vietnam Pro), Toaster
│   │   ├── globals.css                 # Tailwind v4 @theme tokens & base styles
│   │   ├── not-found.tsx               # Trang 404 tiếng Việt
│   │   ├── sitemap.ts                  # Sitemap động cho trang công khai & sản phẩm
│   │   ├── robots.ts                   # Robots.txt chặn /admin, /tai-khoan, /thanh-toan
│   │   ├── (shop)/                     # Nhóm layout cửa hàng (Header + Mobile nav + Footer)
│   │   │   ├── page.tsx                # SCR-01: Trang chủ (/)
│   │   │   ├── gioi-thieu/page.tsx     # SCR-02: Giới thiệu xưởng rang
│   │   │   ├── san-pham/
│   │   │   │   ├── page.tsx            # SCR-03: Danh sách & bộ lọc sản phẩm
│   │   │   │   └── [slug]/page.tsx     # SCR-04: Chi tiết sản phẩm
│   │   │   ├── gio-hang/page.tsx       # SCR-05: Giỏ hàng
│   │   │   ├── thanh-toan/page.tsx     # SCR-07: Đặt hàng COD / Chuyển khoản
│   │   │   └── dat-hang-thanh-cong/[id]/page.tsx # SCR-08: Xác nhận đặt hàng
│   │   ├── (auth)/
│   │   │   ├── dang-nhap/page.tsx      # SCR-06: Đăng nhập
│   │   │   └── dang-ky/page.tsx        # SCR-06: Đăng ký
│   │   ├── tai-khoan/
│   │   │   ├── page.tsx                # SCR-09: Hồ sơ cá nhân
│   │   │   └── don-hang/
│   │   │       ├── page.tsx            # SCR-10: Lịch sử đơn hàng
│   │   │       └── [id]/page.tsx       # SCR-10: Chi tiết & hủy đơn hàng
│   │   ├── admin/
│   │   │   ├── layout.tsx              # Layout sidebar quản trị + kiểm tra quyền admin
│   │   │   ├── page.tsx                # SCR-11: Dashboard tổng quan
│   │   │   ├── san-pham/
│   │   │   │   ├── page.tsx            # SCR-12: Quản lý danh sách sản phẩm
│   │   │   │   ├── moi/page.tsx        # SCR-13: Thêm sản phẩm mới
│   │   │   │   └── [id]/page.tsx       # SCR-13: Chỉnh sửa sản phẩm
│   │   │   └── don-hang/
│   │   │       ├── page.tsx            # SCR-14: Quản lý đơn hàng
│   │   │       └── [id]/page.tsx       # SCR-14: Chi tiết & cập nhật trạng thái đơn
│   │   └── api/                        # 23 Route Handlers (API-01 .. API-23)
│   ├── components/
│   │   ├── ui/                         # Components từ shadcn/ui
│   │   ├── layout/                     # Header, MobileMenu, Footer, AdminSidebar
│   │   ├── shop/                       # ProductCard, GrindSelector, QuantityStepper, CartProvider
│   │   └── shared/                     # PriceDisplay, OrderStatusBadge, EmptyState, ErrorState
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── client.ts               # createBrowserClient
│   │   │   ├── server.ts               # createServerClient (cookie-based)
│   │   │   └── admin.ts                # createAdminClient (chỉ dùng cho script/test ngoài bundle client)
│   │   ├── validators/                 # Zod schemas cho 6 form & API inputs
│   │   ├── format.ts                   # Format VND, ngày giờ Asia/Ho_Chi_Minh, nhãn enum
│   │   ├── cart.ts                     # Logic giỏ hàng localStorage & tính phí ship
│   │   └── api-response.ts             # Helper chuẩn hóa response & error JSON
│   └── types/
│       └── database.ts                 # TypeScript types sinh từ schema Supabase
├── tests/
│   ├── unit/                           # Vitest unit tests (format, cart, validators, state machine)
│   └── e2e/                            # Playwright E2E, RLS security & @axe-core/playwright tests
├── .env.example                        # Danh sách tên biến môi trường (không có giá trị)
├── .gitignore                          # Chặn .env*, .next/, playwright-report/, node_modules/
├── next.config.ts                      # Cấu hình Next.js & images.remotePatterns cho Supabase Storage
├── vercel.json                         # Đặt vùng function sin1 (Singapore)
└── package.json
```

---

## 4. Biến môi trường

| Tên biến | Phân loại | Nơi sử dụng | Giá trị mẫu định dạng / Nguồn lấy |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Công khai | Browser + Server (Next.js, scripts) | `https://<project-ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Công khai | Browser + Server (`@supabase/ssr`) | `sb_publishable_...` (Supabase Dashboard → Project Settings → API Keys) |
| `NEXT_PUBLIC_SITE_URL` | Công khai | Server (`sitemap.ts`, `robots.ts`, metadata, Auth redirects) | Local: `http://localhost:3000`; Production: `https://<domain>.vercel.app` |
| `SUPABASE_SECRET_KEY` | **Bí mật** (chỉ server) | Chỉ dùng trong `scripts/make-admin.ts` và `tests/e2e/` (tuyệt đối không gắn tiền tố `NEXT_PUBLIC_`) | `sb_secret_...` (Supabase Dashboard → Project Settings → API Keys) |
| `SUPABASE_DB_PASSWORD` | **Bí mật** (chỉ local) | Chỉ dùng cho Supabase CLI khi tạo/link project ở máy local | Mật khẩu ngẫu nhiên mạnh lưu trong `.env.local` (không cần nhập lên Vercel) |

---

## 5. Chiến lược môi trường (Dev / Preview / Production)

| Môi trường | Nơi chạy | Database & Auth | Mục đích |
|---|---|---|---|
| **Development (`local`)** | `http://localhost:3000` (`npm run dev`) | Supabase Project cloud dev (`ap-southeast-1`) hoặc Supabase Local (Docker nếu CLI cloud không tạo được) | Phát triển tính năng, chạy Vitest, chạy Playwright trên bản build local (`npm run build && npm run start`). |
| **Preview (`Vercel Preview`)** | URL `https://*-<team>.vercel.app` | Dùng biến môi trường Preview trên Vercel (trỏ Supabase project tương ứng) | Xem trước mỗi Pull Request trước khi gộp nhánh. |
| **Production (`Vercel`)** | Domain chính thức trên Vercel (`sin1`) | Supabase Project chính thức (`ap-southeast-1`), đã cấu hình Site URL & Redirect URLs khớp domain thật | Phục vụ khách hàng mua lẻ và chủ quán vận hành thực tế. |

---

## 6. Quy ước code & Git

### 6.1. Quy ước code
- TypeScript `strict: true`, cấm dùng `any` (dùng `unknown` hoặc kiểu cụ thể từ `database.ts`).
- Tên file React component viết PascalCase (`ProductCard.tsx`), utility/route/lib viết kebab-case (`api-response.ts`).
- Mặc định mọi page là **Server Component**; chỉ thêm `'use client'` ở các component thực sự cần tương tác trình duyệt (bộ lọc, chọn mức xay, giỏ hàng, form, modal).
- Mọi giá trị tiền tệ tính bằng `number` (integer VND); hiển thị bằng hàm dùng chung `formatVnd()`.
- Mọi mutation API phải parse body qua `zod.safeParse()`, kiểm tra `supabase.auth.getUser()`, và kiểm tra quyền trước khi chạm dữ liệu.

### 6.2. Quy ước Git
- Nhánh chính: `main`.
- Commit message theo chuẩn Conventional Commits tiếng Anh: `<type>(<scope>): <description>` (ví dụ: `chore: project setup`, `feat(US-01): add home and about pages`).
- Tuyệt đối không commit `.env.local`, `.env`, khóa bí mật hoặc thư mục build (`.next/`, `playwright-report/`, `test-results/`).

---

## 7. Definition of Done (DoD)

Một tính năng / milestone chỉ được coi là hoàn thành khi đạt đủ **tất cả** điều kiện sau:
1. Code khớp 100% đặc tả trong `02-SPEC.md`, `04-UI-SPEC.md`, `05-DATABASE.md`, `06-API.md`.
2. Lệnh `npm run check` (`lint` + `typecheck` + `test` + `build`) chạy xanh không lỗi, không cảnh báo TypeScript.
3. Tất cả Test Cases (`TC-xx`) của milestone chạy bằng Playwright trên bản build production local (ở cả `1440px` và `390px`) đều đạt **Pass**.
4. Kiểm thử bảo mật phân quyền & RLS trực tiếp qua API đạt 100%; `@axe-core/playwright` đạt **0 lỗi** mức `serious` hoặc `critical`.
5. Không còn bug mức Critical hoặc Major trong `docs/TEST-REPORT.md`.
6. Đã cập nhật trạng thái trong `docs/08-TEST-CASES.md`, `docs/09-PLAN.md` và commit cục bộ sạch sẽ.
