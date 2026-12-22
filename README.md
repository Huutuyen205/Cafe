# Bộ skill "Đội viết – Đội Claude" theo vị trí

Bộ skill để các model trong Antigravity viết trọn bộ tài liệu dự án web. Mỗi tài liệu do một vị trí (PO, BA, UX, Frontend, Tech Lead, Backend, Security, QA, DevOps, PM) viết, rồi được các vị trí khác đánh giá chéo, chấm điểm và phản biện. Sau đó đội Claude review độc lập. Chỉ khi tài liệu ĐẠT mới chuyển sang thi công theo từng milestone.

## Cài đặt

Chép vào **thư mục gốc dự án**:

```
.agents/skills/doi-gemini/SKILL.md                  ← skill điều phối (Antigravity)
.agents/skills/tai-lieu-du-an/SKILL.md              ← quy chuẩn tài liệu
.agents/skills/tai-lieu-du-an/resources/danh-gia.md ← chấm điểm, ma trận đánh giá chéo, luật phản biện
.agents/skills/tai-lieu-du-an/resources/vi-tri/*.md ← 10 vị trí: nhiệm vụ, mẫu tài liệu, checklist
.agents/skills/tai-lieu-du-an/scripts/kiem-tra-docs.mjs ← kiểm tra tự động (cần Node)
.claude/skills/doi-claude/SKILL.md                  ← đội Claude (Claude Code)
```

- Antigravity mặc định đọc skill ở `.agents/skills/` và vẫn đọc thư mục cũ `.agent/skills/`. Nếu dự án đang dùng `.agent/skills/`, chép bộ này đè lên và **xóa bản `doi-gemini` cũ** để tránh hai skill cùng tên.
- Không chép `doi-claude` vào `.agents/skills/`. Nếu chép, model trong Antigravity có thể tự review chính mình thay vì gọi Claude.
- Cần `git` và `node` (để chạy script kiểm tra). Muốn chạy chế độ tự động thì cần thêm Claude Code CLI (`claude`).

## Cách dùng (gõ trong Antigravity)

| Lệnh | Việc |
|---|---|
| `/doi-gemini viết <mô tả dự án>` | Viết trọn bộ 00–14 theo 6 vòng, nhập vai từng vị trí, tự đánh giá chéo và phản biện |
| `/doi-gemini đánh giá` | Chạy lại vòng đánh giá chéo nội bộ |
| `/doi-gemini tự động` | Chạy cả vòng: viết (nếu chưa có) → đánh giá nội bộ → Claude review → sửa ↔ Claude kiểm tra (tối đa 3 vòng) → Claude tiếp quản phần còn lại |
| `/doi-gemini sửa` | Sửa các mục Claude giao trên REVIEW-BOARD |
| `/doi-gemini thi công` | Code theo từng milestone; Claude review code sau mỗi milestone |
| `/doi-gemini trạng thái` | Báo tình hình, không sửa gì |

Trong ô Claude Code có thể gõ trực tiếp: `/doi-claude review`, `/doi-claude kiểm tra`, `/doi-claude tiếp quản phần còn lại`, `/doi-claude review code M2`, `/doi-claude tiếp quản M2`.

## Quy trình

```mermaid
flowchart TD
  A[Sếp: /doi-gemini viết ...] --> B[YEU-CAU-GOC.md - chép nguyên văn]
  B --> C[Vòng 1-5: nhập vai PO → BA → UX/Tech Lead/Security → Backend/Frontend → QA/DevOps/PM]
  C --> D[Script kiểm tra tự động: 0 LỖI]
  D --> E[Vòng 6: đánh giá chéo nội bộ - chấm điểm - phản biện - trọng tài]
  E --> F[Claude review độc lập → REVIEW-BOARD.md]
  F --> G{KẾT LUẬN}
  G -- CHƯA ĐẠT --> H[Đội viết sửa / phản biện 1 lần] --> I[Claude kiểm tra] --> G
  G -- quá 3 vòng --> J[Claude tiếp quản phần còn lại]
  G -- ĐẠT --> K[Thi công từng milestone]
  J --> K
  K --> L[Tech Lead → Backend → Frontend → QA → Security → DevOps → commit]
  L --> M[Claude review code M n] --> N{Đạt?}
  N -- chưa, ≤3 lần --> L
  N -- quá 3 lần --> O[Claude tiếp quản M n]
  N -- đạt --> P{Còn milestone?}
  O --> P
  P -- còn --> K
  P -- hết --> Q[HANDOFF.md]
```

## Bộ tài liệu được tạo trong `docs/`

| File | Vị trí viết |
|---|---|
| YEU-CAU-GOC | (nguyên văn lời sếp) |
| 00-INDEX | PM |
| 01-TAM-NHIN | PO |
| 02-SPEC, 03-NGHIEP-VU | BA |
| 04-UI-UX | UX + Frontend |
| 05-DATABASE, 07-API | Backend |
| 06-KIEN-TRUC, 10-PHI-CHUC-NANG | Tech Lead |
| 08-TEST-CASES, 14-TRUY-VET | QA |
| 09-PLAN, 12-RUI-RO | PM |
| 11-BAO-MAT | Security |
| 13-DEPLOYMENT | DevOps |
| DANH-GIA-NOI-BO | Đánh giá chéo nội bộ |
| REVIEW-BOARD | Đội Claude |
| KIEM-TRA-TU-DONG | Kết quả script |
| HANDOFF | Viết khi thi công xong |

## Những gì thay đổi so với bản cũ

1. **Viết theo vị trí.** 10 vị trí, mỗi vị trí có mẫu tài liệu, checklist tự kiểm và checklist đánh giá người khác.
2. **Đánh giá chéo nội bộ** trước khi gửi Claude. Có ma trận ai đánh giá file nào, chấm 5 tiêu chí (Đúng ý sếp, Đầy đủ, Nhất quán, Cụ thể, Khả thi), mỗi dòng checklist phải có ✔/✘.
3. **Luật phản biện rõ ràng:** phản biện phải có bằng chứng, chỉ được một lượt, có trọng tài theo loại bất đồng. Câu hỏi cho sếp không chặn công việc: luôn kèm phương án mặc định.
4. **Danh sách chống lỗi vặt (20 mục) và ổn định vận hành (8 mục)**, ví dụ: tiền không dùng số thực, múi giờ, chống bấm hai lần, sửa đồng thời, trạng thái rỗng/lỗi, mã lỗi chung, lệnh CHECK.
5. **ID và truy vết:** mọi yêu cầu có ID, ma trận MT → US → AC → BR → SCR → API → bảng → TC → milestone. Có **script kiểm tra tự động** bắt các lỗi: ID mồ côi, AC chưa có test, US chưa vào milestone, còn TBD.
6. **Thi công nhập vai theo milestone** với "Định nghĩa hoàn thành" chung. Claude review code sau từng milestone.
7. Lệnh gọi Claude khi review/tiếp quản code được phép chạy `npm run`, `npx`, `node`, `git diff/log/status`, nên Claude chạy được test thay vì chỉ đọc code.

## Lưu ý

- Lệnh `claude -p` cấp quyền rõ ràng cho từng công cụ. Nếu Claude báo bị chặn một lệnh cần thiết (ví dụ dự án dùng `pnpm`), sửa chuỗi `--allowedTools` ở mục 6 của `doi-gemini/SKILL.md`, hoặc gõ lệnh `/doi-claude` tương ứng trực tiếp trong ô Claude Code.
- Để review khách quan, chạy đội viết và đội Claude bằng **hai model khác nhau**.
- Script kiểm tra chỉ bắt lỗi cấu trúc (ID, truy vết, từ mơ hồ). Chất lượng nội dung vẫn do vòng đánh giá chéo và Claude review đảm nhận.
