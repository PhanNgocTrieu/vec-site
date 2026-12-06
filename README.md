# Vision English Church: trang web và hệ thống quản lý

Trang công khai song ngữ (tiếng Anh mặc định, tiếng Việt ở `/vi`) và khu quản lý nội bộ (`/admin`) cho Hội Thánh Vision English Church. Next.js (App Router), Supabase (Postgres, Auth), triển khai trên Vercel.

- Lộ trình và các quyết định: [`specs/000-roadmap.md`](specs/000-roadmap.md).
- Mỗi feature có `spec.md`, `plan.md`, `tasks.md` trong `specs/NNN-tên/`. Quy trình: [`spec-drv-dev/`](spec-drv-dev/).
- Quy tắc cho người và AI agent làm việc trong repo: [`CLAUDE.md`](CLAUDE.md).
- Báo cáo công việc hằng ngày: [`reports/`](reports/).

> Repo này **công khai**. Không bao giờ commit secret, dữ liệu thật hay email thật. Dữ liệu giả chỉ nằm trong [`fake-data/`](fake-data/).

## 1. Cần cài

- **Node.js 26** và **pnpm 12** (phiên bản ghi ở trường `packageManager` trong `package.json`). Node 26 không còn kèm `corepack`, nên cài pnpm bằng `npm install -g pnpm@12`. Hoặc cài corepack (`npm install -g corepack`) rồi `corepack enable` để dùng đúng phiên bản trong `packageManager`.
- **Docker** (Docker Desktop trên macOS), đang chạy: Supabase local chạy trong Docker.
- Git. `gh` (GitHub CLI) nếu muốn mở PR từ terminal.

Supabase CLI đã có sẵn trong dependency của dự án (`pnpm exec supabase ...`), không cần cài riêng.

## 2. Chạy ở máy

```bash
git clone https://github.com/PhanNgocTrieu/vec-site.git
cd vec-site
pnpm --version                           # phải là 12.x (xem mục 1)
pnpm install

cp supabase/.env.example supabase/.env   # xem ghi chú Google bên dưới
pnpm db:start                            # Supabase local: migration và dữ liệu giả
pnpm env:local                           # ghi .env.local từ Supabase local
pnpm dev                                 # http://localhost:3000
```

- `pnpm db:start` lần đầu tải image Docker, mất vài phút. Khi chạy, có Supabase Studio ở http://127.0.0.1:54323 và Mailpit (hộp thư giả) ở http://127.0.0.1:54324.
- **Đăng nhập admin ở máy**: mở http://localhost:3000/admin/login, nhập một email thử, ví dụ `sysadmin@vision-fake.test` (danh sách và quyền của từng tài khoản: [`fake-data/README.md`](fake-data/README.md)), rồi lấy mã 6 số trong Mailpit.
- **Google ở máy** (không bắt buộc): `supabase/.env` cần Client ID và secret của một OAuth client trên Google Cloud. Không thử Google thì điền tạm một chuỗi bất kỳ cho hai biến đó để Supabase local khởi động được; nút Google khi đó sẽ không dùng được.
- Đổi migration hoặc seed: `pnpm db:reset` (xóa và dựng lại database local), rồi `pnpm db:types`.
- Database local chỉ nên có dữ liệu giả. Tạo thêm tài khoản thật ở local (ví dụ chạy `bootstrap:admin` với email thật) sẽ làm hỏng vài test vốn đếm đúng số tài khoản giả; `pnpm db:reset` đưa local về trạng thái sạch.
- Next 16 chỉ cho chạy một `pnpm dev` trong cùng một thư mục.

## 3. Kiểm tra trước khi mở PR

```bash
pnpm format:check && pnpm lint && pnpm typecheck && pnpm check:i18n
pnpm test        # Vitest (tests/unit)
pnpm db:test     # pgTAP: quyền và RLS (supabase/tests), cần Supabase local
pnpm test:e2e    # Playwright (tests/e2e), tự chạy pnpm dev; cần Supabase local
```

CI chạy e2e trên **bản build**, khác chế độ dev ở vài chỗ. Chạy giống CI ở máy:

```bash
pnpm build && CI=1 E2E_PORT=3100 pnpm test:e2e
```

Danh sách đầy đủ các lệnh: mục "Commands" trong [`CLAUDE.md`](CLAUDE.md).

## 4. Môi trường

| Môi trường | Supabase | App | Dữ liệu |
|---|---|---|---|
| Local | Supabase CLI trong Docker | `pnpm dev` | Giả (`fake-data/seed/`) |
| Staging | project `ahrsviqufjcniwgrbfkh` | Bản preview Vercel của mỗi PR (chỉ người đăng nhập Vercel của dự án mở được) | Giả |
| Production | project `cbrhzhtxvhdnzryzwtcr` | Vercel production | Thật |

### Biến môi trường và secret

| Biến | Ở đâu | Ghi chú |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `.env.local` (local, do `pnpm env:local` ghi); Vercel: Preview = staging, Production = production | Khóa công khai, RLS vẫn áp dụng |
| `SUPABASE_SECRET_KEY` | `.env.local`; Vercel (đánh dấu Sensitive) | Chỉ dùng ở server. Không bao giờ đặt tên có tiền tố `NEXT_PUBLIC_` |
| `NEXT_PUBLIC_SITE_URL` | `.env.local`. **Không đặt trên Vercel** | Trên Vercel, địa chỉ lấy theo bản deploy (`src/lib/site-url.ts`) |
| `ENABLE_EXPERIMENTAL_COREPACK=1` | Vercel (Production và Preview) | Để Vercel dùng pnpm theo `packageManager` |
| `RESEND_API_KEY` | Vercel (Sensitive). Không có ở local | Khóa Resend chỉ có quyền gửi, cho form liên hệ. Thiếu trên Vercel thì form báo lỗi |
| `CONTACT_INBOX`, `CONTACT_FROM`, `CONTACT_RATE_SECRET` | `.env.local` (do `pnpm env:local` ghi, địa chỉ giả); Vercel | Hộp thư nhận liên hệ, địa chỉ gửi, chuỗi bí mật ngẫu nhiên cho bộ đếm chống spam. Chỉ ở server |
| `MAILPIT_URL` | `.env.local` (do `pnpm env:local` ghi). **Không đặt trên Vercel** | Ở máy và CI, email liên hệ đi vào Mailpit |
| `SUPABASE_AUTH_EXTERNAL_GOOGLE_*` | `supabase/.env` | Chỉ cho Supabase local |
| `STAGING_DATABASE_URL` | GitHub: Repository secret; `.env.staging.local` | Chuỗi kết nối database staging |
| `PROD_DATABASE_URL` | GitHub: environment `production` (chỉ nhánh `main`); `.env.production.local` | Chuỗi kết nối database production |

File `.env*` (trừ `.env.example`) bị git bỏ qua. Mẫu: [`.env.example`](.env.example), [`supabase/.env.example`](supabase/.env.example). Chuỗi kết nối lấy ở Supabase → Connect → Session pooler; khi thay mật khẩu vào chỗ `[YOUR-PASSWORD]` thì **bỏ luôn cặp ngoặc vuông**.

`.env.staging.local` và `.env.production.local` dùng cho các script ở mục 6, mỗi file gồm `SUPABASE_URL`, `SUPABASE_SECRET_KEY` và chuỗi kết nối database của môi trường đó.

## 5. Quy trình làm việc và deploy

- `main` được bảo vệ: mọi thay đổi đi qua PR, và PR phải qua job CI **"Lint, test and build"** mới merge được (áp dụng cả admin, không force-push).
- Mỗi PR có một bản preview trên Vercel, nối với Supabase **staging**.
- Merge vào `main`:
  1. Vercel tự deploy bản production.
  2. Cùng lúc, workflow [`deploy.yml`](.github/workflows/deploy.yml) chạy `supabase db push` lên database production (chỉ migration, **không bao giờ chạy seed**), rồi kiểm tra production không có tài khoản `@vision-fake.test`.
- Vì hai việc trên chạy song song, **mỗi migration phải chạy được với cả code cũ lẫn code mới**: thêm cột hoặc bảng trước, đổi code, rồi mới xóa cái cũ ở một lần sau.
- **Staging không tự cập nhật migration.** Khi có migration mới, đưa lên staging bằng tay (giữ dữ liệu đang có):
  ```bash
  set -a && . ./.env.staging.local && set +a
  pnpm exec supabase db push --db-url "$STAGING_DATABASE_URL"
  ```
  `supabase db reset --db-url ...` thì xóa sạch staging rồi dựng lại kèm dữ liệu giả. **Không bao giờ chạy hai lệnh này với chuỗi kết nối production.**

## 6. Script vận hành

**Tạo System admin đầu tiên** (một lần cho mỗi môi trường mới):

```bash
pnpm bootstrap:admin <email> "<Họ tên>" --position pastoral_team --locale vi --env-file .env.production.local
```

- Email chỉ nhập lúc chạy, không lưu ở đâu trong repo. Chức vụ bắt buộc chọn: `pastoral_team`, `deacon`, `leader` hoặc `staff`.
- Dùng ngoặc kép thẳng `"..."`, không dùng ngoặc cong `“...”`.
- Với project trên cloud, script in ra host đích và bắt gõ lại host đó để xác nhận.
- Người được tạo vào `<địa chỉ trang>/admin/login`, nhận mã 6 số qua email. Khi Resend còn ở chế độ thử nghiệm (chưa có tên miền), email chỉ tới được hộp thư của chủ tài khoản Resend.

**Kiểm tra không có dữ liệu giả**: `pnpm check:no-fake-data --env-file .env.production.local`. Chỉ in số lượng. Chạy với Supabase local hay staging thì luôn báo lỗi, vì ở đó có dữ liệu giả; như vậy là đúng.

## 7. Cấu hình Supabase trên cloud

`supabase/config.jsonc` chỉ áp dụng cho Supabase local. Với staging và production, cài tay trong dashboard:

| Mục | Cài đặt |
|---|---|
| Authentication → Sign In / Providers | Tắt **Allow new users to sign up**. Email: bật Confirm email, **OTP length 6** (mặc định trên cloud là 8: trang đăng nhập chỉ nhận 6 số), **OTP expiry 600** |
| Providers → Google | Bật, Client ID và secret từ Google Cloud. Google Cloud: thêm redirect URI `https://<project>.supabase.co/auth/v1/callback` |
| Authentication → SMTP | Resend: host `smtp.resend.com`, port `465`, user `resend`, password là API key Resend |
| Authentication → Email Templates | Dán tiêu đề và nội dung **Invite user** và **Magic Link** từ [`supabase/templates/`](supabase/templates/); tiêu đề lấy trong `supabase/config.jsonc` (`auth.email.template`). Sửa file trong repo trước rồi dán lại |
| Authentication → URL Configuration | Site URL là địa chỉ của môi trường (email mời dẫn tới `{Site URL}/admin/login`). Redirect URLs: production `<địa chỉ production>/**`; staging `https://vec-site-*-trieus-projects-e9bb4e96.vercel.app/**` (mọi bản preview) |

## 8. Checklist kiểm tra tay

Làm sau mỗi lần đổi cấu hình đăng nhập, và trước khi mời người dùng thật, trên một bản preview (staging) và trên production:

1. Đăng nhập bằng mã email: mã 6 số, email đúng ngôn ngữ, người gửi đúng.
2. Đường dẫn đăng nhập trong email mở được và vào thẳng admin.
3. Đăng nhập Google bằng email đã được mời: vào được, và là cùng tài khoản với khi đăng nhập bằng mã.
4. Đăng nhập Google bằng email chưa được mời: bị chặn, hiện thông báo chung.
5. Đăng xuất về trang đăng nhập.

Đăng nhập Google không có test tự động vì cần tài khoản Google thật.
