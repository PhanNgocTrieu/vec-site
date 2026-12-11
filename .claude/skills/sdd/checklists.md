# Checklist duyệt

Dùng khi duyệt từng tài liệu. Người viết (AI agent) tự kiểm trước khi trình duyệt.

## Spec

- [ ] Mục tiêu rõ; có phần "Ngoài phạm vi".
- [ ] Mọi khái niệm nghiệp vụ mới đều được định nghĩa (bằng cả tiếng Anh và tiếng Việt nếu hiển thị song ngữ).
- [ ] Mỗi user story có mức ưu tiên và tiêu chí chấp nhận *Given / When / Then* kiểm chứng được.
- [ ] Có trường hợp biên: dữ liệu trống, trùng, quyền không đủ, thao tác đồng thời, lỗi mạng.
- [ ] Quyền: ai được xem, ai được sửa, ai không được gì. Khớp với ma trận quyền ở `001-foundation/spec.md`.
- [ ] Dữ liệu cá nhân, tài chính: đã nêu yêu cầu bảo vệ, nhật ký, không xóa cứng (nếu áp dụng).
- [ ] Song ngữ: nội dung nào cần hai ngôn ngữ.
- [ ] Không có chi tiết kỹ thuật (tên bảng, thư viện).
- [ ] Câu hỏi mở được liệt kê; không còn câu hỏi chặn khi chuyển sang "Đã duyệt".

## Plan

- [ ] Mỗi quyết định kỹ thuật có lý do và phương án đã loại.
- [ ] Mọi bảng mới có RLS và nhật ký (nếu chứa dữ liệu quan trọng).
- [ ] Kiểm tra quyền ở cả DB và server.
- [ ] Không dùng secret ở phía client.
- [ ] Dữ liệu giả chỉ nằm trong `fake-data/`.
- [ ] Có chiến lược test cho từng tiêu chí chấp nhận.
- [ ] Điểm chưa chắc chắn được đưa thành spike kèm phương án dự phòng.
- [ ] Bảng đối chiếu user story → phần plan đầy đủ.
- [ ] Phù hợp với `CLAUDE.md`; nếu cần đổi nguyên tắc chung thì nêu rõ và sửa `CLAUDE.md`.

## Tasks

- [ ] Thứ tự hợp lý: khung → spike → database → ứng dụng → deploy.
- [ ] Mỗi task đủ nhỏ (một PR) và có tiêu chí hoàn thành kiểm chứng được.
- [ ] Ghi rõ dịch vụ bên ngoài cần cho từng task; có bảng chuẩn bị theo thời điểm.
- [ ] Bảng đối chiếu user story → task đầy đủ.

## Trước khi đánh dấu một task là xong

- [ ] Tiêu chí hoàn thành đạt.
- [ ] `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, test liên quan chạy qua (định dạng: thụt lề 4 dấu cách, xem skill `code-style`).
- [ ] Chuỗi giao diện mới có trong cả `en.json` và `vi.json`.
- [ ] Không có dữ liệu thật hay secret trong code, test, log.
- [ ] Tài liệu bị ảnh hưởng (plan, README, CLAUDE.md) đã cập nhật.

## Skills sẽ tạo sau

Chưa đủ cơ sở để tạo vì chưa có code mẫu. Tạo khi các task tương ứng xong, dựa trên code thật:

| Skill dự kiến | Tạo sau task | Nội dung |
|---|---|---|
| `db-migration` | T008–T014 | Thêm bảng mới kèm RLS, trigger nhật ký, pgTAP test theo đúng mẫu đã dùng |
| `add-permission` | T011–T012 | Thêm quyền mới, gán cho chức vụ/nhiệm vụ, cập nhật ma trận quyền và test |
| `i18n-strings` | T016 | Thêm chuỗi giao diện song ngữ đúng cấu trúc `messages/` |
| `admin-page` | T019–T021 | Thêm trang admin mới: kiểm tra quyền, menu, layout, e2e test |
| `fake-data` | T010 | Thêm dữ liệu giả đúng quy ước `fake-data/` |
| `deploy` | T029–T031 | Quy trình deploy staging và production, kiểm tra sau deploy |

Đã tạo:

| Skill | Ngày | Nội dung |
|---|---|---|
| `code-style` | 2026-12-04 | Thụt lề 4 dấu cách, Prettier là chuẩn duy nhất; chạy `pnpm format` sau khi sửa, `pnpm format:check` trước khi đánh dấu task |
