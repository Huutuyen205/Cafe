# Tiến độ

| Giai đoạn | Trạng thái | Ghi chú |
|---|---|---|
| 0. Khảo sát | Xong | Xem `BAO-CAO.md` mục G0 |
| 1. Yêu cầu | Xong | `docs/yeu-cau/YEU-CAU-V1.md` |
| 2. Thiết kế | Xong | `docs/thiet-ke/` |
| 3. Xây dựng | Đang làm | T-010 đã commit cục bộ `6c6b6f8`, 25/25 kiểm thử. Antigravity xác nhận bản sửa BUG-001 đến BUG-008, đóng BUG-009 đến BUG-011. T-011 đã commit `15312df` sau review, 29/29 kiểm thử. T-012 đã commit d0aee6f. Claude đã duyệt quyền, bảo mật và giá sau sửa BUG-015. |
| 4. UAT | Chưa bắt đầu | |
| 5. Phát hành | Chưa bắt đầu | |

T-012 vòng 1 ngày 22/12/2026. Antigravity thử giao diện 390px và 1280px. Codex chạy `npm run check` qua 8 kiểm thử đơn vị, 21 tích hợp và build 19/19 trang. Sau sửa, Codex kiểm tra lại và đóng BUG-012 đến BUG-014. Lượt npm run check cuối qua 29/29 kiểm thử, build 19/19 trang. Tiếp theo T-013.

Claude đã review tại d0aee6f, đồng ý đóng BUG-001 đến BUG-008 và xác nhận phần quyền T-010 đến T-012. Mở lại phần giá T-011 và T-012 vì BUG-015. Đã ghi BUG-016 đến BUG-018 và đối chiếu giả định tại DECISIONS.md. Claude đã kiểm tra lại và đồng ý đóng BUG-015. npm run check qua 31/31 kiểm thử và build 19/19 trang.

BUG-015 đã commit cục bộ tại 4e9d582. T-013 đã có API-14 đến API-16. npm run check qua 36/36 kiểm thử và build 22/22 trang. Claude đã duyệt T-013. T-014 sẽ kiểm tra giao diện, T-020 thử lại việc nhận khách qua API tạo đơn.

T-013 đã commit cục bộ tại 198946b. T-014 đang làm sơ đồ /tables và quản trị /admin/tables.

T-014 đã thử trên trình duyệt ở 390px và 1280px với bốn vai. Codex đã review giao diện, npm run check qua 36/36 kiểm thử và build 24/24 trang. Claude đã duyệt quyền và bảo mật T-014. Bàn có khách và lỗi 409 trên trình duyệt cần kiểm tra lại ở T-020. Đã xử lý BUG-016 trước T-020.

T-014 đã commit tại b4df1ae. Claude đã đồng ý đóng BUG-016 sau khi rà mã, npm run check qua 43/43 kiểm thử và build 24/24 trang. BUG-019 đến BUG-021 cần sửa trước khi đưa đơn thật lên sơ đồ thử nghiệm.

## Bàn giao trưởng nhóm cho Claude theo lệnh Hoàng ngày 22/12/2026

Claude tiếp quản điều phối từ Codex, giữ nhiệm vụ BA, kiến trúc, bảo mật và review logic tiền, quyền. Codex phụ trách backend, database, API và kiểm thử tự động. Antigravity phụ trách giao diện, trình duyệt và tài liệu. Tiếp tục theo TASKS.md, mỗi lúc chỉ một AI sửa mã.

HEAD 588c326 đã đóng BUG-016. Bản sửa BUG-019 đến BUG-021 của Antigravity chưa commit. Codex đã review mã, đối chiếu phiếu T-014 và đồng ý đóng ba lỗi. npm run check trả mã 0, lint và typecheck thành công, 8/8 đơn vị, 35/35 tích hợp và build 24/24 trang. Vitest cảnh báo đóng tiến trình idempotency.test.ts chậm. Kiểm riêng bằng node --import tsx và assert qua 5/5 ca timeout, hủy và xác minh lại quyền. Claude cập nhật trạng thái, xử lý dòng trắng cuối phiếu T-014, commit phần bàn giao rồi tiếp tục T-020. BUG-017 và BUG-018 vẫn mở.

Claude đã nhận quyền trưởng nhóm, đọc lại toàn bộ thay đổi và đóng BUG-019 đến BUG-021 theo kết quả review của Codex. Sửa một chú thích về nguồn SSE ở /tables cho khớp API-43, T-030. Chạy lại đủ các phần của npm run check, riêng phần độc lập chạy song song: lint, typecheck, 8/8 đơn vị, 35/35 tích hợp và build 24/24 trang đều đạt. Bắt đầu T-020, Codex làm, Claude review, Antigravity kiểm tra.

T-020 xong. Codex làm, Claude review và thử thêm các ca tranh chấp, Antigravity kiểm độc lập trên ứng dụng chạy thật: 21/21 ca HTTP và 4/4 mục giao diện đạt, gồm phần còn nợ của T-014. Tổng 5 đơn đã thu bằng tổng khoản thu 540.000 đ. Lượt kiểm tra đủ cuối: 10/10 đơn vị, 55/55 tích hợp, build thành công. Đã đóng BUG-022 và BUG-023. Chuyển sang T-021, Antigravity làm, Codex review và kiểm tra.

T-021 xong. Antigravity làm màn hình POS, thu tiền, VietQR và hóa đơn. Codex và Claude review, tìm và xử lý BUG-024 đến BUG-035. Codex sửa BUG-027 ở vòng 2 và BUG-035, Claude đọc lại mã, Antigravity kiểm trình duyệt 6/6 mục đạt. Lượt kiểm tra đủ cuối, sau lần sửa mã cuối: lint, typecheck, 49/49 đơn vị, 55/55 tích hợp, build 29/29 trang. Chưa thử máy in 80mm thật. Ở 390px mới kiểm lại hai lỗi cuối, không lặp lại mọi luồng. Chuyển sang T-022, Codex làm, Claude review, Antigravity kiểm tra. Đề bài theo DEC-033 và DEC-034.

T-022 xong. Codex làm API giảm giá, hủy, chuyển, tách, gộp. Claude đọc toàn bộ mã, không thấy lỗi, chốt DEC-035 và DEC-036. Antigravity kiểm HTTP với 4 vai và trình duyệt, 7/7 mục đạt, 10/10 lượt gộp chéo và 10/10 lượt tách đồng thời không lỗi 500. Kiểm tra đủ: lint, typecheck, build, 49/49 đơn vị, 70/70 tích hợp. Lỗi chữ BUG-036 giao cùng T-023. Khóa PIN sau 5 lần sai mới có test tự động, chưa thử trên ứng dụng chạy thật. T-030 cần hiện món hủy của đơn đã gộp, T-040 cần thử đua chốt ca của TC-042. Chuyển sang T-023, Antigravity làm, Codex review và kiểm, Claude đọc phần tiền và quyền.

## Đổi phân công theo lệnh Hoàng ngày 22/12/2026

Claude tiếp tục là trưởng nhóm và làm chính backend, database, API, sửa lỗi, test tự động. Codex nghỉ, chỉ review độc lập khi Claude gọi. Antigravity giữ giao diện, thử trình duyệt, tài liệu và việc đang dở T-023. Chi tiết ở DEC-037, DEC-038 và TASKS.md. Mỗi lúc vẫn chỉ một AI sửa mã, người làm không tự duyệt. Hiện Antigravity đang sửa BUG-037 đến BUG-044, Claude sẽ kiểm lại rồi commit. Sau đó Claude làm T-030.

## T-023 xong ngày 23/12/2026

Antigravity sửa BUG-037 đến BUG-044, báo đã tái hiện trước và thử lại sau trên trình duyệt ở 1280px, bốn lỗi ở 390px. Claude đọc độc lập các hàm quy tắc, hook PIN, luồng gửi lệnh, hộp thu tiền và rà các điểm sửa còn lại, rồi tự chạy `node .local-db/check-nhanh.mjs`: mã thoát 0, 81/81 test đơn vị, 70/70 test tích hợp, build 29/29. Đóng tám lỗi.
Chưa thử: khóa PIN 5 phút trên trình duyệt thật (để ở UAT), máy in 80mm thật, BUG-040 trên trình duyệt chỉ thử lệnh tạo đơn, tám lệnh khác dùng chung một hàm gửi. Việc tiếp theo: Claude làm T-030.

## T-030 chờ kiểm tra độc lập ngày 23/12/2026

Claude đã làm API pha chế và SSE, `node .local-db/check-nhanh.mjs` mã 0, đơn vị 81/81, tích hợp 82/82. Phiếu: docs/ban-giao/T-030-ket-qua.md. Chưa commit. Codex review mã, Antigravity thử trên ứng dụng thật, cả hai không sửa mã. Đạt thì commit rồi giao T-031 cho Antigravity.

Antigravity kiểm T-030 đạt 6/6, không lượt nào trên 2 giây trong 400 lượt. Codex tìm BUG-045 đến 047, Claude đã sửa, kiểm tra đủ mã 0, tích hợp 85/85. Chờ Codex kiểm lại rồi commit.

## T-030 xong ngày 23/12/2026

Codex kiểm lại vòng 2, BUG-045 đến 047 đều đạt và đã đóng. Claude chạy `node .local-db/check-nhanh.mjs` mã 0, đơn vị 81/81, tích hợp 86/86. Chưa thử tải nặng riêng cho thu tiền và duyệt PIN khi hết kết nối database, để ở UAT.
T-031 giao Antigravity theo .local-db/T-031-spec.md. Antigravity là AI duy nhất sửa mã. Claude chỉ soạn thiết kế T-040.

## T-031 lưu cục bộ ngày 23/12/2026

Antigravity làm màn hình pha chế và nối sự kiện vào POS, sơ đồ bàn. Claude review, tìm BUG-048 đến 051, Antigravity sửa, Claude đọc lại và đóng 048, 050, 051. Claude vá thêm một khe hẹp của BUG-049 trong kds-board.tsx (luôn nghỉ 600 ms sau khi báo thành công, kể cả khi lần tải lại bị lần khác thay thế), nên Codex phải kiểm phần này trước khi đóng.
Claude chạy `node .local-db/check-nhanh.mjs` sau lần sửa cuối: mã 0, đơn vị 99/99, tích hợp 86/86, build 32/32. Chưa thử lại trình duyệt sau miếng vá nhỏ này. Chưa thử: chờ 10 phút thật, loa thật, trình đọc màn hình thật.
Claude là AI duy nhất sửa mã, đang làm T-040.

## T-031 xong, T-040 chờ kiểm tra độc lập ngày 23/12/2026

T-031 ở commit f9a0536, bản sửa BUG-049 ở a5fcd39. Codex tìm nhánh mất phản hồi còn sót, Claude sửa, Codex kiểm lại đạt và BUG-049 đã đóng. Phần này mới kiểm bằng đọc mã và test đơn vị, Antigravity thử lại trên trình duyệt cùng T-040.
T-040: Claude đã làm API chốt ca, giải trình, báo cáo, nhật ký và sửa BUG-017. `node .local-db/check-nhanh.mjs` mã 0, đơn vị 99/99, tích hợp 100/100. Phiếu: docs/ban-giao/T-040-ket-qua.md. Chưa commit. Codex review mã, Antigravity thử ứng dụng thật, cả hai không sửa mã. Đạt thì commit rồi giao T-041 cho Antigravity.

Antigravity kiểm T-040 và BUG-049 đạt 7/7 trên ứng dụng thật. Codex tìm BUG-052 đến 055 và phần còn thiếu của BUG-017. Claude đã sửa, kiểm tra đủ mã 0, đơn vị 99/99, tích hợp 103/103. Chờ Codex kiểm lại rồi commit và giao T-041.

## T-040 xong ngày 23/12/2026

Codex kiểm lại đạt BUG-017, 052 đến 055, chạy 33/33 và chạy riêng TC-044 đạt. Đã đóng cả năm. Chưa đo tốc độ báo cáo với dữ liệu nhiều tháng, để ở UAT.
T-041 giao Antigravity theo .local-db/T-041-spec.md. Antigravity là AI duy nhất sửa mã.

## T-041 đang sửa sau review ngày 23/12/2026

Antigravity làm xong màn hình ca và báo cáo. Claude đọc mã và tự chạy `node .local-db/check-nhanh.mjs`: mã 0, đơn vị 114/114, tích hợp 103/103, build 40/40. Phần báo cáo không thấy lỗi. Phần ca và sơ đồ bàn có BUG-056 đến 059, mới thấy qua đọc mã, giao Antigravity tái hiện và sửa vòng 1 theo .local-db/T-041-sua1.md. Chưa commit. Antigravity là AI duy nhất sửa mã.

## T-041 xong ngày 23/12/2026

Antigravity tái hiện cả BUG-056 đến 059 trên trình duyệt trước khi sửa, thử lại sau khi sửa ở 1280px và 390px. Claude đọc lại bản sửa và tự chạy `node .local-db/check-nhanh.mjs`: mã 0, đơn vị 119/119, tích hợp 103/103, build 40/40. Đã đóng cả bốn. BUG-060 mức Thấp ghi lại để gom sửa. Chưa thử 403 thuần từ API ca trên /tables.
Bắt đầu T-050, UAT vòng 1: Claude đóng Chủ quán và Quản lý, Codex đóng Thu ngân, Antigravity đóng Pha chế. Trong vòng thử không ai sửa mã.

## UAT vòng 1 ngày 23/12/2026

Đã chạy đủ ba vai, kết quả ở UAT.md và docs/uat/V1-*.md. Hai lỗi Cao: BUG-061 thu trùng, BUG-062 hủy món không có cảnh báo. Claude sửa BUG-018 và BUG-066 ở backend, chờ Codex kiểm. Antigravity sửa phần giao diện theo .local-db/T-050-sua1.md và là AI duy nhất sửa mã. Đạt hết mới chạy vòng 2.

## Sửa xong lỗi UAT vòng 1 ngày 23/12/2026

Antigravity tái hiện 8 lỗi giao diện rồi sửa, thử lại trên trình duyệt. Phiếu: docs/ban-giao/T-050-sua-vong-1.md. Claude đọc toàn bộ phần sửa, tự chạy `node .local-db/check-nhanh.mjs`: mã 0, đơn vị 128/128, tích hợp 105/105, build 40/40. Đã đóng BUG-060 đến 065, 067, 068.
BUG-018: test đo thời gian trượt 1 trong 3 lượt của Codex nên Claude đổi sang đếm số lần kiểm mật khẩu, bỏ bản sửa thì test đỏ. Chờ Codex kiểm test mới. BUG-066 chờ xem dòng nhật ký mới ở vòng 2.
Chưa thử: loa thật; bấm đúp từng hộp ở /admin/menu và /admin/tables, gỡ giảm, chuyển, tách, gộp, giữ mã VietQR trên trình duyệt; 401 và 403 ở từng nút quản trị. Đưa vào UAT vòng 2 và 3.
Tiếp theo: UAT vòng 2, Codex đóng Chủ quán và Quản lý, Antigravity đóng Thu ngân, Claude đóng Pha chế.

## UAT vòng 2 ngày 23/12/2026

Đủ ba vai, kết quả ở UAT.md và docs/uat/V2-*.md. Tiền khớp. Claude sửa BUG-069 đến 073, `node .local-db/check-nhanh.mjs` mã 0, đơn vị 130/130, tích hợp 105/105. Luật lint mới bắt được đúng mã cũ của BUG-069. Ba dòng mong đợi trong auth.test.ts đổi theo chữ nhật ký tiếng Việt. Chưa commit, chờ Antigravity thử lại trên trình duyệt rồi chạy vòng 3.

Antigravity thử lại BUG-069 đến 073 đạt cả năm, phiếu docs/ban-giao/T-050-kiem-vong-2.md. Theo góp ý khi kiểm, Claude cập nhật sơ đồ ngay cả khi gộp bàn và bỏ mã nội bộ còn sót trong câu chữ. Hai chỗ này chưa thử trên trình duyệt, đưa vào vòng 3. `node .local-db/check-nhanh.mjs` chạy lại mã 0, đơn vị 130/130, tích hợp 105/105. Bắt đầu UAT vòng 3: Antigravity đóng Chủ quán và Quản lý, Claude đóng Thu ngân, Codex đóng Pha chế.

## UAT vòng 3 ngày 23/12/2026

Đủ ba vai, kết quả ở UAT.md và docs/uat/V3-*.md. Tiền khớp, không có lỗi Nghiêm trọng hay Cao. Claude sửa BUG-074 đến 078, `node .local-db/check-nhanh.mjs` mã 0, đơn vị 130/130, tích hợp 105/105, build 40/40. Đo tải bằng `npx vitest run --config .local-db/do-tai/config.ts`, số liệu ở UAT.md. Chưa commit, chờ Antigravity thử lại theo .local-db/T-050-kiem-v3.md.

Antigravity thử lại hai lần, BUG-074 đến 078 đều đạt và đã đóng, phiếu docs/ban-giao/T-050-kiem-vong-3.md. Claude chạy lại `node .local-db/check-nhanh.mjs` sau bản sửa cuối: mã 0, đơn vị 130/130, tích hợp 105/105, build 40/40. T-050 xong. Còn chờ Hoàng tự chạy luồng chính để chốt G4. Tiếp theo là T-060.

## T-060 ngày 23/12/2026

Claude viết docs/phat-hanh/BAO-MAT.md, tìm ra và sửa BUG-079, thêm tiêu đề bảo vệ trình duyệt. `node .local-db/check-nhanh.mjs`: mã 0, đơn vị 130/130, tích hợp 106/106, build 40/40. Chưa commit, chờ Codex review theo .local-db/T-060-codex.md và Antigravity kiểm trình duyệt. Antigravity đồng thời viết T-062. Hai AI này không sửa mã.

Codex chạy lại 15/15 bài, đề nghị đóng BUG-079, chỉ ra báo cáo mô tả sai điều kiện dùng PIN, Claude đã sửa. Antigravity kiểm trình duyệt đạt. T-060 xong. Claude viết sao lưu, khôi phục, dọn dữ liệu và docs/phat-hanh/TRIEN-KHAI.md cho T-061, chờ Codex review theo .local-db/T-061-codex.md. Còn phải chạy lại đủ bộ kiểm tra và chạy thử bản build khi Antigravity tắt ứng dụng thử.

## T-061 ngày 23/12/2026

Codex review ba lần, tìm ra BUG-080 đến 084 trước khi commit, trong đó dọn dữ liệu gây ghi trùng tiền và sao lưu thiếu đơn. Claude sửa và thêm test, Codex duyệt, phiếu docs/ban-giao/T-061-review-codex.md. Sau lần duyệt, Claude chỉ thêm thời hạn kết nối 10 giây theo góp ý. `npx vitest run --config vitest.integration.ts backup` 4/4, lint và kiểm kiểu đạt. Còn chạy đủ bộ kiểm tra và chạy thử bản build khi Antigravity tắt ứng dụng thử.

## T-062 ngày 23/12/2026

Antigravity viết docs/phat-hanh/HUONG-DAN-SU-DUNG.md kèm 15 ảnh. Claude đối chiếu với mã nguồn, sửa ba câu về khóa PIN và đăng nhập, ba tên nút sai (Thêm vào đơn, Xác nhận hủy cả đơn, Mở lại). Đã xem 4 trong 15 ảnh, không lộ mật khẩu hay PIN, 11 ảnh còn lại do Antigravity tự kiểm.

Claude chạy thử bản build bằng `node --import tsx .local-db/dien-tap.ts` với database mới: đạt từ tạo Chủ quán đến bán và thu tiền. Lần chạy trước báo 400 ở bước tạo món do script gửi thừa trường, không phải lỗi ứng dụng. Từ lần `node .local-db/check-nhanh.mjs` gần nhất (mã 0, đơn vị 130/130, tích hợp 110/110, build 40/40) chỉ có tài liệu thay đổi.

Hết việc trong TASKS.md. Dừng ở G5, chờ Hoàng chốt G4 rồi G5. Chưa push, chưa deploy.

## 23/12/2026 · Bàn giao điều phối

Hoàng chuyển vai trò trưởng nhóm cho Codex theo DEC-045. Tiếp nhận các thay đổi chưa commit của Claude và Antigravity cho BUG-085 và T-071, T-072. T-070 bị chặn vì cần Supabase. Chỉ chạy PostgreSQL trong workspace. G4 và G5 vẫn chờ Hoàng.

Hoàng chốt đội hai thành viên theo DEC-047. Codex điều phối và làm backend, Antigravity làm frontend và thử trình duyệt. Hai bên review chéo. Đã dừng lượt Claude chờ tự chạy lại.

## T-071 · Thực đơn công khai

Codex và Antigravity đã kiểm tra chéo API-60, đóng BUG-086 và BUG-087. Giới hạn truy vấn chỉ áp dụng cho thực đơn khách. Đạt 138/138 bài đơn vị, 117/117 bài tích hợp nhưng lệnh thoát 1 khi tắt PostgreSQL quá 60 giây. Nhật ký xác nhận cụm đã dừng. Chạy nhóm liên quan 17/17 mã 0, có cảnh báo Vitest đóng tiến trình chậm. Lint và build 41/41 mã 0. Xem docs/ban-giao/T-071-review-codex.md.

## T-070 · Phần cục bộ BUG-085

Antigravity đã duyệt phần giới hạn giao dịch chống ghi trùng và hai bài kiểm thử sau sửa. Cả hai đạt. T-070 bị chặn và BUG-085 còn mở đến khi có kiểm chứng trên Supabase. Xem docs/ban-giao/T-070-kiem-cuc-bo.md.

## T-072 · Trang /menu

Antigravity đã thử màn hình khách ở bốn kích thước. Codex review độc lập và đồng ý commit. Giá hiển thị theo cỡ, tìm không dấu và nhãn Tạm hết cập nhật sau 28,2 giây trong lần đo. Đạt 138/138 bài đơn vị, lint và build 41/41. Xem giới hạn kiểm thử tích hợp tại T-071 và phiếu docs/ban-giao/T-072-ket-qua.md. Chờ Hoàng duyệt G3 cho thực đơn khách, G4 và G5 còn mở. Không push hay triển khai.

## 23/12/2026 · Claude trở lại

Theo DEC-048, Codex giữ vai trò trưởng nhóm. Orca xác nhận Claude nhận phần chuẩn bị kịch bản kiểm chứng BUG-085 thuộc T-070. Chưa truy cập Supabase. Giữ nguyên trạng thái cổng duyệt và kết quả T-071, T-072.

Claude đã gửi kịch bản kiểm tra BUG-085. Codex lưu tại docs/ban-giao/T-070-kiem-cuc-bo.md. Chưa chạy kịch bản mới, chưa thay đổi tiêu chí nghiệm thu.

## Bản Vercel do Hoàng triển khai

Hoàng báo đã tạo Supabase và triển khai https://cafe-black-two.vercel.app/login/. Codex kiểm tra bằng HTTP GET công khai với Node fetch, không chạy JavaScript trên trang. /login/ chuyển hướng 308 sang /login. /login trả 200, có biểu mẫu đăng nhập nhưng HTML không có liên kết /menu. /menu trả 404. Nhánh cục bộ đã có trang này từ commit 369be27. Chưa xác minh phiên bản trên Vercel hoặc kết nối Supabase. Không đăng nhập, không chạy giao dịch. T-070 và BUG-085 còn mở.

## T-070 · Kiểm tra Supabase sau khi Hoàng đồng ý

Đã dùng Node pg với TLS xác minh chứng chỉ, truy vấn chỉ đọc trên hai kết nối của dự án được chỉ định. Cả 4 migration đã hoàn tất, mã kiểm tra khớp tệp cục bộ. Đã có chủ quán, dữ liệu bán hàng và khoản thu nên không tạo lại hay nạp mẫu. Node fetch gọi API-60 trên Vercel trả 200. Cả 15 món công khai khớp mã định danh, giá gốc và trạng thái còn hàng. Chưa thử ghi đơn hoặc xác nhận BUG-085, cần môi trường thử tách biệt để chạy kịch bản.

## T-073 · Ảnh món

Đã thêm migration cục bộ, API-61 và thông tin ảnh ở API-10, API-60. Claude đồng ý commit. Đơn vị 138/138, tích hợp 120/120, kiểm thử HTTP với kho mô phỏng đạt. Còn thử trình duyệt T-074. Chưa áp dụng thay đổi lên Supabase và Vercel. Xem docs/ban-giao/T-073-ket-qua.md.

## T-074 · Ảnh trong quản trị, trang khách và POS

Đã kiểm tra chéo và thử tải PNG, thay JPEG, gỡ ảnh, từ chối SVG và ảnh trên 4 MiB trên máy thử. Màn hình 390px và 1280px không tràn ngang. Tổng 140/140 bài đơn vị, 120/120 bài tích hợp, lint và build 41/41. Xem phiếu T-074. Chờ G3 cho ảnh món. Trước khi đưa lên Vercel cần migration mới, bucket menu-images và hai biến cấu hình máy chủ. Không dùng ảnh mẫu làm ảnh thật cho quán.

## 23/12/2026 · Bàn giao cho Antigravity (Gemini) và bản vá tương thích trước migration (`fix(T-073)`)

Hoàng chuyển toàn bộ phần code chính sang cho Antigravity (Gemini); Claude và Codex đã dừng. Tiếp nhận 4 tệp chưa commit của Codex (đã được Claude review tĩnh, kết luận nên commit và không có lỗi chặn) nhằm bảo đảm thực đơn và tạo đơn POS vẫn hoạt động bình thường khi Supabase chưa chạy migration `20261223000000_product_images`.

Antigravity đã chạy kiểm tra đầy đủ (không sửa 4 tệp mã/test của Codex):
- `npm run lint`: mã thoát `0` (`0` cảnh báo, `0` lỗi trên `213` tệp).
- `npm run typecheck`: mã thoát `0`.
- `npm run test:unit`: mã thoát `0` (`13/13` tệp, `140/140` bài đạt).
- `npm run test:integration -- --maxWorkers=2`: mã thoát `0` (`24/24` tệp, `121/121` bài đạt, gồm `4/4` bài trong `product-image.test.ts`). Ghi nhận 1 lỗi ngẫu nhiên có sẵn ở `tests/integration/auth.test.ts` trong lượt chạy đầu (không liên quan T-073), lượt chạy lại toàn bộ đạt `121/121`.
- `npm run build`: mã thoát `0` (`41/41` trang).

Ghi nhận góp ý không chặn từ review của Claude trong phiếu `docs/ban-giao/T-073-ket-qua.md`. Còn chờ Hoàng: chạy migration `20261223000000_product_images`, tạo bucket `menu-images`, cấu hình `SUPABASE_URL` và `SUPABASE_SECRET_KEY` trên Vercel để bật tải ảnh; chuẩn bị Supabase thử tách biệt cho `T-070` / `BUG-085`.
