# 2. Nguồn gốc: SDD kế thừa từ đâu

SDD không phải ý tưởng mới hoàn toàn. Nó gom lại các thực hành đã được kiểm chứng trong nhiều thập kỷ, rồi được "hồi sinh" mạnh từ 2025 khi AI agent viết code trở nên phổ biến. Biết nguồn gốc giúp bạn hiểu **vì sao** mỗi phần trong spec, plan, tasks tồn tại.

## 2.1 Dòng thời gian

| Thời điểm | Ý tưởng | Đóng góp cho SDD |
|---|---|---|
| Thập niên 1970–1990 | **Kỹ thuật yêu cầu** (requirements engineering), chuẩn IEEE 830 (1998) về tài liệu đặc tả yêu cầu phần mềm (SRS); nay là ISO/IEC/IEEE 29148 | Yêu cầu phải rõ ràng, nhất quán, kiểm chứng được, truy vết được |
| 1986–1992 | **Design by Contract** (Bertrand Meyer, ngôn ngữ Eiffel) | Tiền điều kiện, hậu điều kiện, bất biến: đặc tả chính xác hành vi |
| Cuối 1990 | **Extreme Programming (XP)**: user story, spike, test-first | Yêu cầu nhỏ theo góc nhìn người dùng; thử nghiệm sớm điểm chưa chắc chắn |
| 2001 | Mẫu user story "As a…, I want…, so that…" (nhóm Connextra) | Cấu trúc câu yêu cầu có vai trò, nhu cầu, lợi ích |
| 2003 | **INVEST** (Bill Wake) | Tiêu chuẩn của một story/task tốt (chương 7) |
| 2003 | **TDD** (Kent Beck, *Test-Driven Development: By Example*) | Viết test trước, test là đặc tả hành vi ở mức code |
| ~2006 | **BDD** (Dan North): Given / When / Then; sau đó Gherkin, Cucumber | Tiêu chí chấp nhận viết bằng ngôn ngữ tự nhiên, kiểm thử được |
| 2009 | **EARS** (Alistair Mavin và cộng sự, Rolls-Royce) | Mẫu câu yêu cầu ít mơ hồ (chương 5) |
| 2011 | **Specification by Example** (Gojko Adzic) | Đặc tả bằng ví dụ cụ thể thay vì mô tả trừu tượng |
| 2011 | **ADR**: Architecture Decision Record (Michael Nygard) | Ghi mỗi quyết định kiến trúc kèm bối cảnh và hệ quả (chương 6) |
| Từ lâu đến nay | **RFC / design doc**: IETF RFC, Python PEP, Rust RFC, design doc ở các công ty lớn | Viết đề xuất, xin ý kiến, duyệt rồi mới làm |
| 2010s | **API-first / contract-first**: OpenAPI, GraphQL schema, Protocol Buffers | Hợp đồng giao tiếp viết trước, code hai phía tuân theo |
| 2025 trở đi | **SDD cho AI agent**: GitHub Spec Kit, AWS Kiro, Tessl… (chương 11) | Spec, plan, tasks thành ngữ cảnh và "lan can" cho agent |

## 2.2 Mỗi phần của SDD đến từ đâu

| Phần trong SDD | Kế thừa từ |
|---|---|
| User story có ưu tiên | XP, Scrum, Connextra |
| Tiêu chí chấp nhận Given/When/Then | BDD |
| Câu yêu cầu dạng "When…, the system shall…" | EARS |
| Ví dụ cụ thể trong spec | Specification by Example |
| Bảng quyết định kỹ thuật kèm phương án đã loại | ADR, design doc |
| Spike | XP |
| Task nhỏ, kiểm chứng được | INVEST, TDD |
| Cổng duyệt trước khi làm | RFC, design review |
| "Hiến pháp" dự án (constitution, CLAUDE.md) | Coding guidelines, engineering principles |
| Truy vết yêu cầu → thiết kế → task → test | Requirements traceability matrix |

## 2.3 Vì sao SDD "hồi sinh" cùng AI agent

Trước AI, nhiều nhóm bỏ bớt tài liệu vì chi phí viết cao và người làm có thể hỏi nhau. Với AI agent:

1. **Agent không có trí nhớ dài hạn** giữa các phiên. Tài liệu là trí nhớ ngoài.
2. **Agent làm theo đúng chữ** của chỉ dẫn, và tự lấp chỗ trống bằng phỏng đoán. Chỉ dẫn mơ hồ dẫn tới code "hợp lý nhưng sai".
3. **Viết code trở nên rẻ**, nên tỷ trọng công sức dịch chuyển sang việc xác định *đúng cái cần làm* và *kiểm chứng kết quả*.
4. **Agent viết tài liệu cũng nhanh**: con người chuyển vai từ người viết sang **người duyệt**, làm chi phí SDD giảm mạnh.

Ngắn gọn: "vibe coding" (nhắn một câu, nhận code, sửa đến khi chạy) ổn cho prototype; với hệ thống sống lâu, SDD cho agent một bản đồ thay vì để nó đoán đường.

## Tự kiểm tra

1. Given/When/Then đến từ phong trào nào? EARS dùng để làm gì?
2. ADR ghi lại những gì? Vì sao "phương án đã loại" quan trọng?
3. Nêu ba lý do SDD trở nên phổ biến trở lại khi có AI agent.

## Đọc thêm

- Dan North, "Introducing BDD" (2006).
- Gojko Adzic, *Specification by Example* (2011).
- Michael Nygard, "Documenting Architecture Decisions" (2011).
- Alistair Mavin và cộng sự, "Easy Approach to Requirements Syntax (EARS)" (IEEE RE 2009).
- Birgitta Böckeler, "Understanding Spec-Driven-Development: Kiro, spec-kit, and Tessl" (martinfowler.com, 2025).
