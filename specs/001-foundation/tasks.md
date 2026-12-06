# 001: Nền tảng: Tasks

> Spec: [spec.md](spec.md) · Plan: [plan.md](plan.md) (cả hai đã duyệt)
> Cập nhật: 2026-12-03 · Đang thực hiện

## Cách dùng

- Làm **theo thứ tự**. Mỗi task là một PR nhỏ (hoặc một commit khi chưa có CI).
- Chỉ đánh dấu `[x]` khi **tiêu chí hoàn thành** đạt và test liên quan chạy qua.
- Phát hiện spec hoặc plan sai: dừng lại, sửa spec hoặc plan trước, rồi mới làm tiếp.
- **Cần** cho biết task đó phụ thuộc dịch vụ bên ngoài nào. Không ghi gì nghĩa là chỉ cần máy local (Docker đang chạy).

## Chuẩn bị dịch vụ theo thời điểm

| Khi bắt đầu | Bạn cần chuẩn bị |
|---|---|
| T002 | Mở Docker Desktop |
| T007 | Google Cloud: OAuth client (redirect `http://127.0.0.1:54321/auth/v1/callback`) |
| T027 | GitHub: repo (chuyển public 2026-12-05 để bật bảo vệ nhánh) |
| T029 | Supabase staging (đã có), Resend (đăng ký bằng email của bạn), Google Cloud: thêm redirect URI của staging |
| T030 | Vercel: đăng ký bằng GitHub |
| T031 | Supabase production (đã có), Google Cloud: thêm redirect URI của production |

---

## A. Khung dự án

- [x] **T001: Khởi tạo repo và Next.js**
  - `git init`, `.gitignore` (gồm `.env*` trừ `.env.example`), tạo Next.js (App Router, TypeScript strict, Tailwind, ESLint, thư mục `src/`) bằng pnpm, thêm Prettier.
  - Script `pnpm lint`, `pnpm typecheck`, `pnpm format`.
  - **Hoàn thành khi**: `pnpm dev` chạy được; `pnpm lint` và `pnpm typecheck` qua.

- [x] **T002: Supabase local**
  - Thêm Supabase CLI làm dev dependency, `supabase init`.
  - `config.jsonc` (Supabase CLI 3 thay `config.toml` bằng `config.jsonc`): tắt đăng ký công khai, OTP 6 số, hạn 10 phút, redirect URL local, `[db.seed] sql_paths = ["../fake-data/seed/*.sql"]`.
  - Script `pnpm db:start`, `pnpm db:reset`, `pnpm db:test`.
  - **Hoàn thành khi**: `pnpm db:start` chạy; mở được Supabase Studio và Mailpit ở máy.

- [x] **T003: Thư mục `fake-data/`**
  - Tạo `fake-data/{seed,fixtures,imports}/` và `fake-data/README.md` (quy tắc: mọi dữ liệu giả ở đây, email đuôi `@vision-fake.test`, UUID cố định).
  - **Hoàn thành khi**: `pnpm db:reset` chạy không lỗi với thư mục seed (đang rỗng).

- [x] **T004: Khung kiểm thử**
  - Vitest (`tests/unit/`), Playwright (`tests/e2e/`), pgTAP (`supabase/tests/`), mỗi loại một test mẫu.
  - Helper Playwright đọc email từ Mailpit (dùng cho đăng nhập bằng mã).
  - **Hoàn thành khi**: `pnpm test`, `pnpm test:e2e`, `pnpm db:test` đều chạy qua.

## B. Kiểm chứng sớm (spike)

Kết quả của mỗi spike ghi vào mục 9 của `plan.md`. Nếu phải dùng phương án dự phòng thì cập nhật plan trước khi làm tiếp.

- [x] **T005: Spike `proxy.ts` (next-intl và Supabase SSR)**
  - Một `proxy.ts` xử lý: i18n cho trang công khai (`/` tiếng Anh, `/vi` tiếng Việt), làm mới phiên Supabase, chuyển `/admin/*` về `/admin/login` khi chưa đăng nhập.
  - **Hoàn thành khi**: `/` và `/vi` hiển thị đúng ngôn ngữ; `/fr` trả 404; `/admin` chuyển về login; test e2e cho các trường hợp này.

- [x] **T006: Spike email song ngữ**
  - Mẫu `invite` và `magic_link` trong `supabase/templates/`, dùng `{{ if eq .Data.locale "vi" }}`.
  - Mời thử 2 tài khoản (locale `en`, `vi`) ở local, xem email trong Mailpit.
  - Mẫu email phải có **mã 6 số** (`{{ .Token }}`): mẫu mặc định của Supabase chỉ có đường dẫn. Thêm vào `tests/e2e/mailpit.spec.ts` bước đọc mã bằng `extractOtp()`.
  - **Hoàn thành khi**: mỗi người nhận đúng ngôn ngữ. Nếu không được: ghi quyết định chuyển sang Auth Hook "Send Email" vào plan.

- [x] **T007: Spike đăng nhập Google khi đã tắt đăng ký**
  - Cấu hình Google provider ở local (client secret đọc từ `.env.local`).
  - Thử 3 trường hợp: email đã mời đăng nhập Google; người đó đăng nhập bằng mã email (phải là **cùng** tài khoản); email Google chưa mời (phải bị chặn).
  - **Hoàn thành khi**: cả 3 đúng như mong đợi, hoặc đã ghi quyết định dùng Auth Hook "Before User Created" vào plan.
  - **Cần**: Google Cloud.

## C. Database

- [x] **T008: Bảng tra cứu và quyền**
  - Migration: `positions`, `responsibilities`, `permissions`, `position_permissions`, `responsibility_permissions` kèm dữ liệu khởi tạo (plan 3.2). Bật RLS, chỉ cho đọc.
  - Hàm trigger dùng chung `public.set_updated_at()` được tạo ở đây (các bảng này đã cần); T009 dùng lại. Quyền bảng (GRANT) khớp với policy: `anon` không có quyền gì, `authenticated` chỉ `SELECT`.
  - **Hoàn thành khi**: pgTAP xác nhận đủ 4 chức vụ, 5 nhiệm vụ, 4 quyền và cách gán quyền đúng bảng trong plan.

- [x] **T009: Hồ sơ người dùng, chức danh, nhiệm vụ**
  - Migration: `profiles`, `user_responsibilities`, `titles` (10 chức danh), `user_titles`; trigger `updated_at`; FK `on delete restrict` cho chức danh. Bật RLS (chưa có policy nào: mặc định chặn hết).
  - **Hoàn thành khi**: `pnpm db:reset` qua; pgTAP xác nhận cấu trúc và ràng buộc (locale, status, chức danh đang gán không xóa được).

- [x] **T010: Dữ liệu giả**
  - `fake-data/seed/01-users.sql`, `02-titles.sql`: tài khoản trong `auth.users` và `profiles`. Có ít nhất: 1 người cho mỗi chức vụ, 1 người cho mỗi nhiệm vụ, 1 Staff chưa có nhiệm vụ, 1 người bị vô hiệu hóa, 1 người có nhiều nhiệm vụ.
  - `fake-data/fixtures/users.ts`: danh sách UUID và email để test tham chiếu.
  - **Hoàn thành khi**: `pnpm db:reset` nạp đủ dữ liệu giả; README trong `fake-data/` mô tả từng tài khoản.

- [x] **T011: Hàm quyền**
  - `my_permissions()`, `has_permission()`, `activate_current_user()` (plan 3.3).
  - `activate_current_user()` trả về trạng thái của người dùng (`active`, `disabled` hoặc null khi chưa có hồ sơ) để callback ở T018 chặn tài khoản bị vô hiệu hóa. `anon` không gọi được cả ba hàm.
  - **Hoàn thành khi**: pgTAP, với từng tài khoản giả, `my_permissions()` trả đúng quyền; người bị vô hiệu hóa và người `invited` nhận về rỗng.

- [x] **T012: RLS**
  - Policy cho mọi bảng theo plan 3.4; trigger chặn người dùng tự sửa cột khác `locale`, `full_name` trên profile của mình.
  - **Hoàn thành khi**: pgTAP cho từng tài khoản giả: đọc/ghi đúng phần được phép, bị chặn phần còn lại; người dùng không tự đổi được chức vụ hay trạng thái của mình; `anon` không đọc được gì.

- [x] **T013: Nhật ký thao tác**
  - Schema `audit`, bảng `audit.log`, hàm `audit.log_change()`, chặn UPDATE/DELETE; gắn trigger vào `profiles`, `user_responsibilities`, `user_titles`, `titles`. RLS: đọc cần `audit.view`.
  - **Hoàn thành khi**: pgTAP: thay đổi trên 4 bảng sinh đúng dòng nhật ký (người thực hiện, dữ liệu trước/sau); không sửa/xóa được nhật ký; chỉ người có `audit.view` đọc được.

- [x] **T014: Giữ lại ít nhất một người quản lý**
  - Constraint trigger `ensure_user_manager_remains()` trên `profiles` và `user_responsibilities`.
  - Kiểm tra hoãn tới cuối transaction (cho phép bàn giao trong một thao tác) và chỉ chạy khi thay đổi lấy đi `users.manage` của một người. Mã lỗi `VEC01` để giao diện (T023) hiện thông báo dễ hiểu.
  - **Hoàn thành khi**: pgTAP: gỡ hoặc vô hiệu hóa người quản lý cuối cùng bị chặn; khi còn người khác thì được phép.

## D. Ứng dụng

- [x] **T015: Giao diện nền**
  - `src/styles/tokens.css` (navy, vàng, vàng đậm cho chữ đạt WCAG AA, màu trung tính, font có đủ dấu tiếng Việt); khởi tạo shadcn/ui.
  - `Logo.tsx` (nền sáng, nền tối, chỉ có hình); favicon rút gọn (`icon.svg`, `apple-icon.png`).
  - **Hoàn thành khi**: trang thử hiển thị logo, màu, chữ tiếng Việt đúng; không có mã màu viết cứng trong component.

- [x] **T016: i18n hoàn chỉnh**
  - `messages/en.json`, `vi.json`; merge `vi` lên `en` để chuỗi thiếu hiển thị tiếng Anh.
  - Admin chọn ngôn ngữ theo `profiles.locale` → cookie → `en`; định dạng ngày giờ, số với múi giờ `Asia/Ho_Chi_Minh`.
  - `scripts/check-i18n.ts` (lỗi khi `vi` có key lạ, cảnh báo khi thiếu key).
  - **Hoàn thành khi**: unit test cho merge và check-i18n; xóa thử một key trong `vi.json` thì giao diện hiện tiếng Anh.

- [x] **T017: Supabase client và kiểm tra quyền ở server**
  - `lib/supabase/server.ts` đã có từ T016 (cần để đọc `profiles.locale`); T017 thêm `browser.ts`, `admin.ts`. `lib/supabase/{server,browser,admin}.ts` (`admin.ts` có `import "server-only"`); `getCurrentUser()` cache theo request; `requirePermission()`, `can()`.
  - **Hoàn thành khi**: unit test cho `requirePermission`/`can`; build báo lỗi nếu import `admin.ts` từ component phía client.
  - *Ghi chú (2026-12-04)*: thêm `checkPermission()` + `deniedResponse()` cho route handler (401/403); kiểu DB sinh bằng `pnpm db:types` vào `src/lib/supabase/database.types.ts`; `i18n/request.ts` đọc ngôn ngữ qua `getCurrentUser()` (một lượt truy vấn mỗi request). Đã thử: client component import `admin.ts` → `next build` lỗi `'server-only' cannot be imported from a Client Component module`. Trang `/admin/forbidden` làm ở T019.

- [x] **T018: Đăng nhập và đăng xuất**
  - `/admin/login`: nhập email → luôn hiện cùng một thông báo → nhập mã; nút Google; chuyển ngôn ngữ trên trang login.
  - `/admin/auth/callback`: đổi code lấy phiên, `activate_current_user()`, chặn tài khoản bị vô hiệu hóa.
  - Đăng xuất.
  - **Hoàn thành khi**: e2e: đăng nhập bằng mã (đọc từ Mailpit); email chưa mời hiện cùng thông báo và không tạo tài khoản; mã sai, hết hạn báo lỗi; tài khoản bị vô hiệu hóa không vào được; đăng xuất về trang login.
  - *Ghi chú (2026-12-04)*: `tests/e2e/login.spec.ts` (9 test × 2 khổ màn hình). "Mã hết hạn" được kiểm bằng mã đã dùng hoặc đã bị mã mới thay thế: Supabase trả cùng một lỗi (`otp_expired`) cho mọi trường hợp này. Thêm test cho: đường dẫn trong email, tài khoản bị ban (mã bị từ chối như mã sai), tài khoản Auth không có hồ sơ, lỗi `signup_disabled` ở callback. Nút đăng xuất tạm đặt ở trang tổng quan; T019 chuyển vào header. Helper tạo tài khoản thử: `tests/e2e/helpers/test-users.ts`.

- [x] **T019: Khung admin**
  - Layout `(protected)`: kiểm tra phiên, trạng thái, `admin.access`; sidebar dựng theo quyền, thu gọn trên điện thoại; header (tên, chuyển ngôn ngữ, đăng xuất); trang tổng quan trống; `/admin/forbidden`; thông báo "chưa được giao nhiệm vụ" cho Staff không có nhiệm vụ.
  - **Hoàn thành khi**: e2e: mỗi tài khoản giả thấy đúng menu; gõ URL không đủ quyền ra trang forbidden; Staff không có nhiệm vụ thấy thông báo; bố cục đúng ở khổ điện thoại.
  - *Ghi chú (2026-12-04)*: `requireActiveUser()` mới: chưa đăng nhập → login; hồ sơ bị vô hiệu hóa hoặc không có hồ sơ → `/admin/auth/sign-out?reason=…` (route handler đăng xuất rồi về login kèm lý do), áp dụng ở **mỗi lần tải trang và mỗi lần bấm menu**. `requirePermission()` gọi nó trước. `/admin/forbidden` nằm trong `(protected)` để có menu và nút đăng xuất. Trang users, titles, audit-log, account là trang tạm (kiểm tra quyền đã đúng, nội dung làm ở T020–T025). Menu khai báo ở `components/admin/nav-items.ts`. Nút chuyển ngôn ngữ ở header lưu `profiles.locale`, cookie và `user_metadata.locale` (T020 dùng lại). Test: `tests/e2e/admin-shell.spec.ts`, `tests/unit/nav-items.test.ts`. `signInAs()` thử đăng nhập trước, chỉ đặt lại mật khẩu thử khi cần (tránh lỗi khi hai test chạy song song cùng tài khoản giả).

- [x] **T020: Trang cá nhân**
  - Sửa họ tên, chọn ngôn ngữ (lưu `profiles.locale` và cookie).
  - **Hoàn thành khi**: e2e: đổi sang tiếng Việt thì toàn bộ admin chuyển ngôn ngữ, đăng nhập lại vẫn giữ.
  - *Ghi chú (2026-12-04)*: trang `/admin/account` cũng hiển thị (chỉ đọc) email, chức vụ, nhiệm vụ, chức danh theo ngôn ngữ đang dùng. Đổi ngôn ngữ lưu cả `user_metadata.locale` (S1.2): e2e xác nhận email mã đăng nhập sau đó đến bằng tiếng Việt. Form đầu tiên dùng react-hook-form + zod: schema dùng chung ở `lib/validation/account.ts`, server action kiểm tra lại. Giá trị mặc định có sẵn trong HTML từ server (không trống trước khi hydrate). Lưu hồ sơ của chính mình qua `saveOwnProfile()` (`lib/auth/account.ts`), dùng chung với nút đổi ngôn ngữ ở header. Test: `tests/e2e/account.spec.ts`, `tests/unit/account-schema.test.ts`; helper đăng nhập bằng mã chuyển sang `tests/e2e/helpers/login.ts`.

- [x] **T021: Danh sách người dùng**
  - Bảng người dùng: họ tên, email, chức danh, chức vụ, nhiệm vụ, trạng thái; lọc theo chức danh, chức vụ, nhiệm vụ, trạng thái. Cần `users.manage`.
  - **Hoàn thành khi**: e2e: bộ lọc đúng; người không có `users.manage` không vào được.
  - *Ghi chú (2026-12-04)*: bộ lọc nằm trên URL (`?title=&position=&responsibility=&status=`, form GET, chạy được không cần JavaScript); giá trị lạ bị bỏ qua. Đọc toàn bộ danh sách bằng phiên người dùng (RLS) rồi lọc ở server bằng hàm thuần `lib/users/filter.ts` (dưới 300 người); sắp xếp theo tên theo ngôn ngữ đang dùng. Chức danh đã ẩn vẫn lọc được, có ghi "(đã ẩn)". Trên điện thoại hiện dạng thẻ thay cho bảng (bảng rộng làm mất cột Trạng thái). Test: `tests/e2e/users.spec.ts`, `tests/unit/user-filter.test.ts`.

- [x] **T022: Mời người dùng**
  - Form (zod): họ tên, email, ngôn ngữ, chức danh (nhiều), chức vụ (một, bắt buộc chọn tay), nhiệm vụ (nhiều). Server action theo plan 4.2, gồm bước bù trừ khi lỗi. Báo trùng email.
  - **Hoàn thành khi**: e2e: mời → email trong Mailpit đúng ngôn ngữ → người được mời đăng nhập được, trạng thái chuyển `active`; mời trùng email bị báo lỗi; nhật ký ghi đúng người mời.
  - *Ghi chú (2026-12-04)*: **đổi so với plan ban đầu** (plan 4.2 và mục 9, S4.1): email mời dẫn tới trang đăng nhập thay vì đường dẫn kèm token, và email được đánh dấu xác nhận ngay khi mời, vì Supabase không gửi mã cho người chưa xác nhận khi đã tắt đăng ký, còn đường dẫn mời chỉ có hạn 10 phút. Trang `/admin/users/invite` (nút "Mời người dùng" ở danh sách); chức vụ không có giá trị mặc định; chỉ hiện chức danh chưa ẩn. Test: `tests/e2e/invite.spec.ts` (mời tiếng Việt → email → đăng nhập bằng mã → `active`; nhật ký ghi người mời cho hồ sơ và từng gán; trùng email kể cả khác chữ hoa; bù trừ khi lưu lỗi; bắt buộc chọn chức vụ; quyền), `tests/unit/invite-schema.test.ts`.

- [x] **T023: Sửa và vô hiệu hóa người dùng**
  - Sửa chức danh, chức vụ, nhiệm vụ; vô hiệu hóa (có hộp xác nhận) và kích hoạt lại; thông báo dễ hiểu khi chạm luật "người quản lý cuối cùng".
  - **Hoàn thành khi**: e2e: đổi nhiệm vụ thì menu của người đó thay đổi ở lần tải trang tiếp theo; người bị vô hiệu hóa đang mở trang bị đăng xuất ở thao tác tiếp theo; không gỡ được người quản lý cuối cùng.
  - Xong 2026-12-04. Thêm migration `update_user_access` (sửa trong một transaction, plan mục 9 S5.1) kèm pgTAP. Sửa `requireActiveUser()` cho server action (S5.2). Thêm project Playwright `exclusive` cho test luật người quản lý cuối cùng (S5.3).

- [x] **T024: Quản lý chức danh**
  - Danh sách, thêm, sửa tên Anh/Việt và viết tắt, sắp xếp, ẩn/hiện. Chức danh đang gán không có nút xóa. Cần `titles.manage`.
  - **Hoàn thành khi**: e2e cho thêm, sửa, ẩn; chức danh ẩn không xuất hiện khi gán mới nhưng vẫn hiển thị với người đang giữ.
  - Xong 2026-12-04. Thêm migration `manage_titles` (`title_holder_counts()`, `move_title()`) kèm pgTAP. Mã chức danh tạo từ tên tiếng Anh (plan mục 4.2).

- [x] **T025: Trang nhật ký thao tác**
  - Danh sách có phân trang; lọc theo người thực hiện, loại hành động, bảng, khoảng thời gian; xem chi tiết trước/sau. Cần `audit.view`.
  - **Hoàn thành khi**: e2e: thao tác ở T022–T024 hiện trong nhật ký; bộ lọc đúng; người không có quyền không vào được.
  - Xong 2026-12-04. Thêm migration `read_audit_log` (ba hàm chỉ đọc, kiểm tra `audit.view`) kèm pgTAP (plan mục 3.4).

- [x] **T026: Khung trang công khai**
  - Layout (header có logo và nút chuyển ngôn ngữ, footer), trang chủ tạm (tên Hội Thánh và câu tầm nhìn bằng cả hai ngôn ngữ), `<html lang>`, hreflang, tiêu đề theo ngôn ngữ, trang 404.
  - **Hoàn thành khi**: e2e: chuyển ngôn ngữ giữ nguyên trang; thẻ `lang` và hreflang đúng.
  - Xong 2026-12-05. Hreflang và canonical dùng `NEXT_PUBLIC_SITE_URL` (đặt cho từng môi trường ở T030). Plan mục 5.

## E. CI và deploy

- [x] **T027: GitHub và CI**
  - Tạo repo, push code (repo private lúc đầu, chuyển public 2026-12-05 để bật bảo vệ nhánh: plan mục 8). Workflow theo plan mục 8: lint → typecheck → check-i18n → Vitest → Supabase local + pgTAP → build → Playwright. Bật branch protection cho `main`.
  - **Hoàn thành khi**: một PR thử chạy CI qua; PR làm hỏng test thì không merge được.
  - **Cần**: GitHub.
  - Xong 2026-12-05. `.github/workflows/ci.yml` (plan mục 8); e2e chạy trên bản build, lộ ra và đã sửa 4 khác biệt (plan mục 9, S6.1–S6.4). Repo chuyển public để bật bảo vệ nhánh: `main` chỉ nhận PR đã qua job "Lint, test and build", áp dụng cả admin. PR #1 qua CI và đã merge; PR #2 (cố tình hỏng unit test) bị CI báo lỗi và GitHub chặn merge, đã đóng.

- [x] **T028: Script vận hành**
  - `pnpm bootstrap:admin <email> "<họ tên>"`: tạo tài khoản quản trị đầu tiên (chức vụ do người chạy chọn, nhiệm vụ `system_admin`). Email truyền vào lúc chạy, không lưu trong repo.
  - `scripts/check-no-fake-data.ts`: báo lỗi nếu database đích có email `@vision-fake.test`.
  - **Hoàn thành khi**: chạy được với Supabase local; unit test cho phần kiểm tra tham số.
  - Xong 2026-12-05. Hai script là `.mts` như các script khác (`scripts/bootstrap-admin.mts`, `scripts/check-no-fake-data.mts`, phần dùng chung `scripts/ops.mts`). Bắt buộc `--position` (không có mặc định). Database đích và bước xác nhận: plan mục 3.2. Test: `tests/unit/ops-scripts.test.ts`, `tests/e2e/bootstrap-admin.spec.ts` (tạo xong đăng nhập được, vào được trang người dùng, chức danh, nhật ký).

- [x] **T029: Staging**
  - Supabase staging: tắt đăng ký, redirect URL, Google provider, SMTP Resend (chế độ thử nghiệm), mẫu email (dán tay tiêu đề và nội dung từ `supabase/templates/`, xem plan mục 9; mẫu mời đã đổi ở T022). Site URL phải đúng địa chỉ của môi trường: email mời dẫn tới `{Site URL}/admin/login`. Đẩy migration và seed bằng `--db-url`. Thêm `STAGING_DATABASE_URL` vào GitHub Secrets.
  - **Hoàn thành khi**: staging có schema và dữ liệu giả; bạn nhận được email mã đăng nhập ở hộp thư của mình.
  - Xong 2026-12-05. Staging: 9 migration và dữ liệu giả (`supabase db reset --db-url`, lúc staging còn trống); mọi bảng bật RLS; tài khoản giả không có mật khẩu. Dashboard: tắt đăng ký, Google, SMTP Resend (`onboarding@resend.dev`), hai mẫu email, mã 6 số hạn 600 giây (mặc định trên cloud là 8 số: plan mục 9, S7.1), Site URL tạm `http://localhost:3000` (đổi ở T030). Tài khoản System admin của người dùng tạo bằng `bootstrap:admin`; nhận email mã đăng nhập tiếng Việt, đăng nhập qua app chạy ở máy nối với staging (S7.4), trạng thái chuyển `active`. `STAGING_DATABASE_URL` đã có trong GitHub Secrets.
  - **Cần**: Supabase staging, Resend, Google Cloud.

- [x] **T030: Vercel**
  - Nối repo; biến môi trường Preview (staging) và Production (production), gồm `NEXT_PUBLIC_SITE_URL` đúng địa chỉ của môi trường (dùng cho hreflang, canonical); xác nhận lại điều khoản gói Hobby.
  - **Hoàn thành khi**: mỗi PR có link preview chạy với staging; đăng nhập trên preview được.
  - Xong 2026-12-06. Gói Hobby (roadmap mục 9). `NEXT_PUBLIC_SITE_URL` tự lấy theo bản deploy (`src/lib/site-url.ts`), không cần đặt trên Vercel. Biến Production đặt ở T031. Thử trên preview của PR #6: đăng nhập bằng mã email với staging được. Ghi chú cài đặt: plan mục 7.
  - **Cần**: Vercel.

- [x] **T031: Production**
  - Cấu hình Auth production như staging (SMTP Resend chế độ thử nghiệm cho đến khi có tên miền). Workflow deploy: `supabase db push --db-url $PROD_DATABASE_URL` → Vercel → `check-no-fake-data`. Chạy `bootstrap:admin` với email của bạn.
  - Checklist kiểm tra tay: đăng nhập Google và mã email trên staging và production.
  - **Hoàn thành khi**: bạn đăng nhập được vào admin production; `check-no-fake-data` qua.
  - Xong 2026-12-06. `.github/workflows/deploy.yml`: mỗi lần merge vào `main`, `supabase db push` lên production (không seed) rồi kiểm tra không có tài khoản giả; secret `PROD_DATABASE_URL` trong GitHub environment `production` (chỉ `main`). Lần chạy đầu: 9 migration, 0 dữ liệu giả. Vercel production build lỗi lần đầu vì `NEXT_PUBLIC_SITE_URL` thiếu `https://` (đã xóa biến; `site-url.ts` giờ tự thêm). System admin của người dùng tạo bằng `bootstrap:admin`, đăng nhập bằng mã email được, trạng thái `active`; `check-no-fake-data` lên production: OK. Ghi chú: Vercel deploy song song với job migrate (plan mục 8); trang admin chậm, để tối ưu sau (plan mục 9, S8.1).
  - **Cần**: Supabase production, Google Cloud.

- [x] **T032: Tài liệu**
  - README: cài đặt, chạy local, biến môi trường, quy trình deploy, cách chạy `bootstrap:admin`, checklist kiểm tra tay.
  - Điền mục "Commands" trong `CLAUDE.md`. Cập nhật trạng thái feature 001 trong roadmap.
  - **Hoàn thành khi**: làm theo README trên một bản clone mới chạy được dự án.
  - Xong 2026-12-06. `README.md` (tiếng Việt, cho người phát triển): cài đặt, chạy local, kiểm tra, môi trường và biến, quy trình PR và deploy, cập nhật staging, script vận hành, cấu hình Supabase trên cloud, checklist kiểm tra tay. Đã làm theo README trên bản clone mới từ GitHub: 142 unit, 237 pgTAP, 185 e2e, build đều qua. Phát hiện: Node 26 không kèm `corepack` (README hướng dẫn cài pnpm 12 bằng npm); tài khoản thật trong database local làm hỏng test đếm tài khoản giả (README ghi `pnpm db:reset`).

- [x] **T033: Tăng tốc trang admin** (bổ sung 2026-12-06, plan mục 9, S8.1)
  - `vercel.json`: `"regions": ["sin1"]` để function chạy ở Singapore, cạnh Supabase.
  - `loading.tsx` cho `(protected)`: khung chờ (skeleton) có nhãn i18n, để chuyển trang thấy phản hồi ngay.
  - Đo trước và sau trên preview và production: `x-vercel-id` (phải có `sin1`), thời gian phản hồi.
  - **Hoàn thành khi**: `x-vercel-id` trên production có `sin1`; thời gian tải trang admin giảm rõ (ghi số đo vào plan S8.1); CI qua; bạn thấy trang admin nhanh hơn.
  - **Cần**: Vercel (merge vào `main` để production nhận region mới).
  - Tiến độ 2026-12-06: đã thêm `vercel.json` (`sin1`, có unit test giữ giá trị này), `(protected)/loading.tsx` (khung chờ, nhãn `Admin.loading` Anh/Việt). Lint, typecheck, i18n, 147 unit, e2e trên bản build (185 qua) đều qua. Số đo trước, trên production: route chạy server `/admin/auth/callback` có `x-vercel-id` `hkg1::iad1::…`, khoảng 0,45 s cho một redirect không gọi Supabase. Còn lại: đo trên preview của PR rồi trên production sau khi merge.
  - Xong 2026-12-06. Preview PR #10 (region `sin1`): chuyển tab trong admin khoảng 300–600 ms, trước đó trên production gần 3 s. Bạn xác nhận nhanh hơn. Production nhận region mới khi merge.

---

## Đối chiếu user story

| User story | Tasks |
|---|---|
| US1 Đăng nhập | T002, T005, T007, T011, T018 |
| US2 Mời, gán chức danh/chức vụ/nhiệm vụ | T009, T014, T021–T024 |
| US3 Phân quyền | T008, T011, T012, T017, T019 |
| US4 Nhật ký | T013, T025 |
| US5 Admin song ngữ | T006, T015, T016, T019, T020 |
| US6 Trang công khai song ngữ | T005, T016, T026 |
| US7 Môi trường & deploy | T001–T004, T010, T027–T033 |
