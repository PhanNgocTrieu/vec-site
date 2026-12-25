# Đặc tả cấp module (Module view)

> Trạng thái: mô tả **hiện trạng** (2026-12-20), theo 6 nhóm menu của `spec-structure.md`. Không thêm tính năng; mục "Chưa có" chỉ nhắc lại việc spec đã quyết định nhưng chưa làm.
> Đọc cùng: `architecture.md` (hệ thống), `erd.md` (bảng và quan hệ). Đường dẫn trang tính từ `src/app/(admin)/admin/(protected)/`.

## 0. Bản đồ module

```mermaid
flowchart LR
    subgraph Foundation["Nen tang"]
        AUTH[Dang nhap va phien]
        PERM[Phan quyen]
        I18N[Song ngu]
        AUDIT[Audit log]
        ACC[Tai khoan]
    end
    subgraph Management
        MEM[Members]
        LEAD[Ban lanh dao]
        FIN[Quy / Tai chinh]
        DEP[Departments]
        CG[Cell groups]
        PLN[Plans]
        DOC[Documents]
    end
    subgraph Operation
        POST[Post]
        MIN[Ministries]
        RES[Resources]
        HOME[Home Page]
        ABOUT[About Us]
        VISIT[Visit Us]
        CONT[Contact]
        PEV[Events - cong khai]
    end
    subgraph Invoice
        INV[Invoice]
    end
    subgraph Functions
        ROLE[Roles]
        FDEP[Departments - them/xoa/sua]
        FPC[Plan categories]
        FDT[Document types]
    end
    subgraph Settings
        USR[Users]
    end
    DASH[Dashboard]
    CAL[Calendar]
    PUB[Public site]

    MEM --- DEP
    MEM --- CG
    MEM --- LEAD
    ROLE --> LEAD
    FDEP --> DEP
    FPC --> PLN
    FDT --> DOC
    PLN --> CAL
    DEP --> CAL
    CG --> CAL
    DEP --> INV
    CG --> INV
    INV --> FIN
    MEM -.nguoi dang.-> FIN
    DEP --> MIN
    USR --> PERM
    POST -.-> PUB
    HOME -.-> PUB
    ABOUT -.-> PUB
    VISIT -.-> PUB
    CONT -.-> PUB
    PEV -.-> PUB
    PEV -.noi bat.-> HOME
    VISIT -.thong tin Hoi Thanh.-> CONT
    MIN -.-> PUB
    RES -.-> PUB
    DASH --> FIN
    DASH --> PLN
    DASH --> INV
    DASH --> MEM
```

Nét liền: dùng dữ liệu của nhau. Nét chấm: dữ liệu hiển thị trên public (Post, Ministries, Resources, Home Page, About Us, Visit Us, Contact, Events hiển thị sau, quyết định 17, 22 và 43; Plans không còn công khai).

### Phân biệt tên

Một bảng `groups` phục vụ hai module: **Departments** (`kind = ministry`, ban ngành) và **Cell groups** (`kind = small_group`, nhóm nhỏ). Menu Management → Departments/Cell groups là nơi quản trị nhóm và thành viên; Functions → Departments là nơi **thêm, sửa, xóa** ban ngành.

## 1. Nền tảng (mọi module dùng)

### 1.1 Đăng nhập và phiên

| Mục | Nội dung |
|---|---|
| Mục đích | Chỉ người được mời mới vào admin: OTP 6 số, link trong email hoặc Google |
| Trang | `/admin/login`, `/admin/auth/callback`, `/admin/auth/sign-out` |
| Mã | `src/lib/auth/sign-in.ts` (`finishSignIn`), `session.ts`, `src/lib/supabase/proxy.ts`, `src/proxy.ts`, `supabase/templates/{invite,magic_link}.html` |
| Dữ liệu | `auth.users`, `profiles` |
| RPC | `activate_current_user()` |
| Quy tắc | Không đăng ký công khai; người bị xóa khỏi danh sách mất phiên ngay (`requireActiveUser` kết thúc phiên); lỗi: `code_invalid`, `link_invalid`, `not_invited`, `disabled`, `google_failed`, `session_ended` |
| Test | `login.spec.ts`, `revoked-session.spec.ts`, `proxy.spec.ts`, `email-templates.spec.ts`, `mailpit.spec.ts` |

### 1.2 Phân quyền

| Mục | Nội dung |
|---|---|
| Mục đích | Một nguồn quyền: position + responsibility → 17 mã quyền |
| Mã | `src/lib/auth/permissions.ts` (`can`, `requirePermission`, `requireActiveUser`, `checkPermission`), `src/components/admin/nav-items.ts` (`visibleNavItems`) |
| Dữ liệu | `positions`, `responsibilities`, `permissions`, `position_permissions`, `responsibility_permissions`, `user_responsibilities` |
| RPC | `has_permission()`, `my_permissions()` |
| Quy tắc | Ẩn menu chỉ để tiện; trang, server action và RLS đều kiểm lại. Thêm mã quyền mới: migration **và** type `Permission` |
| Test | pgTAP `01-permissions`, e2e `fake-users.spec.ts`, `admin-shell.spec.ts` |

### 1.3 Khung admin và song ngữ

Menu 6 nhóm (`top`, `management`, `operation`, `invoice`, `functions`, `settings`); nhóm không có mục nào cho người dùng thì ẩn; thanh bên gập được. Nút vi/en ở góc dưới thanh bên (`SidebarFooter`) ghi `profiles.locale`; dòng **phiên bản** ngay dưới (`src/lib/version.ts`: `version` của `package.json`, trên Vercel kèm 7 ký tự đầu của commit, quyết định 40). Nút **sáng/tối** ở thanh trên (`ThemeToggle.tsx`), lưu lựa chọn trong trình duyệt, không ghi database (quyết định 41). Màu admin theo logo (navy, vàng) nằm trong `admin-theme` của `src/styles/tokens.css`. Mọi ô chọn dùng `NativeSelect` (`src/components/ui/native-select.tsx`, quyết định 42). Mã: `src/components/admin/AdminShell.tsx`, `AdminNav.tsx`, `MobileNav.tsx`, `src/i18n/`, `messages/`. Test: `admin-shell.spec.ts`, `admin-locale.spec.ts`, `ui-system.spec.ts`, `a11y.spec.ts`.

### 1.4 Nhật ký (audit)

Trigger `audit.log_change()` ghi `insert/update/delete` kèm `old_data`, `new_data`, `actor_id` cho các bảng ở `erd.md` mục 4. Không có trang xem từng dòng (đã bỏ). Giữ 6 tháng, xóa theo tháng ở Settings: **chưa có** (quyết định 25).

### 1.5 Tài khoản của tôi

| Mục | Nội dung |
|---|---|
| Trang | `/account` |
| Chức năng | Đổi tên, ngôn ngữ, ảnh đại diện (`AvatarForm`, jpeg ≤ 1 MB), đổi email (`EmailChangeForm`), sửa thông tin cơ bản của hồ sơ tín hữu được liên kết với mình (`MyDetailsForm`) |
| Mã | `account/actions.ts`, `src/lib/auth/account.ts`, `src/lib/users/avatar.ts`, `src/lib/validation/{account,my-details}.ts` |
| Dữ liệu | `profiles`, `people` (qua `my_person()`, `update_my_person()`), bucket `avatars` |
| Quyền | Mọi người dùng admin active |
| Test | `account.spec.ts`, `my-details.exclusive.spec.ts`, `account-link.exclusive.spec.ts`, pgTAP `08-avatars`, `28-link-person-account` |

## 2. Dashboard

| Mục | Nội dung |
|---|---|
| Trang | `/admin` (`page.tsx`) |
| Hiển thị theo quyền | Thẻ số liệu (thành viên, ban ngành, nhóm nhỏ, kế hoạch sắp tới trong 30 ngày); danh sách **kế hoạch trong 2 tháng tới** (không hiện công việc, cuộn khi nhiều, quyết định 39); số dư và thu/chi tháng này của từng quỹ; biểu đồ thu/chi 6 tháng theo quỹ (`FundChart`); Invoice chờ xử lý; lịch 7 ngày; lối tắt (`QuickActions`: thêm tín hữu, mời người dùng, tài khoản) |
| Quyền | `requireActiveUser`; người không có `admin.access` thấy trang trống hướng dẫn |
| Dữ liệu | `people`, `groups`, `plans`, `funds`/`finance_transactions` (`finance_summary`), `expense_requests` (`pending_finance_work_count`) |
| Chưa có | Cảnh báo nhật ký quá 6 tháng cho System admin (3.6) |
| Test | `dashboard.spec.ts` |

## 3. Management

### 3.1 Members (tín hữu)

| Mục | Nội dung |
|---|---|
| Trang | `/people` (danh sách, lọc), `/people/new`, `/people/[id]`, `/people/[id]/edit` |
| Chức năng | Tìm theo tên/điện thoại/email không dấu; lọc đức tin, hoạt động, nhóm, giới tính, chưa đồng ý; thêm; sửa; cảnh báo trùng người (`possible_duplicates*`); nhóm đang tham gia; liên kết hồ sơ với tài khoản admin (`AccountLink`, `link_person_account`) |
| Quyền | Xem: `members.view`. Thêm, sửa: `members.manage` |
| Mã | `people/actions.ts`, `people/[id]/{Milestones,MilestoneDialog,actions}`, `PersonForm.tsx`, `src/lib/members/{filter,lookup,group-schedule}.ts`, `src/lib/validation/person.ts` |
| Dữ liệu | `people`, `group_members`, `groups` |
| RPC / trigger | `search_people`, `person_lookup`, `possible_duplicates(_many)`, `people_before_write` (chuẩn hóa, `search_text`, `version`), `guard_person_profile`, `normalize_phone`, `search_terms`, `immutable_unaccent` |
| Quy tắc | `faith` bắt buộc; `activity ∈ active, moved_away, deceased`; khóa lạc quan `version`; mọi thay đổi vào `audit.log` (người đọc nhật ký cần `members.view`) |
| Chưa có | Xóa hồ sơ người ngừng sinh hoạt ≥ 1 năm, cột `inactive_since` (quyết định 24) |
| Test | `people.spec.ts`, `people-edit.exclusive.spec.ts`, pgTAP `02-members-groups` |

### 3.2 Ban lãnh đạo (Leader Team)

| Mục | Nội dung |
|---|---|
| Trang | `/leaders`, `/leaders/[id]` |
| Chức năng | Gán một tín hữu vào một vai trò (Head Unit, Core Team, Staff...) kèm chức danh, ban/nhóm phụ trách, ngày bắt đầu; sửa; gỡ |
| Quyền | Xem: `members.view`; ghi: `members.manage` |
| Mã | `leaders/{actions,data}.ts`, `LeaderForm.tsx`, `src/lib/validation/leaders.ts` |
| Dữ liệu | `leader_assignments` → `church_roles`, `people`, `groups` |
| Quy tắc | **Thông tin tổ chức, không cấp quyền** (quyết định 20). Không xóa được vai trò còn người được gán (restrict); xóa tín hữu thì gỡ phân công (cascade) |
| Test | `leaders.spec.ts`, pgTAP `09-leaders` |

### 3.3 Quỹ (Tài chính)

Một mục menu `/finance`, các thẻ (tab) bên trong (`finance/layout.tsx`, `FinanceTabs.tsx`).

| Thẻ | Trang | Chức năng |
|---|---|---|
| Tổng quan | `/finance` (`FundDetail.tsx`) | Danh sách quỹ và số dư; bấm một quỹ thì cùng trang hiện thu/chi riêng của quỹ |
| Giao dịch | `/finance/entries/new`, `/[id]`, `/[id]/edit` | Ghi thu/chi theo quỹ; chọn tài khoản tiền, loại, **người dâng** (chỉ khoản thu); đính **biên nhận**; sửa; **hủy kèm lý do** |
| Báo cáo | `/finance/reports`, `/reports/print`, `/reports/export` | Báo cáo theo kỳ, biểu đồ so sánh quỹ, xuất Excel, bản in |
| Cài đặt | `/finance/settings`, `settings/{funds,accounts,categories}/...`, `settings/opening/new` | Quản lý quỹ, tài khoản tiền (tiền mặt/ngân hàng, 4 số cuối), loại thu chi, số dư đầu kỳ |

| Mục | Nội dung |
|---|---|
| Quyền | Xem: `finance.view` (mọi người dùng admin). Ghi giao dịch: `finance.record`. Quỹ và tài khoản: `finance.manage_funds`. Loại thu chi: `finance.manage_categories` |
| Mã | `src/lib/finance/*` (`ledger`, `summary`, `report`, `export`, `money`, `format`, `files`, `file-storage`, `upload-client`, `upload-errors`, `action-errors`, `periods`), `src/lib/validation/finance.ts` |
| Dữ liệu | `funds`, `money_accounts`, `finance_categories`, `finance_transactions`; bucket `finance-files` |
| RPC / trigger | `finance_summary`, `finance_report`, `finance_signed_amount`, `void_transaction`, `finance_actor_names`, `finance_donor_names`, `finance_group_options`, `finance_before_write`, `finance_transactions_guard`, `finance_no_delete` |
| Quy tắc | Tiền `bigint` VND; không xóa, chỉ hủy kèm lý do; quỹ/tài khoản/loại chỉ lưu trữ; không sổ cái chung, **không chuyển quỹ**, không bình luận/duyệt báo cáo (quyết định 27) |
| Hướng dẫn | `docs/guides/finance/huong-dan-thu-quy.md` |
| Test | `finance-{entries,files,overview,receipts,reports,requests,settings}.spec.ts`, pgTAP `03-finance` |

### 3.4 Departments (ban ngành)

| Mục | Nội dung |
|---|---|
| Trang | `/departments` (danh sách), `/groups/[id]`, `/groups/[id]/edit`, `/groups/new` |
| Chức năng | Xem/sửa thông tin ban, **giờ nhóm hằng tuần**, thành viên và vai trò (lead, deputy, member), ngày vào/ra; một người ở nhiều ban cũng được |
| Quyền | Xem: `groups.view`; ghi: `groups.manage` |
| Mã | `groups/{actions.ts,GroupForm.tsx,GroupList.tsx}`, `src/lib/validation/group.ts`, `src/lib/members/group-schedule.ts` |
| Dữ liệu | `groups` (`kind = ministry`), `group_members` |
| RPC / trigger | `group_roster`, `change_group_role`, `guard_group_members`, `guard_group_archive` |
| Quy tắc | Không có kế hoạch riêng (dùng Plans); nhóm lưu trữ (`archived_at`) thay vì xóa khi còn dữ liệu |
| Test | `groups.exclusive.spec.ts`, pgTAP `02-members-groups` |

### 3.5 Cell groups (nhóm nhỏ)

Giống Departments nhưng `kind = small_group`. Trang: `/cell-groups`, dùng chung `/groups/[id]`, `/groups/new`. Quyền và mã như 3.4.

### 3.6 Plans (kế hoạch, thay Events)

| Mục | Nội dung |
|---|---|
| Trang | `/plans` (hai thẻ **Overview**, **List**), `/plans/new`, `/plans/[id]`, `/plans/[id]/edit`, `/plans/[id]/tasks/[taskId]` |
| Chức năng | **Overview**: timing chart một năm (`TimingChart.tsx`), mỗi dòng một kế hoạch, cột là từng ngày 1/1 đến 31/12, cuộn ngang và mở sẵn ở hôm nay (`ScrollToToday.tsx`), thanh mũi tên tô theo trạng thái, bấm tên mở cửa sổ chi tiết (`PlanChartDetails.tsx`). **List**: bảng kế hoạch, lọc theo loại và trạng thái, sắp theo hạn, bắt đầu hoặc tên. Kế hoạch: tên, mô tả, loại, địa chỉ, đối tượng (chữ tự gõ), bắt đầu, kết thúc, PIC. **Công việc** (bảng `TaskRows.tsx`): tên, mô tả, hạn, PIC không bắt buộc, tiến độ; thêm, sửa, xóa; xổ xuống **việc nhỏ** (giao cho tín hữu, không cần tài khoản); trang công việc có trạng thái và ghi chú (quyết định 28 đến 38) |
| Quyền | Xem: `plans.view`; ghi kế hoạch và công việc: `plans.manage`; PIC sửa trạng thái, ghi chú, việc nhỏ của công việc mình (`update_my_task`) |
| Mã | `plans/*`, `src/lib/plans/{progress,format}.ts` (tiến độ và trạng thái tính ở đây), `src/lib/validation/plans.ts`, `src/lib/events/time.ts` (nhập giờ) |
| Dữ liệu | `plans`, `plan_tasks`, `plan_subtasks`, `plan_categories` |
| Quy tắc | Trạng thái chỉ có To Do / In Progress / Done, **tính từ tiến độ, không lưu**; mỗi kế hoạch một tên một mô tả; không còn trang công khai, không đăng ký tham dự |
| Test | `plans.spec.ts`, pgTAP `04-plans` |

### 3.7 Documents (tài liệu)

| Mục | Nội dung |
|---|---|
| Trang | `/documents`, `/documents/new`, `/documents/[id]`, `/documents/[id]/file` (tải xuống) |
| Chức năng | Hai phần: **văn bản của Hội Thánh** và **bản ghi được tạo**. Chỉ tải file **PDF**, có tên, loại, ngày, nhóm liên quan (quyết định 21, 33). Loại tài liệu là dữ liệu, cài ở Functions → Loại tài liệu (6.3); lọc theo phần và loại |
| Quyền | Xem: `documents.view`; tải lên/sửa/xóa: `documents.manage` |
| Mã | `src/lib/documents/files.ts`, `src/lib/storage/{signed-upload,upload-client}.ts`, `src/lib/validation/documents.ts` |
| Dữ liệu | `documents`, `document_types`; bucket `documents` (≤ 20 MB; chỉ pdf) |
| Quy tắc | Server tạo signed upload và kiểm byte đầu của file trước khi lưu dòng |
| Test | `documents.spec.ts`, pgTAP `10-documents` |

## 4. Operation

Dùng chung: `src/lib/content/{actions,check,files,publish}.ts`, `src/lib/validation/content.ts`, bucket `content`, route `content-file/[folder]/[file]`. Quyền: **đọc** `admin.access` (mọi người dùng admin), **ghi** `content.manage` (mọi position và System admin). Mỗi mục có `publish_at` (để trống = bản nháp, đặt ngày = hẹn giờ). Chỉ có trang quản trị; hiển thị trên public làm sau (quyết định 17). Test: `content.spec.ts`, pgTAP `11-content`.

### 4.1 Post

Trang `/posts`, `/posts/new`, `/posts/[id]`. Loại: announcement, poster, sermon, music. Tiêu đề và nội dung en/vi, ảnh bìa, ngày đăng. Bảng `posts` (`created_by` đặt bởi mặc định `auth.uid()`, người dùng không tự ghi được).

### 4.2 Ministries

Trang `/ministries`, `/ministries/new`, `/ministries/[id]`. Tên và mô tả en/vi, ảnh, ban ngành liên quan (`group_id`), thứ tự, ngày đăng. Bảng `ministries`.

### 4.3 Resources

Trang `/resources`, `/resources/sermons/{new,[id]}`, `/resources/books/{new,[id]}`. **Sermons**: tiêu đề en/vi, người giảng, ngày giảng, link video/audio (https), tóm tắt en/vi. **Books**: tên, tác giả, mô tả, link https hoặc file PDF. Bảng `sermons`, `books`.

### 4.4 Home Page, About Us, Visit Us, Contact (khối nội dung)

| Mục | Nội dung |
|---|---|
| Trang | `/pages/[page]` với `page` là `home`, `about`, `visit`, `contact` (`pages/[page]/page.tsx`, `actions.ts`) |
| Chức năng | Mỗi trang là một danh sách **khối nội dung** (tiêu đề và nội dung en/vi, thứ tự, bật/tắt). Nút **+** mở popup thêm khối (`BlockDialog.tsx`); nút bút chì mở popup sửa; xóa qua `ConfirmDelete`. Visit Us có thêm khung **Thông tin Hội Thánh** (`ChurchInfoForm.tsx`): địa chỉ, giờ nhóm en/vi, điện thoại, email, link bản đồ/Facebook/YouTube; một bộ duy nhất cho Visit Us, Contact và footer public (quyết định 44, 45) |
| Quyền | Xem: `admin.access`; ghi: `content.manage` |
| Mã | `src/lib/validation/pages.ts` |
| Dữ liệu | `page_blocks`, `church_info` (một dòng) |
| Chưa có | Hiển thị trên public, ảnh trong khối (quyết định 49) |
| Test | `public-pages.spec.ts`, `church-info.exclusive.spec.ts`, pgTAP `12-public-pages` |

### 4.5 Events (sự kiện công khai)

| Mục | Nội dung |
|---|---|
| Trang | `/events` (`events/page.tsx`, `EventDialog.tsx`, `actions.ts`) |
| Chức năng | Sự kiện đưa lên public page: tên và mô tả en/vi, địa điểm, bắt đầu, kết thúc, bản nháp / đăng ngay / hẹn giờ, nổi bật ở trang chủ. Thêm và sửa qua popup, xóa có xác nhận. **Độc lập với Plans và Calendar**; không đăng ký tham dự (quyết định 46) |
| Quyền | Xem: `admin.access`; ghi: `content.manage` |
| Dữ liệu | `public_events` |
| Chưa có | Hiển thị trên public, ảnh bìa (quyết định 49) |
| Test | `public-pages.spec.ts`, pgTAP `12-public-pages` |

### 4.6 Calendar (mục riêng ngay dưới Dashboard từ spec v0.7, quyết định 32; mã vẫn ở `calendar/`)

| Mục | Nội dung |
|---|---|
| Trang | `/calendar` (`CalendarView.tsx`, `data.ts`) |
| Chức năng | Lịch tháng gồm kế hoạch và giờ nhóm hằng tuần của ban ngành, nhóm nhỏ; chỉ xem; bấm đúp một mục mở trang chứa nó để sửa (quyết định 23) |
| Quyền | `plans.view` hoặc `groups.view` |
| Dữ liệu | `plans`, `groups.meeting_*` |
| Test | `calendar.exclusive.spec.ts` |

## 5. Invoice (đề nghị chi)

| Mục | Nội dung |
|---|---|
| Trang | `/invoices`, `/invoices/new`, `/invoices/[id]` |
| Chức năng | Ban ngành/nhóm nhỏ tạo đề nghị (mục đích, số tiền dự kiến, nhóm, đính file); người tạo hủy khi còn chờ; ban lãnh đạo duyệt hoặc từ chối kèm lý do; ghi nhận chi sang quỹ |
| Quyền | Tạo: `expense_requests.create`; duyệt, từ chối: `expense_requests.review`; ghi nhận chi: `finance.record` (hàm `pay_expense_request` kiểm); không tự duyệt đề nghị của mình |
| Mã | `invoices/{actions,data}.ts`, `RequestForm.tsx` |
| Dữ liệu | `expense_requests` → `finance_transactions`; bucket `finance-files` |
| RPC | `submit_expense_request`, `cancel_expense_request`, `review_expense_request`, `pay_expense_request`, `attach_expense_request_file`, `pending_finance_work_count`; trigger `expense_requests_before_write` |
| Luồng | `pending → approved/rejected/cancelled`, `approved → paid` (xem `architecture.md` mục 6.4) |
| Ai thấy | Người tạo, người có `expense_requests.review`, người có `finance.view` |
| Test | `finance-requests.spec.ts`, pgTAP `03-finance` |

## 6. Functions

### 6.1 Roles

| Mục | Nội dung |
|---|---|
| Trang | `/functions/roles`, `/functions/roles/new`, `/functions/roles/[id]` |
| Chức năng | Danh mục vai trò của Hội Thánh: tên và mô tả en/vi, thứ tự; thêm, sửa, xóa |
| Quyền | Xem: `members.view`; ghi: `members.manage` |
| Dữ liệu | `church_roles` |
| Quy tắc | Thông tin, **không phải quyền**; không xóa được vai trò còn người được gán |
| Test | `leaders.spec.ts`, pgTAP `09-leaders` |

### 6.2 Departments (thêm, sửa, xóa ban ngành)

Trang `/functions/departments` (`DeleteDepartment.tsx`). Tạo, đổi tên, xóa ban ngành (bảng `groups`, `kind = ministry`); bốn ban có sẵn: Worship, Media, Translation, Treasury. Quyền: xem `groups.view`; ghi `groups.manage`.

### 6.3 Loại tài liệu

Trang `/functions/document-types` (+ `new`, `[id]`). Thêm, sửa, xóa loại của hai phần Documents (văn bản Hội Thánh, bản ghi), tên en/vi, thứ tự. Loại có sẵn: Chương trình, Thư kêu gọi, Thư, Báo cáo, Khác (văn bản); Biên bản họp, Ghi chép ban ngành, Ghi chép nhóm nhỏ, Khác (bản ghi). Quyền: xem `documents.view`; ghi `documents.manage`. Bảng `document_types`. Loại đang có tài liệu dùng thì không xóa (quyết định 33). Test: `documents.spec.ts`, pgTAP `10-documents`.

### 6.4 Loại kế hoạch (Plan categories)

Trang `/functions/plan-categories` (+ `new`, `[id]`; `CategoryForm.tsx`). Thêm, sửa, xóa loại kế hoạch, tên en/vi, thứ tự; loại có sẵn: Worship, Fellowship, Outreach, Training, Other. Quyền: xem `plans.view`; ghi `plans.manage`. Bảng `plan_categories`. Loại đang có kế hoạch dùng thì không xóa (quyết định 35). Test: `plans.spec.ts`, pgTAP `04-plans`.

## 7. Settings (System admin và Sub-admin)

### 7.1 Users

| Mục | Nội dung |
|---|---|
| Trang | `/users`, `/users/invite`, `/users/[id]` |
| Chức năng | Mời email vào admin (gửi email song ngữ), sửa tên/position/responsibility, **xóa khỏi danh sách** (mất đăng nhập, phiên đang mở bị kết thúc) |
| Quyền | `users.manage` (System admin, Sub-admin); đụng tới System admin: `users.manage_admins` (chỉ System admin) |
| Mã | `src/lib/users/{avatar,filter}.ts`, `src/lib/validation/{invite,user-edit}.ts`, `src/lib/email.ts`, `scripts/bootstrap-admin.mts` |
| Dữ liệu | `auth.users`, `profiles`, `user_responsibilities` |
| RPC / trigger | `update_user_access`, `remove_user`, `removing_user`, `holds_user_management`, `active_user_manager_count`, `ensure_user_manager_remains`, `link_person_account`, `unlinked_accounts`, `sync_profile_email`, `guard_profile_update`, `is_admin_account`, `guard_admin_profile`, `guard_admin_responsibility` |
| Quy tắc | Luôn còn ít nhất một System admin; Sub-admin không sửa, xóa, giao hay gỡ System admin; xóa người dùng không mất lịch sử (khóa ngoại `set null`); người đầu tiên tạo bằng `pnpm bootstrap:admin` |
| Chưa có | Settings → Nhật ký (quyết định 25) |
| Test | `users.spec.ts`, `invite.spec.ts`, `user-edit.spec.ts`, `last-manager.exclusive.spec.ts`, pgTAP `05-users`, `06-remove-user`, `07-keep-a-user-manager`, `17-sub-admin` |

## 8. Public site ("Coming soon")

| Trang | Nội dung | Dữ liệu |
|---|---|---|
| `/` | Trang "Coming soon": logo, tên, khải tượng | `messages/*.json` (`Public`, `Home`) |
| `/privacy` | Quyền riêng tư: không thu thập gì, cookie, email liên hệ | `messages/*.json` (`Privacy`), `src/content/church.ts` |

Song ngữ `/` và `/vi/...`; `robots.txt` luôn chặn (`src/app/robots.ts`), sitemap theo `src/lib/public-pages.ts`. Giới thiệu, Đến thăm, Dâng hiến, Liên hệ (form email, `contact_rate_limit`) đã xóa (2026-12-22). Test: `public-site`, `privacy`, `seo`, `a11y`.

## 9. Bảng đối chiếu module - quyền - dữ liệu

| Module | Quyền xem | Quyền ghi | Bảng chính |
|---|---|---|---|
| Dashboard | `admin.access` | - | nhiều bảng (chỉ đọc) |
| Members | `members.view` | `members.manage` | `people`, `group_members` |
| Ban lãnh đạo | `members.view` | `members.manage` | `leader_assignments`, `church_roles` |
| Quỹ | `finance.view` | `finance.record`, `.manage_funds`, `.manage_categories` | `funds`, `money_accounts`, `finance_categories`, `finance_transactions` |
| Departments, Cell groups | `groups.view` | `groups.manage` | `groups`, `group_members` |
| Plans | `plans.view` | `plans.manage` (PIC: công việc của mình) | `plans`, `plan_tasks`, `plan_subtasks`, `plan_categories` |
| Documents | `documents.view` | `documents.manage` | `documents`, `document_types` |
| Post, Ministries, Resources | `admin.access` | `content.manage` | `posts`, `ministries`, `sermons`, `books` |
| Home Page, About Us, Visit Us, Contact | `admin.access` | `content.manage` | `page_blocks`, `church_info` |
| Events (công khai) | `admin.access` | `content.manage` | `public_events` |
| Calendar | `plans.view` hoặc `groups.view` | - (chỉ xem) | `plans`, `groups` |
| Invoice | `expense_requests.create` hoặc `.review` | tạo: `.create`; duyệt, từ chối: `.review`; chi: `finance.record` | `expense_requests` |
| Roles | `members.view` | `members.manage` | `church_roles` |
| Functions → Departments | `groups.view` | `groups.manage` | `groups` |
| Functions → Loại tài liệu | `documents.view` | `documents.manage` | `document_types` |
| Functions → Loại kế hoạch | `plans.view` | `plans.manage` | `plan_categories` |
| Users | `users.manage` | `users.manage` | `profiles`, `user_responsibilities` |
| Tài khoản | mọi người dùng active | chính mình | `profiles`, `people` |

## 10. Việc spec đã quyết nhưng code chưa làm

1. Xóa hồ sơ người ngừng sinh hoạt ≥ 1 năm và cột `inactive_since` (quyết định 24).
2. Settings → Nhật ký: tải CSV theo tháng, xóa tháng đã tải, cảnh báo ở Dashboard System admin (quyết định 25).
3. Public "Coming soon" (quyết định 18) và hiển thị Post/Ministries/Resources trên public (quyết định 17, 22).
4. Tên thư mục route khác mục 6 của `spec-structure.md` (`people`, `groups`, `functions/*`): cần chủ dự án quyết định có đổi không.
