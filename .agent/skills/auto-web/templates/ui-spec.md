# UI Spec — <Tên dự án>

| Phiên bản | Ngày | Người viết | Trạng thái |
|---|---|---|---|
| 0.1 | YYYY-MM-DD | [UX] | Nháp / Chờ duyệt / Đã duyệt |

## 1. Design tokens
| Token | Giá trị | Dùng cho |
|---|---|---|
| color-primary | #...... | Nút chính, liên kết |
| color-text | #...... | Chữ thân bài |
| font-body | <font>, 16px / 1.6 | Nội dung |
| font-heading | <font>, 24–40px | Tiêu đề |
| space | 4 / 8 / 16 / 24 / 32 px | Khoảng cách |
| radius | 8px | Thẻ, nút, ô nhập |

## 2. Component dùng chung
Header, footer, nút (chính / phụ / nguy hiểm), ô nhập, thẻ sản phẩm, modal, toast thông báo, phân trang, bảng.

## 3. Danh sách màn hình
| Mã | Tên | URL | Vai trò truy cập | User story |
|---|---|---|---|---|
| SCR-01 | Trang chủ | / | Tất cả | US-01 |

## 4. Đặc tả từng màn hình

### SCR-01 — <Tên màn hình>
- **Mục đích:** ...
- **Thành phần:** liệt kê theo thứ tự từ trên xuống.
- **Hành động:** nút / liên kết → kết quả (gọi API-xx, chuyển SCR-xx).
- **Trạng thái:**
  | Trạng thái | Hiển thị |
  |---|---|
  | Mặc định | ... |
  | Trống (không có dữ liệu) | ... |
  | Đang tải | Skeleton / spinner ở ... |
  | Lỗi | Thông báo "..." + nút Thử lại |
  | Không có quyền | Chuyển về đăng nhập / hiện "..." |
- **Mobile (< 768px):** ...
- **Desktop (≥ 1280px):** ...

## 5. Luồng người dùng chính
```mermaid
flowchart LR
  A[Trang chủ] --> B[Chi tiết sản phẩm] --> C[Giỏ hàng] --> D[Thanh toán] --> E[Xác nhận đơn]
```
