# Test Cases — <Tên dự án>

| Phiên bản | Ngày | Người viết | Trạng thái |
|---|---|---|---|
| 0.1 | YYYY-MM-DD | [QA] | Nháp / Chờ duyệt / Đã duyệt |

## 1. Phạm vi và môi trường kiểm thử
Trình duyệt, thiết bị, kích thước màn hình, dữ liệu test, tài khoản test (chỉ dùng tài khoản giả lập).

## 2. Test cases

| Mã | AC | Loại | Tiền điều kiện | Các bước | Dữ liệu | Kết quả mong đợi | Kết quả | Ghi chú |
|---|---|---|---|---|---|---|---|---|
| TC-01 | AC-02.1 | Chuẩn | Chưa có tài khoản | 1. Mở /register 2. Nhập dữ liệu hợp lệ 3. Bấm Đăng ký | a@b.com / abc12345 | Tạo tài khoản, chuyển trang chủ, hiện "Đăng ký thành công" | | |
| TC-02 | AC-02.2 | Lỗi | Email đã tồn tại | ... | ... | Hiện "Email đã được sử dụng", không tạo tài khoản | | |
| TC-03 | AC-02.1 | Biên | | Mật khẩu đúng 8 ký tự | abc12345 | Chấp nhận | | |
| TC-04 | — | Phân quyền | Đăng nhập vai Thành viên | Gọi trực tiếp API admin | | 403, không lộ dữ liệu | | |

Loại: Chuẩn · Biên · Lỗi · Phân quyền · Responsive · Bảo mật · Hiệu năng.
Kết quả: Pass / Fail (ghi BUG-xx) / Blocked / Chưa chạy.

## 3. Ma trận truy vết (RTM)

| US | AC | Màn hình | API | Test case | Trạng thái |
|---|---|---|---|---|---|
| US-02 | AC-02.1, AC-02.2 | SCR-03 | API-01 | TC-01, TC-02, TC-03 | Chưa chạy |

Quy tắc: mỗi AC phải có ít nhất 1 TC. Dòng nào thiếu TC thì [QA] phải bổ sung trước Gate 3.

---

# Mẫu 09-TEST-REPORT.md

## Tổng hợp theo milestone
| Milestone | Tổng TC | Pass | Fail | Blocked | Bug mở (Critical / Major / Minor) |
|---|---|---|---|---|---|

## Danh sách lỗi
| Mã | Mức độ | TC | Bước tái hiện | Mong đợi | Thực tế | Trạng thái |
|---|---|---|---|---|---|---|
| BUG-01 | Major | TC-02 | ... | ... | ... | Mở / Đã sửa / Đã kiểm lại / Đóng |

Mức độ: **Critical** — chặn luồng chính, mất dữ liệu, lỗ hổng bảo mật · **Major** — sai chức năng, có cách né · **Minor** — giao diện, chính tả.
