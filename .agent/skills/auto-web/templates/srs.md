# SRS — <Tên dự án>

| Phiên bản | Ngày | Người viết | Trạng thái |
|---|---|---|---|
| 0.1 | YYYY-MM-DD | [BA] | Nháp / Chờ duyệt / Đã duyệt |

## 1. Thuật ngữ
| Thuật ngữ | Định nghĩa |
|---|---|

## 2. Sitemap
```
Trang chủ
├── Sản phẩm
│   └── Chi tiết sản phẩm
├── Giỏ hàng → Thanh toán
└── Tài khoản (đăng nhập / đăng ký / đơn hàng của tôi)
Admin
├── Quản lý sản phẩm
└── Quản lý đơn hàng
```

## 3. Vai trò và ma trận phân quyền
| Chức năng | Khách | Thành viên | Admin |
|---|---|---|---|
| Xem sản phẩm | ✓ | ✓ | ✓ |
| Đặt hàng | ✗ | ✓ | ✓ |
| Quản lý đơn | ✗ | Chỉ đơn của mình | Tất cả |

## 4. User stories và tiêu chí chấp nhận

### US-01 — <tên ngắn>
**Là** <vai trò>, **tôi muốn** <hành động>, **để** <lợi ích>.
Ưu tiên: Must / Should / Could. Màn hình: SCR-xx.

- **AC-01.1** — Given <bối cảnh>, When <hành động>, Then <kết quả đo được>.
- **AC-01.2** — Given ..., When ..., Then ...
- Quy tắc áp dụng: BR-xx

Ví dụ AC tốt:
- AC-02.3 — Given đã nhập sai mật khẩu 4 lần liên tiếp, When nhập sai lần thứ 5, Then tài khoản bị khóa 15 phút và hiện "Tài khoản tạm khóa, thử lại sau 15 phút".

## 5. Quy tắc nghiệp vụ
| Mã | Quy tắc | Áp dụng cho |
|---|---|---|
| BR-01 | Đơn từ 500.000đ được miễn phí vận chuyển | US-05 |

## 6. Đặc tả trường dữ liệu (mỗi form một bảng)
**Form: Đăng ký (SCR-03)**
| Trường | Kiểu | Bắt buộc | Ràng buộc | Mặc định | Thông báo lỗi |
|---|---|---|---|---|---|
| Email | email | Có | ≤ 254 ký tự, duy nhất | — | "Email không hợp lệ" / "Email đã được sử dụng" |
| Mật khẩu | password | Có | ≥ 8 ký tự, có chữ và số | — | "Mật khẩu tối thiểu 8 ký tự, gồm chữ và số" |

## 7. Yêu cầu phi chức năng (phải có con số)
| Nhóm | Yêu cầu |
|---|---|
| Hiệu năng | Trang chủ tải xong ≤ 3 giây trên 4G; điểm Lighthouse mobile ≥ 85 |
| Tải | Chịu ≥ <n> người dùng đồng thời, API phản hồi ≤ <n> ms |
| Bảo mật | HTTPS; hash mật khẩu; kiểm tra quyền ở server; chống XSS, CSRF, SQL injection |
| Responsive | Breakpoint 360 / 768 / 1280 px |
| Trình duyệt | 2 phiên bản mới nhất của Chrome, Safari, Edge, Firefox |
| SEO | Title và meta description mỗi trang, URL thân thiện, sitemap.xml, robots.txt |
| Khả năng tiếp cận | Tương phản đủ đọc, có alt ảnh, điều hướng được bằng bàn phím |
| Dữ liệu cá nhân | Có chính sách bảo mật, xin đồng ý khi thu thập, cho phép xóa tài khoản |
| Sao lưu | Backup DB hằng ngày, giữ 7 ngày |

## 8. Tích hợp bên ngoài
| Dịch vụ | Mục đích | Ai cung cấp tài khoản |
|---|---|---|

## 9. Ngoài phạm vi
- ...

## 10. Giả định
Xem `docs/00-ASSUMPTIONS.md`.
