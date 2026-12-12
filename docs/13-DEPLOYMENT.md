# Môi trường và triển khai
> Vị trí viết: DevOps · Cập nhật: 2026-12-12 · Phụ thuộc: 05, 06, 10, 11

## 1. Môi trường
| Môi trường | Mục đích | Địa chỉ | Cơ sở dữ liệu | Ai dùng |
|---|---|---|---|---|
| `local` | Lập trình và chạy kiểm thử tự động | `http://localhost:3000` | PostgreSQL 17 qua Docker Compose | Đội phát triển |
| `staging` | Chạy thử nghiệm trước khi phát hành cho quán | `https://staging.moc-cafe.example` | PostgreSQL 17 riêng biệt | Đội phát triển và Chủ quán |
| `production` | Vận hành bán hàng hằng ngày tại quán | `https://pos.moc-cafe.example` | PostgreSQL 17 bản chính thức | Chủ quán, Quản lý, Thu ngân, Pha chế |

## 2. Yêu cầu máy
- **Hệ điều hành:** Windows 11, macOS 14+ hoặc Ubuntu 24.04 LTS.
- **Runtime:** Node.js `22 LTS` (hoặc `24 LTS`) và `npm 10+`.
- **Cơ sở dữ liệu:** PostgreSQL `17` (chạy qua Docker Desktop / Docker Engine `26+` hoặc cài trực tiếp).
- **Máy quầy tại quán:** Máy tính bảng hoặc laptop chạy Chrome/Edge 2 bản mới nhất hoặc Safari iPadOS 17+; máy in nhiệt 80mm đã cài driver hệ điều hành.

## 3. Biến môi trường
Tệp `.env.example` chỉ chứa tên biến và định dạng mẫu, tuyệt đối không chứa giá trị thật (`CLV-12`, `SEC-07`):

| ID | Tên biến | Bắt buộc | Ví dụ (KHÔNG phải giá trị thật) | Ý nghĩa | Môi trường |
|---|---|---|---|---|---|
| ENV-01 | `DATABASE_URL` | Có | `postgres://cafe_user:change_me@localhost:5432/cafe_pos` (trong Docker Compose dùng `@db:5432`) | Chuỗi kết nối PostgreSQL chính | tất cả |
| ENV-02 | `DATABASE_URL_TEST` | Có (ở local/CI) | `postgres://cafe_user:change_me@localhost:5432/cafe_pos_test` | Chuỗi kết nối PostgreSQL riêng cho integration test | local |
| ENV-03 | `SESSION_SECRET` | Có | `replace-with-64-char-random-hex-string` | Khóa bí mật hỗ trợ ký/xác thực cấu hình phiên | tất cả |
| ENV-04 | `APP_URL` | Có | `http://localhost:3000` | Tên miền gốc để kiểm tra `Origin` chống CSRF (`SEC-04`) | tất cả |
| ENV-05 | `NODE_ENV` | Có | `development` | Chế độ chạy (`development`, `test`, `production`) | tất cả |
| ENV-06 | `VIETQR_BANK_BIN` | Có | `970415` | Mã BIN ngân hàng nhận chuyển khoản QR của quán (`Q-04`) | tất cả |
| ENV-07 | `VIETQR_ACCOUNT_NO` | Có | `1122334455` | Số tài khoản ngân hàng nhận tiền của quán (`Q-04`) | tất cả |
| ENV-08 | `VIETQR_ACCOUNT_NAME` | Có | `QUAN CAFE MOC` | Tên chủ tài khoản in cạnh mã VietQR (`Q-04`) | tất cả |
| ENV-09 | `BACKUP_DIR` | Có (production) | `/var/backups/cafe-pos` | Thư mục lưu tệp sao lưu `pg_dump` hằng ngày | staging, production |
| ENV-10 | `TZ` | Có | `Asia/Ho_Chi_Minh` | Múi giờ chuẩn cho cronjob và tiến trình server | tất cả |
| ENV-11 | `SHOP_NAME` | Có | `Xưởng Cafe Mộc` | Tên quán in trên đầu hóa đơn 80mm (`SCR-04`) | tất cả |
| ENV-12 | `SHOP_ADDRESS` | Có | `18/4 Nguyễn Văn Tráng, Q.1, TP.HCM` | Địa chỉ quán in trên đầu hóa đơn 80mm (`SCR-04`) | tất cả |
| ENV-13 | `TRUSTED_PROXY` | Có | `false` (local) / `true` (sau Caddy production) | Cho phép tin cậy `X-Forwarded-For` để lấy đúng IP khi giới hạn tần suất (`SEC-05`) | tất cả |

## 4. Cài đặt trên máy mới (từng bước, chạy được nguyên văn)
1. Tải mã nguồn và di chuyển vào thư mục gốc dự án:
   ```bash
   git clone <repo-url> cafe-pos && cd cafe-pos
   ```
2. Sao chép `.env.example` thành `.env` và điền các giá trị kết nối cục bộ:
   ```bash
   cp .env.example .env
   ```
3. Khởi động PostgreSQL 17 cục bộ bằng Docker, cài thư viện, chạy migration và nạp dữ liệu mẫu:
   ```bash
   docker compose up -d db
   npm ci
   npm run db:migrate
   npm run db:seed
   npm run dev
   ```
4. Mở `http://localhost:3000/dang-nhap`, đăng nhập bằng tài khoản demo (chỉ dùng cho môi trường dev/test):
   - Chủ quán: `chuquan` / `CafeDemo123!` (PIN duyệt: `123456`)
   - Quản lý: `quanly01` / `CafeDemo123!` (PIN duyệt: `654321`)
   - Thu ngân: `thungan01` / `CafeDemo123!`
   - Pha chế: `phache01` / `CafeDemo123!`
   - *(Lưu ý: Mọi lệnh trong `package.json`, gồm `npm run check`, chạy được trên cả Windows PowerShell và Linux.)*

## 5. Triển khai (sếp tự làm)
- **Phương án chi phí thấp đề xuất:** Thuê 1 VPS Ubuntu `24.04 LTS` (2 vCPU, 2 GB RAM, 40 GB SSD — khoảng `120.000–180.000 đ/tháng`), chạy toàn bộ qua `docker-compose.yml` gồm 3 container: `app` (Next.js 16), `db` (PostgreSQL 17 gắn volume bền vững), `caddy` (reverse proxy tự động cấp chứng chỉ HTTPS miễn phí Let's Encrypt).
- **Các bước triển khai lên VPS:**
  1. Trỏ tên miền phụ (ví dụ `pos.tenmiencuaquan.vn`) về IP của VPS qua bản ghi DNS `A`.
  2. Trên VPS, cài Docker Engine + Docker Compose plugin, tải mã nguồn và tạo tệp `.env` với mật khẩu DB mạnh (cùng `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` cho container `db`), `DATABASE_URL=postgres://cafe_user:<matkhau>@db:5432/cafe_pos`, `SESSION_SECRET` ngẫu nhiên 64 ký tự, `TRUSTED_PROXY=true` và `APP_URL=https://pos.tenmiencuaquan.vn`. Cấu hình Docker logging driver (`json-file` với `max-size: "10m"`, `max-file: "30"`) hoặc `logrotate` giữ log ít nhất 30 ngày (`NFR-08`).
  3. Khởi động cơ sở dữ liệu và ứng dụng:
     ```bash
     docker compose up -d db
     docker compose run --rm app npm run db:migrate
     docker compose up -d app caddy
     ```
  4. Tạo tài khoản Chủ quán thật (không nạp tài khoản demo lên production) rồi kiểm tra trang `/dang-nhap`:
     ```bash
     docker compose exec app npm run db:create-owner -- --username=chuquan --name="Chu Quan"
     ```
- *(Phương án thay thế PaaS không cần quản trị VPS: triển khai Next.js lên Render/Railway kết hợp PostgreSQL Neon/Supabase, chọn đúng **1 instance** chạy `app` để giữ kênh SSE hoạt động theo `ADR-02`, và thiết lập đủ biến môi trường trên bảng điều khiển.)*

## 6. Rollback
- **Rollback mã nguồn ứng dụng:** Checkout tag phiên bản ổn định trước đó (`git checkout v1.x.y`) và build lại container `docker compose up -d --build app` (mất ≤ 2 phút).
- **Rollback khi migration lỗi (`OD-02`):** Mọi file migration đặt tên đánh số tuần tự (`0001_init.sql`, `0002_ten_thay_doi.sql`) và chạy trong 1 transaction DB (`BEGIN` đến `COMMIT`) nên nếu lỗi cú pháp sẽ tự động rollback toàn bộ. Nếu cần hoàn tác dữ liệu sau khi migration đã áp dụng, khôi phục bản `pg_dump` mới nhất ngay trước thời điểm deploy rồi khởi động lại container ứng dụng phiên bản cũ.

## 7. Sao lưu và khôi phục
- **Lịch sao lưu (`NFR-07`, `OD-03`):** Cronjob trên máy chủ chạy `scripts/backup-db.sh` hằng ngày lúc `03:00` sáng theo giờ Việt Nam (`Asia/Ho_Chi_Minh`):
  ```bash
  0 3 * * * /opt/cafe-pos/scripts/backup-db.sh >> /var/log/cafe-backup.log 2>&1
  ```
- **Chính sách lưu giữ & bảo mật:** Nén dạng `cafe_pos_YYYYMMDD_HHMM.sql.gz`, giữ 30 ngày gần nhất tại `BACKUP_DIR` (`chmod 700`), đồng bộ bản sao ra lưu trữ ngoài VPS (ví dụ Cloudflare R2 hoặc Google Drive cá nhân qua `rclone` đã mã hóa) để tránh mất dữ liệu khi hỏng ổ đĩa VPS (`R-06`).
- **Quy trình khôi phục (`RTO ≤ 2 giờ`):**
  1. Dừng container ứng dụng để ngưng ghi dữ liệu mới: `docker compose stop app`.
  2. Làm sạch schema cũ trên DB đích trước khi nạp lại bản sao lưu (hoặc dùng `pg_dump --clean --if-exists` khi sao lưu) và bật dừng ngay khi gặp lỗi SQL (`-v ON_ERROR_STOP=1`):
     ```bash
     docker compose exec -T db psql -U cafe_user -d cafe_pos -v ON_ERROR_STOP=1 -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
     gunzip -c /var/backups/cafe-pos/cafe_pos_YYYYMMDD_HHMM.sql.gz | docker compose exec -T db psql -U cafe_user -d cafe_pos -v ON_ERROR_STOP=1
     ```
  3. Khởi động lại ứng dụng `docker compose start app` và chạy lại danh sách Smoke test tại mục 9.
- **Lịch thử khôi phục:** Thực hiện diễn tập khôi phục trên môi trường `staging` trước khi khai trương và định kỳ mỗi tháng 1 lần; ghi ngày thử khôi phục thành công vào nhật ký vận hành.

## 8. Giám sát
- **Health check (`API-01`, `OD-01`):** Endpoint `GET /api/v1/health` kiểm tra kết nối PostgreSQL (`SELECT 1`). Cấu hình kiểm tra tự động mỗi 60 giây bằng UptimeRobot (gói miễn phí) hoặc cron curl cảnh báo qua email/Telegram của Chủ quán nếu trả lỗi liên tiếp 2 lần.
- **Log có cấu trúc (`OD-07`, `NFR-08`):** Xem log trực tiếp bằng `docker compose logs -f --tail=200 app`. Log JSON có `requestId` được cấu hình lưu giữ tối thiểu 30 ngày khớp `NFR-08`.

## 9. Smoke test sau deploy
Chạy đầy đủ 8 bước kiểm tra nhanh trong `08-TEST-CASES.md` mục 3 (`TC-001`, `TC-002`, `TC-006`, `TC-010`, `TC-022`, `TC-021`, `TC-030`, `TC-031`) ngay sau mỗi lần triển khai hoặc khôi phục dữ liệu (`OD-08`).
