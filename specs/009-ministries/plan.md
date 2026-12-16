# 009: Mục vụ: Plan kỹ thuật

> Trạng thái: **Đã duyệt** (2026-12-16)
> Spec: [spec.md](spec.md) (đã duyệt v0.2, 2026-12-16)

Tài liệu này mô tả **cách làm**. Tên bảng, hàm, file viết bằng tiếng Anh. Dùng lại nền của `001`, `004`, `005`, `010`:

- quyền: `has_permission()`, `my_person_id()`, `led_group_ids()`, đường báo cáo `groups.reports_to_person_id` (như `attendance_group_ids()` của `005` D6);
- nhật ký: `audit.log_change()` và `audit.table_permissions`;
- server: `requirePermission()`, `requireActiveUser()`, `checkPermission()`;
- chống ghi đè: cột `version` (`004` D7);
- xóa theo yêu cầu: mở rộng `erase_person()` (như `005` D9);
- giờ Việt Nam: `attendance_today()` của `005` (ngày theo `Asia/Ho_Chi_Minh`);
- giao diện: các thành phần của `010` (`PageHeader`, `DataTableCard`, `PersonCell`, `StatusBadge`, `EmptyState`, `DoneToast`), menu gọn `010` US7.

## 1. Quyết định kỹ thuật chính

| # | Quyết định | Lý do | Phương án đã loại |
|---|---|---|---|
| D1 | **Ba tầng kế hoạch**: `ministry_plans` (chương trình, thuộc một nhóm) → `plan_activities` (hoạt động) → `plan_tasks` (việc). Mỗi việc có `plan_id` (lặp lại từ hoạt động, trigger giữ đúng) để RLS và đếm tiến độ không phải nối qua hoạt động. | Đúng ba khái niệm của spec. `plan_id` trên việc làm chính sách RLS đơn giản và nhanh. | Một bảng cây chung (cha/con): khó ràng buộc, khó đọc. |
| D2 | **Việc giao cho người dùng quản trị** (spec câu 1): bảng `plan_task_assignees (task_id, profile_id)`. Trigger chỉ nhận tài khoản `active` có `admin.access` (khi `007` thêm tài khoản tín hữu, họ không được giao việc). Không có cột người trong danh sách Hội Thánh. | Spec v0.2: chỉ giao cho người chịu trách nhiệm có tài khoản; "Việc của tôi" đọc theo `auth.uid()`, không cần tài khoản gắn hồ sơ. | Giao theo `people`: phải gắn hồ sơ mới thấy việc, và giao được cho người không có tài khoản (spec đã bỏ). |
| D3 | **Phạm vi nhóm** gom vào hàm `plan_group_ids()` (nhóm mình **sửa** kế hoạch được):<br>• `ministries.manage_all` (Head Unit, Core Team Leader): mọi nhóm;<br>• `ministries.manage_reporting` (Core Team): nhóm có `reports_to_person_id` là mình, **cả ban ngành lẫn nhóm nhỏ**;<br>• Trưởng/Phó: `led_group_ids()` (không cần mã quyền, như điểm danh `005` D5). | Spec bảng Quyền. Cùng cách tính với `attendance_group_ids()`. | Dùng `managed_group_ids()` của `004`: chỉ có ban ngành, thiếu nhóm nhỏ và Trưởng/Phó. |
| D4 | **Xem một chương trình**: nhóm thuộc `plan_group_ids()`, **hoặc** mình được giao ít nhất một việc trong chương trình đó (hàm `my_plan_ids()`). Người được giao chỉ thấy chương trình đó, kể cả việc của người khác trong chương trình (để biết tiến độ chung), không thấy chương trình khác của nhóm. | Spec bảng Quyền v0.2. | Cho cả nhóm xem: spec không yêu cầu, người được giao có thể ở ban khác. |
| D5 | **Ghi**:<br>• Người sửa được (D3): sửa thẳng chương trình, hoạt động, việc, người được giao qua RLS. Trigger chặn khi nhóm đã lưu trữ (`55000`).<br>• Người được giao: chỉ đổi trạng thái việc qua hàm `set_task_status(task, status, version, note)`. Sang `blocked` (Đang chờ) **bắt buộc** có ghi chú; hàm thêm ghi chú vào luồng trong cùng giao dịch.<br>• Ghi chú vấn đề: bảng `plan_task_notes`, ai xem được việc thì thêm được; không sửa, không xóa (như bình luận nhóm `004`). | Spec US2. Người được giao không sửa được tên, hạn, người được giao: chỉ cập nhật tiến độ. Kiểm ở database thì gọi thẳng API cũng không vượt được. | Cho người được giao `update` qua RLS với giới hạn cột: Postgres không giới hạn cột theo từng người trong chính sách. |
| D6 | **Chống ghi đè**: cột `version` trên `ministry_plans`, `plan_activities`, `plan_tasks`, `visits`; trigger tăng `version` mỗi lần sửa (như `people`, `004` D7). Server action cập nhật kèm `.eq("version", đã đọc)` (như sự kiện `005`); không dòng nào đổi → giao diện báo "đã có người đổi, tải lại". `set_task_status()` nhận `p_version` và trả `40001` khi lệch. | Spec: hai người sửa cùng một việc. Mẫu có sẵn. | |
| D7 | **Trạng thái**: chương trình `active`, `done`, `cancelled` (Đã qua = `done`, `cancelled`, hoặc `ends_on` trước hôm nay); việc `todo`, `doing`, `blocked`, `done`, `cancelled`. **Quá hạn** tính lúc đọc: `due_on < attendance_today()` và chưa `done`/`cancelled`. Không job nào tự đổi trạng thái. | Spec: hạn qua không tự đổi trạng thái. | Cột "quá hạn" cập nhật bằng cron: thêm nguồn sai. |
| D8 | **Tiến độ** đọc qua hàm `plan_progress(plan)`: tổng việc, xong, quá hạn, đang chờ; theo từng người được giao. **Cảnh báo người được giao không còn phụ trách**: tài khoản không còn `active`, hoặc hồ sơ gắn tài khoản đã rời nhóm của chương trình (có tư cách thành viên đã kết thúc, không có tư cách hiện tại). | Spec US2, trường hợp biên. Tính lúc đọc. | |
| D9 | **Lịch theo dõi** `/admin/plans/calendar`: lưới tháng tự dựng bằng CSS grid (7 cột), mỗi chương trình là một dải chia theo tuần, màu theo nhóm (băm `group_id` ra một trong sáu token `--org-1`…`--org-6` của sơ đồ tổ chức). Dưới `md` là danh sách theo ngày. Tháng chọn qua `?month=YYYY-MM`. Cảnh báo chồng ngày: hai chương trình cùng `owner_id` có khoảng ngày giao nhau. | Spec US4. Không cần thư viện lịch cho một lưới tháng chỉ có dải; kiểm được bằng Vitest (hàm chia dải theo tuần). | Thư viện lịch (FullCalendar...): nặng, khó làm đẹp theo token, nhiều thứ không dùng. |
| D10 | **Một trang Kế hoạch** `/admin/plans?group=<id>&view=current|past` (spec câu 2). Danh sách nhóm của bộ lọc: bốn ban Thờ Phượng, Truyền Thông, Thông Dịch, Thủ Quỹ đứng đầu theo tên tiếng Anh cố định trong một hằng số (`PINNED_MINISTRIES`), nếu không tìm thấy tên thì bỏ qua; rồi các nhóm khác mình xem được, theo tên. Trang nhóm `004` có link "Kế hoạch" tới trang này. | Spec US3. Hằng số chỉ để sắp xếp, không cấp quyền; đổi tên ban thì chỉ mất thứ tự ưu tiên. | Cột `pinned` trên `groups`: thêm cấu hình cho một nhu cầu nhỏ. |
| D11 | **Thăm viếng** (spec câu 3, 4): bảng `visits`: người được thăm (`people`), người đi thăm (`profiles`, `active`), ngày dự kiến, hình thức (`home`, `phone`, `church`, `other`), trạng thái (`to_visit`, `waiting`, `visited`), ngày thăm thật, ghi chú theo dõi (tối đa 500 ký tự), người lập.<br>Phạm vi lập kế hoạch, hàm `visit_person_ids()`:<br>• `visits.manage_all` (Head Unit, Core Team Leader): mọi người;<br>• `visits.manage_reporting` (Core Team): thành viên hiện tại của các nhóm báo cáo cho mình;<br>• Trưởng/Phó: thành viên hiện tại của nhóm mình.<br>Xem và cập nhật: người đi thăm, và ai có người được thăm trong phạm vi. Sang `visited` thì bắt buộc ngày thăm thật (không sau hôm nay). | Spec US5. Ghi chú ngắn, không phải ghi chú thăm viếng nhạy cảm của `004`. | Gắn lần thăm vào nhóm: một người ở nhiều nhóm; phạm vi tính theo người là đủ. |
| D12 | **"Lâu chưa được thăm"**: hàm `visit_overview(group, status, method)` trả mỗi người trong phạm vi: lần thăm gần nhất đã thăm, lần thăm kế tiếp; lọc "quá 6 tháng" ở giao diện (hằng số `LONG_TIME_MONTHS = 6`). | Spec US5. | |
| D13 | **Việc của tôi** `/admin/my-tasks`: hàm `my_work()` trả việc (chưa xong) và lần thăm (`to_visit`, `waiting`) của `auth.uid()`; giao diện chia nhóm Quá hạn, Hôm nay, Tuần này, Sau đó theo giờ Việt Nam (hàm thuần, kiểm bằng Vitest). Đổi trạng thái và thêm ghi chú ngay trên dòng. Số quá hạn trên menu: `my_overdue_count()`, gọi trong layout như số chờ duyệt `004`. | Spec US6. | |
| D14 | **Menu** (theo menu gọn `010` US7, không thêm phần mới): trong phần **Hội Thánh** thêm nhóm nhỏ **Mục vụ**: Kế hoạch, Lịch, Thăm viếng. **Việc của tôi** ở phần Cá nhân, có số quá hạn. Kế hoạch và Lịch hiện cho mọi người dùng quản trị (trang trống thân thiện nếu không có nhóm nào); Thăm viếng hiện cho người có `visits.*` hoặc là Trưởng/Phó. | Quyết định 2026-12-10 có "phần Mục vụ"; menu gọn 2026-12-16 gộp các phần rộng hơn, nên Mục vụ là một nhóm trong Hội Thánh. | Phần Mục vụ riêng: menu lại dài thêm, trái ý menu gọn. |
| D15 | **Quyền mới**: `ministries.manage_all`, `ministries.manage_reporting`, `visits.manage_all`, `visits.manage_reporting` (bảng 3.2). Không có quyền "xem mục vụ" riêng: xem đi theo D3, D4. | Ít mã quyền nhất mà vẫn đúng bảng Quyền. | |
| D16 | **Nhật ký**: `audit.log_change()` trên cả sáu bảng. `audit.table_permissions`: bảng kế hoạch → `ministries.manage_all`; `visits` → `visits.manage_all`. Ghi chú vấn đề ghi nhật ký **không kèm nội dung** (như bình luận nhóm `004`). | `CLAUDE.md`: nhật ký mọi thay đổi dữ liệu tín hữu. | |
| D17 | **Xóa theo yêu cầu** (`004`): lần thăm về người đó xóa theo (`on delete cascade`); `erase_person()` mở rộng để bỏ `person_id` khỏi nhật ký `visits`. Tài khoản quản trị không bị xóa (chỉ vô hiệu hóa), nên việc đã giao vẫn giữ người được giao. | Spec trường hợp biên. | |

## 2. Cấu trúc thư mục

```
supabase/migrations/
  2026121xxxxxxx_ministry_plans.sql     quyền, ministry_plans, plan_activities, plan_tasks, assignees, notes, hàm, RLS, nhật ký
  2026121xxxxxxx_visits.sql             visits, visit_person_ids, visit_overview, RLS, nhật ký
  2026121xxxxxxx_my_work.sql            my_work, my_overdue_count
  2026121xxxxxxx_erase_person_visits.sql  mở rộng erase_person (D17)
supabase/tests/50-ministry-plans.test.sql, 51-visits.test.sql, 52-my-work.test.sql
fake-data/seed/13-ministries.sql
src/lib/ministries/                     calendar.ts (chia dải theo tuần, màu nhóm), buckets.ts (quá hạn/hôm nay/tuần này/sau đó), pinned.ts
src/lib/validation/ministries.ts        zod: plan, activity, task, status, note, visit
src/app/(admin)/admin/(protected)/plans/
  page.tsx                              Kế hoạch: bộ lọc nhóm, đang chạy / đã qua
  new/                                  tạo chương trình
  [id]/                                 chương trình: hoạt động, việc, tiến độ, ghi chú
  calendar/                             lịch tháng / danh sách theo ngày
  actions.ts
src/app/(admin)/admin/(protected)/visits/  danh sách, new/, [id]/
src/app/(admin)/admin/(protected)/my-tasks/
src/components/admin/nav-items.ts       nhóm "ministries" trong Hội Thánh, "myTasks" trong Cá nhân
messages/en.json, vi.json               namespace Ministries, Visits, MyTasks
```

## 3. Database

### 3.1 Bảng

**`ministry_plans`**: `id uuid pk`, `group_id uuid not null → groups on delete restrict`, `title text` (1–150), `description text` (≤ 4000, có thể rỗng), `starts_on date not null`, `ends_on date not null` (`>= starts_on`), `owner_id uuid → profiles` (người phụ trách, `active` khi đặt), `status text` (`active`, `done`, `cancelled`, mặc định `active`), `version int not null default 1`, `created_by uuid default auth.uid()`, `created_at`, `updated_at`. Index `(group_id, starts_on)`, `(starts_on, ends_on)`.

**`plan_activities`**: `id`, `plan_id → ministry_plans on delete cascade`, `title` (1–150), `due_on date` (có thể rỗng), `version`, `created_at`, `updated_at`. Index `(plan_id, due_on)`.

**`plan_tasks`**: `id`, `activity_id → plan_activities on delete cascade`, `plan_id → ministry_plans on delete cascade` (trigger đặt từ hoạt động, không cho đổi), `title` (1–200), `description` (≤ 2000), `due_on date`, `status text` (`todo`, `doing`, `blocked`, `done`, `cancelled`, mặc định `todo`), `done_at timestamptz`, `version`, `created_at`, `updated_at`. Index `(plan_id, status)`, `(due_on)`.

**`plan_task_assignees`**: `task_id → plan_tasks on delete cascade`, `profile_id → profiles on delete cascade`, `created_at`; khóa chính `(task_id, profile_id)`; index `(profile_id)`.

**`plan_task_notes`**: `id`, `task_id → plan_tasks on delete cascade`, `author_id uuid default auth.uid() → profiles on delete restrict`, `body text` (1–2000), `created_at`. Index `(task_id, created_at)`.

**`visits`**: `id`, `person_id → people on delete cascade`, `visitor_id → profiles on delete restrict` (active, có `admin.access`), `planned_on date not null`, `method text` (`home`, `phone`, `church`, `other`), `status text` (`to_visit`, `waiting`, `visited`, mặc định `to_visit`), `visited_on date` (bắt buộc khi `visited`, không sau hôm nay), `follow_up text` (≤ 500), `created_by uuid default auth.uid()`, `version`, `created_at`, `updated_at`. Index `(person_id, visited_on desc)`, `(visitor_id, status)`.

### 3.2 Dữ liệu khởi tạo và quyền mới

| Quyền | Mô tả | Gán cho |
|---|---|---|
| `ministries.manage_all` | Sửa kế hoạch của mọi nhóm | Head Unit (`pastoral_team`), Core Team Leader |
| `ministries.manage_reporting` | Sửa kế hoạch của các nhóm báo cáo cho mình | Core Team (`deacon`) |
| `visits.manage_all` | Lập và xem kế hoạch thăm mọi người | Head Unit, Core Team Leader |
| `visits.manage_reporting` | Lập và xem kế hoạch thăm thành viên các nhóm báo cáo cho mình | Core Team |

Trưởng/Phó nhóm không cần mã quyền (đi theo `led_group_ids()`). Không có dữ liệu thật khác.

### 3.3 Hàm và trigger

- `plan_group_ids()`, `my_plan_ids()`, `can_edit_plan(plan)`, `can_view_plan(plan)`: `security definer`, `stable`, như D3, D4.
- `set_task_status(task, status, version, note)`: người được giao hoặc người sửa được; `blocked` cần `note`; đặt `done_at`.
- `add_task_note(task, body)`: kiểm `can_view_plan`; trả dòng mới.
- `plan_progress(plan)`: tổng, xong, quá hạn, đang chờ; theo từng người (D8), kèm cờ "không còn phụ trách".
- `plan_calendar(from, to)`: chương trình mình xem được giao với khoảng ngày, kèm tên nhóm, người phụ trách, cờ chồng ngày.
- `visit_person_ids()`, `visit_overview(group, status, method)`: D11, D12.
- `my_work()`, `my_overdue_count()`: D13.
- Trigger: `plan_tasks_before_write` (đặt `plan_id`, kiểm hoạt động cùng chương trình), `plans_guard_group` (nhóm lưu trữ → `55000`), `assignee_must_be_active`, `visits_before_write` (phạm vi, `visited_on`), tăng `version`, `set_updated_at`.

### 3.4 RLS và nhật ký

| Bảng | SELECT | INSERT / UPDATE / DELETE |
|---|---|---|
| `ministry_plans` | `group_id in plan_group_ids()` hoặc `id in my_plan_ids()` | `group_id in plan_group_ids()` |
| `plan_activities`, `plan_tasks`, `plan_task_assignees` | `can_view_plan(plan_id)` | `can_edit_plan(plan_id)`; người được giao đổi trạng thái chỉ qua `set_task_status()` |
| `plan_task_notes` | `can_view_plan(...)` | chỉ qua `add_task_note()`; không update, delete |
| `visits` | `visitor_id = auth.uid()` hoặc `person_id in visit_person_ids()` | insert, delete: `person_id in visit_person_ids()`; update: như SELECT |

Bảng gắn `audit.log_change()`: cả sáu; `plan_task_notes` ghi nhật ký không kèm `body` (D16).

## 4. Luồng xử lý chính

- Server actions trong `plans/actions.ts`, `visits/actions.ts`, `my-tasks/actions.ts`: zod (`src/lib/validation/ministries.ts`), `requireActiveUser()`, rồi gọi Supabase với phiên người dùng (RLS kiểm quyền). Mỗi trang gọi `requireActiveUser()` hoặc `checkPermission()` trước khi đọc.
- Lỗi database → khóa dịch: `42501` không có quyền, `55000` nhóm lưu trữ, `40001` đã có người đổi, `22023` dữ liệu sai (ví dụ "Đang chờ" thiếu ghi chú).
- Không gọi secret key ở feature này.

## 5. Giao diện và i18n

- **Kế hoạch** (`/admin/plans`): bộ lọc nhóm (D10), tab Đang chạy / Đã qua, thẻ chương trình có thanh tiến độ, số quá hạn, số đang chờ.
- **Chương trình** (`/admin/plans/[id]`): đầu trang (nhóm, ngày, người phụ trách, trạng thái); tiến độ chung và theo người; danh sách hoạt động theo hạn, trong đó các việc (người được giao, hạn, trạng thái, nổi bật khi Đang chờ hoặc quá hạn, cảnh báo "không còn phụ trách"); mở một việc để xem luồng ghi chú. Ban Thủ Quỹ không có số liệu tài chính.
- **Lịch** (`/admin/plans/calendar`): D9.
- **Thăm viếng** (`/admin/visits`): bộ lọc nhóm, trạng thái, hình thức, "lâu chưa được thăm"; form lần thăm có nhắc "nội dung riêng tư ghi ở ghi chú thăm viếng" (chỉ Ban quản trị).
- **Việc của tôi** (`/admin/my-tasks`): D13; điện thoại trước (nút cao 48px).
- Chuỗi mới trong `messages/en.json`, `vi.json`; nhãn trạng thái dùng `StatusBadge`.

## 6. Dữ liệu giả

`fake-data/seed/13-ministries.sql` (id `77777777-…`), ngày tính theo hôm nay:

- Ban Thờ Phượng (lead: `secretary`): "Fake Christmas Service" đang chạy, 3 hoạt động, việc giao cho `secretary`, `media`, `deacon`; một việc Đang chờ có ghi chú; một việc quá hạn.
- Ban Truyền Thông (báo cáo cho `deacon`): một chương trình chồng ngày cùng người phụ trách (để thấy cảnh báo); một chương trình đã xong (Đã qua).
- Nhóm Hải Châu (lead: `leader`): một chương trình nhỏ.
- Thăm viếng: `deacon` lập cho thành viên nhóm Sơn Trà; `leader` lập cho thành viên Hải Châu; một người đã thăm cách đây 8 tháng (lâu chưa được thăm).
- Cập nhật `fake-data/README.md` và `tai-khoan-thu.md`.

## 7. Kiểm thử

| Loại | Nội dung |
|---|---|
| pgTAP | `50-ministry-plans`: phạm vi sửa (Head Unit, Core Team theo đường báo cáo, Trưởng/Phó, người khác bị từ chối kể cả gọi thẳng); người được giao chỉ thấy chương trình của mình và chỉ đổi trạng thái; `blocked` cần ghi chú; giao cho tài khoản không active bị từ chối; nhóm lưu trữ chỉ xem; `version`; nhật ký không chứa nội dung ghi chú. `51-visits`: phạm vi lập (cả Trưởng/Phó chỉ nhóm mình), `visited_on` bắt buộc, xóa theo yêu cầu xóa lần thăm và nhật ký. `52-my-work`: chỉ việc của mình, số quá hạn |
| Vitest | `calendar.ts` (chia dải theo tuần, qua tháng, chồng ngày), `buckets.ts` (quá hạn/hôm nay/tuần này/sau đó theo giờ VN), schema zod, thứ tự `PINNED_MINISTRIES` |
| Playwright | `plans.spec.ts`: Trưởng ban tạo chương trình, hoạt động, giao việc; người được giao thấy trong Việc của tôi, đổi sang Đang chờ phải ghi chú; người khác không mở được; lịch tháng và danh sách trên điện thoại. `visits.spec.ts`: Core Team và Trưởng nhóm lập lần thăm, người đi thăm đánh dấu đã thăm; lọc lâu chưa được thăm. `admin-shell`: menu Mục vụ, số quá hạn |
| `check:ui` | mọi trang mới, `sysadmin` (en) và `deacon` (vi), máy tính và điện thoại |

## 8. Rủi ro và điểm cần kiểm chứng sớm

1. **Hiệu năng RLS qua hàm** (`can_view_plan` trên từng dòng việc): dùng `plan_id in (select …)` với hàm `stable` bọc `select` như các bảng khác; kiểm `explain` trên dữ liệu giả ở T001. Dự phòng: view `security_invoker` gom sẵn `plan_id` mình xem được.
2. **Lưới lịch trên điện thoại**: ẩn lưới dưới `md`, chỉ danh sách; kiểm bằng `check:ui --mobile` (không cuộn ngang).

## 9. Đối chiếu với spec

| User story | Đáp ứng bởi |
|---|---|
| US1 Chương trình và hoạt động | D1, D3, D5, D7, D10; 3.1; trang `/admin/plans`, `/admin/plans/new`, `/admin/plans/[id]` |
| US2 Giao việc và tiến độ | D2, D4, D5, D6, D8; `set_task_status`, `add_task_note`, `plan_progress` |
| US3 Trang Kế hoạch chung | D10, D14 |
| US4 Lịch theo dõi | D9; `plan_calendar` |
| US5 Thăm viếng | D11, D12, D17; `/admin/visits` |
| US6 Việc của tôi | D13, D14; `my_work`, `my_overdue_count` |
| Trường hợp biên | D6 (sửa cùng lúc), D7 (quá hạn), D8 (không còn phụ trách), D17 (xóa theo yêu cầu), trigger nhóm lưu trữ |
