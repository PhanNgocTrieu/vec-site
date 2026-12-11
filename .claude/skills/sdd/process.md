# Quy trình Spec-Driven Development (SDD) của dự án Vision English Church

Tài liệu này mô tả cách **dự án vec-site** được xây dựng: **viết đặc tả trước, code sau**. Áp dụng cho mọi feature, dù người thực hiện là developer hay AI agent (Claude Code).

> Tài liệu này thuộc skill `sdd` (`.claude/skills/sdd/`). Kiến thức chung về SDD, không phụ thuộc dự án, được giữ ở một kho riêng ngoài repo này.

## 1. Ý tưởng chính

- **Spec là nguồn sự thật.** Code được viết để thỏa spec, không phải ngược lại.
- **Tách "cái gì" khỏi "làm thế nào".** Spec mô tả nhu cầu và tiêu chí chấp nhận; plan mới bàn công nghệ.
- **Có cổng duyệt giữa các bước.** Chưa duyệt spec thì chưa viết plan; chưa duyệt plan thì chưa code.
- **Thay đổi đi từ trên xuống.** Yêu cầu đổi thì sửa spec trước, rồi plan, rồi tasks, rồi mới sửa code.
- **Mọi quyết định được ghi lại** cùng lý do, để người sau (và AI agent ở phiên làm việc sau) hiểu vì sao.

## 2. Chu trình

```
                ┌───────────────────────────────────────────────┐
                │ 0. Roadmap  (specs/000-roadmap.md)            │
                │    mục tiêu, phạm vi, lộ trình, quyết định    │
                └──────────────────────┬────────────────────────┘
                                       ▼
 ┌───────────┐  duyệt  ┌───────────┐  duyệt  ┌───────────┐  duyệt  ┌──────────────┐
 │ 1. spec   │ ──────► │ 2. plan   │ ──────► │ 3. tasks  │ ──────► │ 4. implement │
 │ CÁI GÌ    │         │ LÀM SAO   │         │ CHIA NHỎ  │         │ từng task    │
 └─────▲─────┘         └─────▲─────┘         └─────▲─────┘         └──────┬───────┘
       │                     │                     │                      │
       └─────────────────────┴─────────────────────┴──── 5. thay đổi ◄────┘
                    (sửa từ tài liệu cao nhất bị ảnh hưởng trở xuống)
```

| Bước | Tài liệu | Trả lời câu hỏi | Ai viết | Ai duyệt |
|---|---|---|---|---|
| 0. Roadmap | `specs/000-roadmap.md` | Làm gì, cho ai, theo thứ tự nào? | AI agent đề xuất | Chủ dự án (và Ban chấp sự khi cần) |
| 1. Spec | `specs/NNN-ten/spec.md` | Người dùng cần gì? Thế nào là xong? | AI agent đề xuất | Chủ dự án |
| 2. Plan | `specs/NNN-ten/plan.md` | Xây bằng cách nào? Vì sao chọn cách đó? | AI agent | Chủ dự án |
| 3. Tasks | `specs/NNN-ten/tasks.md` | Làm theo thứ tự nào, từng bước kiểm chứng ra sao? | AI agent | Chủ dự án |
| 4. Implement | code, test | | AI agent | Test tự động + chủ dự án |
| 5. Thay đổi | tài liệu bị ảnh hưởng | | AI agent | Chủ dự án |

## 3. Cấu trúc thư mục

```
CLAUDE.md                      ← "hiến pháp": nguyên tắc chung, stack, quy ước, bảo mật (tiếng Anh, cho AI agent)
specs/
  000-roadmap.md               ← kế hoạch tổng thể, quyết định đã chốt, câu hỏi mở
  001-foundation/
    spec.md
    plan.md
    tasks.md
  002-public-site/
  ...
.claude/skills/sdd/            ← skill SDD: quy trình và cách làm từng bước
  SKILL.md                     ← điểm vào, chọn bước
  process.md                   ← quy trình (tệp này)
  checklists.md                ← checklist duyệt từng bước
  lessons-learned.md           ← bài học rút ra khi làm
  steps/                       ← hướng dẫn cho agent: spec, plan, tasks, implement, change, report
  templates/                   ← mẫu spec, plan, tasks
reports/                       ← báo cáo công việc theo ngày
```

Quy ước đặt tên feature: `NNN-ten-ngan-bang-tieng-anh` (ví dụ `004-members`), số tăng dần theo thứ tự trong roadmap.

## 4. Trạng thái tài liệu

Mỗi tài liệu có dòng trạng thái ở đầu:

| Trạng thái | Ý nghĩa |
|---|---|
| Bản nháp vX.Y, chờ duyệt | Đang thảo luận, còn câu hỏi mở |
| **Đã duyệt** vX.Y (ngày) | Được dùng làm căn cứ cho bước tiếp theo |
| Đang thực hiện | (tasks.md) đã có task được đánh dấu xong |
| Hoàn thành (ngày) | Mọi task xong, feature đã lên production |

Tăng số phiên bản mỗi lần sửa nội dung đáng kể; ghi ngắn lý do sửa cạnh trạng thái.

## 5. Nội dung từng tài liệu

### 5.1 Roadmap

- Bối cảnh, mục tiêu, ngoài phạm vi.
- Người dùng và vai trò ở mức tổng quan.
- Kiến trúc và mô hình dữ liệu **sơ bộ**.
- Lộ trình theo phase, mỗi phase gồm các feature (đã đánh số), ước tính thời gian, các mốc.
- **Quyết định đã chốt** (ngày, nội dung, ảnh hưởng) và **câu hỏi còn mở** (kèm "cần trước khi nào").
- Rủi ro chính và cách giảm thiểu.

### 5.2 Spec ("cái gì và tại sao")

- Mục tiêu của feature; nói rõ feature này **không** làm gì.
- Các khái niệm nghiệp vụ cần định nghĩa (ví dụ: chức danh, chức vụ, nhiệm vụ).
- **User stories** có mức ưu tiên (P1, P2...), mỗi story có **tiêu chí chấp nhận** dạng *Given / When / Then*, kiểm chứng được.
- Trường hợp biên.
- Ngoài phạm vi.
- Quyết định đã chốt và câu hỏi mở.
- **Không** có: tên bảng, tên thư viện, cấu trúc code.

### 5.3 Plan ("làm thế nào")

- **Bảng quyết định kỹ thuật**: quyết định, lý do, phương án đã loại.
- Cấu trúc thư mục, mô hình dữ liệu chi tiết, hàm, phân quyền (RLS), luồng xử lý chính.
- i18n, giao diện, môi trường, dữ liệu giả.
- Chiến lược kiểm thử và CI.
- **Rủi ro và điểm cần kiểm chứng sớm (spike)** kèm phương án dự phòng.
- Bảng đối chiếu: mỗi user story được đáp ứng ở phần nào của plan.

### 5.4 Tasks ("chia nhỏ")

- Task đánh số `T001`, `T002`..., làm theo thứ tự; mỗi task cỡ một PR nhỏ.
- Mỗi task có: việc cần làm, **tiêu chí hoàn thành** (thường là test cụ thể), và **dịch vụ bên ngoài cần có** nếu có.
- Spike đặt sớm, ngay khi có đủ điều kiện để thử.
- Bảng "chuẩn bị dịch vụ theo thời điểm" để chủ dự án biết khi nào cần tạo tài khoản gì; **không yêu cầu tạo trước khi cần**.
- Bảng đối chiếu: user story nào được làm bởi task nào.

## 6. Quy tắc khi làm

1. Đọc `CLAUDE.md`, roadmap, rồi spec, plan, tasks của feature đang làm trước khi bắt đầu.
2. Làm task chưa xong **đầu tiên** trong `tasks.md`. Không nhảy cóc.
3. Chỉ đánh dấu `[x]` khi tiêu chí hoàn thành đạt và test chạy qua.
4. Thấy spec hoặc plan sai, thiếu: **dừng**, nêu vấn đề, sửa tài liệu sau khi được đồng ý, rồi mới làm tiếp. Không âm thầm làm khác tài liệu.
5. Kết quả spike ghi lại vào plan, kể cả khi phải đổi sang phương án dự phòng.
6. Ý tưởng mới ngoài feature đang làm: ghi vào roadmap (backlog), không chen vào.
7. Khi hiểu một yêu cầu theo cách của mình (diễn giải), **nói rõ đó là diễn giải** để chủ dự án xác nhận.

## 7. Quản lý thay đổi

| Thay đổi | Sửa ở đâu trước | Sau đó |
|---|---|---|
| Mục tiêu, phạm vi, thứ tự feature | Roadmap | Spec các feature bị ảnh hưởng |
| Nhu cầu người dùng, tiêu chí chấp nhận | Spec (tăng phiên bản) | Plan, tasks, code |
| Cách làm kỹ thuật | Plan (ghi vào bảng quyết định) | Tasks, code |
| Thứ tự hoặc cách chia việc | Tasks | Code |

Tài liệu đã duyệt mà phải sửa nội dung thì chuyển lại "chờ duyệt" cho phần bị sửa.

## 8. Định nghĩa "Hoàn thành"

Một feature hoàn thành khi:

- Mọi task trong `tasks.md` đã `[x]`.
- Mọi tiêu chí chấp nhận trong spec có test tương ứng (hoặc checklist kiểm tra tay nếu không tự động được).
- CI qua; đã deploy lên production.
- Roadmap cập nhật trạng thái feature; tài liệu cho người vận hành (nếu có) đã viết.

## 9. Bài học

Xem [`lessons-learned.md`](lessons-learned.md). Bổ sung khi một feature xong hoặc khi gặp vấn đề đáng nhớ.

## 10. Skill `sdd`

Mọi bước của quy trình gom trong một skill: `.claude/skills/sdd/`. Gọi bằng `/sdd <bước>` trong Claude Code, hoặc chỉ cần nói việc cần làm, agent tự chọn bước:

| Lệnh | Dùng khi |
|---|---|
| `/sdd spec` | Bắt đầu feature mới: viết `spec.md` |
| `/sdd plan` | Spec đã duyệt: viết `plan.md` |
| `/sdd tasks` | Plan đã duyệt: viết `tasks.md` |
| `/sdd implement` | Làm task tiếp theo trong `tasks.md` |
| `/sdd change` | Yêu cầu thay đổi: cập nhật tài liệu từ trên xuống |
| `/sdd report` | Viết hoặc cập nhật báo cáo ngày `reports/YYYY-MM-DD.md` |

Skill khác dùng kèm: `code-style` (định dạng code, Prettier), `ui-check` (kiểm tra trang bằng `pnpm check:ui`).

Skills theo công nghệ cụ thể (thêm migration có RLS, thêm chuỗi i18n...) **chưa tạo**. Xem [`checklists.md`](checklists.md) mục "Skills sẽ tạo sau".
