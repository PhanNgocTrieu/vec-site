# Website cho Hội Thánh (Vision English Church)

> Trạng thái: **bản nháp v0.3 (2026-12-17), chờ chủ dự án duyệt.** Nhánh: `Whole-restructuring`.
> v0.9 (2026-12-20): Operation thêm Home Page, About Us, Visit Us, Contact và Events để quản lý nội dung trang công khai (khối nội dung song ngữ, thông tin Hội Thánh dùng chung với Footer, Events công khai độc lập với Plans); thêm/sửa/xóa luôn qua nút, thêm và sửa mở popup (quyết định 43–49).
> v0.8 (2026-12-20): Plans có hai tab (Overview: timing chart cuộn ngang theo ngày; List: bảng plan có lọc/sắp xếp), loại plan (Functions), trạng thái 3 màu, PIC và Object; task dạng bảng; Dashboard hiện plan 2 tháng tới; hiện phiên bản; màu theo logo; chế độ sáng/tối; một ô chọn dùng chung (quyết định 34–42).
> v0.7 (2026-12-19): Calendar ra ngay dưới Dashboard; Events đổi thành Plans (timing chart, task, subtask); Documents có loại tài liệu và chỉ lưu PDF (quyết định 28–33).
> v0.6 (2026-12-19): tài chính theo từng quỹ, không có sổ cái chung và không có chuyển quỹ (quyết định 27).
> v0.5 (2026-12-18): lưu giữ dữ liệu: xóa hồ sơ thành viên đã ngừng sinh hoạt 1 năm, nhật ký giữ 6 tháng rồi tải về và xóa bằng tay, quỹ không xóa (quyết định 24–26).
> v0.4: chốt hết câu hỏi mục 9: Events chỉ ở Management; giữ `/admin/account`; nút vi/en ở thanh bên; Users chỉ xóa khỏi danh sách (không khóa).
> v0.3: đưa các câu trả lời của chủ dự án (mục 9) vào thân tài liệu: xóa hẳn tính năng cũ, public "coming soon", bỏ Settings → Database, Users khóa và xóa, Meetings gộp vào Documents, Events tách hai vai trò.
> v0.2: chỉ giữ các tính năng có trong bản gốc của chủ dự án; bỏ mọi tính năng thêm vào (plans, visits, điểm danh, gia đình, sơ đồ tổ chức...).
> Mục đích: tái cấu trúc ("đập đi xây lại một chút"), **giai đoạn này chỉ tập trung hoàn thiện trang admin**.
> Sau khi duyệt: tạo skills cho trang admin, rồi làm theo từng phần.

Hội Thánh Vision dùng hệ thống này để quản trị Hội Thánh (dưới 300 tín hữu, một điểm nhóm), do Ban Media vận hành hằng ngày. Người dùng admin phần lớn là tình nguyện viên không biết code, có cả người nước ngoài.

Ký hiệu trong tài liệu:

- **[có sẵn]**: đã có trong code hiện tại, giữ lại hoặc sắp xếp lại.
- **[một phần]**: có một phần, cần bổ sung.
- **[mới]**: chưa có, phải làm.
- **[?]**: cần chủ dự án quyết định (xem mục 9).

---

## 1. Phạm vi của đợt tái cấu trúc

| Hạng mục | Quyết định |
|---|---|
| Public page | **Coming soon**: trang chủ là trang "Coming soon"; ẩn các trang khác (about, visit, give, contact) |
| Admin | Trọng tâm. Menu theo 6 nhóm: Dashboard, Management, Operation, Invoice, Functions, Settings. **Chỉ có các tính năng ở mục 3** |
| Tính năng cũ không có ở mục 3 | **Xóa hẳn** code, bảng dữ liệu, test: plans, visits, my-tasks, điểm danh, người mới, gia đình, cột mốc, yêu cầu sửa hồ sơ, sơ đồ tổ chức, chức danh, trang nhật ký, các trang "my-*", đếm tiền dâng, kỳ kế toán, style guide, member portal, ghi chú mục vụ, bình luận nhóm, giới hạn số nhóm, xuất/xóa hồ sơ theo yêu cầu, bình luận và duyệt báo cáo quỹ, đăng ký tham dự sự kiện |
| Database | **Làm lại từ đầu**: gộp các migration cũ thành một migration nền chỉ có phần được giữ, quyền theo mục 4. Production xóa schema cũ rồi áp migration mới, tạo lại System admin bằng `pnpm bootstrap:admin` |
| Unit test (Vitest) | **Loại bỏ** (tốn thời gian). Xem mục 7 |
| Song ngữ, key, đăng nhập và email, bảo mật | **Giữ nguyên** (mục 2) |

---

## 2. Những phần phải giữ lại (không đập)

Đây là nền móng đã chạy ổn, đổi lại sẽ tốn công và dễ sinh lỗi bảo mật.

### 2.1 Song ngữ (bilanguages)

- `next-intl`, hai ngôn ngữ `en` (mặc định) và `vi`. File dịch: `messages/en.json`, `messages/vi.json`.
- Cấu hình: `src/i18n/` (`routing.ts`, `request.ts`, `config.ts`, `messages.ts`, `navigation.ts`).
- **Admin**: mỗi người chọn ngôn ngữ, lưu ở `profiles.locale`; mặc định tiếng Anh. Đổi bằng nút **vi/en** ở góc dưới thanh bên (gần icon User). Trước khi đăng nhập dùng cookie `NEXT_LOCALE`.
- Public: tiếng Anh ở `/`, tiếng Việt ở `/vi/...`; không tự đổi theo trình duyệt.
- Múi giờ hiển thị luôn là `Asia/Ho_Chi_Minh`.
- Quy tắc: **không có chuỗi hard-code trong giao diện**; mọi chữ đi qua next-intl. Kiểm tra bằng `pnpm check:i18n` (CI chạy).
- Email hệ thống gửi theo ngôn ngữ của người nhận (xem 2.3).

### 2.2 API key, secret và biến môi trường

Không bao giờ commit secret (repo **public**). File `.env*` bị git bỏ qua, mẫu ở `.env.example` và `supabase/.env.example`.

| Biến | Ở đâu | Dùng cho |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `.env.local` (do `pnpm env:local` ghi); Vercel | Địa chỉ Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `.env.local`; Vercel | Khóa công khai, RLS vẫn áp dụng |
| `SUPABASE_SECRET_KEY` | `.env.local`; Vercel (Sensitive) | **Chỉ server** (`src/lib/supabase/admin.ts`, `server-only`). Không bao giờ có tiền tố `NEXT_PUBLIC_` |
| `NEXT_PUBLIC_SITE_URL` | Chỉ `.env.local` | Trên Vercel lấy theo bản deploy (`src/lib/site-url.ts`) |
| `MAILPIT_URL` | Chỉ `.env.local` | Ở máy và CI, email đăng nhập đi vào Mailpit (hộp thư giả); e2e đọc ở đó |
| `SUPABASE_AUTH_EXTERNAL_GOOGLE_*` | `supabase/.env` | Đăng nhập Google ở Supabase local |
| `STAGING_DATABASE_URL`, `PROD_DATABASE_URL` | GitHub secrets; `.env.staging.local`, `.env.production.local` | `supabase db push`, script vận hành |
| `ENABLE_EXPERIMENTAL_COREPACK=1` | Vercel | Dùng đúng phiên bản pnpm |

Các file liên quan: `src/lib/supabase/{env,server,browser,admin,proxy}.ts`, `scripts/write-local-env.mts`.

### 2.3 Đăng nhập và email xác nhận (email confirm)

- **Chỉ email được mời** (có trong Settings → Users) mới vào được admin. Không có đăng ký công khai (`enable_signup = false`).
- Cách đăng nhập: **mã OTP 6 số qua email** (hiệu lực 10 phút) hoặc **link trong email**, hoặc **Google**.
- Luồng: `/admin/login` → Supabase Auth → `/admin/auth/callback` → `finishSignIn()` (`src/lib/auth/sign-in.ts`): gọi `activate_current_user()`, từ chối tài khoản chưa được mời hoặc bị khóa, đồng bộ ngôn ngữ email theo hồ sơ.
- Lỗi đăng nhập có sẵn: `code_invalid`, `link_invalid`, `not_invited`, `disabled`, `google_failed`, `session_ended`.
- **Mẫu email song ngữ**: `supabase/templates/invite.html` (thư mời) và `magic_link.html` (mã đăng nhập), đổi nội dung theo `user_metadata.locale`.
- Supabase cloud (staging, production) cài tay trong dashboard: tắt sign-up, bật Confirm email, OTP 6 số / 600 giây, SMTP Resend, dán mẫu email, Site URL và Redirect URLs (chi tiết: `docs/guides/deployment.md` mục 5).
- Kết thúc phiên khi người dùng bị xóa khỏi danh sách: `src/lib/auth/session.ts` (phần cắt phiên ngay làm lại cùng Settings → Users).

### 2.4 Phân quyền và bảo mật (bắt buộc giữ)

- **RLS bật trên mọi bảng**, mỗi bảng mới có policy và test RLS (pgTAP) trong cùng migration/PR.
- Kiểm tra quyền **ở cả server**: `requirePermission()`, `requireActiveUser()`, `checkPermission()` trong `src/lib/auth/permissions.ts`. Mọi trang admin và server action đều gọi một trong các hàm này; không chỉ ẩn giao diện.
- Ghi `audit_log` (ở database) cho mọi thêm/sửa/xóa trên dữ liệu thành viên và tài chính. Nhật ký giữ 6 tháng, sau đó System admin tải về rồi xóa bằng tay (quyết định 25).
- Dữ liệu tôn giáo là dữ liệu nhạy cảm theo luật Việt Nam: không lộ danh sách, thông tin liên lạc ra trang công khai.
- Không có dữ liệu thật trong repo; dữ liệu giả chỉ trong `fake-data/`, không bao giờ nạp vào production (`pnpm check:no-fake-data`).

### 2.5 Quy tắc tiền (giữ)

- Không xóa đề nghị chi: chỉ hủy, từ chối kèm lý do, hoặc đánh dấu đã chi. File báo cáo tài chính xóa được, có hỏi lại, và nhật ký ghi lại (quyết định 76).
- Tiền lưu bằng số nguyên VND (`bigint`), không dùng số thực.

### 2.6 Database và migration

- Mọi thay đổi schema qua `supabase/migrations/`. Không sửa tay trên dashboard.
- Sau mỗi migration: `pnpm db:types` để sinh lại `src/lib/supabase/database.types.ts`.
- Migration phải chạy được với cả code cũ lẫn mới (Vercel deploy và `db push` chạy song song).

### 2.7 Giao diện (design system)

- Design token ở `src/styles/tokens.css`; không dùng mã màu thô trong component. Logo: `brand/logo-b-multiplying-cross.svg` (navy `#1B2A4E`, gold `#E0A326`).
- Component dùng chung: `src/components/ui/` (shadcn) và `src/components/admin/` (`PageHeader`, `DataTableCard`, `PersonCell`, `StatusBadge`, `EmptyState`, `DoneToast`, `StatCard`, `RowActions`...).
- Chế độ sáng/tối cho admin: **làm lại sau** (bản cũ chưa commit đã bỏ). Không dùng `bg-white`/`text-black` để sau này thêm được.
- Nhãn rõ ràng, có xác nhận trước khi xóa, trạng thái rỗng có hướng dẫn; HTML ngữ nghĩa, điều hướng bằng bàn phím, đủ tương phản.

### 2.8 Hạ tầng và quy trình

- Hosting Vercel (region `sin1`), Supabase Singapore. Ba môi trường: local (dữ liệu giả), staging (preview mỗi PR, dữ liệu giả), production (dữ liệu thật).
- `main` được bảo vệ: chỉ nhận PR đã qua CI. Merge vào `main` thì `deploy.yml` đẩy migration lên production (không seed) và kiểm tra không có dữ liệu giả.
- Script vận hành giữ lại: `bootstrap:admin`, `check:no-fake-data`, `check:i18n`, `check:ui`, `env:local`.
- Cache Components: layout admin và mọi trang admin export `instant = false`.

---

## 3. Tính năng trang admin

Chỉ gồm các mục dưới đây. Mỗi mục ghi trạng thái so với code hiện tại.

### 3.1 Dashboard  [có sẵn]

Đề xuất nội dung, **hiển thị theo quyền của người xem**:

- **Thẻ số liệu**: tổng số thành viên, số ban ngành, số nhóm nhỏ, số plan sắp tới trong 30 ngày.
- **Plan sắp tới**: danh sách các plan trong 2 tháng tới (không hiện task), theo thứ tự ưu tiên (gần hạn trước), cuộn được khi nhiều (quyết định 39).
- **Cần xử lý**: Invoice chờ duyệt.
- **Lịch 7 ngày tới**: sự kiện (lấy từ Calendar).

### 3.1b Calendar (ngay dưới Dashboard)

Mục riêng ở đầu menu, ngay dưới Dashboard, không nằm trong Operation (quyết định 32). Xem các sự kiện (Plans) và giờ nhóm theo lịch để tránh xung đột, nắm mọi hoạt động của Hội Thánh. Chỉ xem.  [có sẵn] `/admin/calendar`

### 3.2 Management

| Mục | Mô tả | Trạng thái |
|---|---|---|
| **Members** | Tất cả thành viên trong Hội Thánh. **Xóa hồ sơ** (quyết định 73). **Thông tin chi tiết** theo danh sách của Hội Thánh (2026-12-21): dân tộc, báp-têm, trung tín, ngày tham gia Vision, Hội thánh trước đây, hôn nhân (+ ngày kết hôn), nơi ở tách thôn/xã/huyện/tỉnh, chuyên ngành, trường, nghề nghiệp; ô chưa điền hiện "-". **Cột mốc (milestones)** (2026-12-21, thay quyết định bỏ milestones cũ): mỗi người có một danh sách cột mốc trong Hội Thánh (ví dụ "Gia nhập Hội Thánh", "Phép báp-têm"); nội dung tự gõ, không chọn từ danh sách; có ngày (không bắt buộc); thêm bằng nút "+", sửa và xóa bằng nút trên từng dòng; ai có `members.view` xem, `members.manage` sửa. **Nhập danh sách Excel** bằng lệnh `pnpm import:members` (không có màn hình nhập). **Xuất Excel** (quyết định 62). Mỗi tài khoản admin luôn có một hồ sơ ở đây (quyết định 61) | [có sẵn] `/admin/people`; xóa hồ sơ [mới] |
| **Ban lãnh đạo (Leader Team)** | Quản lý thông tin ban lãnh đạo: Head Unit, Core Team và Staffs; là thành viên được bổ nhiệm vai trò khác (phần Roles); quản lý danh sách thông tin về vai trò của các staff. Trang là **sơ đồ tổ chức có tên người** dưới từng chức vụ, thêm và sửa ngay trên sơ đồ, tải được ảnh PNG (quyết định 68, 87) | [có sẵn] `/admin/leaders` |
| **Tài chính** | Nơi **lưu file báo cáo tài chính theo tháng**, không quản lý quỹ hay thu chi trên hệ thống (quyết định 76). Một danh sách xếp theo năm rồi theo tháng, mới nhất ở trên, **chỉ hiện tháng đã có file** (quyết định 83); mỗi tháng một hoặc nhiều file PDF hoặc Excel (tối đa 20 MB) kèm tiêu đề, ghi chú, người tải lên và ngày tải. Mọi người dùng admin xem và tải về (`finance.view`); Head Unit, Core Team Leader, Core Team, System admin và Sub-admin tải lên, sửa, xóa (`finance.manage`) | [có sẵn] `/admin/finance` |
| **Ministries** (Mục vụ) | Ban ngành và nhóm nhỏ trong **một danh sách** (quyết định 86), mỗi mục vụ có nhãn Ban ngành hoặc Nhóm nhỏ, lọc được theo loại; thông tin, **giờ nhóm**, thành viên; thêm, sửa, lưu trữ, xóa ngay tại đây. Một người tham gia bao nhiêu ban, nhóm cũng được. Không có kế hoạch riêng: dùng Programs | [có sẵn] `/admin/groups` |
| **Plans** (trên giao diện gọi là **Programs / Chương trình**, quyết định 50–52) | Thay Events (quyết định 28, 34–38). Trang có hai tab: **Overview** (timing chart: mỗi dòng một plan, cột là các ngày 1/1–31/12 của năm, cuộn ngang, thời lượng là thanh mũi tên start → end tô theo trạng thái; bấm plan để xem task của plan) và **List** (bảng plan: tên, bắt đầu, kết thúc, PIC, trạng thái, loại; lọc theo loại, sắp theo hạn; thêm/sửa/xóa). Plan có: tên, mô tả, loại (cài ở Functions), địa chỉ, đối tượng (chữ tự gõ), bắt đầu, kết thúc, PIC. Trạng thái chỉ có To Do / In Progress / Done (3 màu), chọn tay; Done thì khóa (quyết định 84). Trong plan: bảng task (công việc, hạn, PIC, trạng thái, việc nhỏ, ghi chú) sửa trực tiếp, xổ xuống xem subtask (quyết định 54–56) | [mới] `/admin/plans` (thay `/admin/events`) |
| **Schedule** (Lịch phân công; trước 2026-12-27 là Sermon schedule) | Xem theo tháng, mỗi Chúa Nhật một dòng. Bảng **Responsibility**: ngày (tự sinh), **Opening prayer**, **Worship leader**, **Preacher**, **Interpreter**, **Welcoming**, đều gõ tên, gợi ý từ Ban lãnh đạo. Điền trực tiếp trên dòng. Dưới bảng là khung **Logistics** (12 tháng của năm, mỗi tháng một nhóm nhỏ phụ trách, chọn từ danh sách) rồi **Announcements**: thẻ thông báo theo cột từng Chúa Nhật (quyết định 80). Mọi người dùng admin xem (`sermons.view`); Head Unit, Core Team Leader, Core Team, System admin và Sub-admin sửa (`sermons.manage`). Không nối với Resources → Sermons | [có sẵn] `/admin/schedule` (`/admin/sermons` chuyển sang đây) |
| **Documents** | Tạo, quản lý, phân loại, xuất tài liệu. Gồm hai phần: (1) **các văn bản của Hội Thánh** (Programs, Appeal...); (2) **các bản ghi được tạo**: Meeting notes, Department notes, Cell group notes... (ghi nội dung, lưu được, xuất PDF để lưu hoặc gửi; thay cho mục Meetings) | [có sẵn] `/admin/documents` (chỉ tải file, quyết định 21) |

### 3.3 Operation

| Mục | Mô tả | Trạng thái |
|---|---|---|
| **Post** | Bài viết đưa ra public page: danh sách bài viết, sắp xếp thời gian đăng, tạo nội dung (poster, bài giảng, nhạc...) | [có sẵn] `/admin/posts` (trang quản trị; hiển thị public page sau, quyết định 22) |
| **Ministry posts** (Bài viết mục vụ; trước 2027-01-02 là Ministries) | Thông tin mục vụ; sự kiện, hoạt động của mục vụ; thêm/sửa/xóa nội dung; lịch đăng mục vụ lên public page; danh sách mục vụ của Hội Thánh | [có sẵn] `/admin/ministries` (trang quản trị; hiển thị public page sau) |
| **Home Page** | Nội dung trang chủ của public page: các **khối nội dung** (banner, lời chào, giới thiệu ngắn...) song ngữ, bật/tắt, đổi thứ tự. Sự kiện nổi bật trên trang chủ chọn ở Events (quyết định 43–44) | [mới] `/admin/pages/home` (hiển thị public page sau) |
| **About Us** | Về Hội Thánh: các khối nội dung như Giới thiệu, What we believe, Statement of faith, Vision/Mission (tham khảo ligonier.org) | [mới] `/admin/pages/about` (hiển thị public page sau) |
| **Visit Us** | Thông tin để đến tham gia: **Thông tin Hội Thánh** (địa chỉ, giờ nhóm, điện thoại, email, link bản đồ, Facebook, YouTube) và các khối nội dung. Thông tin này cũng hiện ở **Footer** của public page (quyết định 45) | [có sẵn] trang public `/visit`; quản trị [mới] `/admin/pages/visit` |
| **Contact** | Các khối nội dung của trang Liên hệ; địa chỉ, điện thoại, email lấy từ Thông tin Hội Thánh ở Visit Us | [mới] `/admin/pages/contact` (hiển thị public page sau) |
| **Events** | Sự kiện đưa lên public page: tên, ngày giờ bắt đầu/kết thúc, địa điểm, mô tả (song ngữ), bản nháp hoặc hẹn giờ đăng, đánh dấu **nổi bật** trên trang chủ. **Độc lập với Plans và Calendar**: ban lãnh đạo tự tạo và ghi nội dung khi chuẩn bị chương trình; không đăng ký tham dự (quyết định 46) | [mới] `/admin/events` (hiển thị public page sau) |
| **Resources** | Sermons, Books, ... (liên quan public page) | [có sẵn] `/admin/resources` (Sermons, Books; hiển thị public page sau) |

### 3.4 Invoice  [có sẵn] `/admin/invoices`

- Ban ngành / nhóm nhỏ tạo nhu cầu, trình lên ban lãnh đạo; ban lãnh đạo duyệt hoặc từ chối.
- **Đánh dấu đã chi**: khi khoản tiền đã được chi, người có `finance.manage` ghi số tiền và ngày chi; không nối với quỹ (quyết định 76).
- Trang riêng `/admin/invoices`.

### 3.5 Functions

- **Roles**: quản lý danh mục và thông tin chức vụ trong Hội Thánh. [có sẵn] `/admin/functions/roles`
  - Head Unit: Mục sư quản nhiệm (có thể có thêm mục sư phụ tá).
  - Core Team (Deacon): lãnh đạo của ban nhân sự; 1 Core Team Leader, 2 Core Team.
  - Nhân sự: nhân sự ban ngành, nhân sự nhóm nhỏ.
- **Documents → Loại tài liệu**: thêm/sửa/xóa các loại (category) của hai phần Documents; loại đang có tài liệu dùng thì không xóa (quyết định 33). [mới] `/admin/functions/document-types`.
- **Plan categories**: thêm/sửa/xóa các loại của Plans; loại đang có plan dùng thì không xóa (quyết định 35). [mới] `/admin/functions/plan-categories`.
- Định nghĩa vai trò (giữ của bản gốc):

```cpp
typedef enum {
    HEAD_UNIT,
    CORE_TEAM,
    STAFF
} TEAM_LEADER_TYPE; // Ban lãnh đạo

typedef enum {
    CORE_TEAM,
    STAFF
} OPERATION_TEAM; // Ban điều hành

typedef enum {
    CORE_LEADER,
    CORE_SUB
} CORE_TEAM_TYPE; // Ban Core Team

typedef enum {
    DEP_STAFF, // Lãnh đạo ban ngành
    CG_STAFF   // Lãnh đạo nhóm nhỏ (cell group)
} STAFF_TYPE; // Ban nhân sự
```

Ánh xạ sang database hiện tại:

| Enum | Database hiện tại |
|---|---|
| `HEAD_UNIT` | position `pastoral_team` (hiển thị "Head Unit") |
| `CORE_TEAM` / `CORE_LEADER` | position `core_team_leader` |
| `CORE_TEAM` / `CORE_SUB` | position `deacon` (hiển thị "Deacon / Core Team") |
| `STAFF` / `DEP_STAFF`, `CG_STAFF` | position `leader` (Trưởng/Phó ban ngành, nhóm nhỏ); position `staff` (hiển thị "Personnel") |
| `SYS_ADMIN` | responsibility `system_admin` |
| `SUB_ADMIN` | responsibility `sub_admin` (hiển thị "Sub-admin" / "Quản trị viên phụ") |

### 3.6 Settings (chỉ System admin và Sub-admin)

- **Nhật ký (Audit log)**: chỉ để **sao lưu và dọn** nhật ký quá 6 tháng, không xem từng dòng (trang xem nhật ký đã bỏ). Liệt kê theo tháng các tháng đã quá 6 tháng; mỗi tháng có nút **Tải xuống (CSV)**, rồi nút **Xóa** (chỉ bật sau khi đã tải tháng đó, có hộp xác nhận). Khi có nhật ký quá 6 tháng, Dashboard của System admin hiện **cảnh báo** dẫn tới trang này. Không tự động xóa. [mới] (quyết định 25)
- **Users**: quản lý danh sách người được mời vào admin. Email không có trong danh sách thì không vào được. Mời, sửa, **xóa khỏi danh sách**: người bị xóa không đăng nhập được nữa và phiên đang mở bị kết thúc ngay; muốn vào lại thì mời lại. [có sẵn] `/admin/users` (gồm cả xóa khỏi danh sách).

### 3.7 Tài khoản (mọi người dùng admin)

- `/admin/account`: đổi email, ảnh đại diện, thông tin của mình... [có sẵn]
- Thanh bên, góc dưới (gần icon User): nút **vi/en**; nút **sáng/tối** thêm sau.

---

## 4. Role Authorities

Ký hiệu: **a**: toàn quyền; **r**: chỉ đọc; **n**: không có quyền.

| Role | Dashboard | Management | Operation | Invoice | Functions | Settings |
|---|---|---|---|---|---|---|
| HEAD UNIT | a | a | a | a (duyệt) | a | n |
| CORE_TEAM | a | a | a | a (duyệt) | a | n |
| STAFF | r | r | a | a (tạo) | r | n |
| SYS_ADMIN | a | a | a | a | a | a |
| SUB_ADMIN | a | a | a | a | a | a, **trừ** tài khoản System admin (quyết định 24/12/2026) |

---

## 5. Tech stack

| Lớp | Công nghệ |
|---|---|
| Framework | Next.js 16 (App Router, Cache Components, `proxy.ts` thay `middleware.ts`), React 19 |
| Ngôn ngữ | TypeScript (strict) |
| Giao diện | Tailwind CSS 4, shadcn/ui (Radix), lucide-react, font Inter (admin) / Lora (public) |
| Form | react-hook-form + zod 4 (schema dùng chung client/server, ở `src/lib/validation/`) |
| Song ngữ | next-intl 4 |
| Database | Supabase Postgres (Singapore), Row Level Security |
| Auth | Supabase Auth: email OTP / magic link, Google OAuth; chỉ email được mời |
| Storage | Supabase Storage (file tài liệu) |
| Email | Resend (production), Mailpit (local/CI) |
| Kiểm thử | pgTAP (RLS, `pnpm db:test`), Playwright + axe (e2e, `pnpm test:e2e`), `pnpm check:ui` |
| Chất lượng code | ESLint, Prettier (4 dấu cách), `tsc --noEmit` |
| Hosting / CI | Vercel (`sin1`), GitHub Actions (`ci.yml`, `deploy.yml`) |
| Package manager | pnpm 12 |

---

## 6. Folder tree (admin)

Quy ước: mỗi trang để code riêng cạnh `page.tsx` (`actions.ts`, `data.ts`, `*Form.tsx`); phần dùng chung của một lĩnh vực ở `src/lib/<lĩnh vực>/`; schema zod ở `src/lib/validation/`.

```text
src/
├── proxy.ts                          # ngôn ngữ + kiểm tra phiên
├── i18n/                             # [giữ] next-intl
├── styles/tokens.css                 # [giữ] design token
├── app/
│   ├── (public)/[locale]/            # public: coming soon
│   └── (admin)/admin/
│       ├── login/, auth/callback/, auth/sign-out/     # [giữ] đăng nhập
│       └── (protected)/
│           ├── page.tsx              # Dashboard
│           │
│           │   ── Management ──
│           ├── members/              # Members
│           ├── leaders/              # Ban lãnh đạo
│           ├── finance/              # Tài chính: file báo cáo theo tháng
│           ├── groups/               # Ministries: ban ngành và nhóm nhỏ
│           ├── events/               # Events: create contents, manage list of content
│           ├── documents/            # Documents (Meeting notes, Department notes, Cell group notes, ...)
│           │
│           │   ── Operation ──
│           ├── pages/[page]/         # home, about, visit, contact: khối nội dung (+ thông tin Hội Thánh ở visit)
│           ├── events/               # sự kiện công khai (độc lập với plans)
│           ├── posts/                # liên quan đến public page
│           ├── ministries/           # liên quan đến public page
│           ├── resources/            # liên quan đến public page
│           ├── calendar/             # Xem xét các sự kiện theo lịch tránh xung đột & lịch trình của HT
│           │
│           │   ── Invoice ──
│           ├── invoices/
│           │
│           │   ── Functions ──
│           ├── roles/
│           │
│           │   ── Settings (System admin) ──
│           ├── users/
|
├── components/
│   ├── ui/                           # [giữ] shadcn
│   └── admin/                        # [giữ] AdminShell, nav-items.ts (menu 6 nhóm)...
└── lib/
    ├── auth/                         # [giữ] permissions.ts, sign-in.ts, session.ts
    ├── supabase/                     # [giữ] client, admin (server-only), database.types.ts
    └── validation/                   # [giữ] zod

supabase/
├── config.jsonc                      # [giữ] auth, OTP, mẫu email
├── templates/                        # [giữ] invite.html, magic_link.html (song ngữ)
├── migrations/
└── tests/                            # [giữ] pgTAP cho RLS

messages/en.json, vi.json             # [giữ]
fake-data/                            # [giữ] dữ liệu giả duy nhất
tests/e2e/                            # [giữ]
tests/unit/                           # [bỏ]
```

---

## 7. Kiểm thử sau tái cấu trúc

- **Bỏ** unit test Vitest (`tests/unit/`), `vitest.config.ts`, script `pnpm test`, bước "Unit tests" trong CI.
- **Giữ** pgTAP (`pnpm db:test`): kiểm tra RLS, là yêu cầu bảo mật.
- **Giữ** e2e Playwright nhưng gọn: chạy đầy đủ **một lần mỗi PR**.
- **Giữ** `pnpm check:ui` (cả hai ngôn ngữ, sáng/tối), `pnpm lint`, `pnpm typecheck`, `pnpm check:i18n`.

---

## 8. Bước tiếp theo (sau khi duyệt tài liệu này)

1. Chốt các câu hỏi ở mục 9.
2. Tạo skills cho trang admin.
3. Sắp xếp lại menu admin theo 6 nhóm.
4. Làm lần lượt từng mục ở mục 3.
5. Bỏ unit test và cập nhật CI, `CLAUDE.md`, `README.md`.

---

## 9. Quyết định (chốt 2026-12-17)

1. Tính năng cũ không có ở mục 3: **xóa hẳn** (code, bảng, test). Production chưa có dữ liệu thật ngoài tài khoản System admin, nên xóa bảng không mất gì.
2. Public page: **Coming soon**.
3. Quyền STAFF: **giữ theo bảng mục 4** (STAFF đọc Management).
4. Settings → Database: **bỏ**.
5. Users: System admin quản lý danh sách người được vào admin; **xóa khỏi danh sách thì không đăng nhập được nữa** (phiên đang mở cũng bị kết thúc ngay); muốn vào lại thì mời lại. Không có "khóa" riêng.
6. Trang `/admin/account`: **giữ**, để đổi email, ảnh đại diện...
7. Ngôn ngữ: mặc định English; nút **vi/en** ở góc dưới thanh bên (gần icon User).
8. Thay đổi chưa commit của nhánh `feat/009-calendar`: **bỏ hết** (kể cả chế độ sáng/tối; sáng/tối làm lại sau).
9. Meetings gộp vào **Documents** (phần "các bản ghi được tạo").
10. Events chỉ có ở **Management** (bỏ Events trong Operation).

### Chốt 2026-12-18

11. Database **làm lại từ đầu** bằng một migration nền (xem mục 1).
12. Bỏ: ghi chú mục vụ, bình luận nhóm, xuất/xóa hồ sơ theo yêu cầu (hồ sơ chỉ có thông tin cơ bản; xóa hồ sơ người đã rời Hội Thánh: xem quyết định 24), bình luận và duyệt báo cáo quỹ, đăng ký tham dự sự kiện.
13. Không giới hạn số nhóm / ban ngành mỗi người.
14. Giờ nhóm: giữ, sửa ở trang quản trị của từng ban ngành / nhóm nhỏ.
15. Quỹ: giữ người dâng và biên nhận (chứng từ). *(Thay bằng quyết định 76.)*
16. Departments **không có kế hoạch** (plan/visit bỏ hẳn): Events thay cho kế hoạch.
17. Post, Ministries, Resources: làm **trang quản trị trước** (nhập nội dung song ngữ), hiển thị trên public page sau.
18. Public page "Coming soon": **để sau**, khi admin xong.
19. Thứ tự làm: nền tảng trước (menu theo mục 3, Invoice thành mục riêng, xóa người dùng, trang Tài khoản: vi/en, đổi email, ảnh đại diện), rồi các mục mới khác.


### Chốt 2026-12-18 (tiếp)

20. Roles và Ban lãnh đạo là **thông tin tổ chức, tách khỏi quyền**: Roles là danh mục vai trò (tên en/vi, mô tả; thêm/sửa/xóa); Ban lãnh đạo gán tín hữu (Members) vào vai trò, kèm chức danh và ban/nhóm phụ trách. Quyền vào admin vẫn đặt ở Settings → Users.
21. Documents: **chỉ tải file** cho cả hai phần (văn bản của Hội Thánh và các bản ghi), có tên và phân loại; không soạn nội dung trong trang.
22. Post, Ministries, Resources: **song ngữ, có lịch đăng**. Post: tiêu đề và nội dung en/vi, loại (thông báo, poster, bài giảng, nhạc), ảnh bìa, ngày đăng (hẹn giờ được). Ministries: tên và mô tả en/vi, ảnh, ban ngành liên quan, ngày đăng. Resources: Sermons (tiêu đề, người giảng, ngày, link video/audio, tóm tắt) và Books (tên, tác giả, link hoặc file). Quyền mới `content.manage` cho mọi position. Public page hiển thị sau.
23. Calendar: lịch tháng gồm sự kiện (Events) và giờ nhóm hằng tuần của ban ngành, nhóm nhỏ; chỉ xem. **Bấm đúp** vào một mục thì mở trang chứa nó (sự kiện, ban ngành, nhóm nhỏ) để sửa ở đó; không sửa trên lịch.

### Chốt 2026-12-18 (lưu giữ dữ liệu)

24. **Xóa hồ sơ thành viên** (điều kiện 1 năm đã bỏ, thay bằng quyết định 73): người giữ `members.manage` (Head Unit, Core Team Leader, Core Team, System admin) được xóa hồ sơ của người **đã ngừng sinh hoạt từ 1 năm trở lên**. Không tự động xóa.
    - Thêm cột ngày ngừng sinh hoạt (`inactive_since`): tự ghi khi trạng thái đổi từ "đang sinh hoạt" sang trạng thái khác, tự xóa khi người đó sinh hoạt lại.
    - Nút **Xóa** chỉ hiện trên hồ sơ đủ điều kiện, có hộp xác nhận; server kiểm tra lại điều kiện.
    - Không xuất riêng hồ sơ trước khi xóa (mục đích là không giữ dữ liệu của người đã rời đi); nhật ký ghi lại việc xóa và nội dung lúc xóa, theo quy tắc giữ 6 tháng (quyết định 25).
    - Dữ liệu đi kèm: danh sách nhóm/ban của người đó bị xóa theo; giao dịch quỹ người đó đã dâng **giữ nguyên số tiền**, chỉ bỏ liên kết người dâng.
    - Hồ sơ đang gắn với một tài khoản admin: phải xóa tài khoản ở Settings → Users trước.
25. **Nhật ký (audit log) giữ 6 tháng**. Quá 6 tháng: Dashboard của System admin hiện cảnh báo; System admin báo cho mọi người, tải về từng tháng (CSV) ở Settings → Nhật ký, lưu file vào repo **private** `vec-priv-docs` (làm ngoài hệ thống), rồi bấm Xóa tháng đó. Không tự động xóa. Chỉ hàm xóa này được phép xóa nhật ký; mọi cách sửa/xóa khác vẫn bị chặn.
26. *(Thay bằng quyết định 76.)* **Quỹ giữ nguyên**: không xóa giao dịch quỹ, kể cả giao dịch đã hủy hay đã cũ (mục 2.5).

Lưu ý thêm mục Documents bao gồm 2 cái:
- các văn bản của Hội Thánh
- các bản ghi được tạo

### Chốt 2026-12-19

27. *(Thay bằng quyết định 76.)* **Tài chính theo từng quỹ**: không có sổ cái chung của mọi quỹ. Thẻ Tổng quan liệt kê các quỹ và số dư; bấm một quỹ thì cùng trang đổi sang danh sách thu/chi của riêng quỹ đó. **Bỏ chức năng chuyển quỹ**: chuyển tiền giữa các quỹ chỉ ghi trong nội dung của bút toán thu/chi. Báo cáo có biểu đồ so sánh các quỹ; Cài đặt giữ quỹ, tài khoản tiền, loại thu chi, số dư đầu kỳ.
28. **Events đổi thành Plans** (thay hẳn, không giữ song song). Plan có thời gian **bắt đầu và kết thúc** bắt buộc: nếu trong một ngày thì bắt đầu và kết thúc cùng ngày, kèm giờ cụ thể. Bảng và trang Events cũ, kể cả trang Events công khai, bị xóa theo mục 9.1; Calendar lấy dữ liệu từ Plans.
29. **Plans có hai phần**: (1) **timing chart**: dòng thời gian một năm, mỗi plan là một thanh theo thời gian của nó (Giáng Sinh nằm ở tháng 12), đổi năm được; (2) quản lý danh sách plan: thêm, sửa, xóa.
30. **Task và subtask**: trong plan thêm task; mỗi task có thể có **PIC** (quyết định 55). Người cập nhật được chia task thành **subtask**; subtask **không bắt buộc** giao cho ai, nhưng có thể giao cho một thành viên đang sinh hoạt (kể cả người ngoài ban lãnh đạo, không cần tài khoản). Người được giao chỉ để biết đang nhờ ai: **PIC của task cập nhật tiến độ**, người đó không cần làm gì trên hệ thống.
31. **Trạng thái và ghi chú** (sửa 2026-12-25): task và subtask đều chọn To Do / In Progress / Done; **trạng thái task không phụ thuộc subtask**. Mỗi task có chỗ ghi chú các vấn đề cần thảo luận. Quyền: ai có quyền xem Plans thì xem; Head Unit, Core Team Leader, Core Team tạo/sửa/xóa plan và task; PIC của task đổi trạng thái, ghi chú và subtask của task mình.
32. **Calendar** ra ngoài, ngay dưới Dashboard, không còn trong Operation.
33. **Documents**: chỉ lưu **PDF** (chưa làm DOCX, chưa xem trước trong trang). Thêm **Functions → Documents → loại tài liệu** để thêm, sửa, xóa các loại (category) dùng khi phân loại tài liệu.
34. **Plans có hai tab**: Overview (timing chart) và List. Timing chart: mỗi dòng một **plan** (không vẽ task); cột là các ngày từ 1/1 đến 31/12 của năm, cuộn ngang được; thời lượng vẽ thành thanh có đầu mũi tên từ ngày bắt đầu đến kết thúc. Bấm một plan thì xem các task của plan.
35. **Trạng thái plan chỉ có 3**: To Do, In Progress, Done, mỗi trạng thái một màu. Tự tính từ trạng thái task (chưa có task hoặc mọi task To Do = To Do; mọi task Done = Done; còn lại = In Progress); không hiện thanh tiến độ, chỉ hiện trạng thái (2026-12-25). Plan có **PIC** (một người dùng admin, chọn tay, không bắt buộc) và **loại** (category) cài ở **Functions → Plan categories**. Danh sách plan lọc được theo loại và trạng thái, sắp theo hạn (ngày kết thúc), tên, bắt đầu.
36. **Plan và task chỉ một tên, một mô tả** (không còn hai ngôn ngữ). Plan: đổi "Place" thành **Address**, đổi "For" (chọn Cả Hội Thánh/nhóm) thành **Object** (đối tượng, chữ tự gõ). Do đó **bỏ phần plan ở trang Mục vụ** (liên kết plan–nhóm không còn). Task không có loại vì nằm trong plan.
37. **Task** (sửa 2026-12-25): công việc, **hạn (deadline)**, **PIC** (không bắt buộc), trạng thái, subtask, ghi chú. Không còn mô tả riêng (mô tả cũ được gộp vào ghi chú).
38. **Quyền plan không đổi** (quyết định 31); loại plan do người có `plans.manage` thêm/sửa/xóa, người có `plans.view` xem.
39. **Dashboard** có danh sách plan sắp tới trong 2 tháng (không hiện task), cuộn khi nhiều.
40. **Phiên bản** của hệ thống hiện ở thanh bên của admin (lấy từ `package.json`).
41. **Màu admin theo logo** (navy #1B2A4E, vàng #E0A326) và có **chế độ sáng/tối** (mỗi người chọn, nhớ trên trình duyệt).
42. **Ô chọn (dropdown) dùng một component chung** để mũi tên không dính viền và không chỗ đúng chỗ sai.

### Chốt 2026-12-20

43. **Operation thêm 5 mục** để quản lý nội dung public page: **Home Page, About Us, Visit Us, Contact, Events** (tham khảo ligonier.org: What we believe, Statement of faith...). Bước đầu làm cơ bản để thấy có những gì; hiển thị lên public page làm sau, như Post, Ministries, Resources (quyết định 17, 22). Quyền như các mục Operation: mọi người dùng admin đọc, `content.manage` ghi.
44. **Khối nội dung**: Home Page, About Us, Visit Us và Contact mỗi trang là một danh sách khối; mỗi khối có tiêu đề và nội dung (en/vi, ít nhất một ngôn ngữ), thứ tự, bật/tắt (khối tắt không hiện). Thêm, sửa, xóa khối; chưa có ảnh trong khối (làm sau).
45. **Thông tin Hội Thánh** (một bộ duy nhất, sửa ở Visit Us): địa chỉ, giờ nhóm, điện thoại, email, link bản đồ, Facebook, YouTube. Trang Visit Us, trang Contact và Footer của public page đều lấy từ đây.
46. **Events công khai** là dữ liệu riêng, **không nối Plans và Calendar** (Calendar vẫn chỉ lấy Plans và giờ nhóm; quyết định 28 xóa Events cũ, đây là mục mới với mục đích khác). Trường: tên và mô tả song ngữ, địa điểm, bắt đầu, kết thúc, bản nháp hoặc hẹn giờ đăng (như Post), nổi bật trên Home. Không đăng ký tham dự, không link đăng ký ở bước này.
47. **Thêm, sửa, xóa luôn qua nút**: thêm bằng nút "+" ở góc phải khung danh sách, mở popup có biểu mẫu; sửa mở popup (hoặc trang sửa với biểu mẫu lớn); xóa có hộp xác nhận. Các nút thêm/sửa/xóa của một trang đứng gần nhau (đầu trang hoặc đầu khung). Áp dụng cho mục mới ngay; các trang cũ chuyển dần.
48. **Phiên bản** x.y.z: tăng một lần trước mỗi lần merge `develop` vào `main` (skill `bump-version`): x tính năng mới, y sửa tính năng, z sửa lỗi; x tăng thì y, z về 0, y tăng thì z về 0. Bắt đầu từ 1.9.0.
49. **Chưa làm ở bước này**: ảnh trong khối và ảnh bìa sự kiện, soạn nội dung có định dạng, hiển thị public page, đăng ký sự kiện.

### Chốt 2026-12-22

50. **Plan đổi tên thành Program** (Chương trình) trên giao diện, tài liệu và test case cho dễ hình dung (Retreat, Christmas, Worship Night...). Đường dẫn `/admin/plans`, bảng `plans`, `plan_*` và mã quyền `plans.view`/`plans.manage` giữ nguyên.
51. **Thực trạng và Mục tiêu** của mỗi chương trình (chữ tự do, không bắt buộc), nhập ở form thêm/sửa chương trình, hiện **đầu trang** chương trình (ô trống hiện "-").
52. **Khung chương trình (program frame)** (sửa 2026-12-25): một chương trình có nhiều khung (ví dụ mỗi ngày một khung), tên khung tự gõ (mặc định "Ngày n"). Mỗi dòng gồm **Thời gian** (giờ bắt đầu, kết thúc; không ghi ngày), **Tiết mục**, **Chi tiết**, **PIC** (quyết định 55), **Ghi chú**; không ô nào bắt buộc, ô trống hiện "-". Nút "+" thêm ngay một khung với một dòng trống; sửa **trực tiếp trên danh sách**, không popup (ngoại lệ của quyết định 47). Thứ tự dòng do người dùng xếp bằng nút lên/xuống, **không tự sắp theo giờ**. Xóa dòng, xóa khung có xác nhận. `plans.view` xem, `plans.manage` thêm/sửa/xóa.
53. **Bản chương trình (program sheet)** (2026-12-22): nút **Xem chương trình** ở khung chương trình mở popup trình bày gọn để đọc và gửi: tên chương trình, thời gian, PIC của chương trình, địa điểm, mục tiêu, trình tự (mỗi khung chương trình một bảng: thời gian, tiết mục, chi tiết, PIC, ghi chú), **khổ ngang** và **Liên hệ khi cần** = PIC của chương trình (tên, điện thoại và email của hồ sơ tín hữu gắn với tài khoản PIC, đọc qua RLS `members.view`; không gắn thì chỉ tên). **Tải ảnh** tạo file PNG ở máy chủ (`next/og`, không thêm thư viện); **In / PDF** mở trang in, trình duyệt "Lưu thành PDF" (như báo cáo tài chính). PIC của chương trình là trường `pic_id` đã có (không bắt buộc). Ai có `plans.view` đều xem và tải được.

### Chốt 2026-12-25

54. **Danh sách công việc sửa trực tiếp** như khung chương trình: cột Công việc, Hạn, PIC, Trạng thái, Việc nhỏ, Ghi chú, nút xóa; rời ô là lưu. Nút "+" thêm ngay một dòng trống; thêm subtask ngay dưới task. **Bỏ trang chi tiết task** (bấm tên công việc không mở gì nữa).
55. **PIC** của task và của dòng khung chương trình **gõ tên trên một ô**, có gợi ý **ban ngành**, **Cell Group** và **tín hữu đang sinh hoạt**; tên gõ khác gợi ý được giữ nguyên (khách mời). Chỉ một PIC. Tín hữu có tài khoản được chọn làm PIC của task thì tự cập nhật được task đó.
56. **Một bộ trạng thái chung** To Do / In Progress / Done cho task và subtask, cùng một ô chọn trên giao diện.

57. **Khung giờ gộp nhiều tiết mục** (như ô thời gian trộn trong bảng): một khung giờ chứa một hoặc nhiều dòng; thêm dòng phụ (subrow) vào cùng khung giờ (không còn gộp/tách dòng). Mọi thao tác của một dòng (đưa dòng lên/xuống, đưa dòng phụ lên/xuống, thêm dòng phụ, xóa) nằm trong nút "…" cuối dòng; mỗi dòng gọn trên một hàng. Sửa trực tiếp, bản chương trình, trang in và ảnh đều hiện giờ một lần cho cả khung. Cột "Item" (tiếng Anh) đổi thành **Program**; **Chi tiết** viết được nhiều dòng; cột Ghi chú hẹp hơn.

### Chốt 2026-12-26

58. **Sơ đồ tổ chức** trở lại (thay phần bỏ ở v0.2) dưới dạng tự dựng từ dữ liệu, mục riêng Management → Org chart, không vẽ tay và không có mũi tên quan hệ.
59. **Ban lãnh đạo** nhận cả người không có trong danh sách tín hữu: ô Người gõ tên, có gợi ý tín hữu.
60. **Sửa sơ đồ tổ chức** ở trang riêng (nút **Sửa sơ đồ**), chỉ Head Unit, Core Team Leader, System admin và Sub-admin (quyền `org_chart.manage`; database tự chặn). Core Team chỉ xem sơ đồ, vẫn sửa Ban lãnh đạo, ban ngành và nhóm nhỏ như cũ.
61. **Mỗi người dùng admin luôn có tên trong Members** (2026-12-26). Khi mời một người: có tín hữu trùng **email** thì gắn tài khoản với người đó; chưa có thì tự thêm một hồ sơ chỉ gồm tên và email, các ô khác để trống. Sau này thêm hoặc nhập Excel một tín hữu có email đó, tài khoản tự chuyển sang hồ sơ thật và hồ sơ tạm mất đi. Nhiều tín hữu chung một email: chọn người trùng tên, không có thì System admin tự gắn. **Tên của tài khoản là tên của tín hữu**: chỉ sửa ở hồ sơ hoặc ở "Thông tin của tôi". Xóa người dùng không xóa hồ sơ tín hữu.
62. **Xuất Excel** ở Members (2026-12-26): toàn bộ danh sách (cả người đã chuyển đi, đã qua đời), cùng tiêu đề cột với file nhập nên nhập lại được; không có ghi chú riêng. Chỉ người có quyền sửa tín hữu (`members.manage`) xuất được.
63. **Tìm và lọc Members** (2026-12-26): một ô tìm, năm ô lọc áp dụng ngay khi chọn (không có nút Lọc), và **hàng chữ cái A–Z** theo chữ đầu của tên gọi (chữ cuối trong họ tên, Đ tính là D); chữ không có ai thì mờ.
64. **Xác nhận đồng ý ngay trên danh sách** (2026-12-26): người có quyền sửa tín hữu bấm **Xác nhận** ở dòng chưa xác nhận, ghi ngày hôm đó. Bỏ xác nhận ở trang Sửa.
65. **Trang Sửa sơ đồ là các danh sách người** (2026-12-26): Head Unit, Core Team (gồm Trưởng Core Team, đánh dấu bằng ngôi sao, chỉ một người), từng ban ngành và nhóm nhỏ. Mỗi danh sách thêm (gõ tên), sửa, xóa, đổi thứ tự tại chỗ. Dữ liệu vẫn là Ban lãnh đạo; không đổi quyền đăng nhập của ai.

### Chốt 2026-12-27

66. **Sơ đồ tổ chức nằm trong trang Ban lãnh đạo** (thay quyết định 58, 60 và 65 về trang và menu riêng): sơ đồ ở trên, danh sách người của từng đơn vị ở dưới (Head Unit, Core Team, từng ban ngành, từng nhóm nhỏ), thêm và sửa ngay trong từng đơn vị. Người sửa được Ban lãnh đạo (`members.manage`, gồm Core Team) thêm, sửa, xóa người và đặt Trưởng Core Team; thứ tự và người phụ trách ban/nhóm vẫn chỉ Head Unit, Core Team Leader, System admin và Sub-admin (`org_chart.manage`).
67. **Sơ đồ không có tên người**, cả trên trang và trong ảnh: chỉ có khối, chức vụ, ban ngành và nhóm nhỏ. Mỗi thành viên Core Team là một ô "Core Team A, B, C…".
68. **Chức vụ của từng khối** là các vai trò ở Chức năng → Vai trò, có thêm "Khối trên sơ đồ". Có sẵn: Head Unit gồm Senior Pastor, Assistant Pastor, Co-worker Pastor; Core Team gồm Core Team Leader và Core Team. Vai trò chung "Head Unit" bỏ khi không còn ai giữ. Các ô tự chia hàng và canh giữa khi tăng số lượng.
69. **Trưởng của từng đơn vị**: mỗi ban ngành, nhóm nhỏ đặt một hoặc nhiều trưởng bằng ngôi sao trong danh sách; Core Team chỉ một; Head Unit không đặt trưởng. Chuyển sang ban/nhóm khác thì thôi làm trưởng. Chỉ là thông tin tổ chức, không đổi quyền và không đổi vai trò trong danh sách thành viên của nhóm.
70. **Thêm thành viên ban ngành và nhóm nhỏ ngay trong danh sách**: dòng cuối danh sách thành viên có ô gõ tên, vai trò và nút thêm; bỏ nút ở đầu trang và ngăn bên phải.
71. **Trang Departments và Cell groups là một bảng thành viên**: mỗi ban ngành (nhóm nhỏ) là một cột, thành viên ở dưới, thêm người ngay ở cuối cột. Thay các thẻ nhóm; nhóm đã lưu trữ vẫn là thẻ.
72. **Cảnh báo tín hữu chung email**: người sửa được tín hữu thấy cảnh báo ở Members và ở hồ sơ khi hai người trở lên có cùng email, để tự xem có bị trùng không. Hệ thống không tự gộp hay xóa.
73. **Xóa mọi hồ sơ tín hữu** (thay điều kiện "ngừng sinh hoạt từ 1 năm" và cột `inactive_since` của quyết định 24): người giữ `members.manage` xóa được bất kỳ hồ sơ nào, ở danh sách hoặc trang hồ sơ, có hộp xác nhận. Trừ hồ sơ đang gắn tài khoản admin: gắn tài khoản sang hồ sơ khác hoặc xóa người dùng trước (database tự chặn). Cột mốc, nhóm, Ban lãnh đạo mất theo; công việc mất PIC; khoản dâng, kể cả đã hủy, giữ nguyên, chỉ bỏ tên người dâng. Nhật ký ghi lại việc xóa.
74. **Sermon schedule đổi tên thành Schedule**, một trang duy nhất: bảng **Responsibility** gồm Sunday date, Preacher, Interpreter, Logistics, Welcoming. Bỏ đề tài và Kinh Thánh (dữ liệu cũ còn trong database, không hiện). Địa chỉ trang là `/admin/schedule`, địa chỉ cũ tự chuyển sang; quyền và tên bảng dữ liệu giữ `sermons`.
75. **Schedule có thêm cột Worship leader** (Dẫn thờ phượng), đứng trước Preacher.

### Chốt 2026-12-28

76. **Tài chính chỉ lưu file báo cáo** (thay quyết định 15, 26, 27): trang Tài chính là danh sách file báo cáo **theo tháng** (PDF, Excel), tải lên, tải về, sửa thông tin, xóa. **Bỏ hẳn** quỹ, tài khoản tiền, loại thu chi, sổ thu chi, người dâng, biên nhận, số dư đầu kỳ, báo cáo tự tính, cài đặt tài chính, và phần Quỹ ở Dashboard. **Đề nghị chi** giữ gửi và duyệt; bước chi chỉ là **đánh dấu đã chi** (số tiền, ngày chi). Quyền: `finance.view` xem, `finance.manage` tải lên, sửa, xóa và đánh dấu đã chi; bỏ `finance.record`, `finance.manage_funds`, `finance.manage_categories`.
77. **Chuyển động nhẹ trong trang quản trị**: mở và đóng popup, menu; dòng mới, dòng đang xóa; chuyển tab; thông báo đã lưu. Màu, chữ và bố cục giữ nguyên; tắt hết khi máy bật giảm chuyển động. Chi tiết: `docs/ui-ux/nguyen-tac.md`.
78. **Schedule có thêm cột Opening prayer** (Cầu nguyện khai lễ), đứng ngay sau ngày, trước Worship leader.
79. **Schedule có thêm phần Announcements** (Thông báo): thư viện ảnh nằm dưới bảng phân công, **chỉ có ảnh**, gắn với **từng Chúa Nhật** của tháng đang xem. Danh sách riêng, không liên quan đến Post và không lên trang công khai. Thêm (nhiều ảnh cùng lúc) và xóa: ai sửa được Schedule (`sermons.manage`); mọi người dùng admin xem (`sermons.view`). Muốn thay ảnh thì xóa rồi thêm lại.
80. **Schedule: tách Logistics, Announcements thành thẻ** (thay quyết định 79 ở phần nội dung và cách sửa).
    - **Logistics** ra khỏi bảng Responsibility, thành khung riêng ngay dưới bảng: 12 tháng của năm, mỗi tháng một người phụ trách, gõ thẳng vào ô. Tên đã gõ theo Chúa Nhật được gom vào tháng của nó.
    - **Announcements** chia 4 hoặc 5 cột theo số Chúa Nhật của tháng. Mỗi thông báo là một thẻ chữ nhật: **tiêu đề** (bắt buộc), **ngày giờ**, **địa điểm**, **ảnh** (không bắt buộc). Bấm vào thẻ để xem nội dung.
    - Mỗi thẻ thêm, sửa, chép, chuyển, xóa được; kéo thả sang Chúa Nhật khác bằng chuột. Bản chép là thẻ riêng, sửa hay xóa không ảnh hưởng thẻ gốc. Tuần cuối chép hoặc chuyển được sang Chúa Nhật đầu của tháng sau.
    - Quyền như cũ: `sermons.manage` sửa, `sermons.view` xem; không lên trang công khai.
81. **Logistics phân theo nhóm nhỏ** (thay "một người phụ trách" ở quyết định 80): mỗi tháng chọn một **nhóm nhỏ** từ danh sách, không gõ tên người. Tên đã gõ trước đây vẫn hiện ở tháng của nó cho đến khi chọn nhóm; tên trùng với một nhóm nhỏ thì tự chuyển thành nhóm đó. Nhóm đã lưu trữ chỉ còn hiện ở tháng đã chọn.

### Chốt 2026-12-29

82. **Thẻ thông báo có thêm Nội dung** (bổ sung quyết định 80): ô chữ nhiều dòng, không bắt buộc, tối đa 5000 ký tự, hiện trong popup khi bấm vào thẻ; chép thẻ thì chép cả nội dung.
83. **Tài chính chỉ liệt kê tháng đã có file** (bổ sung quyết định 76): không liệt kê sẵn các tháng, không còn xem từng năm; một danh sách chung, xếp theo năm rồi theo tháng, mới nhất ở trên.

### Chốt 2027-01-02

84. **Trạng thái chương trình chọn tay** (thay phần "tự tính" ở quyết định 35): người quản lý (`plans.manage`) chọn To Do / In Progress / Done ngay ở danh sách hoặc trang chương trình, không phụ thuộc trạng thái task. **Done thì khóa**: không sửa thông tin, khung chương trình, task và subtask, kể cả PIC; database tự chặn. Muốn sửa lại thì đổi trạng thái về To Do hoặc In Progress. Vẫn xóa được chương trình đã Done. Chương trình có sẵn giữ trạng thái đang hiện.
85. **Members gọn hơn** (thay hàng chữ cái A–Z ở quyết định 63 và nút Xác nhận ở dòng của quyết định 64): tìm và lọc trên **một dòng**, bỏ A–Z; bấm tiêu đề cột để **sắp xếp**; bút chì ở mỗi dòng mở popup **sửa nhanh** các thông tin hay đổi; Mở hồ sơ, Xác nhận đồng ý và Xóa nằm trong nút **…** cuối dòng.
86. **Gộp Departments và Cell groups thành Ministries** (Mục vụ): một mục menu, một danh sách, mỗi mục vụ giữ loại **Ban ngành** hoặc **Nhóm nhỏ** và lọc được theo loại. Thêm, đổi tên, lưu trữ, xóa cả hai loại ở đây nên bỏ mục Functions → Departments. Logistics vẫn chỉ chọn nhóm nhỏ. Dữ liệu cũ giữ nguyên, địa chỉ cũ tự chuyển sang trang mới. Mục **Ministries** ở Operation (nội dung cho public page) đổi tên thành **Ministry posts** (Bài viết mục vụ).
87. **Sơ đồ tổ chức có tên người, sửa ngay trên sơ đồ** (thay quyết định 67 và phần danh sách dưới sơ đồ ở quyết định 66, 69): tên những người giữ chức vụ nằm dưới từng ô, cả trong ảnh tải về. Nút **+** ở Head Unit, Core Team và từng mục vụ để thêm; bấm vào tên để sửa, đặt trưởng, đổi thứ tự, xóa. Head Unit, Core Team, Staff Team luôn hiện dù chưa có ai. Trong Staff Team là **mọi mục vụ đang hoạt động**, mục vụ mới tạo tự hiện và các ô tự căn hàng. Người có vai trò không thuộc khối nào hiện ở mục Khác dưới sơ đồ, chỉ khi có.
88. **Chọn tên bằng danh sách thả xuống** ở mọi chỗ chọn tín hữu hoặc người lãnh đạo (Ban lãnh đạo, thành viên mục vụ, PIC, việc con, lịch phân công, tài khoản của hồ sơ): bấm vào ô là danh sách mở ra, thấy tối đa 10 tên, còn lại cuộn hoặc gõ để tìm (không cần dấu). Chỗ nào trước đây nhận tên ngoài danh sách thì vẫn nhận.

### Chốt 2026-12-24

- **Sub-admin (Quản trị viên phụ)**: trách nhiệm mới, gắn thêm vào bất kỳ chức vụ nào. Có mọi quyền của System admin, kể cả mời, sửa, xóa người dùng và giao trách nhiệm Sub-admin, **nhưng không đứng trên System admin**: không giao hay gỡ System admin (kể cả cho chính mình), không sửa và không xóa tài khoản của System admin. Quyền tách riêng là `users.manage_admins`, chỉ System admin có; database tự chặn. Hệ thống luôn phải còn ít nhất một **System admin** (Sub-admin không tính).
