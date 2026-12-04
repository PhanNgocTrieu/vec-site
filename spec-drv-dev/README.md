# Spec-Driven Development (SDD)

Thư mục này chứa mọi tài liệu về Spec-Driven Development, tách làm hai phần rõ ràng:

| Thư mục | Nội dung | Phụ thuộc dự án? |
|---|---|---|
| [`knowledge/`](knowledge/README.md) | Kiến thức SDD chung: khái niệm, nguyên tắc, chu trình, cách viết spec/plan/tasks, làm việc với AI agent, công cụ, mẫu chung. Để **học** và dùng lại cho dự án khác. | Không |
| [`vec-site/`](vec-site/README.md) | Quy trình SDD **áp dụng** cho dự án Vision English Church: đường dẫn, checklist, mẫu tài liệu, skill, bài học. AI agent và người làm dự án đọc phần này. | Có |

## Cấu trúc

```
spec-drv-dev/
  README.md                 ← tệp này (mục lục)
  knowledge/                ← kiến thức chung
    README.md               ← lộ trình học
    01-...md … 10-...md     ← các chương
    glossary.md             ← thuật ngữ
    templates/              ← mẫu chung (spec, plan, tasks, ADR, constitution)
  vec-site/                 ← áp dụng cho dự án này
    README.md               ← quy trình của dự án
    checklists.md           ← checklist duyệt
    lessons-learned.md      ← bài học rút ra
    templates/              ← mẫu spec, plan, tasks của dự án
```

## Quy tắc đặt tài liệu

- Điều gì **đúng với mọi dự án** (khái niệm, nguyên tắc, kỹ thuật viết) → `knowledge/`.
- Điều gì **chỉ đúng với dự án này** (tên lệnh `pnpm`, RLS, `fake-data/`, số task, skill cụ thể) → `vec-site/`.
- `vec-site/` được phép dẫn link sang `knowledge/` để giải thích "vì sao"; `knowledge/` chỉ nhắc tới vec-site như **ví dụ minh họa**, không phụ thuộc vào nó.
- Khi bắt đầu dự án mới: sao chép `knowledge/templates/` thành `<ten-du-an>/templates/` rồi chỉnh theo stack của dự án đó.
