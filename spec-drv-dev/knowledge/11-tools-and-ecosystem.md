# 11. Công cụ và hệ sinh thái

> Lĩnh vực này thay đổi rất nhanh. Thông tin dưới đây phản ánh tình hình đến khoảng giữa năm 2026; kiểm tra trang chính thức của từng công cụ trước khi áp dụng.

SDD **không cần công cụ đặc biệt**: vài tệp Markdown, Git và kỷ luật là đủ (vec-site làm như vậy, cùng skill của Claude Code). Các công cụ dưới đây chủ yếu đóng gói sẵn quy trình, mẫu và lệnh cho AI agent.

## 11.1 Các công cụ tiêu biểu

### GitHub Spec Kit

- Bộ công cụ mã nguồn mở của GitHub (2025), dùng được với nhiều AI agent (Claude Code, Copilot, Gemini CLI, Cursor…).
- CLI `specify` khởi tạo dự án; các lệnh chính trong agent: `constitution`, `specify`, `clarify`, `plan`, `tasks`, `analyze`, `implement` (tên lệnh có tiền tố `/speckit.` ở các bản gần đây).
- Tài liệu: `constitution.md` (nguyên tắc dự án), mỗi feature một thư mục `specs/NNN-ten/` với `spec.md`, `plan.md`, `tasks.md`, và có thể `research.md`, `data-model.md`, `contracts/`.
- Điểm đáng học: bước **clarify** (agent chủ động hỏi để lấp chỗ mơ hồ trước khi plan) và **analyze** (kiểm tra nhất quán giữa spec, plan, tasks).

### AWS Kiro

- IDE có AI agent của AWS (2025), có chế độ "spec".
- Mỗi spec gồm `requirements.md` (user story + tiêu chí viết theo **EARS**), `design.md`, `tasks.md`.
- **Steering files** (`.kiro/steering/`) đóng vai trò constitution: quy ước sản phẩm, công nghệ, cấu trúc.
- **Hooks**: tự động chạy agent khi có sự kiện (lưu tệp…).

### Tessl

- Hướng tới mức **spec-as-source**: spec là thứ con người duy trì, code được sinh từ spec và đánh dấu là sinh tự động.
- Có registry chia sẻ spec mô tả cách dùng thư viện cho agent.

### OpenSpec

- Công cụ mã nguồn mở, nhẹ, tập trung vào **thay đổi trên hệ thống đang có** (brownfield).
- Tách `specs/` (sự thật hiện tại) và `changes/` (đề xuất thay đổi, mỗi đề xuất có proposal, tasks và "delta" của spec: thêm, sửa, xóa yêu cầu). Khi xong, delta được gộp vào specs.
- Điểm đáng học: mô hình **delta** giúp review thay đổi yêu cầu dễ như review diff code.

### BMAD Method

- Phương pháp mã nguồn mở dùng nhiều "agent vai trò" (Analyst, Product Manager, Architect, Scrum Master, Developer, QA) để đi từ brief → PRD → kiến trúc → story → code.
- Hợp dự án lớn, nhiều tài liệu; nặng hơn với dự án nhỏ.

### Tự xây bằng tệp Markdown + skill (cách vec-site làm)

- `CLAUDE.md` làm constitution, `specs/` chứa tài liệu, `.claude/skills/` chứa skill cho từng bước, mẫu và checklist trong `spec-drv-dev/vec-site/`.
- Ưu: nhẹ, kiểm soát hoàn toàn, chỉnh theo nhu cầu (ví dụ báo cáo ngày, bảng chuẩn bị dịch vụ). Nhược: tự duy trì.

## 11.2 So sánh nhanh

| | Spec Kit | Kiro | Tessl | OpenSpec | BMAD | Tự xây |
|---|---|---|---|---|---|---|
| Mức SDD | spec-first / anchored | spec-first / anchored | spec-as-source | anchored (theo thay đổi) | spec-first | tùy |
| Gắn với agent cụ thể | Không | Kiro IDE | Tessl | Không | Không | Tùy |
| Constitution | `constitution.md` | steering | có | `project.md` | có | `CLAUDE.md`… |
| Định dạng yêu cầu | User story + tiêu chí | EARS | spec riêng | Yêu cầu + kịch bản | PRD + story | Tùy |
| Hợp với | Feature mới | Feature mới trong IDE | Thử nghiệm | Sửa hệ thống có sẵn | Dự án lớn | Mọi cỡ |

## 11.3 Chọn thế nào

- **Mới học**: tự làm bằng Markdown với [mẫu chung](templates/) để hiểu bản chất; sau đó thử Spec Kit để thấy một quy trình đóng gói sẵn.
- **Dự án đang có code**: cân nhắc mô hình delta của OpenSpec.
- **Dự án lớn, nhiều vai trò**: BMAD hoặc Spec Kit.
- Dù dùng công cụ nào, **nguyên tắc ở chương 3 không đổi**. Công cụ không thay được việc duyệt kỹ và giữ tài liệu khớp code.

## Tự kiểm tra

1. Steering files trong Kiro tương ứng với tài liệu nào trong chương 4?
2. Mô hình "delta" của OpenSpec giải quyết vấn đề gì?
3. Bước `clarify` của Spec Kit tương ứng với nguyên tắc nào ở chương 3?
