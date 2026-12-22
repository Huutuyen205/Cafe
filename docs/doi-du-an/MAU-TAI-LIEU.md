# Mẫu tài liệu

Các dòng có chữ "Ví dụ" chỉ để minh họa cách ghi, **không phải yêu cầu của dự án**.

## 1. TASKS.md

| Mã | FR | Việc | Vai | AI làm | AI review | File được sửa | Phụ thuộc | Trạng thái |
|---|---|---|---|---|---|---|---|---|
| Ví dụ T-012 | FR-005 | API tạo đơn | Backend | Codex | Claude | (đường dẫn) | T-010 | Đang làm |

Trạng thái: `Chờ | Đang làm | Chờ review | Chờ test | Xong | Bị chặn`

## 2. Yêu cầu chức năng (FR)

```
### FR-xxx: [Tên]
- Mô tả: Hệ thống phải ...
- Lý do nghiệp vụ:
- Actor:
- Điều kiện trước:
- Luồng chính:
- Luồng thay thế:
- Ngoại lệ:
- Quy tắc áp dụng: BR-xxx
- Dữ liệu vào / ra và kiểm tra từng trường:
- Quyền:
- Thay đổi trạng thái:
- Tiêu chí nghiệm thu:
  - AC1: Khi [điều kiện], nếu [hành động], thì [kết quả đo được]
- Nguồn: [file, mục] | Mức chắc chắn: Confirmed / Assumption / Open Question
```

## 3. Quy tắc nghiệp vụ (BR)

| Mã | Điều kiện | Hệ thống phải | Ngoại lệ | Nguồn | Trạng thái |
|---|---|---|---|---|---|

## 4. Ma trận quyền

| Chức năng | Actor 1 | Actor 2 | Actor 3 | Nguồn |
|---|---|---|---|---|

Ghi: `X` xem, `T` thêm, `S` sửa, `H` hủy hoặc xóa, `D` duyệt, `-` không có quyền, `?` chưa rõ.

## 5. Hợp đồng API

```
### API-xxx: [Phương thức] [Đường dẫn]
- Phục vụ: FR-xxx
- Ai được gọi:
- Đầu vào: trường | kiểu | bắt buộc | ràng buộc
- Đầu ra khi thành công:
- Lỗi: mã | khi nào | thông báo cho người dùng
- Gọi lặp hai lần thì sao:
```

## 6. Bảng truy vết (RTM)

| FR | BR | Màn hình | API | Test case | Trạng thái |
|---|---|---|---|---|---|

## 7. Test case

| Mã | FR | Actor | Điều kiện trước | Các bước | Dữ liệu | Mong đợi | Thực tế | Kết quả |
|---|---|---|---|---|---|---|---|---|

Kết quả: `Chưa chạy | Đạt | Lỗi (BUG-xxx) | Bị chặn`

## 8. BUGS.md

| Mã | FR | Actor | Các bước gây lỗi | Mong đợi | Thực tế | Mức | Người tìm | Người sửa | Người kiểm tra | Vòng | Trạng thái |
|---|---|---|---|---|---|---|---|---|---|---|---|

## 9. UAT.md

| Vòng | Bước | Actor | AI đóng vai | Thao tác | Mong đợi | Thực tế | Kết quả | Ảnh |
|---|---|---|---|---|---|---|---|---|

Cuối mỗi vòng, AI ghi thêm: chỗ nào khó hiểu, thao tác nào thừa, điều gì sẽ làm nhân viên quán bực mình.

## 10. Phiếu bàn giao

```
Task: T-xxx | Từ: [AI] | Đến: [AI]
Đã làm:
File đã sửa:
Lệnh đã chạy và kết quả:
Chưa làm / rủi ro:
Cần người nhận chú ý:
```

## 11. DECISIONS.md

| Mã | Ngày | Vấn đề | Các phương án | Quyết định | Lý do | Người quyết |
|---|---|---|---|---|---|---|

## 12. Open Question

| Mã | Câu hỏi | Ảnh hưởng nếu đoán sai | Đề xuất của AI | Trả lời | Trạng thái |
|---|---|---|---|---|---|

## 13. Báo cáo tại cổng duyệt

```
Cổng: G_
Đã xong:
Chưa xong:
Kết quả test: ... đạt / ... lỗi / ... chưa chạy
Rủi ro:
Open Question:
Cần Hoàng quyết:
```
