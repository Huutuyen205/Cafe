# Mục lục dự án Hệ thống quản lý quán cafe
> Vị trí viết: PM · Cập nhật: 2026-12-12 · Phụ thuộc: YEU-CAU-GOC

Hệ thống quản lý bán hàng tại quầy (POS) và điều phối pha chế (KDS) chạy trên web cho một quán cafe quy mô 20 bàn và bán mang đi tại Việt Nam, hỗ trợ 4 vai trò (Chủ quán, Quản lý, Thu ngân, Pha chế), máy in nhiệt 80mm, kiểm soát ca và đối soát tiền mặt.

## Tài liệu
| File | Vị trí viết | Trạng thái | Điểm thấp nhất (nội bộ / Claude) |
|---|---|---|---|
| [YEU-CAU-GOC.md](file:///d:/Cafe/Cafe/docs/YEU-CAU-GOC.md) | Sếp | Đã chốt | — |
| [00-INDEX.md](file:///d:/Cafe/Cafe/docs/00-INDEX.md) | PM | Chờ Claude review | 5 / — |
| [01-TAM-NHIN.md](file:///d:/Cafe/Cafe/docs/01-TAM-NHIN.md) | PO | Đạt nội bộ | 5 / — |
| [02-SPEC.md](file:///d:/Cafe/Cafe/docs/02-SPEC.md) | BA | Đạt nội bộ | 5 / — |
| [03-NGHIEP-VU.md](file:///d:/Cafe/Cafe/docs/03-NGHIEP-VU.md) | BA | Đạt nội bộ | 5 / — |
| [04-UI-UX.md](file:///d:/Cafe/Cafe/docs/04-UI-UX.md) | UX, Frontend | Đạt nội bộ | 5 / — |
| [05-DATABASE.md](file:///d:/Cafe/Cafe/docs/05-DATABASE.md) | Backend | Đạt nội bộ | 5 / — |
| [06-KIEN-TRUC.md](file:///d:/Cafe/Cafe/docs/06-KIEN-TRUC.md) | Tech Lead | Đạt nội bộ | 5 / — |
| [07-API.md](file:///d:/Cafe/Cafe/docs/07-API.md) | Backend | Đạt nội bộ | 5 / — |
| [08-TEST-CASES.md](file:///d:/Cafe/Cafe/docs/08-TEST-CASES.md) | QA | Đạt nội bộ | 5 / — |
| [09-PLAN.md](file:///d:/Cafe/Cafe/docs/09-PLAN.md) | PM | Đạt nội bộ | 5 / — |
| [10-PHI-CHUC-NANG.md](file:///d:/Cafe/Cafe/docs/10-PHI-CHUC-NANG.md) | Tech Lead | Đạt nội bộ | 5 / — |
| [11-BAO-MAT.md](file:///d:/Cafe/Cafe/docs/11-BAO-MAT.md) | Security | Đạt nội bộ | 5 / — |
| [12-RUI-RO.md](file:///d:/Cafe/Cafe/docs/12-RUI-RO.md) | PM | Đạt nội bộ | 5 / — |
| [13-DEPLOYMENT.md](file:///d:/Cafe/Cafe/docs/13-DEPLOYMENT.md) | DevOps | Đạt nội bộ | 5 / — |
| [14-TRUY-VET.md](file:///d:/Cafe/Cafe/docs/14-TRUY-VET.md) | QA | Đạt nội bộ | 5 / — |

## Nhật ký thay đổi
| ID | Ngày | File | Thay đổi | Lý do | Ảnh hưởng code |
|---|---|---|---|---|---|
| CR-01 | 2026-12-12 | 00..14 | Chuyển bộ tài liệu cửa hàng rang xay cũ sang `docs-cu/` và lập bộ tài liệu mới 15 file (00–14) cho Hệ thống quản lý quán cafe tại quầy | Yêu cầu dự án mới ngày 2026-12-12 trong `YEU-CAU-GOC.md` | Toàn bộ dự án (chưa thi công) |
| CR-02 | 2026-12-12 | 03, 04, 05, 06, 07 | Bổ sung chi tiết VietQR EMVCo, xử lý giảm giá khi gộp bàn, thông báo món nháp ở POS, ẩn thẻ hoàn tất ở KDS, advisory lock mã đơn và reset bộ đếm khóa tài khoản | Kết quả đánh giá chéo nội bộ (`DG-01`..`DG-07`) và dọn sạch từ mơ hồ theo `kiem-tra-docs.mjs` | Chưa thi công |
