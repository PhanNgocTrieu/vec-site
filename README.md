# Vision English Church: trang web và hệ thống quản lý

Trang công khai song ngữ (tiếng Anh mặc định, tiếng Việt ở `/vi`) và khu quản lý nội bộ (`/admin`) cho Hội Thánh Vision English Church. Next.js (App Router), Supabase (Postgres, Auth), triển khai trên Vercel.

- Lộ trình và các quyết định: [`specs/000-roadmap.md`](specs/000-roadmap.md).
- Mỗi feature có `spec.md`, `plan.md`, `tasks.md` trong `specs/NNN-tên/`. Quy trình: skill [`sdd`](.claude/skills/sdd/process.md).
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

**Kiểm tra không có dữ liệu giả**: `pnpm check:no-fake-data --env-file .env.production.local`. Đếm tài khoản `@vision-fake.test` và hồ sơ người giả (email giả hoặc id của `fake-data/seed`); workflow deploy chạy cùng kiểm tra này sau mỗi lần đưa migration lên production. Chỉ in số lượng. Chạy với Supabase local hay staging thì luôn báo lỗi, vì ở đó có dữ liệu giả; như vậy là đúng.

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

## 8b. Quản lý tín hữu (feature 004)

Các trang trong khu quản trị, theo phần của menu. Mỗi phần thu gọn được (bấm tên phần), phần của trang đang mở tự mở; trên máy tính có nút ẩn menu ở đầu thanh trên để trang rộng hơn.

- **Hội Thánh**: Tín hữu (`/admin/people`), Gia đình, Nhóm nhỏ, Ban ngành, Yêu cầu sửa hồ sơ (`/admin/member-changes`); Sơ đồ tổ chức ở đầu menu. Phần này cũng chứa nhóm **Điểm danh và sự kiện** (mục 8d).
- **Cá nhân**: Thông tin cá nhân (`/admin/account`), Cột mốc của tôi, Nhóm nhỏ của tôi, Ban ngành của tôi.
- **Hệ thống**: Người dùng, Chức danh, Loại cột mốc, Nhật ký.

Ai làm được gì (chi tiết: `specs/004-members/spec.md`, `specs/001-foundation/spec.md`):

| Việc | Ai |
|---|---|
| Thêm người mới (sau này: import Excel) | Thư ký, Quản trị hệ thống |
| Sửa hồ sơ, gia đình của **người khác** | Không ai sửa thẳng. Người phụ trách bấm **Đề nghị sửa**: Trưởng và Phó nhóm (thành viên nhóm mình), Core Team (các nhóm báo cáo cho mình), Core Team Leader và Head Unit (mọi người) |
| Duyệt yêu cầu sửa | Core Team giám sát nhóm của người đó, Core Team Leader, Head Unit; không ai duyệt yêu cầu của chính mình |
| Sửa thông tin cơ bản của **chính mình** (họ tên, tên khác, giới tính, ngày sinh, điện thoại, email, địa chỉ) | Mọi người dùng có tài khoản gắn hồ sơ, ở trang Thông tin cá nhân; lưu ngay, có nhật ký |
| Đánh dấu cột mốc | Head Unit, Core Team Leader, Core Team |
| Gắn, gỡ tài khoản admin với hồ sơ | Quản trị hệ thống, ở phần **Tài khoản admin** trên trang hồ sơ. Phạm vi của Trưởng/Phó nhóm và Core Team đi theo liên kết này |
| Xuất và xóa hồ sơ theo yêu cầu | Quản trị hệ thống |

**Khi một người yêu cầu xem hoặc xóa dữ liệu của mình:**

1. Quản trị hệ thống mở hồ sơ, phần **Yêu cầu về dữ liệu**, bấm **Tải hồ sơ**: một file JSON gồm thông tin, gia đình, nhóm, cột mốc, nhiệm kỳ (không có ghi chú thăm viếng). Gửi file cho người đó qua kênh riêng.
2. Nếu người đó gắn với một tài khoản admin: gỡ tài khoản trước (phần Tài khoản admin), và vô hiệu hóa tài khoản ở trang Người dùng nếu cần.
3. Bấm **Xóa theo yêu cầu**, gõ lại đúng họ tên, bấm **Xóa hẳn**. Hồ sơ, nhóm, cột mốc, nhiệm kỳ, ghi chú thăm viếng và lịch sử của chúng bị xóa; nhật ký chỉ giữ một dòng "Xóa theo yêu cầu", không có thông tin của người đó. Không hoàn tác được.

**Import danh sách thật** (T017, chưa làm: chờ định dạng file Excel): trang `/admin/people/import` sẽ đọc file ngay trong trình duyệt, xem trước, báo lỗi từng dòng và người trùng trước khi ghi. File Excel thật chỉ để ở máy, không bao giờ đưa vào repo.

## 8c. Tài chính (feature 006)

Phần **Tài chính** của menu: Tổng quan tài chính, Kiểm đếm, Sổ quỹ, Đề nghị chi, Báo cáo, Kỳ kế toán, Cài đặt tài chính. Hướng dẫn từng bước cho Thủ quỹ, Người kiểm đếm và Core Team (cài đặt lần đầu, kiểm đếm, ghi sổ, đề nghị chi, khóa sổ, báo cáo, xuất Excel và PDF): [docs/finance/huong-dan-thu-quy.md](docs/finance/huong-dan-thu-quy.md).

Trước khi dùng thật trên production: Quản trị hệ thống gắn nhiệm vụ Thủ quỹ và Người kiểm đếm (ít nhất hai người); Thủ quỹ nhập quỹ, tài khoản tiền, loại thu chi, số dư đầu kỳ và chọn Ban Thủ Quỹ (mục 2 của hướng dẫn). Không bao giờ xóa dữ liệu tài chính: hủy kèm lý do, hoặc lưu trữ.

## 8d. Điểm danh và sự kiện (feature 005)

Nhóm **Điểm danh và sự kiện** trong phần **Hội Thánh** của menu: Điểm danh (`/admin/attendance`), Buổi Chúa Nhật, Tổng kết năm, Người mới, Sự kiện; ngày bắt đầu điểm danh ở **Hệ thống → Cài đặt điểm danh**. Hướng dẫn từng bước cho Trưởng/Phó nhóm và Thư ký: [docs/attendance/huong-dan-diem-danh.md](docs/attendance/huong-dan-diem-danh.md).

| Việc | Ai |
|---|---|
| Điểm danh một nhóm (trong 7 ngày) | Trưởng và Phó của nhóm đó; Thư ký cho bảng Chúa Nhật của mọi nhóm nhỏ |
| Ghi tổng số Chúa Nhật, người mới | Thư ký |
| Xem người mới | Mọi chức vụ admin (Head Unit, Core Team Leader, Core Team, Trưởng/Phó nhóm, Nhân sự) |
| Tổng kết năm, xuất Excel | Head Unit, Core Team Leader, Thư ký (mọi nhóm); Core Team (nhóm báo cáo cho mình); Trưởng/Phó (nhóm mình) |
| Sự kiện | Thư ký (mọi sự kiện), Media (sự kiện công khai), Trưởng/Phó (sự kiện nội bộ của nhóm mình) |
| Ngày bắt đầu điểm danh | Quản trị hệ thống |

**Trang sự kiện công khai**: `/events` và `/vi/events`, mỗi sự kiện ở `/events/<địa-chỉ>`, có form đăng ký (chống spam như form liên hệ, dùng chung `CONTACT_RATE_SECRET`). Trang là trang tĩnh: lưu sự kiện trong admin thì trang cập nhật ngay; sự kiện đã qua tự rời danh sách trong vòng một giờ. Bước build đọc sự kiện từ Supabase, nên Supabase phải chạy khi build.

**Tự xóa đăng ký**: job `pg_cron` `purge-event-registrations` chạy mỗi ngày, xóa họ tên, email, điện thoại, câu trả lời của đăng ký thuộc sự kiện đã qua 90 ngày; giữ số lượng và trạng thái đã đến.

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
- Thêm buổi mới: thêm một khối như trên với `id` mới, **và** thêm tên buổi đó vào cả hai file messages, nhóm `Visit.services`, ví dụ `"friday-prayer": "Friday Prayer"` trong `en.json` và `"friday-prayer": "Cầu nguyện tối thứ Sáu"` trong `vi.json`. Thiếu tên ở một ngôn ngữ thì unit test báo lỗi.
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
3. Trước khi merge, **kiểm tra mã QR bằng app ngân hàng thật**: mở trang Dâng hiến trên bản preview, quét mã (và thử lưu ảnh QR rồi quét từ ảnh) trên một iPhone và một Android. App phải điền đúng ngân hàng, số tài khoản, tên chủ tài khoản và nội dung chuyển khoản. Unit test đã kiểm mã QR giải ra đúng chữ trên thẻ, nhưng chỉ app ngân hàng xác nhận được tài khoản là thật.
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

