Task T-010 (Codex, Backend/Database/QA). Ban la AI DUY NHAT duoc sua code luc nay. Duoc phep doi schema database.

Doc truoc: docs/thiet-ke/HOP-DONG-API.md (MUC 6 thang cac muc khac, gom 6.4 chinh lai thiet ke du lieu), docs/thiet-ke/THIET-KE-DU-LIEU.md, docs/thiet-ke/KE-HOACH-TEST.md, BUGS.md, DECISIONS.md.

Lam:
1. PostgreSQL thu nghiem cuc bo: them devDependency embedded-postgres@17.12.0-beta.19 (ghim chinh xac). Du lieu trong .local-db/ (them vao .gitignore va loai khoi lint/tsc/vitest). Chi nghe 127.0.0.1. Khong doc .env; khong bao gio ket noi host khac 127.0.0.1/localhost trong script thu nghiem.
2. TOAN BO schema V1 bang migration MOI (khong sua migration cu): bang, unique mot phan, CHECK, trigger INV-6, RLS deny-all + REVOKE cho moi bang moi. Cap nhat prisma/schema.prisma.
3. Seed: sua BUG-003. Chi them khi thieu; khong co mat khau mac dinh trong code. Voi DB cuc bo: sinh mat khau va PIN ngau nhien, ghi .local-db/tai-khoan-thu.json. Seed san xuat chi tao OWNER tu bien moi truong BOOTSTRAP_*, thieu thi bao loi; sua .env.example bo mat khau mau that.
4. Lenh npm: "dev:local" (khoi dong DB cuc bo ben vung, migrate, seed, chay next dev voi bien moi truong tu cap, cong 3000 hoac tham so --port) va "db:local" neu can. Dung lai sach khi Ctrl+C. Bien VIETQR_*/STORE_* gia cho ban cuc bo.
5. Khung test tich hop voi PostgreSQL that: mot cum cho ca luot chay, tao template da migrate, moi file test mot database rieng clone tu template, cac file chay song song. Tach "test:unit" va "test:integration"; "npm test" chay ca hai. Khong bo test hay noi long assertion de chay nhanh.
6. Sua BUG-001..BUG-008. Tach kiem PIN thanh src/server/approval.ts dung lai duoc cho don hang; bo dem tang nguyen tu va van luu khi nghiep vu rollback. Tao san src/server/idempotency.ts theo muc 6.3.1 kem test.
7. Test cho TC-001..TC-007, TC-046 (phan trigger/RLS o muc SQL), TC-048, TC-050 va idempotency. Test dua song song phai dung nhieu ket noi that. Voi moi loi: chung minh test THAT BAI voi hanh vi cu neu lam duoc, roi dat voi ban sua.

Khong lam API/man hinh thuc don, ban, don hang, KDS, ca (task sau). Giu nguyen hanh vi API hien co ngoai cac loi neu tren.

Cam: git push/merge/commit, --force, git reset --hard, git clean, .env, database ngoai may, file ngoai workspace, dich vu tra phi. Khong sua/xoa test cu de test chay qua. Khong hoi nguoi dung; thieu thong tin thi chon cach don gian nhat va ghi vao phieu ban giao.

De nhanh: cac lenh kiem tra khong phu thuoc nhau (lint, typecheck, unit, integration) hay chay song song trong mot lenh shell, nhung van chay du tat ca. Neu goi phai bi chan quyen, gop cac lenh lien quan vao it lan goi.

Xong khi: lint, typecheck, test (unit + integration), build deu dat va "npm run dev:local" khoi dong that, GET /api/v1/health tra 200, dang nhap duoc bang 4 tai khoan thu (kiem bang HTTP), roi da tat tien trinh. Ghi phieu ban giao docs/ban-giao/T-010-ket-qua.md theo mau (file da sua, lenh da chay va ket qua that, chua lam/rui ro, thoi gian chay tung bo test). Bao cao worker_done ngan gon.
