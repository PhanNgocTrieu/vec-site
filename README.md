# Vision English Church: trang web và hệ thống quản lý

Trang công khai song ngữ (tiếng Anh mặc định, tiếng Việt ở `/vi`) và khu quản lý nội bộ (`/admin`) cho Hội Thánh Vision English Church. Next.js (App Router), Supabase (Postgres, Auth), triển khai trên Vercel.

- Nội dung cần làm và các quyết định: [`specs/spec-structure.md`](specs/spec-structure.md).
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
| Staging | project `ahrsviqufjcniwgrbfkh` | Nhánh `staging` (địa chỉ cố định, cho tester) và bản preview Vercel của mỗi PR | Giả |
| Production | project `cbrhzhtxvhdnzryzwtcr` | Vercel production | Thật |

### Biến môi trường và secret

| Biến | Ở đâu | Ghi chú |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `.env.local` (local, do `pnpm env:local` ghi); Vercel: Preview = staging, Production = production | Khóa công khai, RLS vẫn áp dụng |
| `SUPABASE_SECRET_KEY` | `.env.local`; Vercel (đánh dấu Sensitive) | Chỉ dùng ở server. Không bao giờ đặt tên có tiền tố `NEXT_PUBLIC_` |
| `NEXT_PUBLIC_SITE_URL` | `.env.local`. **Không đặt trên Vercel** | Trên Vercel, địa chỉ lấy theo bản deploy (`src/lib/site-url.ts`) |
| `ENABLE_EXPERIMENTAL_COREPACK=1` | Vercel (Production và Preview) | Để Vercel dùng pnpm theo `packageManager` |
| `RESEND_API_KEY` | Vercel (Sensitive). Không có ở local | Khóa Resend chỉ có quyền gửi, cho form liên hệ. Thiếu trên Vercel thì form báo lỗi |
| `CONTACT_INBOX`, `CONTACT_FROM`, `CONTACT_RATE_SECRET` | `.env.local` (do `pnpm env:local` ghi, địa chỉ giả); Vercel (Production và Preview, Sensitive) | Hộp thư nhận liên hệ, địa chỉ gửi, chuỗi bí mật ngẫu nhiên cho bộ đếm chống spam (`openssl rand -hex 32`, mỗi môi trường một chuỗi). Chỉ ở server. Khi chưa có tên miền, Resend ở chế độ thử: `CONTACT_FROM` là `Vision English Church <onboarding@resend.dev>` và `CONTACT_INBOX` phải là email chủ tài khoản Resend. Có tên miền thì xác minh với Resend, đổi hai biến này rồi redeploy; không cần sửa code |
| `MAILPIT_URL` | `.env.local` (do `pnpm env:local` ghi). **Không đặt trên Vercel** | Ở máy và CI, email liên hệ đi vào Mailpit |
| `SUPABASE_AUTH_EXTERNAL_GOOGLE_*` | `supabase/.env` | Chỉ cho Supabase local |
| `STAGING_DATABASE_URL` | GitHub: Repository secret; `.env.staging.local` | Chuỗi kết nối database staging |
| `PROD_DATABASE_URL` | GitHub: environment `production` (chỉ nhánh `main`); `.env.production.local` | Chuỗi kết nối database production |

File `.env*` (trừ `.env.example`) bị git bỏ qua. Mẫu: [`.env.example`](.env.example), [`supabase/.env.example`](supabase/.env.example). Chuỗi kết nối lấy ở Supabase → Connect → Session pooler; khi thay mật khẩu vào chỗ `[YOUR-PASSWORD]` thì **bỏ luôn cặp ngoặc vuông**.

`.env.staging.local` và `.env.production.local` dùng cho các script ở mục 6, mỗi file gồm `SUPABASE_URL`, `SUPABASE_SECRET_KEY` và chuỗi kết nối database của môi trường đó.

## 5. Quy trình làm việc và deploy

- `main` được bảo vệ: mọi thay đổi đi qua PR, và PR phải qua job CI **"Lint, test and build"** mới merge được (áp dụng cả admin, không force-push).
- Mỗi PR có một bản preview trên Vercel, nối với Supabase **staging**.
- **Nhánh `staging`** là bản cho tester, địa chỉ cố định `https://vec-site-git-staging-trieus-projects-e9bb4e96.vercel.app`, nối với Supabase staging, **tự cập nhật sau mỗi lần merge vào `main`**. Không ai sửa code trực tiếp trên `staging`. Xem [mục 5.1](#51-đưa-bản-mới-lên-staging-cho-tester).
- Merge vào `main`:
  1. Vercel tự deploy bản production.
  2. Cùng lúc, workflow [`deploy.yml`](.github/workflows/deploy.yml) chạy `supabase db push` lên database production (chỉ migration, **không bao giờ chạy seed**), rồi kiểm tra production không có tài khoản `@vision-fake.test`.
  3. Workflow [`staging.yml`](.github/workflows/staging.yml) đưa migration lên database staging, rồi chuyển nhánh `staging` tới bản mới; Vercel deploy staging từ đó.
- Vì hai việc trên chạy song song, **mỗi migration phải chạy được với cả code cũ lẫn code mới**: thêm cột hoặc bảng trước, đổi code, rồi mới xóa cái cũ ở một lần sau.
- Migration lên staging do `staging.yml` làm sau mỗi lần merge. Khi cần làm bằng tay (giữ dữ liệu đang có):
  ```bash
  set -a && . ./.env.staging.local && set +a
  pnpm exec supabase db push --db-url "$STAGING_DATABASE_URL"
  ```
  `supabase db reset --db-url ...` thì xóa sạch staging rồi dựng lại kèm dữ liệu giả. **Không bao giờ chạy hai lệnh này với chuỗi kết nối production.**

### 5.1. Đưa bản mới lên staging cho tester

Tự động: mỗi lần merge vào `main`, workflow [`staging.yml`](.github/workflows/staging.yml):

1. chạy `supabase db push` lên database staging (chỉ migration; dữ liệu tester đã tạo vẫn còn);
2. đặt nhánh `staging` bằng `main` cộng một commit trống "chore: deploy main (…) to staging", vì Vercel không deploy lại một commit đã deploy cho production;
3. Vercel deploy nhánh `staging` sau vài phút, cùng địa chỉ cũ.

Chạy lại bằng tay (ví dụ sau khi đặt lại staging): GitHub → Actions → **Deploy staging** → **Run workflow** trên `main`. Muốn biết staging đã có bản mới chưa: xem lần chạy mới nhất của workflow này, rồi trạng thái Vercel của commit trên nhánh `staging`.

Quyền vào và đăng nhập:

- Bản preview chỉ người đăng nhập Vercel của dự án mở được. Để tester mở mà không cần tài khoản Vercel: Vercel → project **vec-site** → **Deployments** → bản mới nhất của nhánh `staging` → **Share**, rồi gửi link đó.
- Tài khoản: System admin thêm email của tester ở Settings → Người dùng trên staging. Các tài khoản `@vision-fake.test` không đăng nhập được trên staging (không có hộp thư nhận mã).
- Khi Resend còn ở chế độ thử (chưa có tên miền), email chỉ tới được chủ tài khoản Resend: tester đăng nhập bằng **Google** với đúng email đã được thêm.

## 6. Script vận hành

**Tạo System admin đầu tiên** (một lần cho mỗi môi trường mới):

```bash
pnpm bootstrap:admin <email> "<Họ tên>" --position pastoral_team --locale vi --env-file .env.production.local
```

- Email chỉ nhập lúc chạy, không lưu ở đâu trong repo. Chức vụ bắt buộc chọn: `pastoral_team`, `deacon`, `leader` hoặc `staff`.
- Dùng ngoặc kép thẳng `"..."`, không dùng ngoặc cong `“...”`.
- Với project trên cloud, script in ra host đích và bắt gõ lại host đó để xác nhận.
- Người được tạo vào `<địa chỉ trang>/admin/login`, nhận mã 6 số qua email. Khi Resend còn ở chế độ thử nghiệm (chưa có tên miền), email chỉ tới được hộp thư của chủ tài khoản Resend.

**Kiểm tra không có dữ liệu giả**: `pnpm check:no-fake-data --env-file .env.production.local`. Đếm tài khoản `@vision-fake.test` và hồ sơ người giả (email giả hoặc id của `fake-data/seed`); workflow deploy chạy cùng kiểm tra này sau mỗi lần đưa migration lên production. Chỉ in số lượng. Chạy với Supabase local hay staging thì luôn báo lỗi, vì ở đó có dữ liệu giả; như vậy là đúng.

## 7. Cấu hình Supabase trên cloud

`supabase/config.jsonc` chỉ áp dụng cho Supabase local. Với staging và production, cài tay trong dashboard:

| Mục | Cài đặt |
|---|---|
| Authentication → Sign In / Providers | Tắt **Allow new users to sign up**. Email: bật Confirm email, **tắt Secure email change** (đổi email chỉ cần mã gửi tới địa chỉ mới), **OTP length 6** (mặc định trên cloud là 8: trang đăng nhập chỉ nhận 6 số), **OTP expiry 600** |
| Providers → Google | Bật, Client ID và secret từ Google Cloud. Google Cloud: thêm redirect URI `https://<project>.supabase.co/auth/v1/callback` |
| Authentication → SMTP | Resend: host `smtp.resend.com`, port `465`, user `resend`, password là API key Resend |
| Authentication → Email Templates | Dán tiêu đề và nội dung **Invite user**, **Magic Link** và **Change Email Address** từ [`supabase/templates/`](supabase/templates/); tiêu đề lấy trong `supabase/config.jsonc` (`auth.email.template`). Sửa file trong repo trước rồi dán lại |
| Authentication → URL Configuration | Site URL là địa chỉ của môi trường (email mời dẫn tới `{Site URL}/admin/login`). Redirect URLs: production `<địa chỉ production>/**`; staging `https://vec-site-*-trieus-projects-e9bb4e96.vercel.app/**` (mọi bản preview) |

## 8. Checklist kiểm tra tay

Làm sau mỗi lần đổi cấu hình đăng nhập, và trước khi mời người dùng thật, trên một bản preview (staging) và trên production:

1. Đăng nhập bằng mã email: mã 6 số, email đúng ngôn ngữ, người gửi đúng.
2. Đường dẫn đăng nhập trong email mở được và vào thẳng admin.
3. Đăng nhập Google bằng email đã được mời: vào được, và là cùng tài khoản với khi đăng nhập bằng mã.
4. Đăng nhập Google bằng email chưa được mời: bị chặn, hiện thông báo chung.
5. Đăng xuất về trang đăng nhập.

Đăng nhập Google không có test tự động vì cần tài khoản Google thật.

## 8b. Khu quản trị

Nội dung cần làm: `specs/spec-structure.md`. Menu có 6 phần, mỗi phần thu gọn được (bấm tên phần), phần của trang đang mở tự mở; trên máy tính có nút ẩn menu ở đầu thanh trên. Phần không có mục nào với người đang đăng nhập thì ẩn.

- **Dashboard** (`/admin`).
- **Management**: Tín hữu (`/admin/people`), Tổng quan tài chính, Sổ quỹ, Báo cáo tài chính, Cài đặt tài chính, Ban ngành (`/admin/departments`), Sự kiện (`/admin/events`), Nhóm nhỏ (`/admin/cell-groups`).
- **Operation** (chưa có trang): Post, Ministries, Resources, Calendar.
- **Invoice**: Đề nghị chi (`/admin/invoices`).
- **Settings** (chỉ Quản trị hệ thống): Người dùng (`/admin/users`).

Tên người dùng trên thanh trên dẫn tới Thông tin cá nhân (`/admin/account`): ai có tài khoản gắn hồ sơ cũng tự sửa được thông tin cơ bản của mình.

| Việc | Ai |
|---|---|
| Xem tín hữu, nhóm, sự kiện, tài chính; gửi đề nghị chi | Mọi người dùng trang quản trị |
| Thêm, sửa hồ sơ tín hữu; quản lý ban ngành, nhóm nhỏ (kể cả giờ nhóm) và thành viên; quản lý sự kiện | Head Unit, Core Team Leader, Core Team, Quản trị hệ thống |
| Ghi sổ, cài đặt quỹ, duyệt và chi đề nghị | Head Unit, Core Team Leader, Core Team, Quản trị hệ thống (hướng dẫn: [docs/finance/huong-dan-thu-quy.md](docs/finance/huong-dan-thu-quy.md)) |
| Mời, sửa quyền, xóa người dùng (người bị xóa không đăng nhập được nữa; muốn vào lại thì mời lại); gắn tài khoản với hồ sơ | Quản trị hệ thống |

Không bao giờ xóa dữ liệu tài chính: hủy kèm lý do, hoặc ngưng dùng. Một người tham gia bao nhiêu ban ngành, nhóm nhỏ cũng được.

**Trang sự kiện công khai**: `/events` và `/vi/events`, mỗi sự kiện ở `/events/<địa-chỉ>` (không có đăng ký tham dự). Trang là trang tĩnh: lưu sự kiện trong admin thì trang cập nhật ngay; sự kiện đã qua tự rời danh sách trong vòng một giờ. Bước build đọc sự kiện từ Supabase, nên Supabase phải chạy khi build.

## 9. Sửa nội dung trang công khai

Nội dung trang công khai nằm trong repo và được sửa **qua PR** (cho đến khi có màn hình quản lý nội dung ở `003-cms`). Có hai loại:

| Loại | Ở đâu | Ví dụ |
|---|---|---|
| Chữ, theo ngôn ngữ | [`messages/en.json`](messages/en.json) và [`messages/vi.json`](messages/vi.json), mỗi trang một nhóm (`Home`, `About`, `Visit`, `Give`, `Contact`, `Privacy`) | Câu chuyện, niềm tin, phần "Lần đầu đến", tên buổi nhóm, tên và mô tả quỹ |
| Thông tin có cấu trúc, viết một lần | [`src/content/church.ts`](src/content/church.ts), [`src/content/giving.ts`](src/content/giving.ts) | Giờ nhóm, địa chỉ, email, điện thoại, mạng xã hội, tài khoản dâng hiến |

Chỉ ghi thông tin thật, công khai. Repo công khai: mọi thứ commit vào sẽ còn mãi trong lịch sử git.

### Sửa trên GitHub, không cần cài gì

Cần một tài khoản GitHub có quyền ghi trên repo (người quản trị repo mời vào: Settings → Collaborators).

1. Mở file trên GitHub, bấm biểu tượng bút chì (Edit).
2. Sửa, rồi bấm **Commit changes…** → chọn **Create a new branch** → **Propose changes** → **Create pull request**.
3. Chờ CI "Lint, test and build" xanh. CI đỏ thì mở chi tiết: lỗi thường nói rõ dòng nào sai (thiếu bản dịch, giờ sai định dạng...).
4. Xem bản preview (link trong PR, chỉ người có quyền Vercel của dự án mở được), rồi người có quyền merge PR. Sau khi merge, production tự cập nhật sau vài phút.

### Đổi hoặc thêm một giờ nhóm

Trong `src/content/church.ts`, mục `serviceTimes`:

```ts
{
    id: "sunday-service",     // chữ thường, không dấu, nối bằng gạch ngang; không đổi id đang dùng
    weekday: 0,               // 0 = Chủ nhật, 1 = Thứ hai ... 6 = Thứ bảy
    time: "15:00",            // giờ Việt Nam, dạng 24 giờ HH:mm
    endTime: "17:00",         // không bắt buộc; phải sau time
    language: "bilingual",    // "en", "vi" hoặc "bilingual"
},
```

- Đổi giờ: chỉ sửa `time`, `endTime`, `weekday` hoặc `language`.
- Thêm buổi mới: thêm một khối như trên với `id` mới, **và** thêm tên buổi đó vào cả hai file messages, nhóm `Visit.services`, ví dụ `"friday-prayer": "Friday Prayer"` trong `en.json` và `"friday-prayer": "Cầu nguyện tối thứ Sáu"` trong `vi.json`. Thiếu tên ở một ngôn ngữ thì `pnpm check:i18n` báo lỗi.
- Giờ nhóm tự hiện ở trang chủ, trang Giờ nhóm, footer và dữ liệu cho Google.

### Thêm một quỹ dâng hiến

1. Trong `src/content/giving.ts`, thêm vào danh sách `funds` (hoặc bỏ dấu `//` ở mẫu có sẵn rồi điền):

   ```ts
   {
       id: "missions",                // trùng với tên trong messages (bước 2)
       bankBin: "970422",             // mã BIN NAPAS 6 số của ngân hàng (ví dụ 970422 là MB)
       bankName: "MB Bank",
       accountNumber: "0123456789",   // chỉ số, hoặc chữ in hoa và số với tài khoản số đẹp
       accountHolder: "HOI THANH ...",// đúng như ngân hàng hiện: in hoa, không dấu
       transferNote: "TRUYEN GIAO",   // nội dung chuyển khoản điền sẵn: in hoa, không dấu, tối đa 25 ký tự
   },
   ```

2. Tên và mô tả của quỹ ở nhóm `Give.funds.<id>` trong cả `en.json` và `vi.json`. Ba quỹ tự trị (`self-support`), truyền giáo (`missions`), nhân sự (`staff`) đã có sẵn.
3. Trước khi merge, **kiểm tra mã QR bằng app ngân hàng thật**: mở trang Dâng hiến trên bản preview, quét mã (và thử lưu ảnh QR rồi quét từ ảnh) trên một iPhone và một Android. App phải điền đúng ngân hàng, số tài khoản, tên chủ tài khoản và nội dung chuyển khoản. Chỉ app ngân hàng xác nhận được tài khoản là thật.
4. Mã QR được tạo lúc build, không cần tạo hay tải ảnh lên.

Một tài khoản dùng cho nhiều quỹ thì mỗi quỹ phải có `transferNote` khác nhau (test chặn nếu trùng).

### Xem còn thiếu gì

`pnpm check:launch` liệt kê những chỗ còn chữ giữ chỗ `[Content needed]`/`[Cần nội dung]`, địa chỉ chưa đầy đủ (`addressComplete: false`) hay chưa có quỹ. CI chạy lệnh này ở dạng chỉ cảnh báo; danh sách cũng nằm trong log CI của mỗi PR.

## 10. Checklist ra mắt trang công khai

Trang đang chạy ở `https://vec-site.vercel.app` nhưng **chặn Google** (`robots.txt`) cho tới khi nội dung đủ. Việc mở chặn là tự động: một bản production mà `pnpm check:launch` qua thì `robots.txt` cho phép lập chỉ mục (khu `/admin` vẫn luôn bị chặn).

1. `pnpm check:launch` báo "Ready to launch": đủ nội dung hai ngôn ngữ (niềm tin cơ bản...), địa chỉ đầy đủ và `addressComplete: true`, có ít nhất một quỹ thật. Bản tiếng Anh đã có người duyệt.
2. Mỗi quỹ đã quét thử bằng app ngân hàng trên iPhone và Android (mục 9).
3. Form liên hệ gửi tới hộp thư chung của Hội Thánh: khi có tên miền, xác minh tên miền với Resend, đổi `CONTACT_FROM` và `CONTACT_INBOX` trên Vercel, redeploy, gửi thử một tin trên production.
4. Sau khi deploy: `https://<địa chỉ>/robots.txt` có `Allow: /`; `sitemap.xml` liệt kê đủ trang.
5. Lighthouse chế độ điện thoại trên production: Accessibility ≥ 95, SEO ≥ 95, Performance ≥ 90.
6. Chia sẻ link trang chủ (cả `/vi`) lên Facebook và Zalo: đúng ảnh và tiêu đề. Facebook còn hiện bản cũ thì dùng [Sharing Debugger](https://developers.facebook.com/tools/debug/) → Scrape Again.
7. Đăng ký trang với Google Search Console và gửi `sitemap.xml`.
8. Khi có tên miền riêng: gắn tên miền trên Vercel (địa chỉ trang tự theo, xem `src/lib/site-url.ts`), cập nhật Site URL và Redirect URLs của Supabase production (mục 7), rồi làm lại bước 4–7.

