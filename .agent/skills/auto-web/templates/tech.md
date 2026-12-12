# Mẫu tài liệu kỹ thuật [TL] — framework theo ngôn ngữ + Supabase + Vercel

Dùng cho 3 file: `docs/DATABASE.md`, `docs/API.md`, và phần kiến trúc ở đầu `docs/PLAN.md`.

---

## ADR-01 — Chọn ngôn ngữ và framework (đầu PLAN.md)

| Mục | Nội dung |
|---|---|
| Bối cảnh | Loại web (ứng dụng có dữ liệu / web nội dung), yêu cầu người dùng đã nêu về ngôn ngữ, framework |
| Phương án đã xét | 2–3 framework trong bảng ở mục 3 của SKILL.md |
| Quyết định | Ngôn ngữ, framework, bộ UI, test runner |
| Kiểm chứng | Có trong danh sách Vercel hỗ trợ (link docs); có hướng dẫn Supabase (link docs) |
| Hệ quả | Tiền tố biến môi trường công khai, cách render, cách viết endpoint |

## Kiến trúc (đầu PLAN.md)

```mermaid
flowchart LR
  Browser --> App[Framework đã chọn trên Vercel<br/>render phía server + endpoint/action]
  App --> Auth[Supabase Auth]
  App --> DB[(Supabase Postgres + RLS)]
  App --> Storage[Supabase Storage]
```

Cấu trúc thư mục: dùng cấu trúc chuẩn của framework đã chọn, cộng các thư mục chung `supabase/`, `tests/`, `docs/`. Ví dụ với Next.js:
```
app/                 # route, layout, page, Server Actions
  (public)/          # trang công khai
  (auth)/            # đăng nhập, đăng ký
  admin/             # trang quản trị, chỉ admin
components/
  ui/                # shadcn/ui
  <feature>/         # component theo tính năng
lib/
  supabase/          # client cho server, browser, admin (secret key)
  validations/       # schema Zod
  utils.ts
supabase/
  migrations/        # SQL, đánh số theo thời gian
  seed.sql
tests/
  unit/              # Vitest
  e2e/               # Playwright
docs/
```

---

## DATABASE.md

### 1. ERD
```mermaid
erDiagram
  profiles ||--o{ orders : places
  orders ||--|{ order_items : contains
  products ||--o{ order_items : in
```

### 2. Bảng (mỗi bảng một mục)
**`profiles`** — mở rộng `auth.users`
| Cột | Kiểu | Null | Mặc định | Ràng buộc | Ghi chú |
|---|---|---|---|---|---|
| id | uuid | Không | | PK, FK → auth.users.id, on delete cascade | |
| role | text | Không | 'customer' | check in ('customer','admin') | |
| created_at | timestamptz | Không | now() | | |

### 3. Policy RLS (bắt buộc cho mọi bảng)
| Bảng | Thao tác | Ai được phép | Điều kiện (USING / WITH CHECK) |
|---|---|---|---|
| orders | select | Chủ đơn | `auth.uid() = user_id` |
| orders | select, update | Admin | `is_admin()` |
| orders | insert | Người đã đăng nhập | `auth.uid() = user_id` |
| products | select | Mọi người | `is_active = true` |
| products | insert, update, delete | Admin | `is_admin()` |

Hàm hỗ trợ: `is_admin()` dạng `security definer`, đọc role từ `profiles`.

### 4. Storage
| Bucket | Công khai | Ai được upload | Giới hạn |
|---|---|---|---|
| product-images | Có (đọc) | Admin | ảnh ≤ 2 MB, jpg/png/webp |

### 5. Seed
Dữ liệu mẫu đủ để mọi màn hình có nội dung khi demo.

---

## API.md

Quy ước: dùng cơ chế chuẩn của framework cho form trong app (Server Action của Next.js, form action của SvelteKit / Astro / React Router, server route của Nuxt…) và endpoint HTTP cho webhook hoặc gọi từ bên ngoài. Mọi input validate bằng Zod (Pydantic nếu dùng Python); mọi endpoint kiểm tra session và quyền trước khi chạm DB.

Định dạng kết quả thống nhất cho mọi action và endpoint:
```ts
type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string> }
```

### API-01 — <Tên>
- **Loại:** action `createOrder` / endpoint `POST /api/...`
- **Quyền:** Khách / Người đã đăng nhập / Admin
- **US / AC:** US-05 / AC-05.1, AC-05.2
- **Input (Zod):** `{ items: { productId: uuid, qty: int 1..99 }[], address: string 10..300 }`
- **Kết quả:** `{ orderId }`
- **Lỗi:** `UNAUTHORIZED` · `VALIDATION_ERROR` · `OUT_OF_STOCK`
- **Bảng bị tác động:** orders, order_items

---

## Definition of Done (áp dụng mọi milestone)
- [ ] Đáp ứng mọi AC của US trong milestone
- [ ] Đúng UI-SPEC, đủ 5 trạng thái, responsive 360 / 768 / 1280
- [ ] RLS và kiểm tra quyền ở server đã có test
- [ ] Lệnh `check` xanh (lint, typecheck, unit test, build)
- [ ] TC E2E của milestone Pass, axe không lỗi serious/critical
- [ ] Không có secret trong code; `.env.example` đã cập nhật
- [ ] PLAN.md và tài liệu liên quan đã cập nhật
