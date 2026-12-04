# 4. Chu trình và các tài liệu

## 4.1 Bức tranh tổng thể

```
 ┌──────────────────────────────────────────────────────────────┐
 │ Constitution (hiến pháp dự án)                               │
 │ nguyên tắc chung, stack, quy ước, bảo mật: áp cho MỌI feature│
 └──────────────────────────────┬───────────────────────────────┘
 ┌──────────────────────────────▼───────────────────────────────┐
 │ Roadmap: mục tiêu, phạm vi, thứ tự feature, quyết định chung │
 └──────────────────────────────┬───────────────────────────────┘
                                │  (cho mỗi feature)
                                ▼
 ┌────────┐ duyệt ┌────────┐ duyệt ┌────────┐ duyệt ┌───────────┐   ┌─────────┐
 │ Spec   │──────►│ Plan   │──────►│ Tasks  │──────►│ Implement │──►│ Verify  │
 │ cái gì │       │ làm sao│       │ chia   │       │ từng task │   │ & đóng  │
 └───▲────┘       └───▲────┘       └───▲────┘       └─────┬─────┘   └─────────┘
     └────────────────┴────────────────┴───── thay đổi ◄──┘
                (sửa từ tài liệu cao nhất bị ảnh hưởng trở xuống)
```

Có hai tầng:

- **Tầng dự án** (viết một lần, sửa khi cần): constitution, roadmap.
- **Tầng feature** (lặp lại cho mỗi feature): spec → plan → tasks → implement → verify.

## 4.2 Các tài liệu

| Tài liệu | Trả lời | Người đọc chính | Độ bền |
|---|---|---|---|
| **Constitution** | Luật chung nào luôn đúng? (stack, bảo mật, quy ước code, quy trình) | Mọi người, AI agent ở **mỗi** phiên | Rất ổn định |
| **Roadmap** | Làm gì, cho ai, theo thứ tự nào? Đã chốt gì, còn gì mở? | Chủ dự án, người tài trợ | Cập nhật mỗi phase |
| **Spec** | Feature này cần gì? Thế nào là xong? | Người duyệt nghiệp vụ, tester | Sống cùng feature |
| **Plan** | Xây bằng cách nào? Vì sao? | Developer, AI agent | Sống cùng feature |
| **Tasks** | Làm theo thứ tự nào? Mỗi bước kiểm chứng ra sao? | Người thực hiện | Hết giá trị khi feature xong (giữ làm lịch sử) |

Tên gọi khác nhau tùy công cụ:

| Khái niệm | GitHub Spec Kit | AWS Kiro | vec-site |
|---|---|---|---|
| Constitution | `constitution.md` | steering files | `CLAUDE.md` |
| Spec | `spec.md` | `requirements.md` | `spec.md` |
| Plan | `plan.md` | `design.md` | `plan.md` |
| Tasks | `tasks.md` | `tasks.md` | `tasks.md` |

## 4.3 Từng bước

### Bước 0: Constitution và roadmap

Làm một lần đầu dự án. Constitution chứa **những điều không thương lượng**: ngôn ngữ, framework, quy tắc bảo mật, quy ước đặt tên, định dạng, cách test. Nó ngắn (vài trăm dòng) vì AI agent đọc nó mỗi phiên.

Roadmap chứa bối cảnh, mục tiêu, ngoài phạm vi, các phase và feature đánh số, **quyết định đã chốt** và **câu hỏi mở**.

**Mẹo**: trước khi viết roadmap, hỏi những câu quyết định phạm vi: quy mô người dùng, chức năng bắt buộc, ràng buộc pháp lý, ngân sách, ai vận hành. Trả lời sai một câu ở đây làm lệch mọi thứ phía sau.

### Bước 1: Spec

Viết "cái gì và tại sao" cho một feature (chương 5). Kết thúc khi: không còn câu hỏi mở **chặn**, người duyệt đồng ý.

### Bước 2: Plan

Viết "làm thế nào" (chương 6). Gồm quyết định kỹ thuật, mô hình dữ liệu, luồng xử lý, chiến lược test, rủi ro và spike.

### Bước 3: Tasks

Chia plan thành danh sách việc nhỏ có thứ tự, mỗi việc kiểm chứng được độc lập (chương 7).

### Bước 4: Implement

Làm **task chưa xong đầu tiên**, không nhảy cóc. Mỗi task: làm → chạy test → đạt tiêu chí → đánh dấu xong. Gặp vấn đề với spec/plan thì dừng và quay lại bước tương ứng.

### Bước 5: Verify và đóng feature

- Mọi task xong; mọi tiêu chí chấp nhận có test tương ứng.
- CI qua; đã triển khai.
- Roadmap cập nhật trạng thái; ghi bài học rút ra.

## 4.4 Cổng duyệt

Mỗi mũi tên "duyệt" là một cổng. Ở mỗi cổng, người duyệt dùng **checklist** (xem ví dụ thực tế ở [`../vec-site/checklists.md`](../vec-site/checklists.md)) chứ không chỉ "đọc qua thấy ổn".

Người viết (thường là AI agent) **tự chạy checklist trước** khi trình duyệt. Duyệt tốt hơn khi có câu hỏi cụ thể: "Tiêu chí US2.3 có đúng ý anh không?" hiệu quả hơn "Anh xem spec giúp em".

## 4.5 Trạng thái tài liệu

Mỗi tài liệu có dòng trạng thái ở đầu để ai mở ra cũng biết có được dùng làm căn cứ hay chưa:

| Trạng thái | Ý nghĩa |
|---|---|
| Bản nháp vX.Y, chờ duyệt | Đang thảo luận; **chưa** được dùng làm căn cứ |
| Đã duyệt vX.Y (ngày) | Căn cứ cho bước tiếp theo |
| Đang thực hiện | (tasks) đã có task xong |
| Hoàn thành (ngày) | Feature đã lên production |
| Thay thế bởi … | Tài liệu cũ, giữ làm lịch sử |

Đánh **phiên bản** (v0.1, v0.2, v1.0…) mỗi khi sửa nội dung đáng kể, kèm một dòng lý do. Sửa tài liệu đã duyệt → phần bị sửa quay lại "chờ duyệt".

## 4.6 Tổ chức thư mục điển hình

```
<constitution>.md            ← CLAUDE.md, AGENTS.md, constitution.md…
specs/
  000-roadmap.md
  001-<feature>/
    spec.md
    plan.md
    tasks.md
    (research.md, data-model.md, contracts/ … nếu cần)
  002-<feature>/
```

Đánh số feature theo thứ tự roadmap giúp sắp xếp tự nhiên và gọi tắt ("feature 004").

## 4.7 Định nghĩa "Hoàn thành" (Definition of Done)

Thống nhất từ đầu dự án và ghi vào constitution hoặc tài liệu quy trình. Thường gồm: tasks xong, test cho mọi tiêu chí chấp nhận, CI qua, đã deploy, tài liệu liên quan cập nhật. DoD rõ ràng giúp tránh tình trạng "xong 90%" kéo dài mãi.

## Tự kiểm tra

1. Constitution khác roadmap ở điểm nào? Vì sao constitution cần ngắn?
2. Vì sao tài liệu "Bản nháp" không được dùng làm căn cứ cho bước sau?
3. Kể tên tài liệu tương ứng với "plan" trong Kiro.
4. Viết Definition of Done cho một dự án nhỏ của bạn (4–6 dòng).
