# 9. SDD với AI agent

AI agent (Claude Code, Copilot, Cursor, Kiro…) viết code nhanh nhưng **không nhớ giữa các phiên**, **làm theo chữ**, và **tự lấp chỗ trống**. SDD biến ba điểm yếu đó thành thế mạnh.

## 9.1 Phân vai

| Việc | Con người | AI agent |
|---|---|---|
| Quyết định làm gì, ưu tiên | **Chủ** | Đề xuất, đặt câu hỏi |
| Viết spec, plan, tasks | Duyệt | **Viết nháp** |
| Trả lời câu hỏi nghiệp vụ | **Chủ** | Hỏi, ghi lại |
| Viết code, test | Review | **Viết** |
| Chạy kiểm tra (lint, test) | | **Chạy**, báo kết quả trung thực |
| Duyệt qua cổng | **Chủ** | Tự chạy checklist trước |

Con người chuyển từ "người gõ" sang **người ra quyết định và người duyệt**. Kỹ năng quan trọng nhất trở thành: đọc spec và nhận ra chỗ sai, chỗ thiếu.

## 9.2 Ngữ cảnh: agent cần đọc gì

Agent chỉ biết những gì nằm trong ngữ cảnh. Tổ chức tài liệu theo tầng:

| Tầng | Ví dụ | Khi nào nạp |
|---|---|---|
| Constitution | `CLAUDE.md`, `AGENTS.md`, `constitution.md`, steering files | **Tự động** mỗi phiên |
| Roadmap | `specs/000-roadmap.md` | Đầu mỗi phiên / feature |
| Spec, plan, tasks feature hiện tại | `specs/NNN-*/` | Khi làm feature đó |
| Tài liệu quy trình | `spec-drv-dev/…` | Khi cần tra cứu |
| Code liên quan | | Agent tự đọc |

Nguyên tắc:

- **Constitution ngắn và cụ thể**: vì nạp mỗi phiên, mỗi dòng đều tốn ngữ cảnh. Ghi luật, không ghi giải thích dài.
- **Chỉ đường, không chép**: constitution trỏ tới tài liệu chi tiết thay vì chép lại.
- **Viết cho người đọc theo chữ**: "Không bao giờ X" rõ hơn "nên hạn chế X".

## 9.3 Tiếp tục ở phiên mới

Vì agent không nhớ, cần một **quy trình khởi động** ghi trong constitution:

> Đọc roadmap → tìm `tasks.md` số nhỏ nhất còn task chưa xong → làm task chưa xong đầu tiên.

Kèm theo: **báo cáo công việc** (nhật ký ngày) và trạng thái tài liệu luôn cập nhật, để phiên mới biết chính xác đang ở đâu.

## 9.4 Skill / lệnh cho từng bước

Thay vì nhắc lại hướng dẫn mỗi lần, đóng gói mỗi bước thành một **skill** (hoặc slash command, prompt file tùy công cụ):

| Skill | Làm gì |
|---|---|
| `spec` | Viết spec theo mẫu, tự chạy checklist, liệt kê câu hỏi mở |
| `plan` | Viết plan cho spec đã duyệt |
| `tasks` | Chia plan thành tasks |
| `implement` | Làm task tiếp theo, kiểm chứng, đánh dấu |
| `change` | Xử lý thay đổi từ trên xuống |

Skill tốt: ngắn, trỏ về tài liệu quy trình và mẫu, có điều kiện dừng ("nếu spec chưa duyệt thì không viết plan").

Skill theo công nghệ (thêm migration, thêm chuỗi dịch, thêm trang admin) nên **tạo sau khi đã có code mẫu thật**, để skill mô tả đúng cách dự án đã làm thay vì phỏng đoán.

## 9.5 Lan can (guardrails)

| Rủi ro với agent | Lan can |
|---|---|
| Tự đoán yêu cầu | Spec có tiêu chí rõ; agent phải hỏi khi mơ hồ, ghi rõ diễn giải |
| Làm thêm ngoài phạm vi | Mục "Ngoài phạm vi"; ý tưởng mới vào backlog |
| Bỏ qua cổng duyệt | Constitution: "không code khi spec và plan chưa duyệt" |
| Báo "xong" khi test chưa qua | Chỉ đánh dấu khi tiêu chí đạt; báo cáo trung thực kết quả test |
| Lệch spec khi gặp khó | Dừng và nêu vấn đề (chương 8.5) |
| Lộ dữ liệu, secret | Quy tắc bảo mật trong constitution; kiểm tra tự động trong CI |
| Sửa test để test qua | Review: test có còn kiểm chứng đúng tiêu chí không |

**Test tự động là lan can mạnh nhất**: agent có thể sai, nhưng test do tiêu chí chấp nhận dẫn dắt sẽ bắt được.

## 9.6 Review của con người

Agent viết nhanh nên khối lượng cần review lớn. Mẹo:

- Review **tài liệu** kỹ hơn review code: một câu sai trong spec sinh ra hàng trăm dòng code sai.
- Yêu cầu agent nêu **câu hỏi cụ thể** khi trình duyệt.
- Với code: tập trung vào phân quyền, dữ liệu nhạy cảm, tiền, và các test có thực sự kiểm chứng tiêu chí.
- Task nhỏ → PR nhỏ → review được.

## 9.7 Vòng phản hồi: cải tiến quy trình

Sau mỗi feature, ghi **bài học** (điều gì làm chậm, điều gì agent hay sai) và cập nhật constitution, mẫu, checklist, skill. Quy trình SDD của bạn nên tốt dần lên theo từng feature. Ví dụ thực tế: [`../vec-site/lessons-learned.md`](../vec-site/lessons-learned.md).

## 9.8 Áp dụng ở vec-site

| Khái niệm | Ở vec-site |
|---|---|
| Constitution | `CLAUDE.md` |
| Quy trình khởi động | Mục "Resuming work in a new session" trong `CLAUDE.md` |
| Skill theo bước | `/sdd-spec`, `/sdd-plan`, `/sdd-tasks`, `/sdd-implement`, `/sdd-change`, `/sdd-report` |
| Nhật ký | `reports/YYYY-MM-DD.md` |
| Checklist | [`../vec-site/checklists.md`](../vec-site/checklists.md) |

## Tự kiểm tra

1. Vì sao constitution cần ngắn? Điều gì nên để ở tài liệu khác?
2. Nêu ba lan can chống agent "tự sáng tác".
3. Vì sao nên tạo skill theo công nghệ **sau** khi có code mẫu?
4. Khi review công việc của agent, nên ưu tiên review gì?
