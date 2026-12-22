# Môi trường, deploy và vận hành

Tài liệu cho người triển khai và vận hành hệ thống. Cài đặt ở máy: [`README.md`](../../README.md).

## Mục lục

1. [Môi trường](#1-môi-trường)
2. [Biến môi trường và secret](#2-biến-môi-trường-và-secret)
3. [Quy trình deploy](#3-quy-trình-deploy)
4. [Script vận hành](#4-script-vận-hành)
5. [Cấu hình Supabase trên cloud](#5-cấu-hình-supabase-trên-cloud)
6. [Checklist kiểm tra đăng nhập](#6-checklist-kiểm-tra-đăng-nhập)

## 1. Môi trường

| Môi trường | Supabase                       | App                                                                         | Dữ liệu                 |
| ---------- | ------------------------------ | --------------------------------------------------------------------------- | ----------------------- |
| Local      | Supabase CLI trong Docker      | `pnpm dev`                                                                  | Giả (`fake-data/seed/`) |
| Staging    | project `ahrsviqufjcniwgrbfkh` | Nhánh `staging` (địa chỉ cố định cho tester) và bản preview Vercel của mỗi PR | Giả                     |
| Production | project `cbrhzhtxvhdnzryzwtcr` | Vercel production                                                           | Thật                    |

Tester làm việc trên **staging** ([`staging-testing.md`](staging-testing.md)). Không tạo dữ liệu thử trên production: dữ liệu quỹ không xóa được và mọi thay đổi đều được ghi nhật ký.

## 2. Biến môi trường và secret

| Biến                                                               | Ở đâu                                                                                                | Ghi chú                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `.env.local` (local, do `pnpm env:local` ghi); Vercel: Preview = staging, Production = production   | Khóa công khai, RLS vẫn áp dụng                                                                                                                                                                                                                                                                                                                                                                       |
| `SUPABASE_SECRET_KEY`                                              | `.env.local`; Vercel (đánh dấu Sensitive)                                                            | Chỉ dùng ở server. Không bao giờ đặt tên có tiền tố `NEXT_PUBLIC_`                                                                                                                                                                                                                                                                                                                                    |
| `NEXT_PUBLIC_SITE_URL`                                             | `.env.local`. **Không đặt trên Vercel**                                                              | Trên Vercel, địa chỉ lấy theo bản deploy (`src/lib/site-url.ts`)                                                                                                                                                                                                                                                                                                                                      |
| `ENABLE_EXPERIMENTAL_COREPACK=1`                                   | Vercel (Production và Preview)                                                                       | Để Vercel dùng pnpm theo `packageManager`                                                                                                                                                                                                                                                                                                                                                             |
| `RESEND_API_KEY`                                                   | Vercel (Sensitive). Không có ở local                                                                 | Khóa Resend chỉ có quyền gửi, cho form liên hệ. Thiếu trên Vercel thì form báo lỗi                                                                                                                                                                                                                                                                                                                    |
| `CONTACT_INBOX`, `CONTACT_FROM`, `CONTACT_RATE_SECRET`             | `.env.local` (do `pnpm env:local` ghi, địa chỉ giả); Vercel (Production và Preview, Sensitive)       | Hộp thư nhận liên hệ, địa chỉ gửi, chuỗi bí mật ngẫu nhiên cho bộ đếm chống spam (`openssl rand -hex 32`, mỗi môi trường một chuỗi). Chỉ ở server. Khi chưa có tên miền, Resend ở chế độ thử: `CONTACT_FROM` là `Vision English Church <onboarding@resend.dev>` và `CONTACT_INBOX` phải là email chủ tài khoản Resend. Có tên miền thì xác minh với Resend, đổi hai biến này rồi redeploy; không cần sửa code |
| `MAILPIT_URL`                                                      | `.env.local` (do `pnpm env:local` ghi). **Không đặt trên Vercel**                                    | Ở máy và CI, email liên hệ đi vào Mailpit                                                                                                                                                                                                                                                                                                                                                             |
| `SUPABASE_AUTH_EXTERNAL_GOOGLE_*`                                  | `supabase/.env`                                                                                      | Chỉ cho Supabase local                                                                                                                                                                                                                                                                                                                                                                                |
| `STAGING_DATABASE_URL`                                             | GitHub: Repository secret; `.env.staging.local`                                                      | Chuỗi kết nối database staging                                                                                                                                                                                                                                                                                                                                                                        |
| `PROD_DATABASE_URL`                                                | GitHub: environment `production` (chỉ nhánh `main`); `.env.production.local`                        | Chuỗi kết nối database production                                                                                                                                                                                                                                                                                                                                                                     |

- File `.env*` (trừ `.env.example`) bị git bỏ qua. Mẫu: [`.env.example`](../../.env.example), [`supabase/.env.example`](../../supabase/.env.example).
- Chuỗi kết nối lấy ở Supabase → Connect → Session pooler. Khi thay mật khẩu vào chỗ `[YOUR-PASSWORD]` thì **bỏ luôn cặp ngoặc vuông**.
- `.env.staging.local` và `.env.production.local` dùng cho các script ở [mục 4](#4-script-vận-hành); mỗi file gồm `SUPABASE_URL`, `SUPABASE_SECRET_KEY` và chuỗi kết nối database của môi trường đó.

## 3. Quy trình deploy

- `main` được bảo vệ: mọi thay đổi đi qua PR, và PR phải qua job CI **"Lint, test and build"** mới merge được (áp dụng cả admin, không force-push).
- Mỗi PR có một bản preview trên Vercel, nối với Supabase **staging**.
- Merge vào `main`:
    1. Vercel tự deploy bản production.
    2. Cùng lúc, workflow [`deploy.yml`](../../.github/workflows/deploy.yml) chạy `supabase db push` lên database production (chỉ migration, **không bao giờ chạy seed**), rồi kiểm tra production không có tài khoản `@vision-fake.test`.
    3. Workflow [`staging.yml`](../../.github/workflows/staging.yml) đưa migration lên database staging, rồi chuyển nhánh `staging` tới bản mới; Vercel deploy staging từ đó ([`staging-testing.md`](staging-testing.md)).
- Vì hai việc trên chạy song song, **mỗi migration phải chạy được với cả code cũ lẫn code mới**: thêm cột hoặc bảng trước, đổi code, rồi mới xóa cái cũ ở một lần sau.

### Database production được mở rộng, không bị thay toàn bộ

Mỗi lần merge vào `main`, production chỉ **nhận thêm những thay đổi mới**, dữ liệu đang có được giữ nguyên:

- Thay đổi cấu trúc database nằm trong các file `supabase/migrations/<thời gian>_<tên>.sql`. Supabase ghi lại file nào **đã chạy** trên mỗi database (bảng `supabase_migrations.schema_migrations`). `supabase db push` chỉ chạy **các file mới** chưa có trong danh sách đó, theo thứ tự thời gian; file đã chạy không chạy lại.
- Migration viết theo kiểu **mở rộng**: `create table` (bảng mới), `alter table ... add column` (cột mới, để trống hoặc có giá trị mặc định cho các dòng cũ), thêm policy, quyền, hàm. Dữ liệu cũ không bị xóa hay ghi đè. Ví dụ bản 2.0.0: `people` thêm các cột chi tiết, có thêm bảng `person_milestones`, `plan_program_items`; tín hữu, tài chính, kế hoạch đã có vẫn còn nguyên.
- **Seed không bao giờ chạy trên production** (`db push` không chạy seed; seed chỉ dùng cho local, CI và khi đặt lại staging). Sau mỗi lần deploy, workflow kiểm tra production không có dữ liệu giả.
- Thay đổi có thể làm mất dữ liệu (xóa cột hoặc bảng, đổi kiểu dữ liệu, đổi tên) chỉ làm theo hai bước ở hai lần release: thêm cái mới và chuyển code sang dùng nó; lần sau mới xóa cái cũ, sau khi chắc không còn dữ liệu cần giữ. Đổi tên Plan thành Program (2026-12-22) vì vậy chỉ đổi chữ trên giao diện, không đổi tên bảng.
- **Không bao giờ** sửa cấu trúc trên Supabase dashboard, không chạy `db reset` hay sửa một migration đã lên production: muốn thay đổi thì viết **migration mới**.
- Dữ liệu (người, quỹ, giao dịch...) được thêm qua giao diện hoặc qua script như `pnpm import:members` ([nhap-danh-sach-tin-huu.md](nhap-danh-sach-tin-huu.md)), cũng chỉ thêm, không thay toàn bộ.

### Đưa migration lên staging bằng tay

`staging.yml` làm việc này sau mỗi lần merge. Khi cần làm bằng tay (giữ dữ liệu đang có):

```bash
set -a && . ./.env.staging.local && set +a
pnpm exec supabase db push --db-url "$STAGING_DATABASE_URL"
```

### Đặt lại staging

Thường dùng `pnpm staging:setup --testers <file> --reset` ([staging-testing.md](staging-testing.md)): đặt lại, tạo lại tài khoản System admin và tester trong một lệnh. Lệnh bằng tay:


`pnpm exec supabase db reset --remote="$STAGING_DATABASE_URL"` xóa sạch database staging rồi dựng lại từ migration kèm dữ liệu giả (dùng để dọn staging sau một đợt test). Sau đó tạo lại System admin ([mục 4](#4-script-vận-hành)) và chạy lại workflow **Deploy staging**.

> **Không bao giờ chạy các lệnh trên với chuỗi kết nối production.**

## 4. Script vận hành

### Tạo System admin đầu tiên

Một lần cho mỗi môi trường mới:

```bash
pnpm bootstrap:admin <email> "<Họ tên>" --position pastoral_team --locale vi --env-file .env.production.local
```

- Email chỉ nhập lúc chạy, không lưu ở đâu trong repo. Chức vụ bắt buộc chọn: `pastoral_team`, `deacon`, `leader` hoặc `staff`.
- Dùng ngoặc kép thẳng `"..."`, không dùng ngoặc cong `“...”`.
- Với project trên cloud, script in ra host đích và bắt gõ lại host đó để xác nhận.
- Người được tạo vào `<địa chỉ trang>/admin/login`, nhận mã 6 số qua email. Khi Resend còn ở chế độ thử (chưa có tên miền), email chỉ tới được hộp thư của chủ tài khoản Resend.

### Kiểm tra không có dữ liệu giả

```bash
pnpm check:no-fake-data --env-file .env.production.local
```

Đếm tài khoản `@vision-fake.test` và hồ sơ người giả (email giả hoặc id của `fake-data/seed`); chỉ in số lượng. Workflow deploy chạy kiểm tra này sau mỗi lần đưa migration lên production. Chạy với Supabase local hay staging thì luôn báo lỗi, vì ở đó có dữ liệu giả; như vậy là đúng.

## 5. Cấu hình Supabase trên cloud

`supabase/config.jsonc` chỉ áp dụng cho Supabase local. Với staging và production, cài tay trong dashboard:

| Mục                                 | Cài đặt                                                                                                                                                                                                                                         |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication → Sign In / Providers | Tắt **Allow new users to sign up**. Email: bật Confirm email, **tắt Secure email change** (đổi email chỉ cần mã gửi tới địa chỉ mới), **OTP length 6** (mặc định trên cloud là 8: trang đăng nhập chỉ nhận 6 số), **OTP expiry 600**             |
| Providers → Google                  | Bật, Client ID và secret từ Google Cloud. Google Cloud: thêm redirect URI `https://<project>.supabase.co/auth/v1/callback`                                                                                                                      |
| Authentication → SMTP               | Resend: host `smtp.resend.com`, port `465`, user `resend`, password là API key Resend                                                                                                                                                          |
| Authentication → Email Templates    | Dán tiêu đề và nội dung **Invite user**, **Magic Link** và **Change Email Address** từ [`supabase/templates/`](../../supabase/templates/); tiêu đề lấy trong `supabase/config.jsonc` (`auth.email.template`). Sửa file trong repo trước rồi dán lại |
| Authentication → URL Configuration  | Site URL là địa chỉ của môi trường (email mời dẫn tới `{Site URL}/admin/login`). Redirect URLs: production `<địa chỉ production>/**`; staging `https://vec-site-*-trieus-projects-e9bb4e96.vercel.app/**` (mọi bản preview)                     |

## 6. Checklist kiểm tra đăng nhập

Làm sau mỗi lần đổi cấu hình đăng nhập, và trước khi mời người dùng thật, trên một bản preview (staging) và trên production:

1. Đăng nhập bằng mã email: mã 6 số, email đúng ngôn ngữ, người gửi đúng.
2. Đường dẫn đăng nhập trong email mở được và vào thẳng admin.
3. Đăng nhập Google bằng email đã được mời: vào được, và là cùng tài khoản với khi đăng nhập bằng mã.
4. Đăng nhập Google bằng email chưa được mời: bị chặn, hiện thông báo chung.
5. Đăng xuất về trang đăng nhập.

Đăng nhập Google không có test tự động vì cần tài khoản Google thật.
