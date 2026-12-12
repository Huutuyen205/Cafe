# 10 — Báo cáo Rà soát chéo Tài liệu (Cross-Review Report)

- **Phiên bản:** v1.0
- **Trạng thái:** Đã chốt
- **Vai trò phụ trách:** `[QA]` `[TL]`
- **Cập nhật lần cuối:** 2026-12-12

---

## 1. Kết quả kiểm tra theo Checklist (Vòng 1 & Vòng 2)

| STT | Tiêu chí kiểm tra | Kết quả Vòng 1 | Kết quả Vòng 2 | Ghi chú |
|---|---|---|---|---|
| **1** | Mỗi US có ≥ 1 AC, ≥ 1 SCR, ≥ 1 TC; US có dữ liệu có API & bảng tương ứng | Đạt | Đạt | 12 US (`US-01`..`US-12`) ánh xạ đủ trong RTM (`08-TEST-CASES.md`). |
| **2** | Mọi trường form trong `02-SPEC.md` khớp cột trong `05-DATABASE.md` và schema `06-API.md` | Đạt | Đạt | Đã đối chiếu 6 Form (Form 1..Form 6): tên trường, kiểu, bắt buộc/null, độ dài min/max, regex SĐT/slug/SKU và mặc định khớp 100%. |
| **3** | Mỗi API trong `06-API.md` chỉ dùng bảng/cột/RPC có trong `05-DATABASE.md`; quyền khớp `02` và `05` | Đạt | Đạt | Toàn bộ 23 API (`API-01`..`API-23`) tham chiếu đúng tên bảng, cột, RPC và ma trận phân quyền. |
| **4** | Mỗi màn hình trong `04-UI-SPEC.md` lấy dữ liệu từ API có trong `06-API.md` | Đạt | Đạt | Toàn bộ 14 màn hình (`SCR-01`..`SCR-14`) đủ 5 trạng thái và chỉ dùng `API-01`..`API-23`. |
| **5** | Mỗi bảng trong `05-DATABASE.md` có API sử dụng; không có bảng/cột thừa | Đạt | Đạt | Cả 5 bảng (`profiles`, `categories`, `products`, `orders`, `order_items`) và toàn bộ cột đều được dùng trong API/Trigger/UI. |
| **6** | Khối SQL mục 10 trong `05-DATABASE.md` khớp Từ điển dữ liệu & RLS; soát lỗi cú pháp & logic | **1 lỗi (`RV-01`)** | **Đạt** | Đã sửa lỗi kiểm tra cộng dồn tồn kho theo `product_id` trong `place_order` ở Vòng 1. |
| **7** | Biến môi trường trong `07-ARCHITECTURE.md` đủ cho mọi tích hợp | Đạt | Đạt | Đủ 5 biến cho Next.js 16, `@supabase/ssr`, `SUPABASE_SECRET_KEY`, `SUPABASE_DB_PASSWORD`, Vercel. |
| **8** | Thuật ngữ thống nhất giữa các file đúng mục Thuật ngữ trong `02-SPEC.md` | Đạt | Đạt | Đã kiểm tra nhất quán: `guest`, `customer`, `admin`, `roast_level`, `grind_option`, `order_status`, `payment_method`, xóa mềm. |
| **9** | Không còn từ mơ hồ (`TBD`, `TODO`, `sẽ bổ sung`, `FIXME`) | Đạt | Đạt | Đã quét toàn bộ `docs/*.md`, kết quả 0 dòng khớp từ mơ hồ. |

---

## 2. Nhật ký lỗi phát hiện & đã xử lý

| Mã lỗi | Vị trí | Mô tả vấn đề | Cách đã sửa | Trạng thái |
|---|---|---|---|---|
| **RV-01** | `docs/05-DATABASE.md` (Mục 10 — hàm `place_order`) | Vòng lặp kiểm tra tồn kho ban đầu nhóm theo `(product_id, grind_option)` nên nếu khách đặt cùng 1 `product_id` với 2 mức xay khác nhau (ví dụ `phin` và `whole_bean`), tổng số lượng có thể vượt `stock_quantity` trước khi trừ kho ở vòng lặp sau. | Tách bước khóa dòng `FOR UPDATE` và kiểm tra `stock_quantity` theo `GROUP BY product_id ORDER BY product_id` với `SUM(quantity)` trước khi kiểm tra số lượng từng dòng `(product_id, grind_option)` và trừ kho. | **Đã sửa** |

---

## 3. Kết luận rà soát
Sau vòng rà soát thứ hai, **0 lỗi** còn tồn đọng. Toàn bộ 11 tài liệu trong `docs/` khớp nhau hoàn toàn và sẵn sàng chốt phiên bản `v1.0`.
