# Câu lệnh cho từng giai đoạn

Dán cho **Claude** trong Orca. Mỗi lần chỉ dán **một** giai đoạn. Duyệt xong mới sang giai đoạn sau.

## Giai đoạn 0: Khảo sát

```
Đọc AGENTS.md và docs/doi-du-an/DOI-DU-AN.md. Thực hiện Giai đoạn 0.
Chưa sửa code, chưa gọi AI khác.
1. Tìm mọi tài liệu của dự án, kể cả tài liệu đã bị xóa trong lịch sử git
   (YEU-CAU-GOC, docs, docs-cu). Nêu bản mới nhất và điểm mâu thuẫn.
2. Lập danh sách chức năng: xong / dở / chưa làm, kèm file chứng minh.
3. Điền cột "Vị trí hiện tại" ở mục 2 của DOI-DU-AN.md.
4. Điền "Lệnh của dự án" trong AGENTS.md theo package.json.
5. Cho biết dự án đang nối database nào theo cấu hình mẫu. Không đọc .env.
Báo cáo theo mẫu G0 rồi DỪNG.
```

## Giai đoạn 1: Yêu cầu

```
Thực hiện Giai đoạn 1 với vai BA. Dựa trên tài liệu đã xác nhận ở G0.
Lập: actor, ma trận quyền, BR, FR, NFR, RTM, đề xuất phạm vi bản đầu.
Mỗi mục ghi nguồn và mức Confirmed / Assumption / Open Question.
Sau đó dùng Orca orchestration gọi codex review: tìm chỗ thiếu,
mâu thuẫn, không kiểm tra được. Codex không sửa file.
Báo cáo theo mẫu G1 rồi DỪNG.
```

## Giai đoạn 2: Thiết kế

```
Thực hiện Giai đoạn 2 bằng Orca orchestration, --worktree current,
mỗi lúc một AI ghi file:
1. Bạn (Architect): kiến trúc, hợp đồng API
2. codex (Backend): thiết kế dữ liệu, kế hoạch dữ liệu mẫu
3. antigravity (UX/UI): đặc tả màn hình, quy ước giao diện
4. codex (QA): kế hoạch test, test case cho luồng chính
5. Họp theo mục 7 của DOI-DU-AN.md
Chưa viết code. Báo cáo theo mẫu G2 rồi DỪNG.
```

## Giai đoạn 3: Xây dựng một chức năng

```
Thực hiện Giai đoạn 3 cho FR-[mã] bằng Orca orchestration,
--worktree current. Theo đúng vòng lặp ở mục 3 của DOI-DU-AN.md.
Mỗi lúc chỉ một AI sửa code. Mỗi task có phiếu bàn giao.
Dùng database thử nghiệm. Không push, không merge.
Báo cáo theo mẫu G3 rồi DỪNG.
```

## Giai đoạn 4: UAT

```
Thực hiện Giai đoạn 4 bằng Orca orchestration.
1. Kiểm tra đang dùng database thử nghiệm. Không chắc thì DỪNG.
2. Tạo dữ liệu mẫu, tài khoản thử cho từng actor.
3. Chạy vòng 1 của UAT theo mục 5. Chỉ ghi lỗi, không sửa code.
4. Họp, phân loại lỗi. DỪNG, chờ tôi duyệt danh sách sửa.
Tôi duyệt xong thì sửa theo mục 6, rồi chạy tiếp vòng 2 và vòng 3.
Bước nào chưa chạy thật thì ghi "Chưa chạy".
```

## Giai đoạn 5: Phát hành

```
Thực hiện Giai đoạn 5:
1. Bạn (Security): rà phân quyền, đăng nhập, dữ liệu nhạy cảm
2. codex (DevOps): hướng dẫn triển khai, sao lưu, cách quay lại bản cũ
3. antigravity: hướng dẫn sử dụng cho từng actor
4. Chạy lại toàn bộ test
Báo cáo theo mẫu G5 rồi DỪNG. Không tự deploy.
```

## Khi có trục trặc

| Tình huống | Dán cho Claude |
|---|---|
| Một AI bị kẹt | `Dừng worker đó. Báo cáo đã làm gì, kẹt ở đâu, đề xuất chuyển cho AI nào.` |
| AI làm lan man | `Dừng lại. Liệt kê thay đổi ngoài phạm vi task. Chưa hoàn tác, chờ tôi duyệt.` |
| Muốn biết tiến độ | `Báo cáo theo mẫu cổng duyệt, tối đa 10 dòng.` |
| Muốn đổi yêu cầu | `Lập phiếu CR cho thay đổi: [nội dung]. Phân tích ảnh hưởng, chưa sửa gì.` |
