# Đội dự án Cafe POS

**Phân công hiện hành theo DEC-047 ngày 23/12/2026**

Chỉ Codex và Antigravity làm việc. Codex làm trưởng nhóm và nhận phần kỹ thuật của Claude. Antigravity kiểm tra độc lập phần Codex thực hiện và ngược lại. Các dòng nhắc Claude bên dưới lưu phân công trước đây, kể cả ba vòng UAT đã kết thúc. Không giao việc hay chờ Claude.

## 1. Vị trí và phân công

| # | Vị trí | AI phụ trách | AI review | Lý do phân công |
|---|---|---|---|---|
| 1 | Product Owner | **Hoàng** | | Chỉ người thật quyết được quán cần gì |
| 2 | Điều phối (PM) | Codex | Hoàng | Giữ toàn cảnh, chia việc, tổng hợp |
| 3 | Business Analyst | Claude | Codex | Cần suy luận, tìm mâu thuẫn trong yêu cầu |
| 4 | Architect / Tech Lead | Claude | Codex | Quyết định ảnh hưởng toàn hệ thống |
| 5 | UX/UI Designer | Antigravity | Claude | Có trình duyệt để xem trực tiếp kết quả |
| 6 | Frontend | Antigravity | Claude | Liền mạch với phần thiết kế |
| 7 | Backend / Database | Codex, Claude | Antigravity hoặc AI không làm phần đó | Một người sửa mã mỗi lúc |
| 8 | QA Lead / Tester | Claude | Antigravity | Claude viết test tự động. Antigravity thử trình duyệt và kiểm phần Claude làm |
| 9 | Security | Claude | Codex, Antigravity | Claude nay cũng viết backend nên phần này phải có review độc lập |
| 10 | DevOps | Claude | Codex khi cần | Làm việc nhiều với lệnh và cấu hình |
| 11 | Tài liệu hướng dẫn | Antigravity | Claude | Đã làm giao diện nên nắm rõ thao tác |
| 12 | Người dùng thử (UAT) | Cả ba, đổi vai | Hoàng | Mỗi AI phát hiện một kiểu lỗi khác nhau |

**Đổi người khi cần:** nếu một AI làm hỏng cùng một việc 2 lần, hoặc hết hạn mức, PM đề xuất chuyển việc cho AI khác. Người review mới không được trùng người làm.

## 2. Tài liệu từng vị trí phải làm

Nếu dự án đã có tài liệu tương ứng (trong `_bmad-output` hoặc nơi khác) thì **cập nhật tài liệu đó, không tạo bản trùng**. Giai đoạn 0 phải điền cột "Vị trí hiện tại".

| Vị trí | Tài liệu | Nội dung tối thiểu | Vị trí hiện tại |
|---|---|---|---|
| PM | `TASKS.md` | Task, người làm, người review, trạng thái | `TASKS.md` |
| PM | `DECISIONS.md` | Quyết định đã chốt, lý do, ngày | `DECISIONS.md` |
| BA | Đặc tả yêu cầu (PRD / SRS) | Mục tiêu, phạm vi, FR, NFR, tiêu chí nghiệm thu | PRD trong `_bmad-output` + `docs/yeu-cau/YEU-CAU-V1.md` |
| BA | Actor và ma trận quyền | Ai được xem, thêm, sửa, xóa, duyệt gì | `docs/yeu-cau/YEU-CAU-V1.md` mục 2 |
| BA | Quy tắc nghiệp vụ | Mã BR, điều kiện, kết quả, ngoại lệ | `docs/yeu-cau/YEU-CAU-V1.md` mục 3 |
| BA | Bảng truy vết (RTM) | FR → BR → màn hình → API → test case | `docs/yeu-cau/YEU-CAU-V1.md` mục 6 |
| Architect | Tài liệu kiến trúc | Thành phần, luồng dữ liệu, lựa chọn kỹ thuật | Architecture Spine trong `_bmad-output` |
| Architect | Hợp đồng API | Đầu vào, đầu ra, mã lỗi, quyền gọi | `docs/thiet-ke/HOP-DONG-API.md` |
| UX/UI | Đặc tả màn hình | Luồng, trạng thái trống / đang tải / lỗi, bản điện thoại | `docs/thiet-ke/DAC-TA-MAN-HINH.md` |
| UX/UI | Quy ước giao diện | Màu, chữ, nút, khoảng cách, thông báo | `docs/thiet-ke/DAC-TA-MAN-HINH.md` |
| Backend | Thiết kế dữ liệu | Bảng, trường, ràng buộc, quan hệ | `docs/thiet-ke/THIET-KE-DU-LIEU.md` |
| Backend | Dữ liệu mẫu (seed) | Tài khoản thử cho từng actor, menu, bàn | `prisma/seed.ts` |
| QA | Kế hoạch test và test case | Mã TC, bước, dữ liệu, kết quả mong đợi | `docs/thiet-ke/KE-HOACH-TEST.md` |
| QA | `BUGS.md` | Lỗi và vòng sửa | `BUGS.md` |
| Security | Báo cáo bảo mật | Phân quyền, đăng nhập, dữ liệu nhạy cảm | `docs/phat-hanh/BAO-MAT.md` (chưa có) |
| DevOps | Hướng dẫn triển khai | Môi trường, sao lưu, cách quay lại bản cũ | `docs/phat-hanh/TRIEN-KHAI.md` (chưa có) |
| Tài liệu | Hướng dẫn sử dụng | Theo từng actor, có ảnh màn hình | `docs/phat-hanh/HUONG-DAN-SU-DUNG.md` (chưa có) |
| Cả ba | `UAT.md` | Kịch bản và kết quả dùng thử | `UAT.md` (chưa có) |

## 3. Quy trình và cổng duyệt

| Giai đoạn | Việc chính | AI làm | Kết quả | Cổng |
|---|---|---|---|---|
| 0. Khảo sát | Kiểm kê code, tài liệu, điểm mâu thuẫn | Claude | Báo cáo hiện trạng | **G0** |
| 1. Yêu cầu | Actor, quyền, BR, FR, phạm vi bản đầu | Claude | Đặc tả yêu cầu, RTM | **G1** |
| 2. Thiết kế | Kiến trúc, API, dữ liệu, màn hình, kế hoạch test | Cả ba theo vai | Bộ thiết kế | **G2** |
| 3. Xây dựng | Lặp từng chức năng | Cả ba theo vai | Code, test | **G3** mỗi chức năng |
| 4. UAT | Đóng vai người dùng, họp, sửa lỗi | Cả ba | `UAT.md`, `BUGS.md` | **G4** |
| 5. Phát hành | Bảo mật, triển khai, hướng dẫn | Cả ba theo vai | Bản phát hành | **G5** |

Tại mỗi cổng, Codex báo cáo: đã xong gì, chưa xong gì, rủi ro, Open Question, và **đúng những điều cần Hoàng quyết**. Sau đó dừng.

### Vòng lặp của Giai đoạn 3 (cho từng chức năng)
1. BA rà yêu cầu, chốt tiêu chí nghiệm thu
2. QA viết test case trước khi code
3. Backend làm dữ liệu, API và unit test. Phần Claude làm do Antigravity kiểm, Codex review độc lập khi liên quan tiền, quyền hoặc khóa dữ liệu
4. Frontend làm màn hình theo hợp đồng API. Codex hoặc Claude review
5. Tester chạy test. Phần backend do Antigravity test, phần giao diện do Claude hoặc Codex test
6. Sửa lỗi theo mục 6
7. Cập nhật RTM, commit, dừng ở G3

## 4. Điều kiện bắt đầu và hoàn thành

**Được bắt đầu code khi:**
- [ ] FR có mã, mô tả rõ, có tiêu chí nghiệm thu kiểm tra được
- [ ] Actor và quyền đã duyệt
- [ ] Hợp đồng API và màn hình đã duyệt
- [ ] Không còn Open Question làm thay đổi cách làm

**Được coi là xong khi:**
- [ ] Đạt mọi tiêu chí nghiệm thu
- [ ] Test liên quan và toàn bộ test cũ đều chạy qua
- [ ] Đã kiểm tra sai quyền và dữ liệu sai
- [ ] AI khác đã review
- [ ] Không còn lỗi mức Nghiêm trọng hoặc Cao
- [ ] RTM và tài liệu liên quan đã cập nhật

## 5. UAT: đóng vai người dùng thật

> Danh sách actor dưới đây là **Assumption**. Giai đoạn 1 phải đối chiếu với tài liệu và chốt lại.

| Actor | Vòng 1 | Vòng 2 | Vòng 3 |
|---|---|---|---|
| Chủ quán / quản lý | Claude | Codex | Antigravity |
| Thu ngân | Codex | Antigravity | Claude |
| Phục vụ, pha chế | Antigravity | Claude | Codex |

- Mỗi actor đăng nhập bằng **tài khoản thử riêng**, thao tác trên trình duyệt thật.
- Mỗi vòng chạy trọn một ngày: mở ca → khách vào → gọi món → pha chế → đổi / hủy món → thanh toán → chốt ca → xem báo cáo. Bước nào dự án không có thì bỏ và ghi rõ.
- Bắt buộc thử thêm: sai quyền, hai người thao tác cùng một bàn, bấm thanh toán hai lần, mất mạng, món vừa hết.
- Đối chiếu tiền: tổng hóa đơn = số chốt ca = báo cáo doanh thu.
- Sau 3 vòng AI, Hoàng tự chạy luồng chính một lần.

## 6. Xử lý lỗi

| Mức | Ví dụ | Xử lý |
|---|---|---|
| Nghiêm trọng | Sai tiền, mất dữ liệu, lộ quyền | Dừng việc khác, sửa ngay |
| Cao | Không làm được luồng chính | Sửa trước khi qua G3 / G4 |
| Trung bình | Có cách làm khác thay thế | Xếp lịch sửa |
| Thấp | Lỗi hiển thị nhỏ | Hoàng quyết sửa hay để sau |

| Vòng | Người sửa | Người kiểm tra |
|---|---|---|
| 1 | AI viết phần đó | AI kế tiếp |
| 2 | AI vừa kiểm tra | AI còn lại |
| 3 | AI còn lại | Hoàng |

Codex điều phối sửa lỗi theo chuyên môn. Người khác kiểm tra và đóng lỗi. Tối đa ba vòng.
Trạng thái: `Mới → Đang sửa → Chờ kiểm tra → Đóng`, hoặc `Mở lại`.

## 7. Họp

"Họp" nghĩa là Codex thu ý kiến độc lập của từng AI rồi tổng hợp:
1. Mỗi AI nêu ý kiến **trước khi** đọc ý kiến của AI khác
2. Codex ghi: điểm đồng ý, điểm bất đồng, bằng chứng của từng bên
3. Bất đồng về kỹ thuật: thử bằng test hoặc bản chạy thử nếu được
4. Bất đồng về nghiệp vụ, phạm vi, chi phí: **Hoàng quyết**
5. Ghi kết luận vào `DECISIONS.md`

Không chốt bằng cách đếm phiếu: hai AI cùng sai vẫn là sai.

## 8. Thay đổi yêu cầu

Yêu cầu đã duyệt mà cần đổi thì ghi phiếu CR: lý do, ảnh hưởng tới FR, BR, màn hình, API, dữ liệu, test. Hoàng duyệt rồi mới sửa.

## 9. Quy ước mã

| Mã | Dùng cho | Mã | Dùng cho |
|---|---|---|---|
| FR-001 | Yêu cầu chức năng | T-001 | Task |
| NFR-001 | Yêu cầu phi chức năng | TC-001 | Test case |
| BR-001 | Quy tắc nghiệp vụ | BUG-001 | Lỗi |
| SCR-001 | Màn hình | DEC-001 | Quyết định |
| API-001 | API | OQ-001 | Câu hỏi chưa chốt |
| | | CR-001 | Yêu cầu thay đổi |

Nếu tài liệu cũ đã dùng bộ mã khác thì **giữ bộ mã cũ**, không đánh lại.
