# 001: Nền tảng: Plan kỹ thuật

> Trạng thái: **Đã duyệt** (2026-12-03)
> Spec: [spec.md](spec.md) (đã duyệt)

Tài liệu này mô tả **cách làm**. Tên bảng, hàm, file viết bằng tiếng Anh theo quy ước trong `CLAUDE.md`.

## 1. Quyết định kỹ thuật chính

| # | Quyết định | Lý do | Phương án đã loại |
|---|---|---|---|
| D1 | Quyền tính từ **bảng trong DB** (`position_permissions`, `responsibility_permissions`); RLS và server cùng gọi một hàm `has_permission()` | Một nguồn sự thật duy nhất; đổi quyền có hiệu lực ngay lần tải trang tiếp theo (US2) | Đưa quyền vào JWT claims: quyền cũ tồn tại tới khi token hết hạn |
| D2 | Chức vụ, nhiệm vụ là **bảng tra cứu** (`positions`, `responsibilities`), không dùng Postgres enum | Thêm hoặc đổi tên không cần migration phức tạp; có sẵn tên Anh/Việt | Postgres enum: khó sửa |
| D3 | Danh sách quyền (permission) là **chuỗi dạng `module.action`** khai báo trong migration, mỗi feature thêm quyền của mình | Feature sau mở rộng mà không sửa nền tảng | Kiểm tra theo tên vai trò rải rác trong code |
| D4 | **Tắt đăng ký công khai** trên Supabase; tạo người dùng chỉ qua lời mời (Admin API, server) | Google hoặc email chưa mời không tạo được tài khoản (US1) | Cho đăng ký rồi chặn bằng app: dễ sót |
| D5 | Trạng thái `profiles.status` (`invited`, `active`, `disabled`) được `has_permission()` kiểm tra | Vô hiệu hóa có hiệu lực **ngay**, kể cả khi token cũ còn hạn | Chỉ ban tài khoản trong Supabase Auth: token cũ còn dùng được tới khi hết hạn |
| D6 | Nhật ký bằng **trigger Postgres dùng chung** (`audit.log_change()`) | Feature sau chỉ cần gắn trigger vào bảng mới (US4); không thể "quên" ghi log ở tầng app | Ghi log trong server action: dễ sót |
| D7 | Thao tác cần quyền đặc biệt của Auth (mời, ban) dùng service-role key **chỉ ở server**; mọi ghi dữ liệu còn lại dùng **phiên của người dùng** | RLS luôn được áp dụng và nhật ký ghi đúng người thực hiện (`auth.uid()`) | Dùng service-role cho mọi thứ: bỏ qua RLS |
| D8 | Hai root layout tách biệt: `(public)/[locale]` và `(admin)/admin` | Trang công khai dùng ngôn ngữ trên URL, admin dùng ngôn ngữ theo tài khoản; mỗi bên có `<html lang>` riêng | Một cây route chung: phức tạp khi trộn hai cách chọn ngôn ngữ |
| D9 | i18n bằng **next-intl** cho cả hai khu vực, chung file messages | Một công cụ, một cách viết; tiếng Anh là bản gốc và bản dự phòng | Hai thư viện khác nhau |
| D10 | Email dùng **SMTP riêng** (Resend) qua Supabase; mẫu email song ngữ theo `user_metadata.locale` | Email mặc định của Supabase giới hạn rất thấp, không dùng được cho thật | |
| D11 | Môi trường: **local** (Supabase CLI), **staging** (Supabase project riêng, dùng cho mọi Vercel preview, chỉ dữ liệu giả), **production** | Rẻ, đơn giản; không cần Supabase Branching (trả phí) | Mỗi PR một database: tốn chi phí |
| D12 | pnpm, Node LTS, phiên bản ổn định mới nhất của Next.js, Supabase CLI, next-intl tại thời điểm dựng dự án | | |

## 2. Cấu trúc thư mục

```
.
├── CLAUDE.md
├── README.md                        # cách chạy local, deploy, biến môi trường
├── brand/                           # logo gốc (SVG)
├── fake-data/                       # TOÀN BỘ dữ liệu giả, không nơi nào khác
│   ├── README.md                    # mô tả từng file
│   ├── seed/
│   │   ├── 01-users.sql             # tài khoản thử cho mỗi chức vụ và nhiệm vụ
│   │   └── 02-titles.sql            # gán chức danh cho tài khoản thử
│   ├── fixtures/                    # dữ liệu dùng chung cho Vitest và Playwright (TS/JSON)
│   └── imports/                     # file Excel mẫu (từ phase 2)
├── messages/
│   ├── en.json                      # bản gốc
│   └── vi.json
├── supabase/
│   ├── config.jsonc                 # (CLI 3, trước là config.toml) seed.sql_paths trỏ sang ../fake-data/seed/*.sql
│   ├── migrations/                  # mọi thay đổi schema
│   ├── templates/                   # mẫu email song ngữ (invite, magic link/OTP)
│   └── tests/                       # pgTAP: test RLS và quyền
├── scripts/
│   ├── check-i18n.ts                # mọi key trong vi.json phải có trong en.json và ngược lại (cảnh báo)
│   └── check-no-fake-data.mts       # chặn dữ liệu giả ở production
├── src/
│   ├── app/
│   │   ├── (public)/[locale]/       # layout.tsx (html lang), page.tsx (trang chủ tạm), not-found
│   │   └── (admin)/admin/
│   │       ├── login/               # đăng nhập: email + mã, Google
│   │       ├── auth/callback/       # đổi code lấy phiên (Google, magic link)
│   │       ├── auth/sign-out/       # đăng xuất tài khoản bị vô hiệu hóa/không có hồ sơ, về login kèm lý do
│   │       └── (protected)/         # layout kiểm tra phiên + trạng thái, dựng menu theo quyền
│   │           ├── page.tsx         # tổng quan (trống) hoặc "chưa được giao nhiệm vụ"
│   │           ├── users/           # danh sách (lọc qua URL, lib/users/filter.ts), mời, sửa, vô hiệu hóa
│   │           ├── titles/          # quản lý danh sách chức danh
│   │           ├── audit-log/
│   │           ├── account/         # ngôn ngữ, thông tin cá nhân
│   │           └── forbidden/       # trong khung admin (có menu, đăng xuất)
│   ├── components/
│   │   ├── ui/                      # shadcn/ui
│   │   ├── brand/Logo.tsx
│   │   └── admin/                   # nav-items.ts (menu theo quyền), AdminNav, MobileNav, AdminHeader
│   ├── i18n/                        # cấu hình next-intl (routing public, request config admin)
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── server.ts            # client theo phiên người dùng (cookies)
│   │   │   ├── browser.ts
│   │   │   ├── database.types.ts    # sinh bằng `pnpm db:types`
│   │   │   └── admin.ts             # service-role, có `import "server-only"`
│   │   ├── auth/
│   │   │   ├── session.ts           # getCurrentUser() (cache theo request)
│   │   │   └── permissions.ts       # requirePermission(), can()
│   │   └── validation/              # zod schemas dùng chung (account.ts: form trang cá nhân)
│   ├── styles/tokens.css            # design tokens
│   └── proxy.ts                     # (tên mới của middleware.ts): refresh phiên, i18n public, chặn /admin khi chưa đăng nhập
└── tests/
    ├── unit/                        # Vitest
    └── e2e/                         # Playwright
```

`CLAUDE.md` sẽ được cập nhật theo cấu trúc route này (hiện ghi `src/app/[locale]/(public)/`).

## 3. Database

### 3.1 Bảng

Mọi bảng nằm trong schema `public` (trừ nhật ký ở schema `audit`). Mọi bảng có `created_at`, `updated_at` (trigger tự cập nhật).

**`positions`**: tra cứu chức vụ

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `code` | text PK | `pastoral_team`, `deacon`, `leader`, `staff` |
| `name_en`, `name_vi` | text | |
| `sort_order` | int | |

**`responsibilities`**: tra cứu nhiệm vụ. Cấu trúc như `positions`. Mã: `treasurer`, `secretary`, `media`, `offering_counter`, `system_admin`.

**`permissions`**: danh sách quyền

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `code` | text PK | ví dụ `users.manage` |
| `description` | text | |

**`position_permissions`** (`position_code`, `permission_code`) và **`responsibility_permissions`** (`responsibility_code`, `permission_code`): PK kép.

**`profiles`**: một dòng cho mỗi tài khoản

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `id` | uuid PK, FK → `auth.users.id` | |
| `full_name` | text not null | |
| `email` | citext unique not null | đồng bộ từ `auth.users` |
| `position_code` | text not null FK → `positions` | |
| `locale` | text not null default `'en'` | check `in ('en','vi')` |
| `status` | text not null default `'invited'` | check `in ('invited','active','disabled')` |
| `invited_by` | uuid FK → `profiles` | |
| `invited_at`, `activated_at`, `disabled_at` | timestamptz | |

**`user_responsibilities`** (`user_id`, `responsibility_code`): PK kép.

**`titles`**

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `id` | uuid PK | |
| `code` | text unique | ví dụ `senior_pastor` |
| `name_en`, `name_vi` | text not null | |
| `abbreviation_vi` | text | ví dụ `MSQN` |
| `sort_order` | int | |
| `is_hidden` | boolean default false | |

**`user_titles`** (`user_id`, `title_id`): PK kép. Chức danh đang được gán thì không xóa được (FK `on delete restrict`), chỉ ẩn.

**`audit.log`**

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `id` | bigint identity PK | |
| `occurred_at` | timestamptz default now() | |
| `actor_id` | uuid | `auth.uid()` lúc thao tác; null nếu do hệ thống |
| `action` | text | `insert`, `update`, `delete` |
| `table_name` | text | |
| `record_id` | text | |
| `old_data`, `new_data` | jsonb | |

Index: `(occurred_at desc)`, `(actor_id)`, `(table_name)`.

### 3.2 Dữ liệu khởi tạo (trong migration, không phải dữ liệu giả)

- 4 chức vụ, 5 nhiệm vụ, 10 chức danh theo spec (tên Anh/Việt).
- Quyền của feature này và cách gán:

| Quyền | Gán cho |
|---|---|
| `admin.access` | mọi chức vụ trừ `staff`; mọi nhiệm vụ |
| `users.manage` | chức vụ `pastoral_team`; nhiệm vụ `system_admin` |
| `titles.manage` | nhiệm vụ `system_admin` |
| `audit.view` | chức vụ `pastoral_team`, `deacon`; nhiệm vụ `system_admin` |

Staff không có nhiệm vụ thì không có `admin.access`, nên thấy thông báo "chưa được giao nhiệm vụ" (US3). Quyền của các feature sau (ví dụ `members.view`, `pastoral_notes.create`) được thêm trong migration của feature đó.

- **Tài khoản Quản trị đầu tiên**: không đưa vào migration. Chạy `pnpm bootstrap:admin <email> "<họ tên>" --position <chức vụ>` (dùng secret key) một lần trên mỗi môi trường. Email nhập lúc chạy, không lưu trong repo (repo public). Script (T028):
  - Chọn database đích theo thứ tự: file `--env-file` (ví dụ `.env.production.local`, git bỏ qua), biến môi trường (CI), rồi `.env.local` (Supabase local). In ra host đích. Với project trên Supabase (không phải local), người chạy phải gõ lại host để xác nhận (hoặc `--yes`), và không nhận email `@vision-fake.test`.
  - Chức vụ bắt buộc chọn, không có mặc định. Nhiệm vụ: `system_admin`.
  - Tạo người dùng Auth đã xác nhận email (như khi mời, S4.1), không gửi email mời; người đó vào `/admin/login` nhận mã. Ghi hồ sơ `invited` và nhiệm vụ bằng secret key, nên nhật ký ghi người thực hiện để trống. Lỗi giữa chừng thì xóa người dùng vừa tạo. Email đã có tài khoản thì dừng, không đổi gì.

### 3.3 Hàm

| Hàm | Mô tả |
|---|---|
| `public.my_permissions() returns setof text` | Quyền của người đang đăng nhập = quyền từ chức vụ ∪ quyền từ nhiệm vụ. Trả về rỗng nếu `status <> 'active'`. `security definer`, `stable`, `search_path` cố định |
| `public.has_permission(p text) returns boolean` | `p in (select my_permissions())`. Dùng trong RLS |
| `public.activate_current_user()` | Gọi sau khi đăng nhập lần đầu: `invited` → `active`, ghi `activated_at` |
| `audit.log_change()` | Trigger function dùng chung, ghi `old_data`/`new_data`. Gắn bằng `create trigger ... after insert or update or delete ... execute function audit.log_change()` |
| `public.ensure_user_manager_remains()` | Constraint trigger trên `profiles` và `user_responsibilities`: chặn thay đổi nếu sau thay đổi không còn người `active` nào có `users.manage` |

Leader scope (theo nhóm) sẽ thêm hàm `leads_group(group_id)` ở `004-members`; nền tảng không cần.

### 3.4 RLS

Bật RLS trên mọi bảng. `anon` không có quyền gì trên các bảng này.

| Bảng | SELECT | INSERT / UPDATE / DELETE |
|---|---|---|
| `positions`, `responsibilities`, `permissions`, `*_permissions` | người đăng nhập | không ai (chỉ migration) |
| `titles` | người đăng nhập | `has_permission('titles.manage')`; DELETE chỉ khi không ai được gán (FK chặn) |
| `profiles` | chính mình, hoặc `users.manage` | INSERT/UPDATE: `users.manage`. Người dùng tự sửa **chỉ** `locale` và `full_name` của mình (kiểm bằng trigger chặn đổi các cột khác) |
| `user_responsibilities`, `user_titles` | chính mình, hoặc `users.manage` | `users.manage` |
| `audit.log` | `audit.view` | không ai; thêm trigger chặn UPDATE/DELETE kể cả với role sở hữu bảng (trừ superuser) |

Chi tiết đã chốt khi làm T013 (nhật ký):

- Gắn trigger: `audit.log_change()` cho bảng có cột `id`; bảng khóa kép truyền tên cột khóa làm tham số, ví dụ `audit.log_change('user_id', 'responsibility_code')`, và `record_id` là các giá trị nối bằng `:`.
- Cập nhật không đổi gì thì không ghi. Thay đổi do hệ thống (migration, seed, service-role) có `actor_id` rỗng.
- Chặn UPDATE, DELETE, TRUNCATE bằng trigger, có hiệu lực cả với chủ sở hữu bảng.
- Schema `audit` **không mở qua API** (PostgREST chỉ mở `public`). Đã chốt ở T025: trang nhật ký đọc qua ba hàm `security definer` trong `public`. Mỗi hàm kiểm tra `audit.view` ngay ở đầu, và cả ba chỉ đọc:
    - `audit_log_entries(actor, action_name, table_filter, date_from, date_to, before_id, page_size)`: mới nhất trước, phân trang theo id (keyset, tối đa 200 dòng một lần). Trả kèm tên người thực hiện và tên người mà dòng nói tới (hồ sơ, hoặc `user_id` của dòng gán).
    - `audit_log_actors()`, `audit_log_tables()`: các lựa chọn cho bộ lọc.

Chi tiết đã chốt khi làm T012:

- `profiles` **không có DELETE** qua API (tài khoản chỉ bị vô hiệu hóa). Bước bù trừ khi mời lỗi (4.2) xóa auth user bằng service-role, hồ sơ bị xóa theo.
- Trigger `guard_profile_update()`: qua API, **không ai** đổi được `id` và `email` (email lấy từ Supabase Auth); người không có `users.manage` sửa hồ sơ của mình chỉ đổi được `full_name`, `locale`. Code chạy bằng role khác (migration, hàm `security definer` như `activate_current_user`, service-role) không bị giới hạn.
- Người bị vô hiệu hóa vẫn đọc được **hồ sơ của chính mình**, chức danh và các bảng tra cứu (không nhạy cảm), nhưng không có quyền nào (`my_permissions()` rỗng) nên không đọc hay sửa được dữ liệu của người khác.

Gắn `audit.log_change()` vào: `profiles`, `user_responsibilities`, `user_titles`, `titles`.

### 3.5 Lưu ý cho các feature sau: nhật ký và dữ liệu nhạy cảm

Nhật ký lưu **toàn bộ dữ liệu trước và sau**. Hiện ai có `audit.view` (Ban lãnh đạo, Chấp sự, Quản trị hệ thống) đọc được mọi dòng nhật ký. Khi `004-members` (ghi chú thăm viếng) và `006-finance` gắn nhật ký vào bảng của mình, điều này sẽ **mâu thuẫn với ma trận quyền**: ví dụ Quản trị hệ thống không được xem ghi chú thăm viếng và tài chính, nhưng sẽ thấy chúng trong nhật ký. Spec của 004 và 006 phải chốt cách xử lý (ví dụ quyền xem nhật ký theo từng nhóm bảng, hoặc không lưu nội dung nhạy cảm trong nhật ký) **trước khi** gắn trigger.

**Đã chốt 2026-12-07** (roadmap mục 9): ghi chú thăm viếng không lưu nội dung trong nhật ký (chỉ ai, khi nào, thao tác, dòng nào); hồ sơ tín hữu và tài chính lưu đủ, nhưng dòng nhật ký chỉ hiện với người có quyền xem loại dữ liệu đó. `004` và `006` thực hiện khi gắn nhật ký vào bảng của mình.

## 4. Đăng nhập và phiên

### 4.1 Cấu hình Supabase Auth

- Tắt "Allow new users to sign up".
- Bật Email (OTP + magic link), độ dài mã 6 số, hạn 10 phút; dùng giới hạn gửi mặc định của Supabase để chống spam.
- Bật Google provider. Liên kết tài khoản (identity linking) tự động theo email đã xác thực, để Google và email là cùng một tài khoản.
- Redirect URL cho phép: `http://localhost:3000/admin/auth/callback`, URL production, mẫu URL preview của Vercel.
- SMTP: Resend.
  - **Staging** (trước khi có tên miền): chế độ thử nghiệm của Resend, người gửi `onboarding@resend.dev`. Chế độ này **chỉ gửi được đến email của chủ tài khoản Resend** (người quản trị), đủ để thử toàn bộ luồng đăng nhập.
  - **Production**: Resend với tên miền đã xác minh. Chưa có tên miền thì **chưa mời được người dùng thật**.

### 4.2 Luồng

**Đăng nhập bằng email**: form ở `/admin/login` → server action gọi `signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo } })` → **luôn** hiển thị "Nếu email có trong hệ thống, bạn sẽ nhận được mã" (không tiết lộ email có tồn tại) → người dùng nhập mã (`verifyOtp`) hoặc bấm đường dẫn (→ `/admin/auth/callback`).

**Đăng nhập bằng Google**: `signInWithOAuth({ provider: 'google', redirectTo: .../admin/auth/callback })`. Vì đã tắt đăng ký, email Google chưa được mời sẽ bị Supabase từ chối; callback chuyển về `/admin/login?error=not_invited` với thông báo chung.

**Callback**: `exchangeCodeForSession` → gọi `activate_current_user()` → kiểm tra `status`; nếu `disabled` thì đăng xuất và báo lỗi → chuyển tới `/admin`.

**Đã làm ở T018:**

- `finishSignIn()` (`lib/auth/sign-in.ts`) dùng chung cho mã email và callback: `activate_current_user()`; trạng thái `disabled` → đăng xuất, báo "tài khoản đã bị vô hiệu hóa"; không có hồ sơ → đăng xuất, báo lỗi chung "chưa được mời"; đồng bộ `user_metadata.locale` từ `profiles.locale` (S1.2).
- Trang login dùng một server action `login` với `intent` = `send` | `verify` | `change`. Lỗi của `signInWithOtp` (email chưa mời, gửi quá nhiều) không hiển thị; mọi lỗi của `verifyOtp` (sai, hết hạn, đã dùng, tài khoản bị ban) hiện cùng một thông báo.
- Mã lỗi trên URL `/admin/login?error=`: `not_invited`, `link_invalid`, `disabled`, `google_failed` (danh sách cố định, giá trị lạ bị bỏ qua). Callback: `error_code=signup_disabled` → `not_invited`; `user_banned` → `disabled`; thiếu `code` hoặc đổi code lỗi → `link_invalid`.
- Đường dẫn trong email dùng luồng PKCE: chỉ dùng được ở **cùng trình duyệt** đã yêu cầu mã (cookie code verifier). Mở ở trình duyệt khác → `link_invalid`, người dùng nhập mã thay thế.
- Ngôn ngữ trên trang login: server action ghi cookie `NEXT_LOCALE`. Người đã đăng nhập (hồ sơ `active`) vào `/admin/login` được chuyển tới `/admin`.
- Đăng xuất: `signOut({ scope: "local" })` (chỉ phiên của trình duyệt này) → `/admin/login`.

**Mời người dùng** (server action, cần `users.manage`):
1. Kiểm tra quyền bằng phiên người dùng.
2. `auth.admin.inviteUserByEmail(email, { data: { locale, full_name } })` bằng service-role, rồi `auth.admin.updateUserById(id, { email_confirm: true })`. Email mời dẫn tới **trang đăng nhập**, không có đường dẫn kèm token (lý do: mục 9, S4.1).
3. INSERT `profiles`, `user_responsibilities`, `user_titles` bằng **phiên người dùng** (để RLS áp dụng và nhật ký ghi đúng người).
4. Nếu bước 2b hoặc 3 lỗi: xóa auth user vừa tạo (bù trừ; hồ sơ và gán nhiệm vụ đi theo), báo lỗi. Email đã gửi đi nhưng không còn tài khoản, nên người nhận không đăng nhập được.
5. Trùng email (có hồ sơ, hoặc Auth báo `email_exists`): báo trùng, không tạo gì. Hồ sơ trạng thái `invited` chuyển `active` ở lần đăng nhập đầu (`finishSignIn()`).

**Vô hiệu hóa**: UPDATE `profiles.status = 'disabled'` (phiên người dùng, có nhật ký) → service-role ban tài khoản trong Supabase Auth để không làm mới token được. Vì `my_permissions()` trả về rỗng khi `status <> 'active'`, mọi truy vấn của người bị vô hiệu hóa bị chặn ngay lập tức. Layout admin cũng kiểm tra trạng thái ở mỗi lần tải trang và đăng xuất nếu cần.

**Đã làm ở T023 (2026-12-04):**

- Trang `/admin/users/[id]` (cần `users.manage`), mở từ tên người trong danh sách. Sửa họ tên, chức vụ, nhiệm vụ, chức danh; email và ngôn ngữ thuộc về người dùng nên không sửa ở đây. Chức danh đã ẩn chỉ hiện với người đang giữ (ghi "(đã ẩn)").
- **Sửa người dùng** đi qua hàm `public.update_user_access()` (migration `update_user_access`): toàn bộ thay đổi nằm trong **một transaction**, nên luật người quản lý cuối cùng thấy việc bàn giao như một thay đổi, và không bao giờ lưu dở. Hàm là `security definer`, tự kiểm tra `users.manage` ở đầu (lý do: mục 9, S5.1). `auth.uid()` vẫn là người gọi, nên nhật ký ghi đúng người sửa. Không ghi lại dòng không đổi; không gán mới chức danh đã ẩn.
- **Vô hiệu hóa** (có hộp xác nhận; khi tự vô hiệu hóa, hộp xác nhận nói rõ là tài khoản của chính mình) và **kích hoạt lại**: đổi `status` bằng phiên người dùng, rồi ban hoặc gỡ ban bằng secret key. Nếu bước ban lỗi thì đặt lại `status` cũ bằng secret key (người vừa tự vô hiệu hóa không còn quyền tự làm việc đó). Kích hoạt lại trả về `active`, hoặc `invited` nếu người đó chưa từng đăng nhập.
- Lỗi `VEC01` hiện thông báo dễ hiểu: phải giao Ban lãnh đạo hoặc Quản trị hệ thống cho một người khác đang hoạt động trước.
- `requireActiveUser()` trong **server action**: đăng xuất ngay rồi chuyển tới `/admin/login?error=...` (mục 9, S5.2).

**Quản lý chức danh** (đã làm ở T024, 2026-12-04; cần `titles.manage`):

- `/admin/titles`: danh sách theo thứ tự hiển thị. Mỗi dòng có tên Anh, Việt, viết tắt và số người đang giữ, cùng các nút đưa lên, đưa xuống, sửa, ẩn hoặc hiện. Nút xóa (có hộp xác nhận) chỉ có khi chưa ai giữ; nếu vẫn xóa nhầm thì FK chặn và báo lỗi dễ hiểu. Thêm ở `/admin/titles/new`, sửa ở `/admin/titles/[id]`.
- Chức danh mới đứng cuối danh sách. Mã (`code`) được tạo từ tên tiếng Anh: bỏ dấu; mã chỉ cho phép chữ thường và `_`, nên chữ số cũng bị bỏ; trùng thì thêm hậu tố chữ (`_b`, `_c`...). Mã không hiển thị và không đổi khi đổi tên.
- Hàm `public.title_holder_counts()` (`security definer`, cần `titles.manage`) chỉ trả về **số** người giữ mỗi chức danh. Lý do: người có `titles.manage` mà không có `users.manage` không đọc được `user_titles` của người khác.
- Hàm `public.move_title(id, -1|1)` (`security invoker`, RLS áp dụng) đổi chỗ trong một transaction. Hàm khóa các dòng trước khi đánh số lại 10, 20, 30... và chỉ ghi những dòng thật sự đổi, nên nhật ký chỉ có hai dòng cho mỗi lần đổi chỗ.
- Chức danh đã ẩn: không có trong form mời; ở trang sửa người dùng chỉ hiện với người đang giữ, ghi "(đã ẩn)"; `update_user_access()` chặn gán mới (T023).

**Trang nhật ký** (đã làm ở T025, 2026-12-04; cần `audit.view`):

- `/admin/audit-log`: mỗi trang 50 mục, có liên kết "Mục cũ hơn" và "Mục mới nhất". Bộ lọc qua URL (form GET): người thực hiện, hành động, loại dữ liệu, từ ngày, đến ngày. Ngày tính theo giờ Việt Nam (+07:00, cả hai đầu đều tính trọn ngày); giá trị lạ trên URL bị bỏ qua.
- Mỗi mục hiện thời điểm, người thực hiện (thay đổi do hệ thống thì ghi "Hệ thống"), hành động và đối tượng bằng lời (ví dụ "Nhiệm vụ: Fake Leader: Media"). Phần "Xem trường" mở bảng trước/sau: với thao tác sửa chỉ hiện trường đã đổi; bỏ `created_at`, `updated_at`.
- Nhắc lại mục 3.5: ai có `audit.view` thấy toàn bộ dữ liệu trước/sau.

### 4.3 Kiểm tra quyền ở server

- `getCurrentUser()`: lấy user, profile, danh sách quyền (một lần gọi `my_permissions()`), cache bằng React `cache()` theo request.
- `requirePermission(code)`: dùng ở đầu mỗi page và server action; không đủ quyền thì `redirect('/admin/forbidden')` hoặc trả lỗi 403.
- Menu admin dựng từ danh sách quyền: mỗi mục khai báo quyền cần có.
- Đã làm ở T017:
  - `getCurrentUser()` trả `null` khi chưa đăng nhập; `profile` là `null` nếu tài khoản Auth không có hồ sơ. `i18n/request.ts` dùng chung kết quả này để lấy ngôn ngữ admin.
  - `can(user, code)` chỉ đúng khi hồ sơ `active` và có quyền (dù `my_permissions()` đã trả rỗng cho người không active).
  - Chưa đăng nhập: `requirePermission()` chuyển về `/admin/login`; route handler dùng `checkPermission()` + `deniedResponse()` để trả 401/403 dạng JSON.
  - Mã quyền là kiểu `Permission` trong `lib/auth/permissions.ts`; tính năng nào thêm quyền vào bảng `permissions` thì thêm mã vào kiểu này trong cùng PR.
  - Kiểu TypeScript của DB sinh bằng `pnpm db:types` (Supabase local) vào `lib/supabase/database.types.ts`; chạy lại sau mỗi migration.
  - Đã làm ở T019: `requireActiveUser()` cho layout `(protected)`, trang tổng quan và trang cá nhân (không cần quyền cụ thể). Hồ sơ không `active` → chuyển tới `/admin/auth/sign-out?reason=disabled|not_invited`: server component không ghi được cookie, nên route handler đăng xuất rồi về login kèm lý do. `requirePermission()` gọi `requireActiveUser()` trước, nên người bị vô hiệu hóa bị đăng xuất ở thao tác kế tiếp, không chỉ thấy trang forbidden. Menu: `components/admin/nav-items.ts`, mỗi mục khai báo quyền; Staff không có `admin.access` vẫn vào được khung, thấy menu Tổng quan và Tài khoản, trang tổng quan hiện thông báo "chưa được giao nhiệm vụ".
  - Unit test `server-only.test.ts` giữ `import "server-only"` ở đầu `admin.ts`, `server.ts`, `lib/auth/*`, và cấm file `"use client"` import chúng.

## 5. i18n

- **Trang công khai**: next-intl routing, `locales: ['en','vi']`, `defaultLocale: 'en'`, `localePrefix: 'as-needed'` (tiếng Anh ở `/`, tiếng Việt ở `/vi`). Tắt tự nhận ngôn ngữ trình duyệt để URL luôn ổn định. Layout xuất `<html lang>` và `alternates.languages` (hreflang). Locale lạ → 404 (next-intl xử lý).
- Đã làm ở T026 (2026-12-05):
    - `i18n/navigation.ts` (`createNavigation`): `Link` và `usePathname` theo ngôn ngữ. Nút chuyển ngôn ngữ ở header (`components/public/LanguageSwitcher.tsx`) giữ nguyên trang, kể cả trang 404 (`/abc` ↔ `/vi/abc`); tên ngôn ngữ viết bằng chính ngôn ngữ đó, có `lang` và `hreflang`.
    - Layout công khai: link bỏ qua tới nội dung, header (logo kèm tên, về trang chủ), `main#content`, footer (tên và câu tầm nhìn). Tiêu đề theo mẫu `%s | Vision English Church`; mô tả là câu tầm nhìn theo ngôn ngữ.
    - `lib/site.ts`: `localeAlternates(path, locale)` cho canonical và hreflang (`en`, `vi`, `x-default` = tiếng Anh); địa chỉ tuyệt đối lấy từ `NEXT_PUBLIC_SITE_URL`, nên mỗi môi trường trên Vercel phải đặt biến này (T030). Mỗi trang công khai sau này gọi hàm này trong `generateMetadata`.
    - Trang 404 nằm trong layout (có header, footer), có tiêu đề theo ngôn ngữ và link về trang chủ. `/en` và `/vi` vẫn là trang tĩnh.
- **Admin**: next-intl không dùng routing. `i18n/request.ts` chọn ngôn ngữ theo thứ tự: `profiles.locale` → cookie `NEXT_LOCALE` (trang login) → `en`. Đổi ngôn ngữ (trang cá nhân hoặc nút ở header) cập nhật `profiles.locale`, cookie và `user_metadata.locale` qua `saveOwnProfile()` (`lib/auth/account.ts`).
- **Messages**: `messages/en.json` là bản gốc; khi nạp `vi` thì merge sâu lên trên `en`, nên chuỗi thiếu tự hiển thị tiếng Anh. `scripts/check-i18n.ts` chạy trong CI: **lỗi** nếu `vi.json` có key không có trong `en.json`; **cảnh báo** nếu `vi.json` thiếu key.
- **Định dạng**: dùng `useFormatter` của next-intl cho ngày giờ và số. Múi giờ cố định `Asia/Ho_Chi_Minh`.
- **Tên chức vụ, nhiệm vụ, chức danh**: lấy `name_en`/`name_vi` từ DB theo ngôn ngữ hiện tại.
- **Email**: mẫu trong `supabase/templates/` dùng điều kiện `{{ if eq .Data.locale "vi" }}...{{ else }}...{{ end }}`. Cần kiểm chứng sớm (xem mục 9).

## 6. Giao diện

- Tailwind CSS (cấu hình bằng CSS) và shadcn/ui. Token trong `src/styles/tokens.css`:
  - `--color-brand-navy: #1B2A4E`, `--color-brand-gold: #E0A326`
  - `--color-brand-gold-text`: bản vàng đậm hơn cho chữ trên nền sáng, chọn giá trị đạt tương phản WCAG AA (≥ 4.5:1) khi làm task
  - Màu trung tính, màu báo lỗi/thành công, font (Inter hoặc font hệ thống có đủ dấu tiếng Việt), bo góc
- `Logo.tsx`: dựng từ `brand/logo-b-multiplying-cross.svg`; có biến thể nền sáng/nền tối và bản chỉ có hình.
- Favicon: bản rút gọn (chấm tâm vàng + 4 chấm navy), xuất `icon.svg` và `apple-icon.png`.
- Đã làm ở T015:
  - shadcn/ui style `radix-nova` (Radix UI). Hàm `cn` lấy từ gói `cn` (của shadcn, thay `clsx` + `tailwind-merge`).
  - `src/styles/tokens.css` giữ **mọi** giá trị màu, bo góc; `src/app/globals.css` chỉ ánh xạ token sang Tailwind. Màu thương hiệu dùng qua `bg-brand-navy`, `text-brand-gold-text`... `--brand-gold-text: #8a6314` (5,42:1 trên nền trắng, 4,83:1 trên nền vàng nhạt của nhãn; đổi từ `#976d16` ngày 2026-12-08 vì nhãn không đạt AA).
  - `src/styles/brand-colors.ts`: bản sao màu thương hiệu cho nơi không đọc được CSS (icon sinh ảnh); unit test giữ khớp với `tokens.css` và chặn mã màu viết thẳng ở nơi khác trong `src/`.
  - Chưa làm chế độ tối (dark mode): bỏ phần `.dark` của shadcn; thêm lại khi có nhu cầu.
  - Font Inter (bộ `latin` + `vietnamese`) qua `next/font`, gắn ở cả hai root layout.
  - Favicon `src/app/icon.svg` (chấm tâm vàng + 4 chấm navy) và `src/app/apple-icon.tsx` (PNG 180×180 sinh lúc build). `proxy.ts` bỏ qua `/icon` và `/apple-icon`, nếu không chúng bị next-intl chuyển thành trang `/en/...` và trả 404.
- Admin: sidebar thu gọn thành drawer trên điện thoại; header có tên người dùng, nút chuyển ngôn ngữ, đăng xuất. Hộp xác nhận cho thao tác vô hiệu hóa.

## 7. Dữ liệu giả và môi trường

| Môi trường | Supabase Project ID | URL | Dữ liệu |
|---|---|---|---|
| Local | (Supabase CLI) | `http://127.0.0.1:54321` | Giả |
| Staging | `ahrsviqufjcniwgrbfkh` | `https://ahrsviqufjcniwgrbfkh.supabase.co` | Giả |
| Production | `cbrhzhtxvhdnzryzwtcr` | `https://cbrhzhtxvhdnzryzwtcr.supabase.co` | Thật |

Publishable key của staging và production đặt trong biến môi trường của Vercel (Preview và Production). Secret key không bao giờ ghi vào tài liệu hay repo.

- `supabase/config.jsonc` (Supabase CLI 3 dùng JSONC thay cho `config.toml`): `db.seed.sql_paths = ["../fake-data/seed/*.sql"]`. Seed chạy khi `supabase db reset` (local; staging dùng `supabase db reset --db-url`); **không bao giờ** chạy trên production (`supabase db push` không chạy seed).
- **Không dùng Supabase access token** (token cá nhân có phạm vi quá rộng). CI kết nối thẳng bằng chuỗi kết nối database của từng môi trường, lưu trong GitHub Secrets: `STAGING_DATABASE_URL`, `PROD_DATABASE_URL`.
- Tài khoản giả dùng tên miền dành riêng `@vision-fake.test` (đuôi `.test` không bao giờ tồn tại thật), UUID cố định để test tham chiếu. Có ít nhất: 1 người cho mỗi chức vụ, 1 người cho mỗi nhiệm vụ, 1 Staff chưa có nhiệm vụ, 1 người đã bị vô hiệu hóa, 1 người có nhiều nhiệm vụ.
- `scripts/check-no-fake-data.mts` (`pnpm check:no-fake-data`): chạy sau mỗi lần deploy production, truy vấn production và **báo lỗi** nếu có email `@vision-fake.test`, ở cả `profiles` lẫn người dùng Auth. Chỉ in số lượng, không in địa chỉ. Chọn database đích như `bootstrap:admin`.
- Biến môi trường (`.env.example` có trong repo, giá trị thật thì không): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (khóa công khai, trước đây gọi là anon key), `SUPABASE_SECRET_KEY` (khóa bí mật, trước đây gọi là service-role key), `NEXT_PUBLIC_SITE_URL`, cấu hình SMTP và Google OAuth đặt trong Supabase dashboard.
- **Google OAuth**: tạo project trên Google Cloud, màn hình đồng ý (External) chỉ dùng scope `email`, `profile`, chuyển sang trạng thái "In production" để không bị giới hạn người dùng thử.
- **Vercel** (T030): project `vec-site`, nối GitHub; mỗi PR có một bản preview. Gói **Hobby** (quyết định 2026-12-06, roadmap mục 9).
  - Biến môi trường: Preview dùng staging (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` đánh dấu Sensitive); Production dùng production (đặt ở T031). `ENABLE_EXPERIMENTAL_COREPACK=1` cho cả hai để Vercel dùng pnpm theo `packageManager` (Vercel đoán pnpm 9/10 từ `lockfileVersion: '9.0'`).
  - `NEXT_PUBLIC_SITE_URL` **không cần đặt** trên Vercel: `next.config.ts` lấy từ `src/lib/site-url.ts` (preview: `VERCEL_BRANCH_URL`, production: `VERCEL_PROJECT_PRODUCTION_URL`, tức tên miền riêng khi có). Đặt biến này thì nó được ưu tiên. Bản production đầu tiên (T031) lỗi `Invalid URL` vì biến này được đặt trên Vercel mà thiếu `https://`; từ đó `site-url.ts` tự thêm `https://`, và báo lỗi rõ ràng nếu giá trị vẫn không phải URL.
  - Thiếu biến Supabase thì build hỏng (route `/admin/auth/sign-out` gọi Supabase khi Next phân tích route).
  - Bản preview được bảo vệ bằng Vercel Authentication (mặc định): chỉ người đăng nhập Vercel của dự án mở được.
  - Supabase staging, Redirect URLs: `https://vec-site-*-trieus-projects-e9bb4e96.vercel.app/**` (mọi địa chỉ preview). Site URL của staging (dùng trong email mời) không có địa chỉ preview cố định: khi thử luồng mời trên preview, đặt tạm Site URL là địa chỉ preview đó.

## 8. Kiểm thử và CI

| Loại | Công cụ | Nội dung chính |
|---|---|---|
| RLS & quyền | pgTAP (`supabase test db`) | Với mỗi tài khoản giả: đọc/ghi được đúng những gì ma trận cho phép, bị chặn phần còn lại; người bị vô hiệu hóa không đọc được gì; không sửa/xóa được nhật ký; không gỡ được người quản lý cuối cùng; người dùng không tự nâng chức vụ của mình |
| Unit | Vitest | Hàm quyền phía server, zod schemas, merge messages |
| End-to-end | Playwright | Đăng nhập bằng mã (đọc email qua Inbucket/Mailpit của Supabase local); mời → nhận email → đăng nhập; đổi nhiệm vụ → menu thay đổi; vô hiệu hóa → bị đăng xuất; URL không đủ quyền → trang forbidden; chuyển ngôn ngữ public và admin |
| Tĩnh | ESLint, `tsc --noEmit`, `check-i18n` | |

Đăng nhập Google không test tự động (cần tài khoản thật); kiểm tra tay trên staging theo checklist trong README.

**GitHub Actions** (mỗi PR): cài đặt → lint → typecheck → check-i18n → Vitest → `supabase start` + `db reset` + `test db` → build → Playwright. Bật branch protection: PR phải qua CI mới merge vào `main`.

**Workflow** (`.github/workflows/ci.yml`, T027): một job chạy trên mỗi PR vào `main` và mỗi lần push lên `main`. Thứ tự: format → lint → typecheck → check-i18n → Vitest → `supabase start` (đã áp migration và seed, nên không cần `db reset`; bỏ các dịch vụ test không dùng như Studio, Storage, Realtime) → pgTAP → `pnpm env:local` + build → Playwright chạy trên **bản build** (`next start`, retry 2 lần). Không dùng secret nào: CI chỉ chạy Supabase local với dữ liệu giả. Google provider nhận giá trị giữ chỗ (không phải thông tin thật) để Supabase local khởi động. Khi lỗi, kết quả Playwright được giữ 7 ngày.

**Bảo vệ nhánh**: GitHub chỉ cho bật trên repo private khi tài khoản có GitHub Pro (API trả 403). **Quyết định (2026-12-05, người dùng chọn): chuyển repo sang public** để bật bảo vệ nhánh miễn phí. Hệ quả:

- Ai cũng đọc được code, spec, báo cáo và dữ liệu giả. Quy tắc cũ càng phải giữ chặt: không secret, không dữ liệu thật, không email thật trong repo (email System admin chỉ nhập lúc chạy `bootstrap:admin`). `reports/fake-data.md` vẫn bị git bỏ qua.
- Email tác giả trong lịch sử commit là email cá nhân của người dùng; người dùng chấp nhận giữ nguyên.
- `main` chỉ nhận thay đổi qua PR, và PR phải qua job CI "Lint, test and build". Workflow không dùng secret, nên PR từ fork chạy CI không lấy được gì.
- Secret của staging và production chỉ ở Vercel, Supabase dashboard và GitHub Secrets (sau này), không bao giờ ở repo.

**Deploy production** (merge vào `main`), `.github/workflows/deploy.yml` (T031): `supabase db push --db-url $PROD_DATABASE_URL` (chỉ migration, không bao giờ chạy seed) → kiểm tra không có tài khoản `@vision-fake.test` (cùng điều kiện với `check-no-fake-data`, chạy qua kết nối database nên CI không cần secret key). Secret duy nhất `PROD_DATABASE_URL` nằm trong GitHub environment `production`, chỉ nhánh `main` dùng được.

- **Khác plan ban đầu**: Vercel tự deploy app từ cùng lần push, **song song** với job migrate, không chờ nó. Muốn xếp thứ tự thì phải cho CI deploy Vercel bằng token, mà token Vercel có phạm vi rộng (cùng lý do không dùng Supabase access token, mục 7). Vì vậy quy tắc: mỗi migration phải chạy được với cả code cũ lẫn code mới (thêm trước, bỏ sau: thêm cột, đổi code, rồi mới xóa cột ở lần sau).

**Checklist kiểm tra tay** (sau khi đổi cấu hình Auth, và trước khi mời người dùng thật), trên staging (một bản preview) và production:

1. Đăng nhập bằng mã email: mã 6 số, email đúng ngôn ngữ, người gửi đúng.
2. Đường dẫn đăng nhập trong email mở được và vào thẳng admin.
3. Đăng nhập Google bằng email đã được mời: vào được, cùng tài khoản với đăng nhập bằng mã.
4. Đăng nhập Google bằng email chưa được mời: bị chặn, hiện thông báo chung.
5. Đăng xuất về trang đăng nhập.

## 9. Rủi ro và điểm cần kiểm chứng sớm

Làm thành task "spike" ở đầu `tasks.md`, trước khi xây phần phụ thuộc:

1. **Google khi đã tắt đăng ký**: xác nhận người đã được mời đăng nhập Google được và liên kết đúng vào tài khoản sẵn có, còn email lạ bị chặn. Nếu không được như mong đợi: bật đăng ký và chặn bằng Auth Hook "Before User Created" (chỉ cho phép email có trong danh sách mời).
2. **Mẫu email song ngữ** bằng điều kiện Go template trên `.Data.locale`. Nếu không được: dùng Auth Hook "Send Email" gửi qua Resend với mẫu tự viết.
3. **`proxy.ts` kết hợp next-intl và Supabase SSR** trong cùng một file, cho hai khu vực có cách chọn ngôn ngữ khác nhau.

### Kết quả spike

**Spike 2 (T006, 2026-12-04): đạt, giữ phương án chính.** Mẫu `supabase/templates/invite.html` và `magic_link.html` dùng `{{ if eq .Data.locale "vi" }}...{{ else }}...{{ end }}`; **tiêu đề email** cũng dùng được điều kiện này (khai báo trong `supabase/config.jsonc`). Test `tests/e2e/email-templates.spec.ts` xác nhận với locale `vi`, `en` và **chưa có locale** (nhận tiếng Anh, không lỗi): đúng tiêu đề, đúng nội dung, email mã đăng nhập có mã 6 số (`{{ .Token }}`) và mã đó đăng nhập được.

- Mẫu email dùng inline style (màu, cỡ chữ) vì email không đọc được design token; đây là ngoại lệ của quy tắc "không viết mã màu trong component".
- **Staging và production**: `config.jsonc` chỉ áp dụng cho local. Vì không dùng Supabase access token (mục 7), ở T029 và T031 cần **dán tay** tiêu đề và nội dung hai mẫu vào Supabase dashboard (Authentication → Email Templates). File trong `supabase/templates/` là bản gốc; sửa ở đây trước rồi dán lại.

**Spike 1 (T007, 2026-12-04): đạt, giữ phương án chính** (tắt đăng ký; không cần Auth Hook "Before User Created"). Thử tay trên Supabase local với một tài khoản Google thật:

1. Email đã được mời (người dùng tạo sẵn, chỉ có identity `email`) đăng nhập Google: vào được; Supabase **tự liên kết** identity `google` vào **cùng** người dùng (cùng `id`, `providers = [email, google]`).
2. Cùng người đó đăng nhập bằng mã email: ra đúng `id` đó.
3. Xóa người dùng rồi đăng nhập Google: bị từ chối với `error=access_denied&error_code=signup_disabled`; không có người dùng hay identity nào được tạo.

Ghi chú cho các task sau:

| # | Ghi chú | Áp dụng ở |
|---|---|---|
| S1.1 | Lỗi trả về `redirect_to` dưới dạng query (`?error=...&error_code=signup_disabled`) và lặp lại sau `#`. Callback phải đọc `error_code` và chuyển về `/admin/login?error=not_invited` với thông báo chung | T018 |
| S1.2 | Ngôn ngữ email đọc từ `user_metadata.locale`. Đăng nhập Google **không** ghi đè giá trị này trong lần thử (tài khoản thử không gửi `locale`), nhưng chưa loại trừ được với tài khoản Google có gửi `locale`. Phòng ngừa: callback đồng bộ `user_metadata.locale` từ `profiles.locale` sau mỗi lần đăng nhập; trang cá nhân cập nhật cả hai khi đổi ngôn ngữ | T018, T020 |
| S1.3 | Spike dùng luồng implicit (token sau `#`) cho nhanh; ứng dụng dùng luồng PKCE mặc định của `@supabase/ssr` (`exchangeCodeForSession` ở callback) | T018 |
| S1.4 | `skip_nonce_check: true` chỉ ở local (theo hướng dẫn của Supabase CLI). Client ID và secret ở `supabase/.env` (git bỏ qua; mẫu `supabase/.env.example`); staging và production nhập trong dashboard | T029, T031 |
| S1.5 | Google Cloud: OAuth consent screen phải ở trạng thái "In production" (hoặc thêm test user) thì tài khoản khác mới đăng nhập được | T031 |
| S1.6 | (Phát hiện ở T010) Supabase **vẫn gửi email mã** cho tài khoản bị ban; mã đó bị từ chối khi xác thực (lỗi "banned"), không tạo phiên. Không lộ thông tin vì trang đăng nhập luôn hiện cùng một thông báo; khi nhập mã, trang báo lỗi chung | T018 |

: đạt, giữ phương án chính.** Một `src/proxy.ts` xử lý cả hai khu vực:

- Đường dẫn ngoài `/admin`: chỉ chạy middleware của next-intl (`localePrefix: 'as-needed'`, `localeDetection: false`). **Không gọi Supabase** ở trang công khai, nên trang không đặt cookie `sb-*` và vẫn được dựng tĩnh (`/en`, `/vi` là trang tĩnh khi build).
- `/admin/*`: làm mới phiên bằng `@supabase/ssr` (`getClaims()`), chuyển về `/admin/login` khi chưa đăng nhập; `/admin/login` và `/admin/auth/*` mở cho người chưa đăng nhập. Đây chỉ là kiểm tra lạc quan; page và server action vẫn tự kiểm tra quyền (mục 4.3).
- Locale lạ (`/fr`) được hiểu là đường dẫn tiếng Anh `/fr`, rơi vào trang bắt mọi đường dẫn `[locale]/[...rest]` gọi `notFound()` → 404 có bản dịch.

Phát hiện thêm, đã áp dụng:

| # | Phát hiện | Quyết định |
|---|---|---|
| S3.1 | Next.js 16 bật sẵn `cacheComponents`. Layout admin đọc cookie (ngôn ngữ, phiên) ngoài `<Suspense>` thì build lỗi "runtime data during prerendering" | Giữ `cacheComponents` (có lợi cho trang công khai). Layout admin khai báo `export const instant = false`: mọi trang admin render theo request. Trang `[...rest]` cũng `instant = false` |
| S3.2 | Có hai root layout nên không có `app/layout.tsx` chung | `globals.css` import ở cả hai root layout. Trang 404 cho URL không khớp route nào dùng mặc định của Next; nếu cần đẹp hơn thì làm `global-not-found` ở T026 |
| S3.3 | `request.ts` dùng chung: có locale trên URL thì dùng, không thì đọc cookie `NEXT_LOCALE` | T016 thêm bước đọc `profiles.locale` trước cookie |
| S3.6 | (T016) Đọc `profiles.locale` cần truy vấn Supabase và kiểm tra hạn token (`Date.now()`). Với `cacheComponents`, `instant = false` ở layout chưa đủ: **từng trang admin** cũng phải `export const instant = false`, nếu không dev server báo "uncached data during prerendering" ở mỗi request (build vẫn qua). `request.ts` gọi `await connection()` trước khi đọc phiên | Mọi trang admin; unit test `tests/unit/admin-pages.test.ts` bắt buộc khai báo này |
| S3.4 | Test e2e cần phiên đăng nhập thật | Helper `tests/e2e/helpers/supabase-session.ts` tạo user trên Supabase local bằng secret key local và đăng nhập bằng mật khẩu **chỉ trong test**, rồi đặt cookie đúng định dạng của `@supabase/ssr`. Ứng dụng vẫn chỉ đăng nhập bằng mã email và Google |
| S3.5 | Biến môi trường cho local | `pnpm env:local` ghi `.env.local` từ `supabase status`; Playwright tự đọc `supabase status` và truyền URL, publishable key cho dev server |

**Phát hiện ở T022 (2026-12-04)**

| # | Phát hiện | Quyết định |
|---|---|---|
| S4.1 | Khi đã tắt đăng ký, Supabase **không gửi mã đăng nhập** cho người được mời mà chưa xác nhận email (`signup_disabled`). Đường dẫn trong email mời lại dùng chung hạn 10 phút với mã đăng nhập (`otp_expiry`), và Auth admin API không có PKCE nên đường dẫn `ConfirmationURL` trả token sau `#` (callback không đọc được). Bỏ lỡ 10 phút thì người được mời không vào được. Đã thử: đánh dấu email đã xác nhận ngay sau khi mời thì mã đăng nhập dùng được, nhưng token trong đường dẫn mời mất hiệu lực | Sau khi mời, server đánh dấu email đã xác nhận (secret key). Email mời (`supabase/templates/invite.html`) dẫn tới `/admin/login` kèm hướng dẫn nhập email để nhận mã, hoặc dùng Google; lời mời không hết hạn. Việc xác nhận email không mở thêm đường vào: đăng nhập vẫn cần mã gửi tới hộp thư đó hoặc Google với đúng email đó. Staging và production phải dán lại mẫu email mời mới (T029, T031) |
| S4.2 | Nhật ký thao tác nằm ở schema `audit`, không mở qua API | Test e2e đọc bằng `supabase db query` (Supabase local; helper `tests/e2e/helpers/db.ts`, không bao giờ dùng `--remote`) |

**Phát hiện ở T023 (2026-12-04)**

| # | Phát hiện | Quyết định |
|---|---|---|
| S5.1 | Qua API, mỗi request là một transaction riêng. Sửa hồ sơ, nhiệm vụ và chức danh bằng nhiều request có thể lưu dở khi một bước lỗi, và luật người quản lý cuối cùng (kiểm tra cuối transaction) không thấy việc bàn giao trong cùng một lần lưu. Nếu dùng hàm `security invoker`, RLS kiểm tra lại quyền ở từng câu lệnh: người quản lý tự gỡ quyền của mình sẽ bị chặn giữa chừng | Hàm `public.update_user_access()` dạng `security definer`, kiểm tra `users.manage` một lần ở đầu, làm mọi thay đổi trong một transaction. Có pgTAP (`08-update-user-access.test.sql`). Đổi trạng thái (vô hiệu hóa, kích hoạt lại) vẫn dùng UPDATE bằng phiên người dùng, RLS áp dụng |
| S5.2 | Server action gọi `requireActiveUser()` cho người vừa bị vô hiệu hóa thì chuyển tới route `/admin/auth/sign-out`, nhưng trình duyệt dừng ở URL đó, không theo chuyển hướng của route | Trong server action (nơi ghi được cookie), `requireActiveUser()` tự đăng xuất rồi chuyển tới `/admin/login?error=...`. Page và layout vẫn đi qua route đăng xuất |
| S5.3 | Test luật người quản lý cuối cùng phải tạm vô hiệu hóa tài khoản Ban lãnh đạo giả, làm hỏng các test chạy song song. Ngoài ra, sau khi chuyển trang phía client, Next giữ trang trước (ẩn) trong DOM | File `*.exclusive.spec.ts` chạy trong project Playwright `exclusive`, sau khi project desktop và mobile xong. Test tìm phần tử trong đúng vùng của trang (ví dụ form) thay vì cả trang |
| S5.4 | pgTAP đếm dòng nhật ký bị sai khi e2e đã chạy trước trên cùng database | Test chỉ đếm dòng trong transaction của chính nó (`occurred_at = now()`) |
| S6.1 | Chạy e2e trên bản build (như CI) thì link chuyển sang tiếng Anh của next-intl trỏ `/en` và dừng ở đó: chuyển trang phía client không đi qua bước chuyển hướng `/en` → `/` của proxy | Nút chuyển ngôn ngữ dùng `getPathname()` (địa chỉ thật của trang: `/` cho tiếng Anh) với `next/link`. Test kiểm tra `href` |
| S6.2 | Trang admin stream nội dung, nên khi `notFound()` chạy, bản build đã gửi mã 200 (kèm `noindex`), không phải 404 như chế độ dev (Next, hướng dẫn streaming, "The HTTP contract") | Chấp nhận: trang admin không công khai, người dùng vẫn thấy trang "không tìm thấy". Test kiểm tra nội dung trang thay vì mã HTTP. Trang công khai vẫn trả 404 |
| S6.3 | Bản build chạy nhanh hơn dev: test xin mã đăng nhập lần hai trong vòng 1 giây sau lần đầu bị Supabase từ chối (`max_frequency` 1 giây cho mỗi địa chỉ) | Test chờ đủ 1 giây giữa hai lần xin mã. Thời gian chờ email mặc định tăng từ 15 lên 25 giây cho lần chạy song song đầy đủ |
| S6.4 | Lần chạy đầu trên GitHub: `supabase db query --output-format json` in kết quả khác nhau tùy nơi chạy (trong một AI agent như Claude Code: object có `rows`; trên CI: mảng các dòng), nên helper `queryLocal` lỗi. Ngoài ra test mời người dùng gán tạm chức danh Deacon trong lúc test danh sách đếm đúng số Deacon | `queryLocal` đọc cả hai dạng, mỗi lần một câu lệnh. Test mời dùng chức danh Full-time Staff. Chạy thử như CI ở máy thì bỏ các biến môi trường của agent (`CLAUDECODE`, `AI_AGENT`...) |
| S7.1 | Supabase trên cloud mặc định gửi mã đăng nhập **8 số**, còn trang đăng nhập chỉ nhận 6 số (`config.jsonc` chỉ áp dụng cho local) | Staging đã đặt Email OTP Length = 6, Email OTP Expiration = 600 giây trong dashboard. Production (T031) phải đặt giống vậy **trước** khi mời ai |
| S7.2 | Chuỗi kết nối copy từ dashboard có ô mẫu `[YOUR-PASSWORD]`: thay mật khẩu mà còn sót ngoặc vuông thì lỗi `password authentication failed` | Mật khẩu trong chuỗi kết nối không có ngoặc. Áp dụng cho `.env.staging.local`, GitHub Secrets và production |
| S7.3 | Supabase CLI 3.5: `--db-url` đã bị đánh dấu bỏ (thay bằng `--remote=<db-url>` ở v4). Khi chạy trong agent, lệnh ghi lên database thật cần `--yes` sau khi người dùng đồng ý; lệnh đọc dùng `--read-only` | Đẩy schema lên staging: `supabase db reset --db-url "$STAGING_DATABASE_URL"` (chạy lần đầu 2026-12-05 khi staging trống, có seed giả). Đổi sang `--remote` khi lên CLI v4 |
| S7.4 | Chưa có Vercel (T030) thì không có trang nào nối với staging. Next 16 chỉ cho một `next dev` mỗi thư mục | Thử staging ở máy: tắt `pnpm dev` đang chạy, rồi chạy `next dev --port 3200` với biến môi trường của staging đặt sẵn trong shell (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` từ `.env.staging.local`, `NEXT_PUBLIC_SITE_URL=http://localhost:3200`). Next không ghi đè biến đã có bằng `.env.local`. Mã đăng nhập phải nhập ở đúng trang nối với staging: nhập ở trang nối với local thì Supabase báo hết hạn |
| S8.1 | **Hiệu năng admin**: trên production (T031), các trang `/admin` tải khá chậm. **Đo 2026-12-06**: header `x-vercel-id` của một route chạy server trên production là `hkg1::iad1::…`: người dùng vào cửa Hong Kong của Vercel, nhưng function chạy ở `iad1` (Washington, Mỹ), còn Supabase ở Singapore. Mỗi lần tải trang admin có 2–3 lượt Supabase nối tiếp (hồ sơ và `my_permissions()` song song; rồi dữ liệu trang, các truy vấn trong trang đã chạy song song; nhật ký thêm một lượt). `getClaims` kiểm chữ ký JWT ngay tại server (khóa ES256, bộ khóa JWKS được nhớ trong function), nên không tốn lượt mạng. Mỗi lượt Mỹ ↔ Singapore khoảng 200–250 ms, cộng thêm chặng Hong Kong ↔ Mỹ cho chính request. Đo từ máy ở Việt Nam tới Supabase: kết nối khoảng 40 ms | **Cách sửa (T033)**: đặt region function là `sin1` (Singapore) trong `vercel.json` (`"regions": ["sin1"]`; gói Hobby được chọn một region). Thêm `loading.tsx` cho khu admin để bấm menu thấy phản hồi ngay. Không gộp thêm truy vấn: các truy vấn độc lập đã chạy song song. Đo lại `x-vercel-id` và thời gian trước/sau. **Kết quả**: bản preview chạy `sin1`, chuyển tab khoảng 300–600 ms (trước: gần 3 s trên production). Thời gian gửi mã đăng nhập (khoảng 3,9 s) chủ yếu là Supabase gửi email qua SMTP Resend, ngoài phạm vi |

## 10. Phạm vi so với spec

| User story | Đáp ứng bởi |
|---|---|
| US1 Đăng nhập | 4.1, 4.2 |
| US2 Mời, gán chức danh/chức vụ/nhiệm vụ | 3.1, 3.4, 4.2, trang `users/`, `titles/` |
| US3 Phân quyền | 3.2–3.4, 4.3 |
| US4 Nhật ký | 3.1 (`audit.log`), 3.3 (`audit.log_change`), trang `audit-log/` |
| US5 Admin song ngữ | 5, 6 |
| US6 Trang công khai song ngữ | 5, 6 |
| US7 Môi trường & deploy | 7, 8 |
