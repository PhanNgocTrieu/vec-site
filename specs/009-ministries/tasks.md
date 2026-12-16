# 009: Mục vụ: Tasks

> Spec: [spec.md](spec.md) (đã duyệt v0.2) · Plan: [plan.md](plan.md) (đã duyệt 2026-12-16)
> Cập nhật: 2026-12-16

## Cách dùng

- Làm theo thứ tự. Mỗi task là một PR nhỏ, hoặc gộp tối đa 3 task vào một PR.
- Chỉ đánh dấu `[x]` khi tiêu chí hoàn thành đạt và test liên quan chạy qua.
- Phát hiện spec hoặc plan sai: dừng lại, sửa tài liệu trước.
- Sau mỗi migration: `pnpm db:reset`, `pnpm db:test`, `pnpm db:types`.
- Mọi task có giao diện: `pnpm check:ui` trên trang mới và một trang dùng chung khung, tiếng Anh (`sysadmin`, `secretary`, `leader`) và tiếng Việt (`deacon`, thêm `--mobile`). Chạy e2e đầy đủ trước khi merge.

## Chuẩn bị dịch vụ theo thời điểm

| Khi bắt đầu | Bạn cần chuẩn bị |
|---|---|
| Mọi task | Không cần gì: chỉ Supabase local |

---

## A. Database

- [x] **T001: Kế hoạch, hoạt động, việc, người được giao, ghi chú (D1–D8, D15, D16)**
  - Migration `ministry_plans`: quyền mới (plan 3.2); bảng `ministry_plans`, `plan_activities`, `plan_tasks`, `plan_task_assignees`, `plan_task_notes`; trigger (đặt `plan_id`, nhóm lưu trữ, người được giao active có `admin.access`, `version`, `set_updated_at`); hàm `plan_group_ids()`, `my_plan_ids()`, `can_edit_plan()`, `can_view_plan()`, `set_task_status()`, `add_task_note()`, `plan_progress()`, `plan_calendar()`; RLS; nhật ký (ghi chú không kèm nội dung).
  - pgTAP `50-ministry-plans.test.sql`.
  - Xong 2026-12-16. Migration `20261216100000_ministry_plans.sql`. Thêm so với plan: `is_admin_profile()`, `plan_group_plan_ids()`, `visible_plan_ids()`, `plan_group_is_open()`, `is_task_assignee()`; hàm đọc có tên người (`plan_overview()`, `plan_task_list()`, `task_note_thread()`, `assignable_profiles()`), vì người dùng không đọc được `profiles` của người khác. Chính sách đọc `ministry_plans` xét nhóm của chính dòng (không tra lại bảng), để `insert … returning` qua được. Rủi ro 1 (hiệu năng RLS) chưa đo được trên dữ liệu giả nhỏ: đo lại khi có dữ liệu thật. Cập nhật ma trận quyền trong `01-roles-and-permissions`, `04-permission-functions`, `16-members-audit`.
  - **Hoàn thành khi**: pgTAP chứng minh: Head Unit và Core Team Leader sửa mọi nhóm; Core Team chỉ nhóm báo cáo cho mình (ban ngành và nhóm nhỏ); Trưởng/Phó chỉ nhóm mình; người khác bị từ chối kể cả gọi thẳng; người được giao chỉ thấy chương trình của mình và chỉ đổi trạng thái; `blocked` thiếu ghi chú → `22023`; giao cho tài khoản không active hoặc không có `admin.access` bị từ chối; nhóm lưu trữ → `55000`; `version` tăng; `plan_progress` đúng số quá hạn, đang chờ; nhật ký ghi chú không có nội dung.

- [x] **T002: Thăm viếng (D11, D12, D17)**
  - Migration `visits`: bảng `visits`; `visit_person_ids()`, `visit_overview()`; trigger phạm vi và `visited_on`; RLS; nhật ký. Migration `erase_person_visits`: mở rộng `erase_person()`.
  - pgTAP `51-visits.test.sql`.
  - Xong 2026-12-16. Migration `20261216110000_visits.sql`, `20261216120000_erase_person_visits.sql`. Thêm so với plan: `visit_list()` (có tên người, vì người đi thăm không đọc được `people`), `visit_candidates()` (chọn người trong phạm vi, tìm tên không dấu). Người đi thăm không đổi người, người được thăm, ngày dự kiến, không xóa lần thăm; về trạng thái khác "Đã thăm" thì ngày thăm tự xóa.
  - **Hoàn thành khi**: Head Unit, Core Team Leader lập cho mọi người; Core Team chỉ thành viên nhóm báo cáo cho mình; Trưởng/Phó chỉ thành viên nhóm mình (người ngoài nhóm → `42501`); người đi thăm thấy và cập nhật lần thăm của mình; `visited` thiếu ngày hoặc ngày sau hôm nay bị từ chối; Thủ quỹ, Media, Thư ký không thấy gì; xóa theo yêu cầu xóa lần thăm và bỏ `person_id` khỏi nhật ký.

- [x] **T003: Việc của tôi, dữ liệu giả (D13; plan mục 6)**
  - Migration `my_work`: `my_work()`, `my_overdue_count()`.
  - `fake-data/seed/13-ministries.sql`; cập nhật `fake-data/README.md`, `fake-data/tai-khoan-thu.md`.
  - pgTAP `52-my-work.test.sql`.
  - Xong 2026-12-16. Migration `20261216130000_my_work.sql`; seed `13-ministries.sql` (id `77777777-…`). Thêm: `pnpm check:no-fake-data` đếm cả chương trình và lần thăm giả (`FAKE_MINISTRY_IDS` trong `scripts/ops.mts`). 1228 test pgTAP qua.
  - **Hoàn thành khi**: `my_work()` chỉ trả việc chưa xong và lần thăm chưa xong của chính mình; `my_overdue_count()` đúng với dữ liệu giả; `pnpm db:reset` nạp seed không lỗi; toàn bộ pgTAP qua.

## B. Giao diện

- [x] **T004: Trang Kế hoạch và menu Mục vụ (US1, US3; D10, D14)**
  - `src/lib/validation/ministries.ts`, `src/lib/ministries/pinned.ts`; `/admin/plans` (bộ lọc nhóm trong địa chỉ, Đang chạy / Đã qua, thẻ có tiến độ), `/admin/plans/new`; link "Kế hoạch" trên trang nhóm; `nav-items.ts`: nhóm `ministries` trong Hội Thánh (Kế hoạch, Lịch, Thăm viếng), `myTasks` trong Cá nhân; chuỗi `en`/`vi`.
  - Xong 2026-12-16. Menu: nhóm `ministries` trong Hội Thánh, mục Kế hoạch (mọi người dùng quản trị). Mục Lịch, Thăm viếng và Việc của tôi thêm cùng trang của chúng (T006–T008), để menu không trỏ tới trang chưa có. Link "Kế hoạch" trên trang nhóm chỉ hiện khi người dùng xem được kế hoạch của nhóm đó (`plan_groups()`). Hàm đọc dùng chung chuyển vào `src/lib/ministries/data.ts`. Test: `tests/unit/ministries.test.ts`, `nav-items.test.ts`, e2e `plans.spec.ts`, `admin-shell.spec.ts` (thêm Kế hoạch vào menu từng tài khoản).
  - **Hoàn thành khi**: Vitest schema và thứ tự `PINNED_MINISTRIES`; `nav-items.test.ts` cập nhật; e2e: Trưởng ban Thờ Phượng (`secretary`) tạo chương trình, thấy khi chọn ban; người không có quyền không thấy nút tạo và server action từ chối; `check:ui` sạch.

- [x] **T005: Trang chương trình: hoạt động, việc, tiến độ, ghi chú (US1, US2; D5, D6, D8)**
  - `/admin/plans/[id]`: sửa chương trình, thêm/sửa/xóa hoạt động và việc (xác nhận khi xóa), chọn người được giao (người dùng quản trị đang hoạt động), đổi trạng thái (Đang chờ bắt buộc ghi chú), luồng ghi chú, tiến độ chung và theo người, cảnh báo "không còn phụ trách", báo "đã có người đổi" khi lệch `version`.
  - Xong 2026-12-16. Tên trạng thái theo spec: Cần làm, Đang làm, Đang chờ, Xong, Hủy. Nút Sửa, Xóa, Thêm việc, Ghi chú và ô Tình trạng có tên kèm tên việc cho trình đọc màn hình. Sửa `plan_group_is_open()`: chương trình đang bị xóa (xóa theo dây chuyền hoạt động, việc) không còn bị coi là nhóm lưu trữ; thêm 1 test pgTAP. Báo "đã có người đổi" (`version`) có trong server action, chưa có e2e riêng.
  - **Hoàn thành khi**: e2e: giao việc cho `media`; `media` mở được chương trình đó nhưng không mở được chương trình khác của ban; Đang chờ không ghi chú → báo lỗi; ghi chú hiện tên và giờ; tiến độ đổi sau khi xong việc; `check:ui` sạch (máy tính, điện thoại).

- [ ] **T006: Lịch theo dõi (US4; D9)**
  - `src/lib/ministries/calendar.ts`; `/admin/plans/calendar?month=`: lưới tháng, dải màu theo nhóm (`--org-1`…`--org-6`), cảnh báo chồng ngày cùng người phụ trách; dưới `md` là danh sách theo ngày; lịch trống có hướng dẫn.
  - **Hoàn thành khi**: Vitest chia dải theo tuần (qua tháng, qua tuần, chồng ngày); e2e: Core Team Leader thấy chương trình mọi nhóm, Trưởng nhóm chỉ thấy nhóm mình, bấm dải mở chương trình; `check:ui --mobile` không cuộn ngang.

- [ ] **T007: Thăm viếng (US5; D11, D12)**
  - `/admin/visits` (bộ lọc nhóm, trạng thái, hình thức, lâu chưa được thăm), `/admin/visits/new`, `/admin/visits/[id]`; lời nhắc nội dung riêng tư ghi ở ghi chú thăm viếng `004`.
  - **Hoàn thành khi**: e2e: `deacon` lập lần thăm cho thành viên Sơn Trà, `leader` lập cho thành viên Hải Châu và không chọn được người ngoài nhóm; người đi thăm đánh dấu Đã thăm với ngày; lọc "lâu chưa được thăm" thấy người của dữ liệu giả; `check:ui` sạch.

- [ ] **T008: Việc của tôi (US6; D13)**
  - `src/lib/ministries/buckets.ts`; `/admin/my-tasks`: nhóm Quá hạn, Hôm nay, Tuần này, Sau đó; đổi trạng thái và thêm ghi chú ngay trên dòng; trạng thái trống; số quá hạn trên menu (layout gọi `my_overdue_count()`).
  - **Hoàn thành khi**: Vitest chia nhóm theo giờ Việt Nam (gần nửa đêm, Chủ Nhật cuối tuần); e2e: `media` thấy việc được giao và lần thăm, đổi sang Đang làm, Trưởng ban thấy cập nhật; số quá hạn hiện trên menu; `check:ui` sạch (điện thoại trước).

## C. Tài liệu

- [ ] **T009: Tài liệu và roadmap**
  - README (mục Mục vụ: trang, ai làm gì); hướng dẫn tiếng Việt `docs/ministries/huong-dan-muc-vu.md` cho Trưởng ban và Core Team; `CLAUDE.md` (quyền `ministries.*`, `visits.*`); roadmap trạng thái `009`; ma trận quyền `001`.
  - **Hoàn thành khi**: nhãn trong hướng dẫn khớp `messages/vi.json`; `pnpm format:check` sạch.

---

## Đối chiếu user story

| User story | Tasks |
|---|---|
| US1 Chương trình và hoạt động | T001, T004, T005 |
| US2 Giao việc và tiến độ | T001, T005 |
| US3 Trang Kế hoạch chung | T004 |
| US4 Lịch theo dõi | T001, T006 |
| US5 Thăm viếng | T002, T007 |
| US6 Việc của tôi | T003, T008 |
| Trường hợp biên | T001 (nhóm lưu trữ, version, không còn phụ trách), T002 (xóa theo yêu cầu) |
