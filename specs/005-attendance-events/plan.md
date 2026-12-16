# 005: Điểm danh và sự kiện: Plan kỹ thuật

> Trạng thái: **Đã duyệt** (2026-12-12); D19 đã duyệt 2026-12-12 (spec v0.9)
> Spec: [spec.md](spec.md) (đã duyệt v0.9, 2026-12-12)

Tài liệu này mô tả **cách làm**. Tên bảng, hàm, file viết bằng tiếng Anh. Dùng lại nền của `001`, `004`, `006`:
- quyền: `has_permission()`, `my_person_id()`, `my_group_role()`, `led_group_ids()`;
- nhật ký: `audit.log_change()` và `audit.table_permissions`;
- server: `requirePermission()`, `requireActiveUser()`;
- tra tên: `person_lookup()`, `search_terms()`, `normalize_phone()`;
- chống ghi đè: cột `version` (`004` D7);
- form công khai chống spam: mẫu form liên hệ `002` (ô ẩn, thời gian điền tối thiểu, đếm theo IP băm);
- xuất Excel: `write-excel-file`, đã có;
- giao diện: các thành phần của `010`.

## 1. Quyết định kỹ thuật chính

| # | Quyết định | Lý do | Phương án đã loại |
|---|---|---|---|
| D1 | **Ba tầng dữ liệu điểm danh.**<br>• `meetings`: một buổi, gồm loại (`sunday`, `small_group`, `ministry`), nhóm (rỗng với Chúa Nhật), ngày.<br>• `attendance_rolls`: một bảng điểm danh của một nhóm trong buổi đó. Buổi Chúa Nhật có một bảng cho mỗi nhóm nhỏ; buổi nhóm nhỏ hay ban ngành có đúng một bảng, của chính nhóm đó.<br>• `attendance_marks`: một dòng cho mỗi người **có mặt** trong một bảng. | Một cách tính cho cả ba loại. Bảng điểm danh cho biết nhóm nào **đã điểm danh**: nhóm chưa điểm danh tuần đó không làm cả nhóm bị tính vắng. | Lưu cả "vắng": phải tạo dòng cho mọi thành viên mỗi buổi, và người vào nhóm sau thì sai.<br>Một bảng gộp không có `rolls`: không phân biệt được "chưa điểm danh" với "cả nhóm vắng". |
| D2 | **Có mặt là có dòng; chạm lần nữa là xóa dòng.** Mỗi lần chạm gọi `set_attendance(roll, person, present)`. Hàm này tạo `attendance_rolls` và `meetings` nếu chưa có, nên lần chạm đầu tiên mở buổi. Có thêm nút **"Không ai có mặt"**: tạo bảng rỗng, để buổi được tính là đã điểm danh. | Spec: hai người cùng điểm danh thì cả hai thay đổi đều giữ. Mỗi lần ghi chỉ đụng một người, không ghi đè cả danh sách. Lỗi mạng chỉ ảnh hưởng đúng người vừa chạm. | Lưu cả danh sách bằng một nút Lưu: người lưu sau ghi đè người lưu trước. |
| D3 | **Vắng được tính lúc đọc.** Một người vắng ở một bảng điểm danh khi đủ bốn điều kiện:<br>• họ là thành viên nhóm đó vào ngày buổi (`started_on <= ngày`, và `ended_on` rỗng hoặc sau ngày đó);<br>• ngày buổi từ **ngày bắt đầu điểm danh** trở đi;<br>• bảng điểm danh đó tồn tại;<br>• họ không có dòng có mặt.<br>Hàm `attendance_year_summary(year, kind)` trả mỗi người hai số: hiện diện, vắng. Năm trước ngày bắt đầu trả `null`, giao diện hiện "-". | Spec US5: không tính vắng trước khi vào nhóm, sau khi rời nhóm, hay trước ngày bắt đầu. Không có số nào lưu sẵn để lệch. | Bảng tổng kết cập nhật bằng trigger: thêm một nguồn sai. |
| D4 | **Khách trong buổi nhóm** (US1: người ngoài nhóm đến buổi của nhóm) là một dòng có mặt của người không phải thành viên. Họ được tính có mặt, không bao giờ bị tính vắng ở nhóm đó. Trưởng/Phó tìm họ bằng `person_lookup()` có sẵn (chỉ họ tên, gia đình). | Không cần bảng riêng. Trưởng/Phó đã tra tên toàn Hội Thánh được từ `004`. | Bảng khách riêng. |
| D5 | **Quy tắc ghi được kiểm trong database** (hàm `security definer` và trigger):<br>• Ai điểm danh: chỉ Trưởng/Phó hiện tại của nhóm đó (`my_group_role(group)`). Bảng của nhóm nhỏ ở buổi Chúa Nhật cũng do Trưởng/Phó nhóm nhỏ đó, và Thư ký (D19).<br>• Ngày: từ ngày bắt đầu điểm danh, không sau hôm nay, và không quá **7 ngày** trước hôm nay, tính theo giờ Việt Nam (`Asia/Ho_Chi_Minh`).<br>• Buổi Chúa Nhật phải rơi vào Chúa Nhật.<br>• Nhóm đã lưu trữ thì không mở buổi mới.<br>Lỗi: `42501` (quyền), `55000` (quá hạn, trước ngày bắt đầu, nhóm lưu trữ), `22023` (dữ liệu sai). | Spec: "chỉ thấy nhóm mình", "sửa được trong 7 ngày, sau đó chỉ xem", "không điểm danh buổi trước ngày bắt đầu". Kiểm ở database thì gọi thẳng API cũng không vượt được. | Kiểm ở server action: gọi thẳng PostgREST là qua mặt. |
| D6 | **Quyền đọc điểm danh** gom vào hàm `attendance_group_ids()`:<br>• `attendance.view_all` (Head Unit, Core Team Leader, Thư ký): mọi nhóm;<br>• `attendance.view_reporting` (Core Team): các nhóm có `groups.reports_to_person_id` là mình, **cả nhóm nhỏ lẫn ban ngành**;<br>• Trưởng/Phó: nhóm mình (`led_group_ids()`).<br>RLS của `attendance_rolls` và `attendance_marks` đọc qua hàm này. Tổng số buổi Chúa Nhật (không có tên) ai có quyền xem điểm danh cũng đọc được. | Spec bảng Quyền. Đường báo cáo trên sơ đồ là dữ liệu, như `managed_group_ids()`. | Thêm cột phạm vi vào mỗi dòng. |
| D7 | **Thư ký ghi buổi Chúa Nhật** qua hàm `save_sunday_count(date, head_count, anonymous_newcomers, version)` (quyền `attendance.record_sunday`). Hàm trả tổng có mặt của các bảng nhóm, để giao diện cảnh báo khi tổng số nhập nhỏ hơn: chỉ cảnh báo, vẫn lưu được. Giới hạn 7 ngày như D5. | Spec US2. Một hàm để ghi và nhật ký đúng người. | |
| D8 | **Người mới**:<br>• `newcomers`: họ tên, điện thoại, email, ghi chú, ngày đồng ý.<br>• `newcomer_visits`: mỗi lần một người mới đến một buổi Chúa Nhật.<br>• Người mới **không đồng ý** chỉ cộng vào `meetings.anonymous_newcomers`, không lưu gì về họ.<br>Gợi ý trùng bằng `newcomer_matches(name, phone, email)`: so tên không dấu bằng trigram, so số điện thoại đã chuẩn hóa, như `possible_duplicates()` của `004`.<br>Đọc: `newcomers.view`. Ghi: `newcomers.manage`. Không có liên kết nào sang `people` (spec: không chuyển thành hồ sơ). | Spec US2: lưu thông tin chỉ khi đồng ý; gợi ý người đã ghi lần trước. | Lưu người mới như `people` với một cờ: trộn thân hữu với danh sách Hội Thánh, rộng hơn spec. |
| D9 | **Xóa theo yêu cầu**:<br>• Thư ký xóa một người mới bằng `erase_newcomer(id)`: xóa dòng và các lần đến, và bỏ dữ liệu cá nhân khỏi nhật ký, như `erase_person()`. Số người mới của các buổi cũ vẫn giữ: lần đến bị xóa được cộng vào `anonymous_newcomers`.<br>• Khi xóa một hồ sơ tín hữu (`004`), dòng có mặt của họ tự xóa theo (`on delete cascade`). Bảng điểm danh và tổng số buổi vẫn còn. `erase_person()` được mở rộng để bỏ `person_id` khỏi nhật ký điểm danh. | Spec, trường hợp biên: xóa điểm danh của người đó, giữ tổng số. Luật dữ liệu cá nhân: người mới cũng có quyền yêu cầu xóa. | Giữ người mới mãi mãi: trái tinh thần "chỉ lưu khi đồng ý". |
| D10 | **Ngày bắt đầu điểm danh**:<br>• Lưu ở `attendance_settings`, chỉ một dòng, mặc định `2027-01-01`. Đây là cấu hình thật, có trong migration.<br>• Quyền sửa: `attendance.configure` (Quản trị hệ thống). Trang sửa: `/admin/settings/attendance`.<br>• Dữ liệu giả đặt ngày này lùi về trước để môi trường dev và e2e điểm danh được. | Spec US5: cấu hình được, mặc định 2027-01-01. | Ghi cứng trong code. |
| D11 | **Sự kiện** ở bảng `events` do `005` tạo với những cột tối thiểu: tên, mô tả (hai ngôn ngữ), bắt đầu, kết thúc, địa điểm, `slug`, công khai hay nội bộ, nhóm, cài đặt đăng ký. `003` sau này **thêm cột** (ảnh, album, trang chủ) chứ không tạo bảng khác. | `003` làm sau `005` (roadmap v1.3). Spec `003` US3 để chỗ cho `005` gắn đăng ký. Một bảng sự kiện cho cả hai feature. | Chờ `003`: chặn `005`.<br>Bảng sự kiện riêng của `005`: hai nguồn sự kiện. |
| D12 | **Đăng ký**: `event_registrations` gồm họ tên, email, điện thoại, số người đi cùng, câu trả lời (JSON theo các câu hỏi thêm của sự kiện), ngày đồng ý, trạng thái (`registered`, `waitlisted`, `cancelled`), đã đến.<br>Hàm `register_for_event()` khóa dòng sự kiện, rồi đếm số chỗ đã dùng (người đăng ký cộng người đi cùng). Còn chỗ thì `registered`, hết chỗ thì `waitlisted`. Trùng email hoặc điện thoại trong cùng sự kiện thì trả `duplicate`, không tạo dòng.<br>Chuyển người từ danh sách chờ: `promote_registration(id)`. Hàm này từ chối nếu không còn chỗ, hoặc còn người chờ trước. | Spec US4: số chỗ, danh sách chờ theo thứ tự, đăng ký trùng. Khóa dòng thì hai người gửi cùng lúc không vượt số chỗ. | Đếm ở server: hai yêu cầu cùng lúc vượt số chỗ. |
| D13 | **Form đăng ký công khai** dùng server action, gọi bằng **secret key**, như form liên hệ `002`: khách không có phiên đăng nhập. Chống spam:<br>• ô ẩn và thời gian điền tối thiểu, như `002`;<br>• bảng đếm `event_registration_attempts` (IP băm bằng HMAC, giữ 24 giờ): tối đa 10 lần mỗi giờ từ một nguồn, 200 lần mỗi ngày cho cả trang;<br>• mã gửi một lần (`submission_id`), để bấm hai lần không tạo hai dòng.<br>Khách thấy kết quả ngay trên trang: đã đăng ký, đang trong danh sách chờ, hoặc đã đăng ký trước đó. | Spec US4: "chống spam như form liên hệ của `002`". Cùng mẫu đã được kiểm, không thêm dịch vụ. | Captcha bên ngoài: thêm dịch vụ và cookie.<br>Dùng chung bảng đếm của form liên hệ: giới hạn 50/ngày của form liên hệ là vì Resend, không hợp với đăng ký. |
| D14 | **Trang sự kiện công khai** `/[locale]/events` và `/[locale]/events/[slug]`, ở mức tối thiểu: tên, thời gian, địa điểm, mô tả, form đăng ký. Trang **tĩnh**:<br>• đọc sự kiện đã đăng bằng `'use cache'` với `cacheTag('events')`;<br>• khi sự kiện được sửa trong admin, server action gọi `revalidateTag('events')`;<br>• số chỗ còn lại **không** hiện trên trang tĩnh: form báo "hết chỗ, vào danh sách chờ" sau khi gửi.<br>`003` sẽ làm đẹp, thêm ảnh và mục "Đã qua". | `CLAUDE.md`: trang công khai giữ tĩnh, không đọc phiên. Đây là **lần đầu** trang công khai đọc Supabase: spike S2. | Trang động: trái quy tắc trang công khai tĩnh.<br>Hiện số chỗ còn: phải động hoặc gọi API. |
| D15 | **Tự xóa thông tin đăng ký sau 90 ngày.** Hàm `purge_event_registrations()` chạy mỗi ngày bằng **`pg_cron`** (extension của Supabase). Hàm:<br>• xóa tên, email, điện thoại, câu trả lời của các đăng ký thuộc sự kiện đã qua 90 ngày;<br>• giữ trạng thái, số người đi cùng, đã đến, để còn thống kê;<br>• bỏ các trường cá nhân khỏi nhật ký của các dòng đó. | Spec US4. Chạy trong database thì không phụ thuộc Vercel hay GitHub. | Xóa khi có người mở trang: không mở thì không xóa.<br>Cron của Vercel: gói miễn phí giới hạn, phải lộ một route. |
| D16 | **Quyền quản lý sự kiện**:<br>• `events.manage_all` (Thư ký): mọi sự kiện;<br>• `events.manage_public` (Media): sự kiện **công khai**;<br>• Trưởng/Phó: sự kiện có `group_id` thuộc `led_group_ids()`, **chỉ nội bộ** (công khai một sự kiện là việc của Media).<br>Hàm `can_manage_event(event)` gom các điều kiện. Danh sách đăng ký và xuất Excel theo cùng điều kiện. Người quản lý sự kiện nội bộ thêm người tham dự bằng tay trong admin, vì tín hữu tự đăng ký là việc của `007`. | Spec bảng Quyền. | |
| D17 | **Nhật ký** (`audit.log_change()`): `meetings`, `attendance_rolls`, `attendance_marks`, `newcomers`, `newcomer_visits`, `events`, `event_registrations`, `attendance_settings`. Mỗi bảng đăng ký `audit.table_permissions` với quyền xem tương ứng. | `CLAUDE.md`: ghi nhật ký mọi thay đổi dữ liệu tín hữu. Khoảng 300 dòng có mặt mỗi tuần: nhẹ. | Không ghi nhật ký điểm danh: trái quy tắc. |
| D18 | **Menu**: phần mới **Điểm danh và sự kiện**, giữa Quản lý và Tài chính:<br>• Điểm danh: Trưởng/Phó và Thư ký;<br>• Buổi Chúa Nhật: Thư ký;<br>• Tổng kết năm: người có quyền xem;<br>• Người mới: `newcomers.view`;<br>• Sự kiện: người quản lý.<br>Trang điểm danh làm cho điện thoại trước: nút cao 48px, cả dòng là vùng chạm, số có mặt dính ở đầu trang. | `CLAUDE.md`: điện thoại trước cho điểm danh. | Đặt trong "Nhóm của tôi": Thư ký không có mục đó. |
| D19 | **Thư ký điểm danh Chúa Nhật** (spec v0.9):<br>• Migration mới thay `open_roll_for_write()` và `attendance_roll()`: ở loại `sunday`, người có `attendance.record_sunday` ghi được bảng của mọi nhóm nhỏ chưa lưu trữ, cùng các kiểm tra ngày (D5). Buổi nhóm nhỏ, ban ngành không đổi.<br>• Trang `/admin/attendance`: người có `attendance.record_sunday` chọn được mọi nhóm nhỏ ở loại Chúa Nhật; trang Buổi Chúa Nhật có link "Mở bảng" cho từng nhóm. Menu "Điểm danh" hiện cho Thư ký (khớp D18).<br>• Sửa người mới: nút "Sửa" trên `/admin/newcomers` cho `newcomers.manage`, gọi `update_newcomer()` có sẵn (cột `version`, nhật ký có sẵn). | Một quyền có sẵn, không thêm mã quyền. Kiểm ở database như D5. | Thêm quyền mới `attendance.edit_sunday`: thừa, vì chỉ Thư ký ghi Chúa Nhật. |

## 2. Cấu trúc thư mục

```
supabase/migrations/
  2026121xxxxxxx_attendance.sql            quyền, attendance_settings, meetings, rolls, marks, hàm, RLS
  2026121xxxxxxx_newcomers.sql             newcomers, newcomer_visits, save_sunday_count, gợi ý trùng, erase_newcomer
  2026121xxxxxxx_attendance_summary.sql    attendance_year_summary, sunday_year_totals
  2026121xxxxxxx_events.sql                events, event_registrations, register/promote, rate limit
  2026121xxxxxxx_event_purge.sql           pg_cron + purge_event_registrations (sau spike S1)
  2026121xxxxxxx_erase_person_attendance.sql  mở rộng erase_person (D9)
supabase/tests/40-…45-*.test.sql
src/lib/attendance/                        dates.ts (giờ VN, 7 ngày), summary.ts, export.ts
src/lib/events/                            capacity.ts, export.ts
src/lib/validation/attendance.ts, events.ts
src/app/(admin)/admin/(protected)/attendance/
  page.tsx                                 điểm danh (chọn loại, nhóm, ngày; danh sách chạm)
  sunday/                                  Thư ký: tổng số, số từng nhóm, người mới
  summary/                                 tổng kết năm, export/route.ts
src/app/(admin)/admin/(protected)/newcomers/  danh sách người mới (chỉ xem; Thư ký xóa theo yêu cầu)
src/app/(admin)/admin/(protected)/events/     danh sách, new/, [id]/ (sửa, đăng ký, danh sách chờ, xuất)
src/app/(admin)/admin/(protected)/settings/attendance/  ngày bắt đầu điểm danh
src/app/(public)/[locale]/events/          page.tsx, [slug]/page.tsx, [slug]/RegistrationForm.tsx, actions.ts
src/components/admin/nav-items.ts          phần "attendance" (D18)
messages/en.json, vi.json                  Attendance, Newcomers, Events (admin), PublicEvents
fake-data/seed/11-attendance.sql, 12-events.sql
tests/e2e/attendance-*.spec.ts, events-*.spec.ts
tests/unit/attendance-*.test.ts, events-*.test.ts
```

## 3. Database

### 3.1 Bảng

| Bảng | Cột chính | Ràng buộc |
|---|---|---|
| `attendance_settings` | `id boolean pk default true check (id)`, `start_date date not null default '2027-01-01'` | Một dòng |
| `meetings` | `id`, `kind`, `group_id` null, `meeting_date`, `head_count int` null, `anonymous_newcomers int default 0`, `version`, `created_by`, timestamps | `sunday` thì `group_id` rỗng và ngày là Chúa Nhật. `small_group`/`ministry` thì có `group_id` đúng loại nhóm, không có `head_count`. Unique `(kind, group_id, meeting_date) nulls not distinct`. Số không âm, tối đa 5000 |
| `attendance_rolls` | `id`, `meeting_id`, `group_id`, `created_by`, `created_at` | Unique `(meeting_id, group_id)`. Buổi Chúa Nhật thì nhóm là nhóm nhỏ; buổi khác thì `group_id` là nhóm của buổi |
| `attendance_marks` | `roll_id`, `person_id` (FK `people` `on delete cascade`), `marked_by`, `marked_at` | pk `(roll_id, person_id)` |
| `newcomers` | `id`, `full_name`, `phone`, `email`, `note`, `consent_on date not null`, `search_text`, `version`, `created_by`, timestamps | Có tên, có điện thoại hoặc email; giới hạn độ dài như `people` |
| `newcomer_visits` | `newcomer_id` (`on delete cascade`), `meeting_id` | pk `(newcomer_id, meeting_id)`; buổi phải là `sunday` |
| `events` | `id`, `slug` unique, `title_en`, `title_vi`, `description_en`, `description_vi`, `location`, `starts_at timestamptz`, `ends_at`, `is_public`, `published_at`, `group_id` null, `registration_enabled`, `capacity int` null, `registration_deadline timestamptz` null, `questions jsonb` (tối đa 5 câu, mỗi câu `{id, label_en, label_vi, required}`), `version`, `created_by`, timestamps | Có ít nhất một tên; `ends_at >= starts_at`; công khai thì không có `group_id`; `capacity > 0` nếu có |
| `event_registrations` | `id`, `event_id`, `full_name`, `email`, `phone`, `guests int default 0`, `answers jsonb`, `consent_on`, `status`, `attended_at`, `source` (`public`, `admin`), `submission_id uuid unique` null, `purged_at`, timestamps | Trước khi xóa sau 90 ngày: có tên và (email hoặc điện thoại). `0 <= guests <= 20`. Unique một phần `(event_id, lower(email))` và `(event_id, normalize_phone(phone))` khi chưa hủy |
| `event_registration_attempts` | Như `contact_rate_limit` (`002`) | RLS bật, không có policy (D13) |

### 3.2 Dữ liệu khởi tạo và quyền mới

`attendance_settings` có một dòng (`2027-01-01`). Không có sự kiện thật trong migration.

| Quyền | Ai có |
|---|---|
| `attendance.view_all` | Head Unit, Core Team Leader, Thư ký |
| `attendance.view_reporting` | Core Team |
| `attendance.record_sunday` | Thư ký |
| `attendance.configure` | Quản trị hệ thống |
| `newcomers.view` | Head Unit, Core Team Leader, Core Team, Trưởng/Phó nhóm (chức vụ Leader), Nhân sự (Staff Team), Thư ký (Q1, đã chốt) |
| `newcomers.manage` | Thư ký |
| `events.manage_all` | Thư ký |
| `events.manage_public` | Media |

Điểm danh nhóm không cần mã quyền: điều kiện là đang làm Trưởng/Phó của nhóm đó (D5). Mục menu hiện khi `led_group_ids()` không rỗng.

### 3.3 Hàm và trigger

- `attendance_today()`: ngày hôm nay theo giờ Việt Nam.
- `attendance_open(meeting_date)`: ngày còn sửa được, gồm từ ngày bắt đầu điểm danh, không sau hôm nay, và trong 7 ngày (D5).
- `set_attendance(kind, group_id, meeting_date, person_id, present)`: tạo buổi và bảng điểm danh nếu cần, rồi thêm hoặc xóa dòng có mặt (D2).
- `open_empty_roll(kind, group_id, meeting_date)`: nút "Không ai có mặt".
- `attendance_roll(kind, group_id, meeting_date)`: thành viên hiện tại cộng khách đã đánh dấu, mỗi người một cờ có mặt, cộng cờ còn sửa được. Dùng cho trang điểm danh.
- `attendance_group_ids()` (D6). `my_roll_groups()`: các nhóm tôi điểm danh được, theo loại.
- `save_sunday_count(...)` (D7), `sunday_overview(date)`: số có mặt từng nhóm nhỏ, tổng số, người mới.
- `add_newcomer_visit(meeting_date, newcomer_id | dữ liệu mới, version)`, `newcomer_matches(...)`, `erase_newcomer(id)` (D8, D9).
- (Thêm khi làm T002, 2026-12-12) `remove_newcomer_visit()`, `update_newcomer()` (sửa thông tin có nhật ký, spec US2), `newcomer_list()` (danh sách cho `newcomers.view`). Gợi ý trùng so tên không dấu trùng khớp, điện thoại, email, như `possible_duplicates()` thực tế; không dùng trigram, không cần cột `search_text`.
- `attendance_year_summary(year, kind)`, `sunday_year_totals(year)` (D3).
- `register_for_event(...)`, `promote_registration(id)`, `cancel_registration(id)`, `mark_registration_attended(id, attended)`, `can_manage_event(id)` (D12, D16).
- `event_registration_attempt(submission_id, source_hash)` (D13), `purge_event_registrations()` (D15).
- Trigger: `guard_meeting` (loại và nhóm khớp, ngày Chúa Nhật), `bump_version`, `set_updated_at`.
- Như các migration trước: mọi hàm `security definer` có `set search_path = ''` và kiểm quyền đầu tiên; mã lỗi `42501`, `55000`, `40001`, `22023`.

### 3.4 RLS và nhật ký

| Bảng | SELECT | INSERT / UPDATE / DELETE |
|---|---|---|
| `attendance_settings` | Mọi người dùng admin đang hoạt động | UPDATE: `attendance.configure` |
| `meetings` | Người có quyền xem điểm danh (D6) hoặc Trưởng/Phó của nhóm buổi đó | Chỉ qua hàm |
| `attendance_rolls`, `attendance_marks` | `group_id` thuộc `attendance_group_ids()` | Chỉ qua hàm (D5) |
| `newcomers`, `newcomer_visits` | `newcomers.view` | Chỉ qua hàm (`newcomers.manage`) |
| `events` | Người quản lý sự kiện (D16); khách đọc qua server, chỉ sự kiện công khai đã đăng | `can_manage_event()`; công khai thì cần `events.manage_public` hoặc `events.manage_all`. Xóa chỉ khi chưa có đăng ký; có đăng ký thì hủy sự kiện |
| `event_registrations` | `can_manage_event(event_id)` | Qua hàm. Người quản lý sửa trạng thái và đã đến |
| `event_registration_attempts` | Không ai | Chỉ qua hàm, gọi bằng secret key |

Bảng gắn `audit.log_change()`: như D17.

## 4. Luồng xử lý chính

- **Điểm danh** (`/admin/attendance`):
  - Server component đọc `my_roll_groups()`. Chọn loại, rồi nhóm; nếu chỉ có một nhóm thì chọn sẵn. Ngày mặc định hôm nay (Chúa Nhật thì là Chúa Nhật gần nhất).
  - Khi chạm, client gọi server action `toggleAttendance`, action này gọi `set_attendance`. Giao diện đổi ngay. Nếu lỗi thì trả lại trạng thái cũ và hiện lỗi ngay ở dòng đó (spec: mất mạng thì báo rõ).
  - Buổi quá 7 ngày: chỉ xem, có dòng giải thích.
- **Buổi Chúa Nhật** (`/admin/attendance/sunday`, Thư ký):
  - Gồm tổng số, số có mặt từng nhóm nhỏ (chỉ xem), và cảnh báo khi tổng số nhỏ hơn tổng các nhóm.
  - Người mới: gõ tên, điện thoại hoặc email thì hiện gợi ý trùng; chọn người cũ thì thêm một lần đến.
  - Không đồng ý: chỉ có nút "+1 người mới không lưu thông tin".
- **Tổng kết năm** (`/admin/attendance/summary`):
  - Chọn năm và loại. Bảng hai cột hiện diện, vắng; năm trước ngày bắt đầu thì mọi ô hiện "-". Chúa Nhật thì có thêm tổng số người có mặt và tổng người mới.
  - Xuất Excel qua `summary/export/route.ts`, kiểm quyền như trang.
- **Sự kiện** (`/admin/events`):
  - Tạo, sửa, bật đăng ký, câu hỏi thêm.
  - Danh sách đăng ký: tìm, lọc trạng thái, đánh dấu đã đến, chuyển người chờ đầu tiên (nút chỉ bật khi còn chỗ), xuất Excel.
  - Lưu sự kiện xong thì gọi `revalidateTag('events')`.
- **Đăng ký công khai**:
  - Server action kiểm theo thứ tự: zod, ô ẩn và thời gian, `event_registration_attempt`, rồi `register_for_event`.
  - Trả `registered`, `waitlisted`, `duplicate`, `closed` (quá hạn đăng ký hoặc sự kiện đã qua) hoặc `limited`. Câu trả lời song ngữ hiện ngay trên trang.

## 5. Giao diện và i18n

- Namespace mới: `Attendance`, `Newcomers`, `Events`, `PublicEvents` (`PublicEvents` là chuỗi công khai, bắt buộc dịch đủ, `check:i18n` báo lỗi nếu thiếu).
- Thành phần dùng lại: `PageHeader`, `DataTableCard`, `PersonCell`, `StatusBadge`, `EmptyState`, `DoneToast`, `StatCard`.
- Thành phần mới: `RollList` (danh sách chạm, điện thoại trước), `YearSummaryTable`, `RegistrationStatusBadge`.
- Ngày giờ sự kiện hiện theo giờ Việt Nam, định dạng của next-intl.
- Nhóm chưa có thành viên: `EmptyState` có liên kết sang trang nhóm.

## 6. Dữ liệu giả

- `fake-data/seed/11-attendance.sql`:
  - đặt `start_date` lùi về 2026-10-01;
  - các buổi Chúa Nhật, buổi nhóm nhỏ, buổi ban ngành giả từ tháng 10 đến hôm nay theo ngày tương đối, cả trong và ngoài hạn 7 ngày;
  - một nhóm chưa điểm danh một tuần;
  - người mới giả (`@vision-fake.test`), có người đến hai lần.
- `fake-data/seed/12-events.sql`:
  - một sự kiện công khai còn chỗ, một sự kiện đã đầy có danh sách chờ, một sự kiện nội bộ của một ban ngành, một sự kiện đã qua 90 ngày để thử tự xóa.
- `check:no-fake-data` thêm hai mục: người mới có email giả và đăng ký có email giả.

## 7. Kiểm thử

| Loại | Nội dung |
|---|---|
| pgTAP | **Điểm danh:**<br>• chỉ Trưởng/Phó của nhóm mới điểm danh được;<br>• Thư ký không điểm danh bảng nhóm;<br>• ngày quá 7 ngày, trước ngày bắt đầu, hay sau hôm nay đều bị từ chối;<br>• buổi Chúa Nhật phải là Chúa Nhật;<br>• hai lần chạm cùng lúc cho hai người đều được giữ.<br>**Quyền xem:** Core Team chỉ thấy nhóm báo cáo cho mình; Thủ quỹ, Media, Quản trị hệ thống không thấy gì.<br>**Tổng kết:**<br>• vắng không tính trước khi vào nhóm, sau khi rời nhóm, khi nhóm chưa điểm danh, hay trước ngày bắt đầu;<br>• khách không bị tính vắng;<br>• năm trước ngày bắt đầu trả `null`.<br>**Người mới:** không đồng ý thì chỉ có số; gợi ý trùng; `erase_newcomer` giữ số người mới của buổi.<br>**Sự kiện:**<br>• số chỗ, danh sách chờ, đăng ký trùng;<br>• chuyển người chờ khi hết chỗ bị từ chối, khi còn người chờ trước cũng bị từ chối;<br>• quyền của Media, Trưởng/Phó, Thư ký;<br>• tự xóa giữ số lượng và bỏ dữ liệu cá nhân khỏi nhật ký.<br>**Xóa hồ sơ:** `erase_person` xóa dòng có mặt và giữ tổng số buổi. |
| Vitest | Ngày theo giờ Việt Nam và hạn 7 ngày; Chúa Nhật gần nhất; schema zod (form công khai, sự kiện, người mới); hiện "-" cho năm chưa có dữ liệu; cột của file Excel. |
| Playwright | • Trưởng nhóm điểm danh trên điện thoại: chạm, số cập nhật, thêm khách.<br>• Buổi cũ hơn 7 ngày chỉ xem.<br>• Trưởng nhóm thấy bảng nhóm nhỏ ở buổi Chúa Nhật, không thấy nhóm khác.<br>• Thư ký nhập tổng số, thấy cảnh báo nhỏ hơn, thêm người mới, thấy gợi ý trùng.<br>• Ban điều hành xem người mới; Thủ quỹ không thấy menu.<br>• Tổng kết năm hiện "-" cho năm cũ; tải file Excel.<br>• Khách đăng ký trên trang công khai ở hai ngôn ngữ; sự kiện đầy thì vào danh sách chờ; đăng ký lại thì báo đã đăng ký.<br>• Media chuyển người chờ đầu tiên và xuất Excel. |
| `check:ui` | Mọi trang mới, hai ngôn ngữ, điện thoại cho trang điểm danh |
| Kiểm tra tay | Trên staging: `pg_cron` chạy được (S1); trang sự kiện tĩnh cập nhật sau khi sửa (S2). |

## 8. Rủi ro và điểm cần kiểm chứng sớm

1. **S1: `pg_cron` trên Supabase local và staging.**
   - **Kết quả (T005, 2026-12-12):** local đạt (extension bật bằng migration, job `purge-event-registrations` có trong `cron.job`, pgTAP 44). Staging đạt (2026-12-12, sau PR #72): `cron.job` có `purge-event-registrations`, lịch `17 19 * * *`, đang bật; chạy tay `purge_event_registrations()` trả 0. Không cần dự phòng.
   - Kiểm chứng: bật extension trong migration, lên lịch một job, chạy thử trên staging.
   - Dự phòng: một workflow GitHub Actions chạy mỗi ngày, gọi hàm bằng một khóa chỉ dùng cho việc này. Cần bạn đồng ý vì là cách làm mới.
2. **S2: trang công khai đọc Supabase mà vẫn tĩnh** (lần đầu): `'use cache'`, `cacheTag`, `revalidateTag` với Cache Components của Next 16, và bản build production.
   - **Kết quả (T012, 2026-12-16): đạt, không cần dự phòng.** Đọc bằng publishable key, không phiên (`src/lib/events/public.ts`), trong `'use cache'` có `cacheTag('events')` và `cacheLife('hours')` (để sự kiện đã qua tự rời danh sách). Admin lưu sự kiện thì gọi `updateTag('events')` (Next 16, thay `revalidateTag` trong server action; đã có từ T011). `pnpm build`: `/en/events`, `/vi/events` và trang từng sự kiện sắp tới là tĩnh (○). `generateStaticParams` phải trả ít nhất một giá trị: khi chưa có sự kiện thì trả một địa chỉ giữ chỗ, trang đó là 404. Sự kiện thêm sau khi build: dựng ở lần mở đầu rồi giữ lại; trang chi tiết đặt `instant = false` (như `[...rest]`) để chờ dữ liệu thay vì hiện khung tạm. Trên bản build production, lần mở đầu một địa chỉ không có sự kiện trả nội dung 404 với mã 200 (kèm `noindex`), các lần sau trả 404; e2e kiểm nội dung. Build cần đọc được Supabase (CI đã chạy Supabase local trước bước build; Vercel đọc Supabase thật). Giới hạn số lần gửi dùng chung bí mật băm IP `CONTACT_RATE_SECRET` của form liên hệ, bảng đếm riêng (D13).
   - Kiểm chứng: đọc hướng dẫn trong `node_modules/next/dist/docs/`, build rồi chạy e2e với `CI=1`.
   - Dự phòng: đọc lúc build (`generateStaticParams`) và build lại khi sửa sự kiện (deploy hook). Cách này chậm hơn nhưng vẫn tĩnh.
3. **Tổng kết năm chậm khi dữ liệu nhiều.** Khoảng 300 người × 52 tuần × 3 loại, dưới 50 nghìn dòng mỗi năm: nhỏ. Vẫn có index `(group_id, meeting_date)` và `(person_id)`.
4. **Ngày theo múi giờ.** Server Vercel chạy giờ UTC. Mọi phép tính ngày làm trong database bằng `Asia/Ho_Chi_Minh`, có test sát nửa đêm.

## 9. Câu hỏi đã chốt

- **Q1 (2026-12-12): Nhân sự (Staff Team) có xem người mới không?** Có. Chủ dự án: Nhân sự ngang cấp Trưởng/Phó nhóm; cấp dưới xem được thì cấp trên xem được hết. Spec v0.8.

## 10. Đối chiếu với spec

| User story | Đáp ứng bởi |
|---|---|
| US1 Điểm danh nhóm nhỏ, ban ngành | D1, D2, D4, D5; 3.3 `set_attendance`, `attendance_roll`; 4 Điểm danh; 7 |
| US2 Buổi Chúa Nhật | D1, D5, D7, D8; 4 Buổi Chúa Nhật; 7 |
| US3 (bỏ) | Không làm |
| US4 Sự kiện có đăng ký | D11–D16; 4 Sự kiện, Đăng ký công khai; S1, S2 |
| US5 Tổng kết năm | D3, D6, D10; 4 Tổng kết năm; 7 |
| Trường hợp biên | Cùng lúc: D2. Mất mạng: 4. Xóa hồ sơ: D9. Một nhóm nhỏ: `004` T037. Không có nhóm nhỏ: chỉ vào tổng số (D7). Tổng số nhỏ hơn: D7. Đăng ký trùng: D12 |
