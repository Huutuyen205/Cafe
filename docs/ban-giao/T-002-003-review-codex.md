Task T-002/T-003/T-005 (Codex: reviewer, Backend, QA). Lam viec trong workspace hien tai, tra loi tieng Viet co dau.

Doc: AGENTS.md; docs/doi-du-an/*.md; docs/yeu-cau/YEU-CAU-V1.md; docs/thiet-ke/HOP-DONG-API.md; DECISIONS.md; PRD va Architecture Spine trong _bmad-output/initiative-cafe-pos; prisma/; src/server/; src/modules/auth/; src/app/api/.

Phan A - Review doc lap yeu cau va hop dong API: tim cho thieu, mau thuan voi PRD, khong kiem tra duoc, lo hong tien/quyen/dong thoi. KHONG sua hai file do. Ghi ket qua vao docs/ban-giao/T-002-003-review-codex-ket-qua.md dang bang: muc do | vi tri | van de | de xuat. Dong thoi review code auth hien co (ro nhat: dem sai PIN khi gui song song, chua gioi han dang nhap sai).

Phan B - Viet docs/thiet-ke/THIET-KE-DU-LIEU.md: du bang, cot, kieu, chi muc, unique mot phan, CHECK, trigger INV-6, RLS deny-all, ke hoach migration MOI (khong sua migration cu), ke hoach seed (4 tai khoan thu, thuc don mau, 3 khu, 20 ban) theo muc 3 cua hop dong API.

Phan C - Viet docs/thiet-ke/KE-HOACH-TEST.md: chien luoc va test case TC-xxx theo mau trong MAU-TAI-LIEU.md, phu moi E0x-REQ, INV, cac tinh huong: sai quyen, hai nguoi cung ban, bam thu tien hai lan, het mon, chot ca luc dang thu tien. Test tich hop dung PostgreSQL that chay cuc bo bang goi embedded-postgres ban on dinh (dong 17.x hoac 18.x, ghim phien ban), du lieu trong .local-db/ cua workspace. Cac file test phai doc lap (moi worker mot database rieng) de chay song song cho nhanh; khong bo bot test de nhanh hon.

Chi duoc tao/sua 3 file neu tren. CHUA viet code, chua cai thu vien, khong commit, khong dong .env, khong ket noi database ben ngoai, khong push, khong --force. Khong hoi nguoi dung; thieu thong tin thi chon cach don gian nhat va ghi Assumption trong file.
Bao cao worker_done ngan gon: cac van de muc cao nhat cua Phan A va danh sach file da ghi.
