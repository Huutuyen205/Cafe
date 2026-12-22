# Phiếu bàn giao T-010 · Nền tảng dữ liệu và xác thực

**Task** T-010 · **Từ** Codex · **Đến** Claude review, Antigravity kiểm thử độc lập · 22/12/2026

## Đã làm

- Bổ sung 15 bảng mới, tổng cộng 19 bảng ứng dụng. Migration mới chứa khóa ngoại, chỉ mục duy nhất có điều kiện, CHECK, bảo vệ sổ thu và RLS deny-all. Giữ nguyên migration nền và trigger audit. Theo hợp đồng §6.4, dùng vai chủ cụm thử, không thêm policy runtime và không cộng tổng liên bảng bằng trigger.
- Tách seed sản xuất chỉ thêm OWNER theo cấu hình và seed cục bộ thêm khi thiếu. Mẫu gồm bốn nhân sự, 5 nhóm, 15 món, 24 size, 5 topping, 3 khu và 20 bàn. Tài khoản thử đặt tại `.local-db/tai-khoan-thu.json`. Không lưu bí mật vào kho mã.
- Khóa giao dịch theo từng tên đăng nhập, người nhập và người duyệt PIN. Giao dịch PIN có nhóm kết nối riêng để ghi lại cả lần sai khi đơn rollback. Tuần tự hóa quyết định thay đổi nhân sự. Đồng bộ hạn cookie, thu hồi phiên đúng lúc và sửa lọc quyền. Tách xử lý việc gửi lại yêu cầu.
- Test tích hợp dùng một cụm PostgreSQL 17.12 mỗi lượt, migrate DB mẫu, tạo bản sao riêng từng file. Tối đa 4 worker, kiểm tra đồng thời qua kết nối thật. Chỉ cụm test tạm dùng tùy chọn tắt fsync để giảm thời gian ghi đĩa. Cụm dev giữ đồng bộ đĩa mặc định.

## File đã sửa hoặc tạo

| Phạm vi | Đường dẫn |
|---|---|
| Cấu hình | `.env.example`, `.gitignore`, `.oxlintrc.json`, `package.json`, `package-lock.json`, `tsconfig.json`, `prisma.config.ts`, `vitest.config.ts`, `vitest.integration.ts` |
| CSDL | `prisma/schema.prisma`, `prisma/migrations/20261222000000_v1/migration.sql`, `prisma/seed.ts`, `prisma/seed-data.ts` |
| Máy cục bộ | `scripts/local-postgres.ts`, `scripts/dev-local.ts` |
| Backend | `src/server/{approval,db,errors,idempotency,session,staff}.ts` |
| Route | `src/app/api/v1/auth/{login,me,verify-pin}/route.ts`, `src/app/api/v1/users/route.ts`, `src/app/api/v1/users/[id]/route.ts`, `src/app/api/v1/users/[id]/pin/route.ts` |
| QA | `tests/integration/{cluster,database}.ts`, `tests/integration/{auth,idempotency,ledger,local,seed}.test.ts` |
| Bàn giao | `TASKS.md`, `BUGS.md`, `TIEN-DO.md`, `VIEC-CAN-HOANG.md`, `docs/ban-giao/T-010-ket-qua.md` |
| Sửa sau kiểm tra chéo | `prisma/migrations/20261222010000_kds_and_history/migration.sql` |

## Lệnh đã chạy và kết quả

Trước khi sửa nghiệp vụ, `npm run test:integration -- --reporter=verbose` chạy 20,40 giây với migration và khung test mới. Hai ca qua, tám ca thất bại tương ứng tám lỗi. Sau sửa, 10/10 ca ban đầu qua. Không sửa test cũ của dự án.

| Lỗi | Quan sát trước sửa | Kiểm tra sau sửa |
|---|---|---|
| BUG-001 | Năm lần sai PIN cùng 401 | Lần thứ năm 429, hai bộ đếm đủ 5, một sự kiện khóa, khóa còn tác dụng cả khi nhập đúng |
| BUG-002 | Không còn chủ hoạt động | Còn đúng một chủ, một yêu cầu thành công |
| BUG-003 | Seed ghi đè mật khẩu | Giữ hash cũ, trạng thái khóa và số tài khoản |
| BUG-004 | Năm lần sai mật khẩu cùng 401 | Lần thứ năm 429, hết hạn mới cho đăng nhập |
| BUG-005 | Không đặt lại cookie ngoài /me | Cookie và DB cùng trượt 12 giờ |
| BUG-006 | Quản lý thấy cả bốn vai | Chỉ thấy thu ngân và pha chế, kể cả khi lọc |
| BUG-007 | JSON hỏng và trùng tên trả 500 | JSON hỏng 400, hai yêu cầu tạo cùng tên nhận 201 và 409 |
| BUG-008 | Phiên cũ còn 200 sau đổi mật khẩu | Sau đổi mật khẩu hoặc vai trò, phiên cũ 401 |

| Lệnh | Kết quả lần cuối | Thời gian |
|---|---|---|
| `npm install --save-dev --save-exact embedded-postgres@17.12.0-beta.19 --no-audit --no-fund` | Thêm 3 gói kể cả phụ thuộc. PostgreSQL khởi động thực tế trên Windows x64 | 20 giây |
| `npm run lint` | Mã thoát 0, không cảnh báo | 0,915 giây |
| `npm run typecheck` | Mã thoát 0 | 15,260 giây |
| `npm run test:unit` | 8/8, 1 file | Vitest 0,915 giây, toàn lệnh 2,852 giây |
| `npm run test:integration` | 15/15, 5 file, TC-001..007, TC-046, TC-048, TC-050 và gửi lặp | Vitest 29,45 giây, toàn lệnh 37,611 giây |
| `npm test` | 23/23, mã thoát 0 | Unit 1,05 giây, tích hợp 42,63 giây, toàn lệnh 53,888 giây |
| `npm run build` | Mã thoát 0, tạo 14/14 trang | 34,638 giây |

Bốn lệnh lint, typecheck, unit và integration chạy song song. Sau đó chạy build cùng npm test. Thời gian Vitest và thời gian toàn lệnh khác nhau vì còn khởi tạo và dừng cụm thử. Lần đầu thử pg_ctl bị chờ do kế thừa luồng nhập xuất. Đã dừng đúng cụm thử bằng pg_ctl và sửa cấu hình luồng. Sau đó các lượt chạy tự dừng bình thường.

**Kiểm tra HTTP** chạy `npm run dev:local -- --port 3217` hai lần. Lần đầu áp hai migration, lần sau không còn migration chờ. Mỗi lần GET `/api/v1/health` trả 200. POST `/api/v1/auth/login` rồi GET `/api/v1/auth/me` trả 200 và đúng vai cho OWNER, MANAGER, CASHIER, BARISTA, có cookie HttpOnly. Bộ thử gửi lệnh stop qua stdin để phát SIGINT trong tiến trình, cùng hàm xử lý Ctrl+C. Mã thoát 130 theo tín hiệu, kiểm tra cổng HTTP đã đóng và không còn postmaster.pid. Không nhấn bàn phím thủ công. `git check-ignore .local-db/tai-khoan-thu.json` xác nhận tệp được bỏ qua.

## Kiểm tra chéo ngày 22/12/2026

Antigravity xác nhận các bản sửa BUG-001 đến BUG-008 qua 15 kiểm thử tích hợp và 8 kiểm thử đơn vị. Phần bảo mật, phân quyền vẫn chờ Claude review. Antigravity yêu cầu sửa BUG-009 đến BUG-011 trước khi commit.

- Trước sửa, `npm run test:integration -- ledger idempotency` có 3/5 ca lỗi. Hai yêu cầu khác ngày giờ bị coi là trùng, SQL cho phép bỏ bước pha chế và vai được cấp thử quyền đọc thấy lịch sử migration.
- Codex chuẩn hóa thời điểm theo UTC và thêm migration tiếp theo để giữ lịch sử đã áp dụng. Chỉ cho pha theo thứ tự và giữ các mốc thời gian đã ghi. Bảng lịch sử bật RLS và thu hồi quyền công khai, giữ quyền của chủ bảng để Prisma tiếp tục ghi lịch sử.
- Tách khóa theo người nhập và người duyệt, trả thời hạn khóa PIN muộn nhất, bỏ trường phiên thừa. Seed đối chiếu tên theo chỉ mục PostgreSQL. Bổ sung thử sửa và xóa trực tiếp bản ghi bàn giao ca và topping.
- Sau sửa, `npm run lint` và `npm run typecheck` trả mã 0. `npm test` qua 8/8 đơn vị, 17/17 tích hợp trên DB mới với 3 migration, mã 0. Vitest cảnh báo đóng tiến trình local.test.ts chậm.

- Chạy lại `npm run test:integration` qua 17/17 trong 28,17 giây, không còn cảnh báo. Không phát hiện postmaster.pid trong các cụm thử.

## Chưa làm và rủi ro

- Chưa chạy trên Supabase hay dữ liệu thật. Chưa xây các API và màn hình thuộc task sau. TC-046 mới ở lớp SQL. TC-006 chỉ kiểm các tuyến đã có. TC-002 giả lập mất kết nối tại lời gọi truy vấn. Kiểm thử route dùng kho cookie giả trong Vitest, kiểm tra HTTP dùng Next và PostgreSQL thật tại máy.
- Gói Node ghim `embedded-postgres@17.12.0-beta.19` theo DEC-010. Trên Windows dùng pg_ctl đi kèm để dừng có kiểm soát. Mỗi lượt giữ thư mục dữ liệu riêng trong `.local-db/`, có thể tốn dung lượng theo số lượt chạy. Chưa thử nền tảng khác.
- Assumption dùng cổng HTTP 3000 mặc định, đổi bằng `npm run dev:local -- --port 3217`. Ứng dụng chỉ nghe loopback. Dev dừng trước khi Next tự nạp tệp cấu hình môi trường nếu phát hiện tệp đó. Khóa phiên thử sinh lại mỗi lần khởi động. Tài khoản và DB vẫn được giữ. Cấu hình ngân hàng giả không dùng để thanh toán.
- Seed sản xuất và Prisma CLI nhận biến môi trường của tiến trình. Không chạy seed sản xuất trên máy bán hàng trong task này. Kiểm tra bootstrap bằng DB giả. Không ghi đè tài khoản có sẵn.

## Cần người nhận chú ý

Luôn kiểm quyền trước `withIdempotency`. Chỉ truyền JSON đã xác thực và đường dẫn có id thực. Đặt kiểm tra version và PIN trong callback sau khi nhận khóa. Lỗi phải ném ra để rollback. Chỉ trả DTO công khai. Gọi `verifyApproval` với mức quyền do máy chủ tính và gọi `recheck(tx)` trước khi ghi nghiệp vụ. Tránh khóa dòng người dùng gây chờ chéo trước khi gọi giao dịch PIN riêng. Claude và Antigravity kiểm tra độc lập trước khi đóng BUG-001..008.

Antigravity kiểm tra vòng 2 ngày 22/12/2026. npm run test:integration qua 17/17, npm run test:unit qua 8/8, npm run lint không lỗi. Đồng ý commit cục bộ và đóng BUG-009 đến BUG-011.
