# 004: Tín hữu và tổ chức: Plan kỹ thuật

> Trạng thái: **Đã duyệt** (2026-12-07)
> **2026-12-11: plan v1.6 đã duyệt** (D33: giới hạn một nhóm nhỏ, hai ban ngành, Trưởng/Phó một ban ngành; D34: giờ sinh hoạt ban ngành, cảnh báo trùng giờ; theo spec v1.6). **2026-12-10: plan v1.5 đã duyệt** (D25 sửa: bỏ ghi chú thăm viếng của Trưởng nhóm; D27 menu theo phần; D28 sơ đồ dùng màu và mô tả khối; D29 tự sửa thông tin của mình; D30 Ban ngành của tôi (PIC, Care); D31 mọi thay đổi hồ sơ qua yêu cầu, Core Team giám sát duyệt; D32 cột mốc do Head Unit và Core Team; theo spec v1.5). **2026-12-10: plan v1.4 đã duyệt** (D25 ghi chú thăm viếng của Trưởng nhóm, D26 bình luận cho Thư ký và Quản trị hệ thống, theo spec v1.4). **2026-12-09: plan v1.3 đã duyệt** (D18 sửa, D24 mới: Trưởng/Phó nhóm tra tên và xem các nhóm, theo spec v1.3). **2026-12-08: spec v1.2 đã duyệt**; plan v1.2 ở mục 11 (cuối file), **đã duyệt 2026-12-08**. (mô hình vai trò mới, đường báo cáo, Nhóm của tôi, duyệt sửa hồ sơ). D9 ("sơ đồ không cấp quyền"), mục quyền và RLS của Leader sẽ được viết lại trong plan v1.2 sau khi spec được duyệt. Phần plan hiện tại vẫn đúng cho T001–T012.
> Spec: [spec.md](spec.md) (đã duyệt v1.1)

Tài liệu này mô tả **cách làm**. Tên bảng, hàm, file viết bằng tiếng Anh. Dùng lại nền của `001`: `has_permission()`, `audit.log_change()`, `requirePermission()`, i18n admin, dữ liệu giả trong `fake-data/`.

## 1. Quyết định kỹ thuật chính

| # | Quyết định | Lý do | Phương án đã loại |
|---|---|---|---|
| D1 | **Mọi đọc và ghi dữ liệu tín hữu đi qua phiên của người dùng**, RLS áp dụng. Server action và trang vẫn gọi `requirePermission()` trước (như `001` D7) | Phạm vi Leader, quyền xem/sửa và nhật ký (đúng người thực hiện) được kiểm ở database; server chỉ là lớp thứ hai | Dùng secret key rồi lọc ở server: một lỗi lọc là lộ dữ liệu |
| D2 | **Phạm vi Leader** bằng một hàm `public.can_view_person(person_id)` (`security definer`, `stable`) dùng trong mọi policy liên quan đến người | Một chỗ định nghĩa "ai thấy ai"; hàm đọc bảng nhóm bằng quyền chủ sở hữu nên policy của `people` và `group_members` không gọi vòng lẫn nhau | Viết điều kiện join trong từng policy: lặp lại, dễ đệ quy RLS |
| D3 | **Thủ quỹ tra tên qua hàm** `public.person_lookup(query)` trả về đúng `id`, họ tên, tên gia đình; Thủ quỹ không có quyền SELECT trên `people` | RLS chỉ lọc theo dòng, không lọc theo cột. Hàm cho phép giới hạn cột chắc chắn | View riêng cho Thủ quỹ: view bỏ qua RLS theo mặc định, khó kiểm soát; cấp SELECT rồi ẩn cột ở giao diện: lộ qua API |
| D4 | **Đức tin, sinh hoạt, giới tính, quan hệ gia đình, vai trò trong nhóm, loại nhóm** là cột `text` có `check` (danh sách cố định, tên hiển thị ở messages). **Loại cột mốc** là bảng cấu hình được | Spec v1.1 chốt đức tin và sinh hoạt là danh sách cố định; loại cột mốc thì Thư ký quản lý | Bảng tra cứu cho mọi thứ: thêm màn hình không ai cần |
| D5 | **Tìm không dấu** bằng extension `unaccent` và `pg_trgm`: cột `search_text` (chữ thường, bỏ dấu, gồm họ tên, tên khác, email, số điện thoại chỉ còn chữ số) do trigger cập nhật, index GIN trigram | "nguyen van" tìm được "Nguyễn Văn An"; nhanh với vài trăm đến vài nghìn người | Bỏ dấu ở app rồi lọc trong bộ nhớ: phải tải cả danh sách; full-text search của Postgres: không có cấu hình tiếng Việt |
| D6 | **Danh sách người** đọc qua hàm `public.search_people(...)` `security invoker` (RLS áp dụng), trả về một trang kèm tên gia đình, các nhóm và tổng số dòng | Bộ lọc theo nhóm, khoảng ngày cột mốc và tìm không dấu cần join; một lần gọi cho mỗi trang | Nhiều truy vấn từ client rồi ghép: chậm, phân trang sai |
| D7 | **Chống ghi đè** bằng cột `version` (trigger tăng mỗi lần sửa). Lưu = `update ... where id = $1 and version = $2`; không dòng nào khớp thì báo "hồ sơ đã thay đổi, tải lại" | Spec: hai người sửa cùng lúc không âm thầm ghi đè | So `updated_at`: kém tin cậy hơn một số nguyên |
| D8 | **Vai trò trong nhóm và nhiệm kỳ trong ban có lịch sử**: mỗi dòng có `started_on`, `ended_on` (trống = đang giữ). Đổi vai trò = kết thúc dòng cũ, thêm dòng mới (một hàm làm cả hai trong một transaction) | Sơ đồ tổ chức cần lịch sử nhiệm kỳ, kể cả phần tự động theo Trưởng/Phó nhóm (US6); Leader mất phạm vi ngay khi dòng kết thúc | Chỉ lưu vai trò hiện tại: mất lịch sử |
| D9 | **Ban tự động theo nhóm**: bảng `boards` có `include_group_leads`, `include_group_deputies`, `include_board_id`. Sơ đồ tính lúc đọc bằng hàm `public.org_chart()` (`security definer`, chỉ trả họ tên, vai trò, ngày bắt đầu) | Không nhập lại Trưởng/Phó; đổi ở trang nhóm thì sơ đồ đổi theo; người không có quyền xem tín hữu (Media, Thủ quỹ) vẫn xem được sơ đồ mà không đọc được bảng `people` | Sao chép Trưởng/Phó vào bảng nhiệm kỳ bằng trigger: hai nguồn sự thật |
| D10 | **Nhật ký theo quyền**: bảng `audit.table_permissions (table_name, permission_code)`. `audit_log_entries()` chỉ trả dòng của bảng mà người xem có quyền tương ứng. Ghi chú thăm viếng dùng trigger riêng `audit.log_pastoral_note()` ghi `id`, `person_id`, `author_id`, ngày, **không có nội dung** | Thực hiện quyết định roadmap 2026-12-07 (plan 001 mục 3.5) | Quyền xem nhật ký riêng cho từng loại: thêm quyền mà không ai cần; không ghi nhật ký ghi chú: trái quy tắc nhật ký |
| D11 | **Xóa theo yêu cầu** bằng hàm `public.erase_person(person_id, typed_name)` (`security definer`, quyền `members.erase`): xóa dữ liệu của người đó, xóa các dòng nhật ký nói về người đó, ghi một dòng `erase` không có dữ liệu cá nhân. Trigger chặn sửa nhật ký cho phép đúng trường hợp này qua một cờ trong transaction mà chỉ hàm này đặt | Spec US8: nhật ký chỉ còn "đã xóa hồ sơ theo yêu cầu". Mọi thứ trong một transaction: hoặc xóa hết, hoặc không xóa gì | Giữ nhật ký cũ: còn dữ liệu cá nhân sau khi xóa; tắt trigger chặn: mở lỗ hổng cho mọi người |
| D12 | **Import Excel: đọc file trong trình duyệt** (thư viện đọc `.xlsx`, tải động chỉ ở trang import), kiểm tra từng dòng bằng chính schema zod của form, rồi gửi các dòng đã chọn (JSON) tới server action. Server kiểm tra lại và ghi tất cả trong **một** lời gọi hàm `public.import_people(rows jsonb)` (một transaction) | File không bao giờ rời máy người dùng, nên "không lưu file" luôn đúng; tránh giới hạn kích thước body của server action; tất cả hoặc không dòng nào | Tải file lên server rồi đọc: phải nâng giới hạn body, file đi qua Vercel |
| D13 | **Xuất hồ sơ** là route handler `GET /admin/people/[id]/export` trả file JSON có cấu trúc rõ (hồ sơ, gia đình, nhóm, cột mốc, nhiệm kỳ; không có ghi chú thăm viếng), quyền `members.erase` | Dạng phổ biến cho yêu cầu dữ liệu cá nhân; đọc được và dễ chuyển | Excel: nhiều bảng lồng nhau khó trình bày; PDF: thêm thư viện |
| D14 | **Gắn tài khoản với hồ sơ**: cột `people.profile_id` (unique, null được). Chỉ người có cả `members.manage` và `users.manage` gắn hoặc gỡ. (Làm ở T015, chủ dự án duyệt 2026-12-10) Sau D31, Quản trị hệ thống không còn `members.manage` nên điều kiện thành `users.manage` và `members.view`, qua hàm `link_person_account()` | Spec US2: một tài khoản tối đa một hồ sơ; phạm vi Leader dựa vào liên kết này | Bảng nối riêng: không cần cho quan hệ 1-1 |

## 2. Cấu trúc thư mục

```
supabase/migrations/
    2026xxxx_members_core.sql          # extension, people, households, milestone_types, milestones
    2026xxxx_groups.sql                # groups, group_members, can_view_person()
    2026xxxx_org_chart.sql             # boards, board_roles, board_terms, org_chart()
    2026xxxx_pastoral_notes.sql
    2026xxxx_members_audit.sql         # audit.table_permissions, audit_log_entries() mới, erase
    2026xxxx_members_functions.sql     # search_people, person_lookup, duplicates, import_people
supabase/tests/12-...sql → 18-...sql   # pgTAP theo từng migration
src/app/(admin)/admin/(protected)/
    people/page.tsx                    # danh sách, tìm, lọc
    people/new/page.tsx
    people/[id]/page.tsx               # hồ sơ: thông tin, gia đình, nhóm, cột mốc, ghi chú thăm viếng
    people/[id]/edit/page.tsx
    people/[id]/export/route.ts
    people/import/page.tsx
    households/page.tsx, households/[id]/page.tsx
    groups/page.tsx, groups/new/page.tsx, groups/[id]/page.tsx
    org-chart/page.tsx                 # mọi người dùng admin
    org-chart/manage/page.tsx          # ban, vai trò, nhiệm kỳ
    settings/milestone-types/page.tsx
src/lib/members/                       # truy vấn, chuẩn hóa (bỏ dấu, số điện thoại), tìm trùng
src/lib/validation/person.ts, household.ts, group.ts, board.ts, milestone.ts, pastoral-note.ts, import.ts
src/components/admin/members/          # PersonForm, PeopleTable, MilestoneTimeline, ...
src/components/admin/nav-items.ts      # thêm mục menu
messages/en.json, vi.json              # namespace Members, Households, Groups, OrgChart, PastoralNotes, Import
fake-data/seed/03-members.sql          # người, gia đình, nhóm, ban giả
fake-data/imports/people-sample.xlsx   # file mẫu giả để thử import
tests/unit/..., tests/e2e/...
```

Mỗi trang admin export `instant = false` và gọi `requirePermission()` (test `admin-pages.test.ts` đã kiểm).

## 3. Database

### 3.1 Bảng

Mọi bảng có `created_at`, `updated_at` (trigger `set_updated_at`). Khóa chính `id uuid default gen_random_uuid()` trừ khi ghi khác.

**`people`**

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `full_name` | text not null | 2–120 ký tự |
| `other_name` | text | tên gọi khác hoặc tên tiếng Anh |
| `gender` | text | `male`, `female`, hoặc trống |
| `birth_date` | date | |
| `phone` | text | lưu như người dùng nhập; so trùng bằng số đã chuẩn hóa |
| `email` | citext | |
| `address` | text | khi không lấy theo gia đình |
| `faith` | text not null | `believer`, `non_believer` |
| `activity` | text not null default `active` | `active`, `moved_away`, `deceased` |
| `household_id` | uuid FK → `households` `on delete set null` | |
| `household_relation` | text | `head`, `spouse`, `child`, `parent`, `other`; bắt buộc khi có `household_id` (check) |
| `note` | text | ghi chú chung (không phải ghi chú thăm viếng) |
| `consent_on` | date | trống = chưa xác nhận đồng ý |
| `profile_id` | uuid unique FK → `profiles` | tài khoản admin gắn với hồ sơ |
| `search_text` | text not null | trigger điền (D5) |
| `version` | int not null default 1 | trigger tăng (D7) |

Index: GIN trigram trên `search_text`; `(household_id)`; `(activity)`; `(lower(email))`; chuỗi số điện thoại chuẩn hóa.

**`households`**: `name` text not null, `address` text, `archived_at` timestamptz. Trigger: khi người cuối cùng rời gia đình thì đặt `archived_at` (US3); thêm người vào gia đình đã lưu trữ thì bỏ `archived_at`.

**`milestone_types`**: `code` text PK, `name_en`, `name_vi`, `sort_order`, `archived_at`. Khởi tạo: `believed`, `baptized`, `joined`, `married`, `moved_in`, `moved_out`, `died` (tên Anh/Việt).

**`milestones`**: `person_id` FK → `people` `on delete cascade`, `type_code` FK → `milestone_types`, `occurred_on` date not null, `precision` text not null (`year`, `month`, `day`; ngày được làm tròn về đầu năm hoặc đầu tháng, check), `note` text. Index `(person_id, occurred_on)`, `(type_code, occurred_on)`.

**`groups`**: `kind` text not null (`ministry`, `small_group`), `name_en`, `name_vi` (ít nhất một không trống), `description`, `archived_at`.

**`group_members`**: `group_id` FK, `person_id` FK `on delete cascade`, `role` text not null (`lead`, `deputy`, `member`), `started_on` date not null default today, `ended_on` date (null = đang ở nhóm). Unique một-dòng-đang-hiệu-lực cho mỗi (nhóm, người): index unique `(group_id, person_id) where ended_on is null`. Check `ended_on >= started_on`. Trigger: không thêm thành viên vào nhóm đã lưu trữ; không lưu trữ nhóm còn thành viên đang hiệu lực (spec: không xóa nhóm còn thành viên; lưu trữ thì không nhận thêm).

**`boards`**: `name_en`, `name_vi`, `sort_order`, `include_group_leads` bool, `include_group_deputies` bool, `include_board_id` uuid FK → `boards` (trigger chặn vòng lặp), `archived_at`.

**`board_roles`**: `board_id` FK, `name_en`, `name_vi`, `sort_order`, `archived_at`.

**`board_terms`**: `board_role_id` FK, `person_id` FK `on delete cascade`, `started_on` date not null, `ended_on` date. Một vai trò có nhiều người cùng lúc (không unique).

**`pastoral_notes`**: `person_id` FK `on delete cascade`, `author_id` uuid not null FK → `profiles`, `visited_on` date not null, `body` text not null (≤ 5.000 ký tự). Không có DELETE qua API.

**`audit.table_permissions`**: `table_name` text PK, `permission_code` FK → `permissions` (D10).

### 3.2 Dữ liệu khởi tạo và quyền mới

Trong migration (dữ liệu cấu hình thật, không phải dữ liệu giả):

- Loại cột mốc (7 loại), năm ban ngành (Media Team / Ban Truyền Thông, Worship Team / Ban Thờ Phượng, Welcome Team / Ban Chào Mừng, Translation Team / Ban Thông Dịch, Treasury Team / Ban Thủ Quỹ).
- Hai ban: **Ban lãnh đạo** (Leadership Board): vai trò Mục sư quản nhiệm, Chấp sự; `include_group_leads`. **Ban nhân sự mở rộng** (Extended Staff Board): `include_board_id` = Ban lãnh đạo, `include_group_deputies`. Tên tiếng Anh của hai ban là đề xuất, sửa được trong admin.

Quyền mới:

| Quyền | Gán cho |
|---|---|
| `members.view` (xem mọi người) | chức vụ `pastoral_team`, `deacon`; nhiệm vụ `secretary`, `system_admin` |
| `members.view_led` (xem người trong nhóm mình phụ trách) | chức vụ `leader` |
| `members.lookup` (tra họ tên và gia đình) | nhiệm vụ `treasurer` |
| `members.manage` (thêm, sửa hồ sơ, gia đình, cột mốc, loại cột mốc) | nhiệm vụ `secretary`, `system_admin` |
| `members.import` | nhiệm vụ `secretary`, `system_admin` |
| `members.erase` (xuất và xóa theo yêu cầu) | nhiệm vụ `system_admin` |
| `groups.view` | chức vụ `pastoral_team`, `deacon`; (Leader xem nhóm mình phụ trách qua `members.view_led`) |
| `groups.manage` | nhiệm vụ `secretary`, `system_admin` |
| `org_chart.view` | chức vụ `pastoral_team`, `deacon`, `leader`; mọi nhiệm vụ. Staff không có quyền mặc định (quy tắc `001`), nên Staff xem sơ đồ qua nhiệm vụ của mình (đổi khi làm T002) |
| `org_chart.manage` | nhiệm vụ `secretary`, `system_admin` |
| `pastoral_notes.access` (xem, thêm, sửa ghi chú của mình) | chức vụ `pastoral_team`, `deacon`, `leader` (Leader chỉ với người trong nhóm mình) |

### 3.3 Hàm và trigger

| Hàm | Mô tả |
|---|---|
| `public.immutable_unaccent(text)` | Bọc `unaccent` để dùng được trong index và trigger |
| `public.normalize_phone(text)` | Chỉ giữ chữ số; `84…` đầu số → `0…` |
| `people_search_text()` trigger | Điền `search_text` = bỏ dấu, chữ thường của họ tên, tên khác, email, số điện thoại chuẩn hóa |
| `bump_version()` trigger | `version = old.version + 1` mỗi lần UPDATE trên `people` |
| `public.my_person_id()` | Hồ sơ gắn với tài khoản đang đăng nhập (`people.profile_id = auth.uid()`) |
| `public.led_group_ids()` | Các nhóm mà `my_person_id()` đang là `lead` hoặc `deputy` (`ended_on` trống, nhóm chưa lưu trữ) |
| `public.can_view_person(uuid)` | `members.view`, hoặc (`members.view_led` và người đó đang ở một nhóm trong `led_group_ids()`). `security definer`, `stable` |
| `public.search_people(query, faith, activity, group_id, gender, unconfirmed, baptized_from, baptized_to, joined_from, joined_to, include_inactive, page, page_size)` | `security invoker`; trả về trang người kèm tên gia đình, mảng nhóm, `total_count` |
| `public.person_lookup(query, max)` | Cần `members.lookup` hoặc `members.view`; trả `id`, `full_name`, `household_name` (D3); Leader chỉ thấy người trong phạm vi |
| `public.possible_duplicates(full_name, phone, email, exclude_id)` | Cần `members.manage`; so họ tên bỏ dấu, số điện thoại chuẩn hóa, email |
| `public.possible_duplicates_many(candidates jsonb, exclude_id)` | Như trên cho cả một file import trong một lần gọi (tối đa 2.000), trả kết quả theo vị trí (thêm khi làm T007) |
| `public.led_person_ids()` | Người trong phạm vi Leader (thành viên hiện tại của các nhóm trong `led_group_ids()`), dùng trong policy SELECT (S2) |
| `public.search_terms(text)` | Tách ô tìm thành các từ không dấu, `+84` → `0`, thoát ký tự `%`, `_` |
| `public.change_group_role(group_id, person_id, role, on_date)` | Kết thúc dòng hiện tại, thêm dòng mới (D8); `role = null` là rời nhóm |
| `public.org_chart()` / `public.org_chart_history(board_id)` | Cần `org_chart.view`; ban, vai trò (gán tay và tự động "Trưởng/Phó <tên nhóm>"), họ tên, ngày bắt đầu (và kết thúc cho lịch sử). Gộp một người xuất hiện nhiều lần trong một ban (D9) |
| `public.import_people(rows jsonb)` | `security invoker`, cần `members.import`; kiểm tra lại từng dòng, thêm tất cả trong một transaction, trả số đã thêm |
| `public.erase_person(person_id, typed_name)` | D11. Từ chối nếu `typed_name` không khớp họ tên hoặc hồ sơ đang gắn tài khoản |
| `audit.log_pastoral_note()` trigger | D10: ghi nhật ký ghi chú thăm viếng không có `body` |
| `audit.prevent_change()` (sửa) | Cho phép DELETE trên `audit.log` khi `current_setting('audit.erasing', true) = 'on'`, cờ chỉ `erase_person()` đặt (`set_config(..., true)`, hết hiệu lực cuối transaction). Role API không có quyền ghi `audit.log` nên không thể tự đặt cờ rồi xóa |
| `public.audit_log_entries()` (thay thế) | Thêm điều kiện theo `audit.table_permissions`; cột "người được nói tới" lấy thêm họ tên từ `people` cho các bảng tín hữu |

### 3.4 RLS và nhật ký

Bật RLS trên mọi bảng mới; `anon` không có quyền gì.

| Bảng | SELECT | INSERT / UPDATE / DELETE |
|---|---|---|
| `people` | `can_view_person(id)` | INSERT, UPDATE: `members.manage`. DELETE: không ai (chỉ `erase_person`). Gắn/gỡ `profile_id`: thêm điều kiện `users.manage` (trigger kiểm cột) |
| `households` | `members.view`, hoặc Leader khi có thành viên trong phạm vi | `members.manage`; không DELETE (tự lưu trữ) |
| `milestone_types` | người đăng nhập | `members.manage`; không DELETE (lưu trữ) |
| `milestones` | `can_view_person(person_id)` | `members.manage` |
| `groups` | `groups.view`, hoặc `id in led_group_ids()` | `groups.manage`; không DELETE (lưu trữ) |
| `group_members` | `groups.view`, hoặc nhóm trong `led_group_ids()` | `groups.manage` (qua `change_group_role`) |
| `boards`, `board_roles`, `board_terms` | không SELECT trực tiếp cho người chỉ có `org_chart.view`; đọc qua `org_chart()`. `org_chart.manage` đọc trực tiếp | `org_chart.manage` |
| `pastoral_notes` | `pastoral_notes.access` và `can_view_person(person_id)` | INSERT: như SELECT và `author_id = auth.uid()`. UPDATE: như SELECT và `author_id = auth.uid()` (trigger chặn đổi `person_id`, `author_id`). DELETE: không ai |
| `audit.table_permissions` | không ai qua API | chỉ migration |

Nhật ký (`audit.log_change()`): `people`, `households`, `milestones`, `milestone_types`, `groups`, `group_members`, `boards`, `board_roles`, `board_terms`. `pastoral_notes`: `audit.log_pastoral_note()`.

`audit.table_permissions`: `people`, `households`, `milestones`, `group_members`, `board_terms` → `members.view`; `pastoral_notes` → `pastoral_notes.access`. Các bảng còn lại không chứa dữ liệu cá nhân, ai có `audit.view` đều thấy.

Hệ quả: Quản trị hệ thống (có `audit.view`, `members.view`) thấy nhật ký hồ sơ nhưng không thấy dòng nhật ký ghi chú thăm viếng nào (spec US7: không thấy kể cả số lượng). Leader và Thư ký không có `audit.view` nên không mở trang nhật ký (như `001`).

## 4. Luồng xử lý chính

Mọi server action: `requirePermission()` → parse zod (schema dùng chung với form) → gọi Supabase bằng phiên người dùng → trả `{ ok }` hoặc `{ ok: false, error, fieldErrors }`, giữ dữ liệu trên form (mẫu form của `001`).

1. **Thêm người**: trước khi lưu gọi `possible_duplicates`. Có kết quả: form hiện danh sách người có thể trùng (mở hồ sơ hoặc "Vẫn tạo mới"); lần gửi thứ hai kèm `confirmDuplicate`. Ô "đã đồng ý cung cấp thông tin" đánh dấu sẵn → `consent_on = hôm nay`.
2. **Sửa người**: gửi kèm `version`; không dòng nào cập nhật → lỗi `stale`, form báo "Hồ sơ vừa được người khác sửa. Tải lại để xem bản mới" và giữ nội dung đã nhập.
3. **Đổi sinh hoạt sang Đã chuyển đi/Đã qua đời**: form gợi ý thêm cột mốc tương ứng (cùng ngày) và nhắc nếu người đó còn ở nhóm hoặc giữ vai trò trong ban (spec: chỉ nhắc, không tự gỡ).
4. **Nhóm**: thêm/đổi vai trò/rời nhóm qua `change_group_role`. Trang nhóm cảnh báo khi nhóm không có Trưởng.
5. **Sơ đồ tổ chức**: trang đọc `org_chart()`; trang quản lý (`org_chart.manage`) sửa ban, vai trò, nhiệm kỳ, các cờ tự động.
6. **Import**: chọn file → đọc trong trình duyệt (D12) → kiểm tra cột bắt buộc và từng dòng (zod), giới hạn 2.000 dòng và 5 MB → gọi server action tìm trùng cho các dòng hợp lệ (gửi họ tên, số điện thoại, email) → bảng xem trước: hợp lệ, lỗi kèm lý do, có thể trùng (bỏ qua / vẫn tạo) → xác nhận → server action kiểm tra lại, gọi `import_people` → tổng kết. Ô "những người trong file đã đồng ý cung cấp thông tin" đánh dấu sẵn → `consent_on` là ngày import. Mẫu file tải ở trang import (tạo trong trình duyệt từ danh sách cột, không có dữ liệu). Tên cột khớp file Excel thật khi bạn gửi (câu hỏi mở của spec); trước đó dùng cột theo hồ sơ.
7. **Xuất**: `GET /admin/people/[id]/export` → `checkPermission('members.erase')` → JSON, tên file `person-<id>.json`, `Cache-Control: no-store`.
8. **Xóa theo yêu cầu**: hộp xác nhận gõ lại họ tên → server action gọi `erase_person` → về danh sách, thông báo đã xóa.
9. **Ghi chú thăm viếng**: chỉ tải khi người xem có `pastoral_notes.access` (không có quyền thì phần ghi chú không hiện, không có số lượng). Sửa chỉ hiện với ghi chú của chính mình.

## 5. Giao diện và i18n

- Menu: Tín hữu (`members.view`, `members.view_led` hoặc `members.lookup`), Gia đình, Nhóm (`groups.view`, `groups.manage` hoặc Leader), Sơ đồ tổ chức (`org_chart.view`). Thủ quỹ: trang Tín hữu chỉ có ô tra tên và kết quả họ tên, gia đình.
- Danh sách: bảng trên desktop, thẻ trên điện thoại; ô tìm có debounce, cập nhật URL (`?q=&faith=…&page=`) để chia sẻ và quay lại được.
- Hồ sơ: các phần Thông tin, Gia đình, Nhóm, Cột mốc (dòng thời gian), Ghi chú thăm viếng (nếu có quyền). Ngày không đầy đủ hiển thị theo độ chính xác ("2015", "03/2015").
- Nhãn đức tin, sinh hoạt, giới tính, quan hệ, vai trò nhóm, loại nhóm nằm trong messages (`Members.faith.believer`...). Tên nhóm, ban, vai trò, loại cột mốc có hai ngôn ngữ trong database; thiếu một bản thì hiện bản còn lại.
- Thao tác không hoàn tác (xóa theo yêu cầu) có hộp xác nhận gõ lại họ tên; các trạng thái trống có hướng dẫn và nút thêm đầu tiên.
- Namespace mới trong `messages/en.json`, `vi.json`: `Members`, `Households`, `Groups`, `OrgChart`, `PastoralNotes`, `MemberImport`, `MilestoneTypes`; `AuditLog` thêm tên các bảng mới và hành động `erase`.

## 6. Dữ liệu giả

- `fake-data/seed/03-members.sql`: khoảng 40 người giả (tên Việt có dấu và tên tiếng Anh, email `@vision-fake.test`, số điện thoại giả `0900 000 0xx`), 10 gia đình, năm ban ngành và hai nhóm nhỏ có Trưởng/Phó, nhiệm kỳ trong hai ban, vài cột mốc, vài ghi chú thăm viếng giả. Hồ sơ của `leader@vision-fake.test` là Trưởng một nhóm nhỏ (để test phạm vi Leader); `deacon@`, `secretary@` gắn hồ sơ.
- `fake-data/imports/people-sample.xlsx` (và một file có lỗi): dữ liệu giả để thử import; e2e dùng.
- `fake-data/fixtures/members.ts`: id cố định cho test.

## 7. Kiểm thử

| Loại | Nội dung |
|---|---|
| pgTAP | Mỗi bảng: RLS bật, `anon` không làm được gì. Ma trận quyền theo từng vai trò giả: Pastoral/Deacon/Secretary/System admin thấy mọi người; Leader chỉ thấy người trong nhóm mình phụ trách và mất phạm vi khi `ended_on` được đặt; Thủ quỹ không SELECT được `people` nhưng `person_lookup` trả đúng ba cột; Media chỉ đọc được `org_chart()`. Ghi chú thăm viếng: Secretary/System admin/Thủ quỹ/Leader nhóm khác đọc 0 dòng; chỉ tác giả sửa; không ai xóa. Chỉ `members.manage` ghi hồ sơ; gắn `profile_id` cần thêm `users.manage`. `version` tăng; `search_text` bỏ dấu (kể cả "đ"). Gia đình tự lưu trữ. Nhóm lưu trữ không nhận thành viên. Vòng lặp ban bị chặn. `org_chart()` gộp người xuất hiện nhiều lần. Nhật ký: dòng `people` chỉ trả cho người có `members.view`; dòng `pastoral_notes` không có nội dung và chỉ trả cho `pastoral_notes.access`. `erase_person`: xóa hết, nhật ký chỉ còn một dòng `erase`, từ chối khi gõ sai tên hoặc hồ sơ gắn tài khoản, người không có `members.erase` bị từ chối. `import_people`: một dòng sai thì không dòng nào được thêm |
| Vitest | Schema zod (người, gia đình, nhóm, cột mốc, import từng dòng); chuẩn hóa số điện thoại, bỏ dấu; định dạng ngày theo độ chính xác; đọc file Excel mẫu ra đúng dòng và lỗi; mục menu theo quyền; mọi trang mới có `instant = false` (test có sẵn) |
| Playwright | Thư ký: thêm người (cảnh báo trùng, vẫn tạo mới), sửa, đổi sinh hoạt (ẩn khỏi danh sách mặc định); tìm "nguyen van" ra "Nguyễn Văn …"; lọc. Hai tab sửa cùng hồ sơ: tab lưu sau nhận thông báo, nội dung còn nguyên. Gia đình, nhóm (đổi Trưởng → sơ đồ đổi theo), sơ đồ tổ chức ở hai ngôn ngữ. Leader: chỉ thấy người nhóm mình, mở hồ sơ người khác → không có quyền. Thủ quỹ: tra tên, không thấy liên lạc. Ghi chú thăm viếng: Deacon thêm và sửa; Secretary không thấy phần này. Import file mẫu: xem trước, lỗi từng dòng, xác nhận, tổng kết. System admin: xuất JSON, xóa theo yêu cầu (gõ sai tên bị chặn). Màn hình 360px cho danh sách và hồ sơ; quét axe các trang mới |
| Kiểm tra tay | Import file Excel thật của Hội Thánh **trên production** khi bạn sẵn sàng (xem trước, không lưu file); đối chiếu vài hồ sơ |

## 8. Rủi ro và điểm cần kiểm chứng sớm

| # | Điểm chưa chắc | Cách kiểm chứng | Phương án dự phòng |
|---|---|---|---|
| S1 | `unaccent` bỏ dấu đúng mọi chữ tiếng Việt (kể cả `đ/Đ`, chữ tổ hợp khi gõ trên điện thoại) và dùng được trong index | pgTAP với danh sách chữ có dấu; thử chữ dạng tổ hợp (NFD). **Kết quả 2026-12-07**: `unaccent` (schema `extensions`) bỏ dấu đúng mọi nguyên âm tiếng Việt và `đ/Đ`; chữ dạng tổ hợp (NFD) cũng đúng sau khi `normalize(..., NFC)` trong `immutable_unaccent`. Index GIN trigram trên `search_text` tạo được. Không cần phương án dự phòng | Tự viết hàm thay ký tự (`translate`) cho bảng chữ tiếng Việt; chuẩn hóa NFC trước khi lưu |
| S2 | RLS dùng `can_view_person()` không gây đệ quy và đủ nhanh cho trang danh sách | pgTAP và `explain analyze` với 2.000 người giả trên máy. **Kết quả 2026-12-07**: không đệ quy, nhưng gọi `can_view_person()` cho từng dòng thì một trang 25 người trong 2.015 người mất 277 ms (Ban lãnh đạo) và 768 ms (Leader, 304 người trong phạm vi). **Chọn phương án dự phòng**: policy SELECT của `people`, `milestones`, `households`, `pastoral_notes` dùng `members.view` hoặc `id in (select led_person_ids())` (tính một lần mỗi truy vấn); `can_view_person()` chỉ còn cho kiểm tra một dòng (thêm, sửa, tra tên). Sau khi đổi: 12–14 ms và khoảng 5 ms (`explain analyze`); pgTAP `18` giữ ngưỡng 250 ms | Tính trước danh sách người trong phạm vi một lần mỗi truy vấn (CTE trong `search_people`) |
| S3 | Xóa theo yêu cầu với nhật ký chỉ-thêm (cờ `audit.erasing`) mà không mở lỗ hổng | pgTAP: role `authenticated` tự gọi `set_config('audit.erasing','on')` rồi xóa nhật ký → vẫn bị từ chối. **Kết quả 2026-12-07**: đạt. `authenticated` và `service_role` bật cờ rồi xóa hoặc sửa nhật ký đều bị từ chối (không có quyền DELETE trên `audit.log`; trigger còn chặn thêm khi `current_user` là role API). Không có cờ thì kể cả chủ bảng cũng không xóa được; UPDATE luôn bị chặn. `erase_person()` tắt cờ ngay sau khi xóa. Không cần phương án dự phòng (`17-erase-person.test.sql`) | Không xóa dòng nhật ký mà ghi đè `old_data`/`new_data` bằng `null` qua cùng cơ chế |
| S4 | Đọc `.xlsx` trong trình duyệt: thư viện còn được bảo trì, không có lỗ hổng đã biết, kích thước chấp nhận được khi tải động; đọc đúng ngày tháng và số điện thoại (số 0 đầu) | Spike với file mẫu giả có ngày, số điện thoại dạng số và dạng chữ. **Kết quả 2026-12-07**: chọn `read-excel-file` (MIT, bản mới nhất 9.3.x, vẫn được bảo trì). `xlsx` trên npm dừng ở 0.18.5 và có lỗ hổng đã biết; `exceljs` không ra bản mới từ 12/2024 và nặng hơn nhiều. Khi đóng gói cho trình duyệt (kèm code của mình) khoảng 66 KB, 19 KB sau nén, tải động chỉ ở trang import; `pnpm audit` không báo lỗ hổng. Đọc bằng `read-excel-file/universal` với `worker: false` (file ≤ 2.000 dòng, không cần thêm script worker) và `parseNumber` giữ số dạng chữ. Ngày ở ô kiểu ngày đọc đúng; ngày gõ dạng chữ (`DD/MM/YYYY`, `YYYY-MM-DD`) tự đọc; số điện thoại gõ dạng số mất số 0 đầu, `phoneFromCell` thêm lại cho số 9 chữ số; chữ tiếng Việt dạng tổ hợp được chuẩn hóa NFC. File mẫu giả tạo bằng `write-excel-file` (devDependency). Không cần phương án dự phòng | Chỉ nhận CSV (Excel "Save as CSV UTF-8"), đọc bằng hàm tự viết |
| S5 | Leader scope khi một tài khoản Leader chưa gắn hồ sơ | pgTAP: thấy 0 người. **Kết quả 2026-12-07**: tài khoản có `members.view_led` nhưng chưa gắn hồ sơ: `my_person_id()` trả null, thấy 0 người và 0 nhóm; gắn vào hồ sơ Phó nhóm thì thấy đúng các thành viên hiện tại của nhóm (`13-groups.test.sql`) | (Đúng theo spec, không cần dự phòng) |

## 9. Đối chiếu với spec

| User story | Đáp ứng bởi |
|---|---|
| US1 Danh sách và tìm kiếm | D1, D2, D3, D5, D6; 3.3 `search_people`, `person_lookup`; mục 5; S1, S2 |
| US2 Hồ sơ một người | 3.1 `people`; D7, D14; 4.1–4.3; `possible_duplicates` |
| US3 Gia đình | 3.1 `households`; trigger lưu trữ |
| US4 Cột mốc | 3.1 `milestone_types`, `milestones`; lọc trong `search_people` |
| US5 Ban ngành và nhóm nhỏ | 3.1 `groups`, `group_members`; D8; `change_group_role`; `can_view_person`; (v1.6) D33, D34 |
| US6 Sơ đồ tổ chức | D9; 3.1 `boards`, `board_roles`, `board_terms`; `org_chart()` |
| US7 Ghi chú thăm viếng | 3.1 `pastoral_notes`; D10; RLS mục 3.4 |
| US8 Đồng ý, xuất, xóa | `consent_on`; D11, D13; `erase_person`; S3 |
| US9 Import Excel | D12; `import_people`; 4.6; S4; `fake-data/imports/` |
| Trường hợp biên: nhật ký, quyền qua API, song ngữ, ngày không đầy đủ | 3.4; 7 (pgTAP); 5 |

## 10. Cần chuẩn bị (hỏi khi tới task)

- **Tên cột file Excel thật** (chỉ tên cột): trước task import.
- **Import dữ liệu thật**: sau khi feature lên production; bạn tự chạy import trên production và rà soát. Không cần dịch vụ mới.

## 11. Thay đổi v1.2 (2026-12-08, đã duyệt)

Thực hiện spec v1.2 (mô hình vai trò mới, đường báo cáo, sơ đồ hình, Nhóm của tôi, yêu cầu sửa hồ sơ, bình luận). Mục 1–10 vẫn đúng cho phần đã làm, trừ chỗ mục này thay thế.

### 11.1 Quyết định kỹ thuật

| # | Quyết định | Lý do | Phương án bỏ |
|---|---|---|---|
| D15 | **Giữ mã chức vụ, đổi tên hiển thị**: `pastoral_team` = Head Unit, `deacon` = "Deacon / Core Team", `leader` = Trưởng/Phó nhóm, `staff` = Personnel (Nhân sự). Thêm chức vụ mới `core_team_leader` | Chủ dự án muốn Deacon giữ nguyên ("để khỏi thay đổi"). Mã là định danh nội bộ trong hồ sơ, test, dữ liệu giả; đổi mã phải chuyển khóa ngoại khắp nơi mà người dùng không thấy khác gì. Comment trong migration ghi rõ mã nào là gì | Đổi mã (`head_unit`, `core_team`...): nhiều thay đổi, rủi ro, không thêm giá trị |
| D16 | **Đường báo cáo là cột trỏ tới hồ sơ người**: `groups.reports_to_person_id` (nhóm → người) và `board_terms.reports_to_person_id` (người trong Ban quản trị → người trên) | Phạm vi Core Team so với `my_person_id()` (cơ chế đã có ở D2, D14). Trỏ tới người thay vì nhiệm kỳ nên gia hạn hay đổi vai trò không làm đứt đường | Trỏ tới nhiệm kỳ: kết thúc nhiệm kỳ là mất đường, phải gán lại; bảng cạnh riêng: thêm join mà không cần nhiều-nhiều |
| D17 | **Phạm vi sửa nhóm** bằng hàm `public.managed_group_ids()` (`security definer`, `stable`): `groups.manage` → mọi nhóm; `groups.manage_reporting` → ban ngành (không nhóm nhỏ) có `reports_to_person_id = my_person_id()`. `change_group_role`, sửa nhóm và RLS của `groups`, `group_members` dùng hàm này | Một chỗ định nghĩa "ai sửa nhóm nào", giống D2 cho "ai thấy ai". Loại quyền vẫn từ chức vụ (spec: có tên trong sơ đồ mà không có chức vụ Core Team thì không sửa được) | Kiểm trong từng server action: database không chặn, gọi thẳng API là qua |
| D18 | **Trưởng/Phó nhóm không vào khu quản trị** ((v1.3) trừ tra tên và xem nhóm, xem D24): bỏ `members.view_led` khỏi danh sách quyền mở trang Tín hữu, Gia đình, Nhóm; bỏ `org_chart.view` của chức vụ `leader`. Thêm quyền `my_groups.access` cho trang `/admin/my-groups`. `members.view_led` giữ lại nhưng chỉ còn là phạm vi RLS (đọc thành viên nhóm mình) | Trang mới vẫn nằm trong khung admin (cùng đăng nhập, menu chỉ còn Nhóm của tôi và Tài khoản), không phải dựng khu riêng. RLS phạm vi Leader đã có và đã test (D2) | Khu riêng `/portal`: là việc của `007-member-portal`; bỏ hẳn `members.view_led`: phải viết lại RLS đang chạy đúng |
| D19 | **Trưởng sửa, Phó xem**: phân biệt theo vai trò trong nhóm, không theo chức vụ. Hàm `public.my_group_role(group_id)` trả `lead`, `deputy` hoặc null. Trưởng thêm và bớt **thành viên** (vai trò `member`) qua `change_group_role`; đổi ai làm Trưởng/Phó vẫn cần `managed_group_ids()` | Spec US10; một tài khoản có thể là Trưởng nhóm này, Phó nhóm khác | Hai chức vụ riêng cho Trưởng và Phó: một người không giữ được cả hai |
| D20 | **Yêu cầu sửa hồ sơ** là bảng `member_change_requests`: `person_id`, `requested_by`, `changes jsonb` (mỗi trường: giá trị cũ, giá trị mới), `base_version`, `status` (`pending`, `approved`, `rejected`), `reviewed_by`, `reviewed_at`, `reason`. Gửi: Trưởng của một nhóm có người đó. Duyệt hoặc từ chối: hàm `public.review_member_change(id, approve, reason)` (`security definer`, quyền `member_changes.review`) áp dụng thay đổi trong một transaction. Trường cho phép: họ tên, tên gọi khác, giới tính, ngày sinh, điện thoại, email, địa chỉ | Hồ sơ chung không đổi cho tới khi duyệt (spec US11). Nhật ký có cả người gửi (dòng yêu cầu) và người duyệt (dòng `people`). `base_version` khác `version` hiện tại → giao diện báo hồ sơ đã đổi và hiện giá trị hiện tại trước khi duyệt | Cho Trưởng sửa thẳng rồi duyệt sau: hồ sơ chung đã sai trong lúc chờ |
| D21 | **Bình luận nhóm**: bảng `group_comments` (`group_id`, `author_id`, `body` ≤ 2.000 ký tự). Đọc và viết: Trưởng, Phó của nhóm; người trong `managed_group_ids()` có `groups.manage_reporting`; Head Unit, Core Team Leader (quyền `groups.comment_all`). Tác giả sửa được của mình, không ai xóa. Nhật ký **không lưu nội dung** (như ghi chú thăm viếng) | Spec US12. Bình luận có thể nói về người trong nhóm nên đối xử như ghi chú: ai, khi nào, không nội dung | Lưu cả nội dung vào nhật ký: lộ nội dung cho người xem nhật ký |
| D22 | **Sơ đồ hình là SVG dựng ở server** từ dữ liệu của hàm mới `public.org_chart_graph()` (`security definer`, `org_chart.view`; trả các tầng, người, nhóm kèm Trưởng/Phó, đường báo cáo, số người đang sinh hoạt; không liên lạc). Bố cục tính bằng TypeScript trong `src/lib/org-chart/layout.ts` (tầng cố định từ trên xuống; trong Ban quản trị xếp theo đường báo cáo; nhóm chia hai khối Ban ngành và Nhóm nhỏ; dải Hội chúng dưới cùng). Máy tính: SVG nhúng trong trang. Điện thoại: `<img>` trỏ tới route `GET /admin/org-chart/chart.svg` (kiểm quyền, `Cache-Control: private, no-store`), bấm để mở lớn và phóng to. Danh sách theo ban (T013) giữ ở dưới làm bản đọc được cho trình đọc màn hình | Không thêm thư viện. Ảnh luôn dựng từ dữ liệu hiện tại nên tự cập nhật sau mỗi thay đổi (spec US6), không có bước "vẽ lại". SVG phóng to không vỡ nét, nhẹ hơn PNG | Thư viện vẽ sơ đồ (mermaid, d3, react-flow): thêm phụ thuộc lớn cho bố cục cố định; PNG dựng ở server: cần thư viện ảnh, chữ tiếng Việt dễ lỗi font |
| D24 | (v1.3) **Trưởng/Phó nhóm tra tên và xem nhóm**: chức vụ `leader` thêm `members.lookup` (trang Tín hữu ở chế độ tra tên, `person_lookup()` trả toàn Hội Thánh, chỉ họ tên và gia đình; cũng là ô tìm người khi Trưởng thêm thành viên ở Nhóm của tôi) và `groups.view` (trang Nhóm chỉ xem; RLS của `groups`, `group_members` đã mở cho `groups.view`). Họ tên thành viên các nhóm đọc qua hàm mới `public.group_roster(group_id)` (`security definer`, cần `groups.view` hoặc `groups.manage`; trả người, họ tên, vai trò, ngày bắt đầu, kết thúc; không liên lạc), vì RLS của `people` chỉ cho Trưởng/Phó đọc người trong nhóm mình. Tên người chỉ là liên kết tới hồ sơ khi có `members.view` | Spec v1.3: danh sách Hội Thánh và thành viên nhóm là hai dữ liệu riêng. Dùng lại tra tên của Thủ quỹ (D3) và RLS nhóm đã có; liên lạc và hồ sơ vẫn theo `can_view_person()` | Mở `can_view_person()` cho mọi người: lộ liên lạc, cột mốc của cả Hội Thánh; trang riêng cho Trưởng/Phó: lặp lại trang Nhóm |
| D25 | (v1.5) **Bỏ**: chức vụ `leader` không còn `pastoral_notes.access`; policy của `pastoral_notes` trở lại `pastoral_notes.access` và `members.view` (mọi người có quyền ghi chú đều có `members.view`), không cần `pastoral_scope_person_ids()`. Giữ `pastoral_note_thread(person)` (tên người viết, cùng quy tắc). ~~**Ghi chú thăm viếng của Trưởng nhóm**: chức vụ `leader` giữ `pastoral_notes.access`; phạm vi người thì theo hàm mới `public.pastoral_scope_person_ids()` (`security definer`): có `members.view` → mọi người; không thì thành viên hiện tại (chưa kết thúc) của các nhóm chưa lưu trữ mà `my_group_role() = 'lead'` (kể cả chính Trưởng: chủ dự án chốt 2026-12-10). Policy SELECT, INSERT, UPDATE của `pastoral_notes` dùng hàm này thay `members.view or led_person_ids()`. Màn hình: trang `/admin/my-groups/[id]/members/[personId]/notes` (chỉ Trưởng), dùng chung phần ghi chú với trang hồ sơ~~ | Phó dùng chung chức vụ `leader` nên quyền không đủ để phân biệt; vai trò trong nhóm (D19) thì đủ. Tính tập người một lần mỗi truy vấn như S2. | Chức vụ riêng cho Trưởng: một người có thể là Trưởng nhóm này, Phó nhóm khác (D19); bỏ hẳn quyền của `leader` rồi thêm quyền mới: thêm mã quyền mà vẫn cần kiểm vai trò trong nhóm |
| D26 | (v1.4) **Bình luận cho Thư ký và Quản trị hệ thống**: gán `groups.comment_all` cho nhiệm vụ `secretary` và `system_admin` (đọc và viết mọi nhóm, như Head Unit). `can_comment_group()` không đổi | Spec v1.4. Dùng lại quyền đã có, không thêm quy tắc | Quyền chỉ đọc riêng: chủ dự án chọn cho cả hai "xem"; viết thêm không mở dữ liệu nào khác |
| D27 | (v1.5) **Menu theo phần**: `nav-items.ts` thành danh sách phần (`top`, `management`, `self`, `system`; `ministries` để dành cho feature Mục vụ), mỗi phần có tiêu đề và các mục, một mục có thể có mục con (Phục vụ → Nhóm nhỏ, Ban ngành). Quyền từng mục giữ như cũ; phần không còn mục nào thì ẩn. Danh sách nhóm tách thành `/admin/cell-groups` và `/admin/departments` (cùng một component, loại cố định); `/admin/groups` chuyển về `/admin/departments`, trang chi tiết `/admin/groups/[id]` giữ nguyên. Gia đình không còn mục menu riêng: liên kết từ trang Tín hữu. Phần Cá nhân có thêm Cột mốc của tôi (D32); Loại cột mốc sang phần Hệ thống | Theo menu chủ dự án đề xuất. Route riêng cho hai loại nhóm để mục menu sáng đúng chỗ mà không đọc tham số địa chỉ | Giữ menu phẳng; lọc bằng `?kind=` (mục menu không biết đang ở loại nào) |
| D28 | (v1.5) **Sơ đồ: màu thay đường báo cáo của nhóm, mô tả khối**: bỏ **mọi** đường nối trong sơ đồ (máy tính và ảnh trên điện thoại), kể cả giữa người trong Ban quản trị; mỗi người trong Ban quản trị có một màu theo thứ tự (bảng màu là design token `--org-1` … `--org-6`, đủ tương phản với chữ trắng), nhóm lấy màu của người nó báo cáo cho, nhóm chưa có đường báo cáo màu trung tính. Bảng mới `org_chart_blocks (code, description_en, description_vi)` cho sáu khối cố định (`head_unit`, `core_team`, `departments`, `cell_groups`, `assembly`, `system_admin`): RLS đọc `org_chart.view`, sửa `org_chart.manage`, có nhật ký. Khối Quản trị hệ thống hiện người có nhiệm vụ `system_admin` (qua `org_chart_graph()`, chỉ họ tên). Trang xem bỏ ngày bắt đầu và lịch sử nhiệm kỳ; lịch sử chuyển sang trang quản lý | Dữ liệu đường báo cáo (`reports_to_person_id`) vẫn quyết định quyền (D17), chỉ đổi cách vẽ. Khối là cố định nên dùng mã thay vì bảng ban | Lưu màu trong database (thêm cấu hình mà chủ dự án không yêu cầu); mô tả gắn vào `boards` (bốn trong sáu khối không phải ban) |
| D29 | (v1.5) **Tự sửa thông tin của mình**: hàm `update_my_person(p_values jsonb)` (`security definer`): chỉ các trường của `CHANGE_FIELDS` (D22, cùng kiểm tra giá trị như `request_member_change`), chỉ hồ sơ `my_person_id()`, kiểm `version` như form sửa hồ sơ; nhật ký qua trigger có sẵn (người sửa là chính mình). Trang `/admin/account` thành **Thông tin cá nhân**: form này cộng thiết lập tài khoản hiện có. Không có quyền mới: mọi người dùng đang hoạt động có hồ sơ gắn tài khoản | Không mở quyền sửa bảng `people` cho mọi người; dùng lại kiểm tra của yêu cầu sửa hồ sơ | Policy UPDATE trên `people` cho `id = my_person_id()` (mở mọi cột, kể cả đức tin, đồng ý) |
| D30 | (v1.5) **Nhóm nhỏ của tôi, Ban ngành của tôi**: `/admin/my-groups` tách thành `/admin/my-cell-groups` và `/admin/my-departments` (cùng component, loại cố định; trang nhóm `/admin/my-groups/[id]` giữ). Mỗi trang có hai phần: **Đảm nhiệm (PIC)**: nhóm mình là Trưởng/Phó (`my_group_role()`); **Giám sát (Care)**: nhóm có `reports_to_person_id = my_person_id()` (Core Team Leader, Head Unit: theo đường báo cáo, không phải mọi nhóm, để danh sách gọn); nhóm ở phần Care mở trang nhóm `/admin/groups/[id]`. Mục menu hiện khi danh sách không rỗng (layout đã đọc số nhóm, như số yêu cầu chờ duyệt) | Theo menu mới; Core Team cũng "quản trị ban ngành tương ứng" | Một trang chung cho mọi nhóm (khác menu chủ dự án muốn) |
| D31 | (v1.5) **Mọi thay đổi hồ sơ người khác qua yêu cầu** (mở rộng D21–D22 của T024): quyền mới `member_changes.request` cho `leader`, `deacon`, `core_team_leader`, `pastoral_team`; phạm vi gửi qua hàm `member_change_scope(person)`: Trưởng **và Phó** với thành viên hiện tại của nhóm mình; Core Team với người trong `managed_group_ids()`; Core Team Leader, Head Unit với mọi người. `member_changes.review` thêm `deacon`, bỏ `system_admin`; phạm vi duyệt: Core Team Leader, Head Unit mọi yêu cầu; Core Team yêu cầu về người đang thuộc một nhóm trong `managed_group_ids()`; `reviewed_by <> requested_by`. `CHANGE_FIELDS` mở rộng ra mọi trường của form hồ sơ, kể cả `household_id`, `household_relation` (trừ cột mốc); gia đình (tạo mới, tên, địa chỉ) qua yêu cầu cùng bảng (cột `household_id` hoặc gia đình mới trong `changes`), người duyệt là Core Team giám sát một người trong gia đình, hoặc Core Team Leader, Head Unit. Bỏ quyền ghi `households` trực tiếp. Bỏ quyền UPDATE `people` của `members.manage`; tách `members.create` (thêm người, import: nhiệm vụ `secretary`, `system_admin`); trang `/admin/people/[id]/edit` thành form gửi yêu cầu (dùng chung với form của Trưởng nhóm) | Chủ dự án: chỉ người chịu trách nhiệm sửa, mọi thay đổi cần Core Team duyệt. Dùng lại luồng T024 thay vì làm luồng thứ hai | Giữ sửa thẳng cho Head Unit, Core Team Leader (trái với "mọi thay đổi cần duyệt") |
| D32 | (v1.5) **Cột mốc**: quyền mới `milestones.manage` (đánh dấu, sửa cột mốc, không cần duyệt) cho `pastoral_team`, `core_team_leader`, `deacon` thay `members.manage`; `milestone_types.manage` chỉ còn nhiệm vụ `system_admin`. Trang Cột mốc của tôi đọc cột mốc của `my_person_id()` qua hàm `my_milestones()` (`security definer`, chỉ xem) | Theo trả lời của chủ dự án | Cột mốc qua yêu cầu như hồ sơ (chủ dự án chọn đánh dấu thẳng) |
| D23 | **Cấu hình chung tách khỏi sửa hồ sơ**: quyền mới `milestone_types.manage` (Thư ký, Quản trị hệ thống) thay `members.manage` cho danh sách loại cột mốc | Spec: Head Unit và Core Team Leader sửa hồ sơ nhưng không sửa cấu hình chung | Giữ chung `members.manage`: Head Unit sửa được cấu hình |
| D33 | (v1.6) **Giới hạn nhóm mỗi người**: trigger `before insert or update` trên `group_members` (chỉ xét dòng đang hiệu lực, `ended_on is null`): đếm nhóm đang hiệu lực **khác nhóm của dòng này** cùng loại với nhóm đó; `small_group` ≥ 1 hoặc `ministry` ≥ 2 thì `raise` với mã lỗi riêng (`P0001`, thông điệp có mã `group_limit_small_group` / `group_limit_ministry` và tên nhóm hiện tại); dòng có `role` `lead` hoặc `deputy` ở một `ministry` mà người đó đã là `lead`/`deputy` ở ban ngành khác thì `group_limit_ministry_lead`. Khóa dòng người (`select ... for update` trên `people`) trước khi đếm để hai lần thêm đồng thời không cùng lọt. `change_group_role` và mọi đường thêm thành viên đi qua trigger này; server action dịch mã lỗi thành thông báo hai ngôn ngữ. Dữ liệu cũ vượt giới hạn không bị sửa: hàm `group_limit_violations()` (`groups.manage`) liệt kê để Thư ký xử lý | Spec v1.6. Loại nhóm nằm ở bảng `groups` nên không dùng unique index trên `group_members` được; trigger là một chỗ chặn cho cả giao diện, API và import (T017) | Unique index với cột loại nhóm chép sang `group_members`: phải đồng bộ khi đổi loại nhóm; kiểm ở server action: gọi thẳng API là qua; `check` constraint: không đọc được bảng khác |
| D34 | (v1.6) **Giờ sinh hoạt ban ngành**: cột mới trên `groups`: `meeting_weekday` smallint 1–7 theo ISO (1 = thứ Hai, 7 = Chủ Nhật), `meeting_start` time, `meeting_end` time, null được; `check` chỉ ban ngành có giờ, có cả ba hoặc không có gì, `meeting_end > meeting_start`. Hàm `ministry_schedule_conflicts(person_id, group_id)` (`security invoker`) trả ban ngành đang hiệu lực của người đó trùng giờ với nhóm đích. Server action thêm thành viên gọi hàm này trước; có trùng mà chưa xác nhận thì trả cảnh báo, form hiện hộp "Vẫn thêm" | Spec v1.6: trùng giờ chỉ cảnh báo, nên không chặn ở database (khác D33). Một khung giờ mỗi ban đủ cho hiện tại | Bảng lịch nhiều khung giờ mỗi ban: chưa cần; chặn ở trigger: trái spec |

### 11.2 Quyền theo chức vụ (thay bảng mục 3.2 khi xong T019)

| Quyền | Gán cho |
|---|---|
| `members.view`, `groups.view`, `org_chart.view`, `pastoral_notes.access`, `audit.view` | `pastoral_team` (Head Unit), `core_team_leader`, `deacon` (Core Team) |
| `members.manage` ((v1.5, D31) không còn sửa `people`), `groups.manage`, `org_chart.manage`, `member_changes.review`, `groups.comment_all` | `pastoral_team`, `core_team_leader`; (v1.4, D26) `groups.comment_all` cả nhiệm vụ `secretary`, `system_admin` |
| (v1.5, D31) `member_changes.request` | `pastoral_team`, `core_team_leader`, `deacon`, `leader` |
| (v1.5, D31) `member_changes.review` | thêm `deacon` (phạm vi giám sát) |
| (v1.5, D31) `members.create` | nhiệm vụ `secretary`, `system_admin` |
| (v1.5, D32) `milestones.manage` | `pastoral_team`, `core_team_leader`, `deacon` |
| `groups.manage_reporting` | `deacon` |
| `users.manage` | **chỉ** nhiệm vụ `system_admin` (bỏ khỏi `pastoral_team`) |
| `member_changes.review` | ~~thêm nhiệm vụ `system_admin`~~ ((v1.5, D31) bỏ) |
| `my_groups.access`, `members.view_led` (phạm vi RLS), ~~`pastoral_notes.access`~~ ((v1.5, D25) bỏ); (v1.3, D24) `members.lookup`, `groups.view` | `leader` (Trưởng/Phó nhóm); bỏ `org_chart.view` |
| `milestone_types.manage` | ~~nhiệm vụ `secretary`~~ ((v1.5, D32) bỏ), `system_admin` |

Nhiệm vụ Thư ký, Thủ quỹ, Media, Người kiểm đếm giữ như cũ.

### 11.3 Database (migration mới, không sửa migration cũ)

- `positions`: đổi `name_en`, `name_vi` (D15); thêm `core_team_leader`. Quyền mới và gán quyền theo 11.2.
- `groups.reports_to_person_id`, `board_terms.reports_to_person_id` (null được, `on delete set null`); trigger chặn một người báo cáo cho chính mình.
- Ban khởi tạo: đổi "Leadership Board" thành **Head Unit** (vai trò Mục sư quản nhiệm; bỏ "gồm Trưởng các nhóm"); vai trò Chấp sự chuyển sang ban mới **Core Team** (vai trò Core Team Leader, Core Team; giữ các nhiệm kỳ đã có); "Extended Staff Board" thành **Staff Team** (gồm Trưởng và Phó các nhóm, không gồm ban khác). Làm bằng `update` theo tên khởi tạo, an toàn khi chạy trên production đã có dữ liệu.
- Hàm: `managed_group_ids()`, `my_group_role(group_id)`, `org_chart_graph()`, `review_member_change(...)`; sửa `change_group_role` (D17, D19) và RLS của `groups`, `group_members`.
    - (Làm ở T019) `change_group_role` thành `security definer`, tự kiểm quyền theo D17 và D19, để Trưởng nhóm thêm và bớt thành viên mà không có quyền ghi trực tiếp vào `group_members`; RLS ghi của `groups`, `group_members` theo `managed_group_ids()`. Trigger `guard_group_scope`: chỉ người có `groups.manage` mới đổi loại nhóm hay đường báo cáo, để Core Team không tự kéo thêm ban về mình.
- Bảng mới `member_change_requests`, `group_comments`: RLS, nhật ký (`group_comments` không nội dung), pgTAP trong cùng migration.
    - (Làm ở T024) Gửi yêu cầu qua hàm `request_member_change(person, values)` (`security definer`): tự đọc giá trị cũ và `version` từ hồ sơ, bỏ trường không đổi, kiểm giá trị theo ràng buộc của `people`; bảng không có quyền ghi trực tiếp. Đọc qua `pending_member_changes()` (người duyệt: tên người gửi, giá trị hiện tại; người duyệt không đọc được `profiles` của người khác), `my_member_change_requests()` (Trưởng nhóm: tên người cả khi người đó đã rời nhóm), `pending_member_change_count()` (số ở menu). `erase_person` xóa cả nhật ký của các yêu cầu.
    - (Làm ở T025) Quy tắc ai bình luận nhóm nào nằm ở một hàm `can_comment_group(group)` (`security definer`), dùng cho RLS của `group_comments` và cho màn hình; tên người viết đọc qua `group_comment_thread(group)` (người khác không đọc được `profiles`). Chỉ cho sửa cột `body` (quyền theo cột); nhóm đã lưu trữ giữ bình luận nhưng không thêm mới. Thư ký và Quản trị hệ thống không nằm trong luồng bình luận (D21 không liệt kê).
    - (Làm ở T014) D25 theo v1.5: bỏ `pastoral_notes.access` của `leader`; ba policy của `pastoral_notes` dùng `pastoral_notes.access` và `members.view`; tên người viết đọc qua `pastoral_note_thread(person)` (`security definer`, báo lỗi 42501 cho người không có quyền), như `group_comment_thread` ở T025.
    - (Làm ở T029) D26: migration `20261210130000_comments_for_admins.sql`.
    - (Làm ở T030) D27: route `/admin/cell-groups`, `/admin/departments` (`groups/GroupList.tsx`), `/admin/groups` chuyển hướng về Ban ngành; Tài khoản và Nhóm của tôi tạm ở phần Cá nhân cho tới T031, T033.
    - (Làm ở T031) D30: hàm `my_group_overview()` (`security definer`): nhóm của người đang đăng nhập (Trưởng/Phó: `lead`, `deputy`; nhóm báo cáo cho mình: `care`; nhóm vừa là PIC vừa là Care chỉ hiện ở PIC), kèm số thành viên hiện tại; layout đọc một lần để biết hiện mục menu nào. `/admin/my-groups` chuyển về Nhóm nhỏ của tôi. Nhóm PIC mở `/admin/my-groups/[id]` khi có `my_groups.access`, còn lại mở trang nhóm.
    - (Làm ở T032) D28: bảng `org_chart_blocks` có thêm `sort_order` (thứ tự hiện); API chỉ sửa được hai cột mô tả (quyền theo cột), không thêm, không xóa khối. `org_chart_graph()` thêm `system_admins` (họ tên tài khoản đang hoạt động có nhiệm vụ Quản trị hệ thống). Màu: mỗi người trong các ban của sơ đồ lấy màu theo thứ tự xuất hiện (vòng lại sau sáu màu); bảng màu ở `tokens.css` và `brand-colors.ts` (ảnh SVG không đọc được CSS), unit test giữ hai nơi khớp. Ở phần mô tả bên dưới sơ đồ, ban đầu tiên (theo thứ tự) là khối Head Unit, các ban còn lại là khối Core Team, như các tầng của sơ đồ.
    - (Làm ở T035) D32: ba policy ghi của `milestones` cần `milestones.manage` và `members.view`. Form hồ sơ chỉ đề nghị thêm cột mốc "Chuyển đi"/"Qua đời" cho người có `milestones.manage` (Thư ký không còn thấy ô này; server từ chối nếu gửi thẳng). `my_milestones()` trả cả ghi chú của cột mốc cho chính người đó.
    - (Làm ở T034) D31: migration `20261210170000_all_changes_by_request.sql`. `member_change_requests` có thêm `household_id` (yêu cầu về một gia đình: tên, địa chỉ) và `person_id` thành null được; gia đình mới là giá trị `new_household` trong `changes`, tạo lúc duyệt. `households.version` (chỉ tăng khi đổi tên hay địa chỉ) để báo yêu cầu đã cũ như hồ sơ. Gửi kèm `version` của form: hồ sơ đã bị đổi sau khi mở form thì không gửi (40001). `members.manage` giờ nghĩa là gửi và duyệt cho mọi người (Head Unit, Core Team Leader). Cột mốc "Chuyển đi"/"Qua đời" thêm ngay lúc gửi yêu cầu (D32: cột mốc không cần duyệt). Danh sách Tín hữu bỏ nút sửa từng dòng; nút "Đề nghị sửa" ở trang hồ sơ.
    - (Làm ở T015) D14: `link_person_account(person, profile)` và `unlinked_accounts()` (`security definer`, cần `users.manage`; gắn cần thêm `members.view`).
    - (Làm ở T036) Không đổi database. Phiên bị thu hồi khi lưu thông tin tài khoản: đăng xuất ở trình duyệt, về trang đăng nhập (`error=session_ended`).
    - (Làm ở T033) D29: trường tự sửa là các trường cơ bản của D20 (họ tên, tên khác, giới tính, ngày sinh, điện thoại, email, địa chỉ), không gồm đức tin, sinh hoạt, ghi chú, đồng ý, gia đình (theo cột "không chọn" của D29; những trường này vẫn qua yêu cầu). Thêm `my_person()` (`security definer`) để trang đọc hồ sơ của chính mình, vì Trưởng nhóm không có `members.view`. Lưu nhiều lần trên cùng trang được: hàm trả `version` mới.
    - (Làm ở T016) D13: không thêm hàm database; route đọc với quyền của người dùng (Quản trị hệ thống có `members.view`).
- (v1.5) Migration: bỏ `pastoral_notes.access` của `leader` và phạm vi D25 (T014); `org_chart_blocks` (D28); `update_my_person()` (D29); quyền và phạm vi gửi, duyệt yêu cầu (D31); `milestones.manage`, `my_milestones()` (D32).

### 11.4 Màn hình

| Đường dẫn | Ai | Nội dung |
|---|---|---|
| `/admin/org-chart` | `org_chart.view` | Sơ đồ hình (máy tính: SVG trong trang; điện thoại: ảnh bấm để mở lớn), ~~rồi danh sách theo ban và lịch sử nhiệm kỳ (T013)~~ (v1.5, T032) rồi công việc của từng khối: mô tả và người trong khối, không ngày bắt đầu |
| `/admin/org-chart/chart.svg` | `org_chart.view` | Ảnh sơ đồ, luôn dựng mới |
| `/admin/org-chart/manage` | `org_chart.manage` | Như T013, thêm "báo cáo cho" ở mỗi nhiệm kỳ; mục **Đường báo cáo của các nhóm** (mỗi nhóm một ô chọn người trong Ban quản trị), nhắc nhóm chưa có đường báo cáo; (v1.5, T032) sửa mô tả từng khối, lịch sử nhiệm kỳ của từng ban |
| `/admin/groups`, `/admin/groups/[id]` | như cũ; (v1.3) Trưởng/Phó qua `groups.view` | Nút sửa theo `managed_group_ids()`; ô bình luận (D21); (v1.3) thành viên đọc qua `group_roster()`, tên chỉ liên kết hồ sơ khi có `members.view` (D24) |
| `/admin/my-groups`, `/admin/my-groups/[id]` | `my_groups.access` | Nhóm mình; thành viên (họ tên, vai trò, điện thoại, email); Trưởng: thêm, bớt thành viên, gửi yêu cầu sửa; Phó: xem; cả hai: bình luận |
| `/admin/member-changes` | `member_changes.review` | Yêu cầu chờ duyệt: trường nào đổi từ gì sang gì, cảnh báo khi hồ sơ đã đổi; Duyệt, Từ chối (kèm lý do) |

Menu: thêm Nhóm của tôi, Yêu cầu sửa hồ sơ (kèm số chờ duyệt). Trưởng/Phó nhóm: Tổng quan, Tín hữu (tra tên), Nhóm (chỉ xem), Nhóm của tôi, Tài khoản (v1.3).

### 11.5 Dữ liệu giả và kiểm thử

- `fake-data`: thêm tài khoản giả **Core Team Leader**; Fake Deacon là Core Team; gán đường báo cáo (ví dụ Media, Translation → Fake Deacon; nhóm nhỏ → Core Team Leader giả); một yêu cầu sửa hồ sơ chờ duyệt; vài bình luận. Không dùng tên thật trong sơ đồ của chủ dự án.
- pgTAP: ma trận quyền mới theo từng tài khoản giả; Core Team sửa được ban ngành báo cáo cho mình, không sửa được ban khác và nhóm nhỏ; Trưởng thêm/bớt thành viên, không đổi Trưởng/Phó; Phó không sửa; Head Unit không còn `users.manage`; duyệt yêu cầu áp dụng đúng và một lần; bình luận đúng người đọc, nhật ký không có nội dung.
- Unit: bố cục sơ đồ (`layout.ts`): tầng, thứ tự, đường nối, không chồng khung; dữ liệu trống.
- E2e: theo tiêu chí từng task ở `tasks.md` phần D; `check:ui` cả hai ngôn ngữ, có trang điện thoại cho sơ đồ.

### 11.6 Rủi ro

- **Bố cục SVG tự viết**: tên dài, nhiều nhóm. Giới hạn: khung rộng cố định, tên xuống dòng tối đa hai dòng, khối nhóm chia cột theo số nhóm. Có unit test cho bố cục; nếu sau này bộ máy phức tạp hơn nhiều, xem lại D22.
- **Thu hẹp quyền Leader** đụng các test đã có của T008–T012 (menu, trang Tín hữu, Nhóm): cập nhật test cùng task T021, không xóa test không liên quan.
- **Bỏ `users.manage` của Head Unit** đụng test `001` (Pastoral Team mời người dùng): cập nhật trong T019.
