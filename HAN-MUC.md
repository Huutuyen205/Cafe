# Hạn mức đội Cafe POS

Cập nhật ngày 22/12/2026 lúc 15:15 giờ Việt Nam, sau T-012 (`d0aee6f`). Các cột dưới đây ghi phần đã dùng.

| AI | 5 giờ | Tuần | Nguồn và việc tiếp theo |
|---|---|---|---|
| Antigravity | 15% | 37% | `agy -p /usage` báo Gemini còn 85% và 63%. Kiểm tra lại trước khi giao việc. |
| Claude | Chưa rõ | Chưa rõ | Claude đã review T-010 đến T-012 và các giả định. Phiên review không hiển thị mức sử dụng. |
| Codex | Chưa rõ | Chưa rõ | Phiên điều phối chưa có số liệu trực tiếp. Đã sửa API BUG-015, tiếp theo T-013. |

Nếu mức dùng vượt 85% ở một trong hai khoảng, chỉ giao review và việc nhỏ. Khi Claude hết hạn mức, Codex và Antigravity tiếp tục theo vai trò. Không dùng chỉ số Claude/GPT của Antigravity để suy ra hạn mức của Claude hoặc Codex chạy riêng.
