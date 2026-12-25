# Sơ đồ quan hệ thực thể (ERD)

> Trạng thái: bản mô tả **hiện trạng** (cập nhật 2026-12-20, theo spec v0.9), lấy từ `supabase/migrations/` đến `20261220140000_public_pages.sql` (baseline, bỏ chuyển quỹ, loại tài liệu, Plans, Plans v2, trang công khai). Không thêm tính năng: chỗ nào khác với `spec-structure.md` thì ghi ở mục 6.
> Sơ đồ viết bằng Mermaid (GitHub tự vẽ). Khi đổi schema, cập nhật file này cùng migration.
> Tài liệu liên quan: `architecture.md` (hệ thống), `modules.md` (từng module), `spec-structure.md` (cái cần xây).

## 1. Tổng quan các nhóm bảng

| Nhóm | Bảng | Dùng cho |
|---|---|---|
| Tài khoản và quyền | `auth.users` (Supabase), `profiles`, `positions`, `responsibilities`, `permissions`, `position_permissions`, `responsibility_permissions`, `user_responsibilities` | Ai được vào admin, làm được gì (Settings → Users) |
| Tín hữu và tổ chức | `people`, `groups`, `group_members`, `church_roles`, `leader_assignments` | Members, Departments, Cell groups, Ban lãnh đạo, Roles |
| Kế hoạch | `plans`, `plan_categories`, `plan_tasks`, `plan_subtasks` | Plans, Calendar, Dashboard |
| Tài chính | `funds`, `money_accounts`, `finance_categories`, `finance_transactions`, `expense_requests` | Quỹ, Invoice |
| Tài liệu | `documents`, `document_types` | Documents, Functions → Loại tài liệu |
| Nội dung public | `posts`, `ministries`, `sermons`, `books`, `page_blocks`, `church_info`, `public_events` | Operation: Post, Ministries, Resources, Home Page, About Us, Visit Us, Contact, Events |
| Hệ thống | `audit.log`, `audit.table_permissions` | Nhật ký |

Tổng cộng 33 bảng của dự án (31 ở schema `public`, 2 ở schema `audit`), chưa kể `auth.users` của Supabase; 4 bucket Storage (`finance-files`, `avatars`, `documents`, `content`). Mọi bảng bật RLS.

## 2. ERD: tài khoản, quyền, tín hữu, nhóm

```mermaid
erDiagram
    AUTH_USERS ||--o| PROFILES : "1-1, xoa user xoa profile"
    POSITIONS ||--o{ PROFILES : "mot position moi nguoi"
    POSITIONS ||--o{ POSITION_PERMISSIONS : has
    PERMISSIONS ||--o{ POSITION_PERMISSIONS : granted
    RESPONSIBILITIES ||--o{ RESPONSIBILITY_PERMISSIONS : has
    PERMISSIONS ||--o{ RESPONSIBILITY_PERMISSIONS : granted
    PROFILES ||--o{ USER_RESPONSIBILITIES : holds
    RESPONSIBILITIES ||--o{ USER_RESPONSIBILITIES : assigned
    PROFILES |o--o{ PROFILES : "invited_by"
    PROFILES |o--o| PEOPLE : "people.profile_id (tai khoan cua tin huu)"
    PEOPLE ||--o{ PERSON_MILESTONES : "cascade"
    PEOPLE ||--o{ GROUP_MEMBERS : joins
    GROUPS ||--o{ GROUP_MEMBERS : has
    CHURCH_ROLES ||--o{ LEADER_ASSIGNMENTS : "restrict"
    PEOPLE ||--o{ LEADER_ASSIGNMENTS : "cascade"
    GROUPS |o--o{ LEADER_ASSIGNMENTS : "phu trach"
    PERMISSIONS ||--o{ AUDIT_TABLE_PERMISSIONS : "doc nhat ky"

    AUTH_USERS {
        uuid id PK
        text email
    }
    PROFILES {
        uuid id PK "= auth.users.id"
        text full_name
        citext email
        text position_code FK
        text locale "en | vi"
        text status "invited | active"
        uuid invited_by FK
        timestamptz invited_at
        timestamptz activated_at
        text avatar_path
    }
    POSITIONS {
        text code PK "pastoral_team, core_team_leader, deacon, leader, staff"
        text name_en
        text name_vi
        int sort_order
    }
    RESPONSIBILITIES {
        text code PK "system_admin"
        text name_en
        text name_vi
        int sort_order
    }
    PERMISSIONS {
        text code PK "17 ma, vd members.view"
        text description
    }
    POSITION_PERMISSIONS {
        text position_code PK
        text permission_code PK
    }
    RESPONSIBILITY_PERMISSIONS {
        text responsibility_code PK
        text permission_code PK
    }
    USER_RESPONSIBILITIES {
        uuid user_id PK
        text responsibility_code PK
    }
    PEOPLE {
        uuid id PK
        text full_name
        text other_name
        text gender "male | female"
        date birth_date
        text phone
        citext email
        text address
        text faith "believer | non_believer"
        text activity "active | moved_away | deceased"
        text note
        text ethnicity
        text baptism "baptized | not_baptized"
        bool faithful "trung tin"
        date joined_on "tham gia Vision"
        text former_church
        text marital_status "single | married"
        date married_on
        text village
        text commune
        text district
        text province
        text major
        text school
        text occupation
        date consent_on
        uuid profile_id FK "tai khoan admin neu co"
        text search_text "trigger, khong dau"
        int version "khoa lac quan"
    }
    GROUPS {
        uuid id PK
        text kind "ministry (ban nganh) | small_group (nhom nho)"
        text name_en
        text name_vi
        text description
        timestamptz archived_at
        smallint meeting_weekday "1-7"
        time meeting_start
        time meeting_end
    }
    PERSON_MILESTONES {
        uuid id PK
        uuid person_id FK
        text content "tu go, toi da 300"
        date happened_on "tuy chon"
    }
    GROUP_MEMBERS {
        uuid id PK
        uuid group_id FK
        uuid person_id FK
        text role "lead | deputy | member"
        date started_on
        date ended_on
    }
    CHURCH_ROLES {
        uuid id PK
        text name_en
        text name_vi
        text description_en
        text description_vi
        int sort_order
    }
    LEADER_ASSIGNMENTS {
        uuid id PK
        uuid role_id FK
        uuid person_id FK
        text title
        uuid group_id FK
        date started_on
    }
    AUDIT_TABLE_PERMISSIONS {
        text table_name PK
        text permission_code FK
    }
```

## 3. ERD: kế hoạch, tài chính, tài liệu, nội dung

```mermaid
erDiagram
    PLAN_CATEGORIES |o--o{ PLANS : "restrict"
    PLANS ||--o{ PLAN_TASKS : "cascade"
    PLANS ||--o{ PLAN_PROGRAM_ITEMS : "cascade"
    PLAN_TASKS ||--o{ PLAN_SUBTASKS : "cascade"
    PEOPLE |o--o{ PLAN_SUBTASKS : "assignee_id, set null"
    PROFILES |o--o{ PLANS : "pic_id, created_by"
    PROFILES |o--o{ PLAN_TASKS : "pic_id, set null"
    DOCUMENT_TYPES ||--o{ DOCUMENTS : "restrict"
    GROUPS |o--o{ EXPENSE_REQUESTS : "nhom de nghi"
    GROUPS |o--o{ DOCUMENTS : "ghi chu cua nhom"
    GROUPS |o--o{ MINISTRIES : "ban nganh dieu hanh"
    PROFILES |o--o{ DOCUMENTS : created_by
    PROFILES |o--o{ POSTS : created_by
    PROFILES |o--o{ EXPENSE_REQUESTS : "requested_by, reviewed_by, paid_by"
    PROFILES |o--o{ FINANCE_TRANSACTIONS : "created_by, voided_by"
    FUNDS ||--o{ FINANCE_TRANSACTIONS : "restrict"
    MONEY_ACCOUNTS ||--o{ FINANCE_TRANSACTIONS : "restrict"
    FINANCE_CATEGORIES |o--o{ FINANCE_TRANSACTIONS : "restrict"
    PEOPLE |o--o{ FINANCE_TRANSACTIONS : "donor_person_id, set null"
    EXPENSE_REQUESTS |o--o| FINANCE_TRANSACTIONS : "transaction_id khi da chi"

    PLANS {
        uuid id PK
        text title "1 ten, toi da 150"
        text description
        text situation "thuc trang"
        text goal "muc tieu"
        text address
        text object "doi tuong, chu tu go"
        uuid category_id FK
        uuid pic_id FK "nguoi dung admin, khong bat buoc"
        timestamptz starts_at
        timestamptz ends_at
        uuid created_by FK
    }
    PLAN_CATEGORIES {
        uuid id PK
        text name_en
        text name_vi
        int sort_order
    }
    PLAN_PROGRAM_ITEMS {
        uuid id PK
        uuid plan_id FK
        date slot_date "tuy chon, chuong trinh nhieu ngay"
        time start_time
        time end_time "tuy chon"
        text title "phan chuong trinh"
        text details
        uuid pic_id FK "profiles"
        text note
    }
    PLAN_TASKS {
        uuid id PK
        uuid plan_id FK
        text title
        text description
        date deadline "khong bat buoc"
        uuid pic_id FK "khong bat buoc"
        text status "todo | in_progress | done"
        text notes
        int sort_order
    }
    PLAN_SUBTASKS {
        uuid id PK
        uuid task_id FK
        text title
        uuid assignee_id FK "tin huu, khong can tai khoan"
        bool done
        int sort_order
    }
    DOCUMENT_TYPES {
        uuid id PK
        text part "church | record"
        text name_en
        text name_vi
        int sort_order
    }
    FUNDS {
        uuid id PK
        text name_en
        text name_vi
        text description_en
        text description_vi
        bool receives_offerings
        int sort_order
        timestamptz archived_at "khong xoa, chi luu tru"
    }
    MONEY_ACCOUNTS {
        uuid id PK
        text kind "cash | bank"
        text name
        text bank_name
        text account_last4
        int sort_order
        timestamptz archived_at
    }
    FINANCE_CATEGORIES {
        uuid id PK
        text direction "income | expense"
        text name_en
        text name_vi
        int sort_order
        timestamptz archived_at
    }
    FINANCE_TRANSACTIONS {
        uuid id PK
        date occurred_on
        text kind "income | expense | opening"
        uuid fund_id FK
        uuid account_id FK
        bigint amount "VND nguyen, > 0"
        text description
        uuid category_id FK
        uuid donor_person_id FK "chi khi income"
        text attachment_path "bien nhan"
        timestamptz voided_at "huy, khong xoa"
        uuid voided_by FK
        text void_reason
        int version
        uuid created_by FK
    }
    EXPENSE_REQUESTS {
        uuid id PK
        uuid requested_by FK
        uuid group_id FK
        text purpose
        bigint amount_estimate
        text attachment_path
        text status "pending | approved | rejected | cancelled | paid"
        uuid reviewed_by FK
        timestamptz reviewed_at
        text reject_reason
        uuid transaction_id FK
        uuid paid_by FK
        timestamptz paid_at
        int version
    }
    DOCUMENTS {
        uuid id PK
        text part "church | record"
        uuid type_id FK "cung part voi tai lieu"
        text title
        text description
        date document_date
        uuid group_id FK
        text file_path UK
        text file_name
        bigint file_size
        uuid created_by FK
    }
    POSTS {
        uuid id PK
        text kind "announcement | poster | sermon | music"
        text title_en
        text title_vi
        text body_en
        text body_vi
        text cover_path UK
        timestamptz publish_at
        uuid created_by FK
    }
    MINISTRIES {
        uuid id PK
        text name_en
        text name_vi
        text description_en
        text description_vi
        text image_path UK
        uuid group_id FK
        timestamptz publish_at
        int sort_order
    }
    SERMONS {
        uuid id PK
        text title_en
        text title_vi
        text preacher
        date preached_on
        text video_url
        text audio_url
        text summary_en
        text summary_vi
        timestamptz publish_at
    }
    BOOKS {
        uuid id PK
        text title
        text author
        text description_en
        text description_vi
        text link_url
        text file_path UK
        text file_name
        timestamptz publish_at
    }
```

## 4. Bảng không nối khóa ngoại

```mermaid
erDiagram
    AUDIT_LOG {
        bigint id PK "identity"
        timestamptz occurred_at
        uuid actor_id "auth.uid(), null = he thong"
        text action "insert | update | delete | erase"
        text table_name
        text record_id "khoa chinh, khoa ghep noi bang :"
        jsonb old_data
        jsonb new_data
    }
```

- `audit.log` không có khóa ngoại (giữ được dòng khi người/bản ghi bị xóa). Chỉ ghi qua trigger `audit.log_change()`; sửa hoặc xóa bị chặn bởi `audit.prevent_change()`. Trigger này đã chừa lối cho việc xóa theo tháng (chỉ khi `audit.erasing = on` và không phải vai trò `authenticated`/`anon`/`service_role`), nhưng hàm xóa đó chưa được viết (quyết định 25).
- Trigger `audit` gắn trên: `people`, `person_milestones`, `profiles`, `user_responsibilities`, `groups`, `group_members`, `plans`, `plan_categories`, `funds`, `money_accounts`, `finance_categories`, `finance_transactions`, `expense_requests`, `church_roles`, `leader_assignments`, `documents`, `document_types`, `posts`, `ministries`, `sermons`, `books`.
- `audit.table_permissions`: người đọc nhật ký của `people` cần thêm `members.view`, của `finance_transactions` cần `finance.view`.

## 5. Quy tắc dữ liệu quan trọng

### 5.1 Khóa ngoại và hành vi khi xóa

| Từ | Đến | Khi xóa dòng cha |
|---|---|---|
| `profiles.id` | `auth.users.id` | cascade |
| `profiles.position_code`, `*_permissions.*` | `positions`, `permissions`, `responsibilities` | không cho xóa (không có `ON DELETE`) |
| `user_responsibilities.user_id` | `profiles.id` | cascade |
| `people.profile_id` | `profiles.id` | set null (hồ sơ tín hữu còn, mất liên kết tài khoản) |
| `group_members.person_id` | `people.id` | cascade (xóa hồ sơ thì rời nhóm) |
| `group_members.group_id`, `expense_requests.group_id`, `documents.group_id`, `ministries.group_id`, `leader_assignments.group_id` | `groups.id` | restrict (nhóm chỉ lưu trữ, không xóa khi còn dữ liệu) |
| `leader_assignments.role_id` | `church_roles.id` | restrict |
| `plans.category_id` | `plan_categories.id` | restrict (loại đang có kế hoạch dùng thì không xóa, quyết định 35) |
| `plans.pic_id`, `plan_tasks.pic_id`, `plan_subtasks.assignee_id` | `profiles.id`, `profiles.id`, `people.id` | set null |
| `plan_tasks.plan_id`, `plan_subtasks.task_id` | `plans.id`, `plan_tasks.id` | cascade (xóa kế hoạch thì xóa công việc và việc nhỏ) |
| `documents.(type_id, part)` | `document_types.(id, part)` | restrict (loại đang có tài liệu dùng thì không xóa, quyết định 33) |
| `leader_assignments.person_id` | `people.id` | cascade |
| `finance_transactions.fund_id / account_id / category_id` | `funds`, `money_accounts`, `finance_categories` | restrict (quỹ là cấu hình, lưu trữ chứ không xóa) |
| `finance_transactions.donor_person_id` | `people.id` | set null (giữ số tiền, bỏ liên kết người dâng, quyết định 24) |
| `expense_requests.transaction_id` | `finance_transactions.id` | restrict |
| mọi `created_by`, `requested_by`, `reviewed_by`, `paid_by`, `voided_by`, `invited_by` | `profiles.id` | set null (xóa người dùng không mất lịch sử) |

### 5.2 Ràng buộc nghiệp vụ nằm trong database

- **Khóa lạc quan**: `people`, `finance_transactions`, `expense_requests` có `version`; ghi kèm `p_version`, lệch thì từ chối.
- **Tiền**: `bigint` VND, `amount > 0` và `<= 100 tỷ`. Không xóa giao dịch (trigger `finance_no_delete`); hủy bằng `voided_at` + `void_reason` bắt buộc. `income` và `opening` cộng, `expense` trừ (`finance_signed_amount`). `category_id` và `donor_person_id` chỉ dùng với income/expense (donor chỉ income).
- **Invoice** (`expense_requests.status`): `pending → approved | rejected | cancelled`, `approved → paid`. `paid` bắt buộc có `transaction_id`, `paid_at`; `rejected` bắt buộc có lý do; người duyệt khác người đề nghị (`expense_requests_not_own`).
- **Tên song ngữ**: các bảng có `name_en/name_vi` hoặc `title_en/title_vi` yêu cầu có ít nhất một ngôn ngữ (`*_has_a_name`/`*_has_a_title`). Thiếu bản vi thì public dùng bản en.
- **Giờ nhóm**: `groups.meeting_*` hoặc cả ba cùng trống, hoặc cả ba cùng có và `meeting_end > meeting_start`.
- **Trang công khai** (quyết định 43–46): `page_blocks.page` chỉ nhận `home, about, visit, contact`, mỗi khối cần ít nhất một tiêu đề hoặc nội dung; `church_info` chỉ có **một dòng** (`id` luôn `true`), chỉ được sửa, không thêm hay xóa; `public_events` có `ends_at >= starts_at`, `publish_at` trống là bản nháp, `featured` đánh dấu nổi bật ở trang chủ, và **không nối** với `plans`. Link chỉ nhận `https://`. Cả ba bảng: mọi người dùng admin đọc, `content.manage` ghi; `anon` chưa đọc được gì.
- **Kế hoạch**: `ends_at >= starts_at`; tên bắt buộc (1 đến 150 ký tự), chỉ một tên và một mô tả (không còn bản en/vi). **Trạng thái không lưu**: ứng dụng tính từ tiến độ công việc (0% hoặc chưa có công việc = To Do, 100% = Done, còn lại = In Progress, quyết định 35). Tiến độ công việc có việc nhỏ = số việc nhỏ đã xong; không có việc nhỏ thì theo `plan_tasks.status` (quyết định 31, 37).
- **Quyền sửa công việc**: người có `plans.manage` sửa mọi thứ; PIC của công việc đổi trạng thái, ghi chú và thêm/sửa/xóa việc nhỏ của công việc mình (`update_my_task()`, `is_task_pic()`). Bảng `plan_tasks` không ghi nhật ký (có ghi chú tự do), chỉ `plans` và `plan_categories` được ghi.
- **Tài liệu**: loại là dữ liệu (`document_types`), không còn danh sách cố định; loại của tài liệu phải cùng `part` với tài liệu (khóa ngoại ghép `type_id, part`). Chỉ lưu **PDF** (quyết định 33): `file_path` kết thúc `.pdf` (ràng buộc `NOT VALID`, nên dòng cũ còn đọc được).
- **File**: đường dẫn lưu trong bảng phải khớp mẫu và (với giao dịch, đề nghị chi) thư mục con trùng `id` của dòng, nên không trỏ nhầm file của dòng khác.
- **Luôn còn người quản lý người dùng**: trigger `ensure_user_manager_remains` chặn gỡ System admin cuối cùng (người giữ `users.manage_admins`).
- **Sub-admin không đứng trên System admin**: trigger `guard_admin_profile` và `guard_admin_responsibility` từ chối (`VEC02`) khi người không có `users.manage_admins` sửa, xóa tài khoản System admin hoặc giao, gỡ trách nhiệm đó.

### 5.3 Bucket Storage (đều private)

| Bucket | Nội dung | Giới hạn | Ai đọc | Ai ghi |
|---|---|---|---|---|
| `finance-files` | biên nhận giao dịch, file đề nghị chi | 10 MB; pdf, jpg, png | theo `finance.view` / người đề nghị | `finance.record`; người đề nghị |
| `avatars` | ảnh đại diện `<profile id>/<uuid>.jpg` | 1 MB; jpeg | người dùng admin | chính chủ; người có `users.manage` xóa ảnh người đã bị xóa (ảnh của System admin: cần `users.manage_admins`) |
| `documents` | file văn bản, bản ghi | 20 MB; chỉ pdf | `documents.view` | `documents.manage` |
| `content` | ảnh bìa bài viết, ảnh mục vụ, PDF sách | 20 MB; jpeg, png, webp, pdf | `admin.access` | `content.manage` |

### 5.4 Ma trận quyền (dữ liệu trong `position_permissions`, `responsibility_permissions`)

| Mã quyền | Head Unit, Core Team Leader, Core Team | Leader, Staff | System admin |
|---|---|---|---|
| `admin.access` | có | có | có |
| `users.manage` | không | không | có |
| `users.manage_admins` | không | không | có (Sub-admin: **không**) |
| `members.view` / `.manage` | có / có | có / không | có / có |
| `groups.view` / `.manage` | có / có | có / không | có / có |
| `plans.view` / `.manage` (trước là `events.*`) | có / có | có / không | có / có |
| `finance.view` | có | có | có |
| `finance.record`, `.manage_funds`, `.manage_categories` | có | không | có |
| `expense_requests.create` | có | có | có |
| `expense_requests.review` | có | không | có |
| `documents.view` / `.manage` | có / có | có / không | có / có |
| `content.manage` | có | có | có |

Quyền của một người = **một position** (`profiles.position_code`) cộng **các responsibility** (`user_responsibilities`; `system_admin` và `sub_admin`; Sub-admin có mọi quyền của cột System admin trừ `users.manage_admins`). Hàm `has_permission(code)` dùng cho RLS; `my_permissions()` cho giao diện.

## 6. Khác biệt giữa code hiện tại và `spec-structure.md`

Chỉ ghi nhận, chưa sửa gì. Cần chủ dự án quyết định trước khi làm.

| # | Nội dung | Hiện trạng | Spec |
|---|---|---|---|
| 1 | Cột ngày ngừng sinh hoạt `people.inactive_since` và nút **Xóa hồ sơ** | Chưa có (bảng `people` không có cột này) | Quyết định 24 |
| 2 | Cảnh báo và trang dọn nhật ký quá 6 tháng (Settings → Nhật ký) | Chưa có trang và chưa có hàm xóa; database mới chừa lối (`audit.log.action = erase`, cờ `audit.erasing`) | Mục 3.6, quyết định 25 |
| 3 | Public "Coming soon" | Vẫn còn các trang about, visit, give, contact, privacy (trang events công khai đã xóa cùng bảng `events`) | Mục 1, quyết định 18 (làm sau) |
| 4 | Tên thư mục route | `/admin/people`, `/admin/groups`, `/admin/functions/*` | Mục 6 ghi `members/`, `funds/`, `roles/`... |
| 5 | Trạng thái hoạt động của tín hữu | `active`, `moved_away`, `deceased` | Mục 3.2 nói "đang sinh hoạt / ngừng sinh hoạt" |
