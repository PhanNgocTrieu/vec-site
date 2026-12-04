# Kiến thức Spec-Driven Development

Bộ tài liệu tự học về Spec-Driven Development (SDD), viết độc lập với mọi dự án. Phần áp dụng cụ thể cho dự án Vision English Church nằm ở [`../vec-site/`](../vec-site/README.md) và được dùng làm ví dụ thật ở vài chỗ.

## Lộ trình học

Đọc theo thứ tự. Cuối mỗi chương có mục **Tự kiểm tra**: trả lời được thì sang chương sau.

| # | Chương | Học được gì | Thời gian |
|---|---|---|---|
| 1 | [Giới thiệu](01-introduction.md) | SDD là gì, giải quyết vấn đề gì, khi nào **không** nên dùng | 15 phút |
| 2 | [Nguồn gốc](02-origins.md) | Các ý tưởng SDD kế thừa: requirements, BDD, TDD, ADR, RFC | 15 phút |
| 3 | [Nguyên tắc cốt lõi](03-principles.md) | 8 nguyên tắc làm nên SDD | 15 phút |
| 4 | [Chu trình và tài liệu](04-lifecycle.md) | Constitution → spec → plan → tasks → implement, cổng duyệt, trạng thái | 20 phút |
| 5 | [Viết spec](05-writing-specs.md) | User story, tiêu chí chấp nhận, Given/When/Then, EARS, trường hợp biên | 40 phút |
| 6 | [Viết plan](06-writing-plans.md) | Quyết định kỹ thuật, ADR, spike, truy vết | 30 phút |
| 7 | [Chia tasks](07-breaking-into-tasks.md) | Lát cắt dọc, INVEST, tiêu chí hoàn thành, thứ tự | 30 phút |
| 8 | [Quản lý thay đổi](08-change-management.md) | Sửa từ trên xuống, phiên bản, chống "lệch spec" | 20 phút |
| 9 | [SDD với AI agent](09-sdd-with-ai-agents.md) | Vì sao SDD hợp với AI, ngữ cảnh, skill, phiên làm việc, kiểm soát | 30 phút |
| 10 | [Sai lầm thường gặp](10-anti-patterns.md) | Anti-pattern và cách tránh | 20 phút |
| 11 | [Công cụ và hệ sinh thái](11-tools-and-ecosystem.md) | Spec Kit, Kiro, Tessl, OpenSpec, BMAD; so sánh | 20 phút |
| | [Thuật ngữ](glossary.md) | Tra cứu nhanh | |
| | [Mẫu chung](templates/) | Spec, plan, tasks, ADR, constitution | |

## Ví dụ xuyên suốt

Các chương 5 đến 8 dùng chung một ví dụ nhỏ để dễ theo dõi: **"Đăng ký tham dự sự kiện"** cho website của một câu lạc bộ. Khách xem sự kiện, điền tên và email để đăng ký; sự kiện có giới hạn số chỗ; quản trị viên xem danh sách người đăng ký.

## Cách học hiệu quả

1. Đọc chương 1 đến 4 một lượt để có bức tranh tổng thể.
2. Với chương 5 đến 7: đọc xong thì **tự viết** spec, plan, tasks cho ví dụ xuyên suốt (hoặc một feature nhỏ của bạn) bằng [mẫu chung](templates/), rồi so với ví dụ trong chương.
3. Mở một feature thật trong `specs/` của dự án vec-site, đối chiếu với kiến thức vừa học: chỗ nào làm đúng, chỗ nào có thể làm tốt hơn.
4. Đọc chương 9 và 10 sau khi đã thực hành ít nhất một vòng; lúc đó các sai lầm sẽ "quen mặt" hơn.
