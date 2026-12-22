# Phát triển

Cho người viết code trong repo này. Cài đặt nhanh: [`README.md`](../../README.md#bắt-đầu). Quy tắc chi tiết cho người và AI agent: [`CLAUDE.md`](../../CLAUDE.md). Phạm vi và tính năng: [`docs/specs/spec-structure.md`](../specs/spec-structure.md) (chỉ làm những gì spec ghi).

## Mục lục

1. [Cài đặt theo hệ điều hành](#1-cài-đặt-theo-hệ-điều-hành)
2. [Lệnh và biến môi trường](#2-lệnh-và-biến-môi-trường)
3. [Database và migration](#3-database-và-migration)
4. [Thêm hoặc sửa một trang admin](#4-thêm-hoặc-sửa-một-trang-admin)
5. [Kiểm thử](#5-kiểm-thử)
6. [Quy trình đóng góp](#6-quy-trình-đóng-góp)
7. [Quy ước](#7-quy-ước)
8. [Sự cố hay gặp](#8-sự-cố-hay-gặp)
9. [Dùng AI agent (Claude Code, Cursor, Antigravity...)](#9-dùng-ai-agent-claude-code-cursor-antigravity)

## 1. Cài đặt theo hệ điều hành

Cần: Node.js 26, pnpm 12 (trường `packageManager` trong `package.json`), Docker, Git. Repo được viết và kiểm tra trên **macOS và Linux** (CI chạy Ubuntu). Script trong `package.json` và `scripts/` dùng cú pháp shell Unix.

### macOS

- Node 26 (từ nodejs.org, Homebrew, `fnm` hoặc `nvm`), rồi `npm install -g pnpm@12`.
- Docker Desktop (hoặc OrbStack) đang chạy.

### Linux (Ubuntu/Debian...)

- Node 26 qua `fnm` hoặc `nvm`, rồi `npm install -g pnpm@12`.
- Docker Engine; cho tài khoản của bạn chạy Docker không cần `sudo`: `sudo usermod -aG docker $USER`, rồi đăng xuất và đăng nhập lại (Supabase CLI gọi Docker trực tiếp).
- Thư viện hệ thống cho trình duyệt của Playwright: `pnpm exec playwright install-deps chromium` (hỏi mật khẩu `sudo`; `pnpm dev:setup` chỉ cài trình duyệt).

### Windows: dùng WSL2

**Không chạy repo trực tiếp trên Windows** (PowerShell, cmd): vài script gọi `pnpm` hay dùng chuyển hướng `</dev/null` theo kiểu Unix, và Git trên Windows có thể đổi kiểu xuống dòng làm `pnpm format:check` báo lỗi khắp nơi. Làm toàn bộ trong WSL2, giống hệt Linux:

1. PowerShell (quyền Administrator): `wsl --install -d Ubuntu`, khởi động lại máy, mở Ubuntu và tạo tài khoản.
2. Docker: cài **Docker Desktop**, bật _Settings → Resources → WSL integration_ cho Ubuntu (hoặc cài Docker Engine ngay trong Ubuntu như phần Linux). Kiểm tra trong Ubuntu: `docker ps` chạy được.
3. Trong Ubuntu, làm theo phần [Linux](#linux-ubuntudebian) ở trên (Node, pnpm, Playwright).
4. **Clone vào ổ của Linux** (ví dụ `~/code/vec-site`), **không** vào `/mnt/c/...`: ổ Windows qua WSL rất chậm, `pnpm dev` không nhận thay đổi file, và kiểu xuống dòng dễ sai. Dùng Git của Ubuntu, không dùng Git for Windows trên thư mục này.
5. Mở code bằng VS Code với extension **WSL** (`code .` trong Ubuntu). Trình duyệt Windows mở được `http://localhost:3000`, Studio, Mailpit như bình thường (WSL2 tự chuyển cổng).

Sau đó: `pnpm install && pnpm dev:setup && pnpm dev` ([`README.md`](../../README.md#cài-đặt) giải thích từng bước của `dev:setup`).

## 2. Lệnh và biến môi trường

Bảng lệnh thường dùng: [`README.md`](../../README.md#lệnh-thường-dùng). Danh sách đầy đủ, kể cả script vận hành: mục "Commands" trong [`CLAUDE.md`](../../CLAUDE.md). Script chạy trên staging và production: [`deployment.md`](deployment.md#4-script-vận-hành).

Ở máy chỉ cần `.env.local`, do `pnpm dev:setup` (hoặc `pnpm env:local`) ghi từ Supabase local trên chính máy đó; không xin file này của người khác. Supabase local đổi khóa thì `pnpm dev:setup --force-env`. Mẫu và giải thích từng biến: [`.env.example`](../../.env.example); biến trên Vercel và GitHub: [`deployment.md`](deployment.md). `supabase/.env` (Google OAuth cho Supabase local) do `pnpm dev:setup` tạo với giá trị tạm. Không bao giờ commit file `.env*` nào khác `.env.example`.

## 3. Database và migration

Mọi thay đổi schema đi qua migration trong `supabase/migrations/`, không sửa tay trên dashboard. Chi tiết (RLS, quyền, audit, pgTAP): skill [`db-table`](../../.claude/skills/db-table/SKILL.md).

```bash
pnpm exec supabase migration new add_something   # tạo supabase/migrations/<thời điểm>_add_something.sql
# viết SQL: bảng + RLS + policy + grant (+ trigger audit), và một file test supabase/tests/NN-*.test.sql
pnpm exec supabase migration up                  # áp migration mới, GIỮ dữ liệu local
pnpm db:test                                     # pgTAP
pnpm db:types                                    # sinh lại src/lib/supabase/database.types.ts
```

- **Không sửa hay xóa migration cũ**: chúng đã chạy trên staging và production. Cần đổi thì viết migration mới.
- `pnpm db:reset` dựng lại database từ đầu và nạp dữ liệu giả trong `fake-data/seed/`: nhanh và sạch, nhưng **xóa mọi dữ liệu local** (kể cả danh sách bạn đã nhập để thử). Còn muốn giữ dữ liệu thì dùng `migration up`.
- Dữ liệu giả chỉ thêm vào `fake-data/seed/`, không bao giờ có tên hay email thật.

## 4. Thêm hoặc sửa một trang admin

Làm theo skill [`admin-page`](../../.claude/skills/admin-page/SKILL.md). Tóm tắt:

- Trang nằm dưới `src/app/(admin)/admin/(protected)/...`, có `export const instant = false` (bắt buộc với Cache Components) và gọi `requirePermission()` (hoặc `requireActiveUser()`). Server action cũng kiểm tra quyền, không chỉ ẩn nút.
- Dùng component dùng chung (`PageHeader`, `DataTableCard`, `StatusBadge`, `NativeSelect`...; xem `/admin/style-guide`), màu từ token trong `src/styles/tokens.css`.
- Mọi chữ qua next-intl, có đủ `messages/en.json` và `messages/vi.json` (`pnpm check:i18n`).
- Mục menu ở `src/components/admin/nav-items.ts`.
- Cập nhật tài liệu cùng PR: `docs/ui-ux/*.md` rồi `pnpm docs:ui`; `docs/testing/` (đặc tả chức năng, test case) khi tính năng đổi.

## 5. Kiểm thử

Dự án không có unit test. Trước khi mở PR:

```bash
pnpm format:check && pnpm lint && pnpm typecheck && pnpm check:i18n
pnpm db:test     # pgTAP: quyền và RLS (supabase/tests)
pnpm test:e2e    # Playwright (tests/e2e), tự chạy pnpm dev
```

Cả hai lệnh cuối cần Supabase local. CI chạy e2e trên **bản build**, khác chế độ dev ở vài chỗ. Chạy giống CI:

```bash
pnpm build && CI=1 E2E_PORT=3100 pnpm test:e2e
```

- Một file hoặc một test: `pnpm exec playwright test tests/e2e/people.spec.ts -g "tên test"`.
- Các file `*.exclusive.spec.ts` (đổi tài khoản giả dùng chung) chạy sau cùng, và **chỉ chạy khi mọi test desktop và mobile đã qua**. Nếu có test khác đỏ, chúng bị bỏ qua: chạy riêng bằng `pnpm exec playwright test --project exclusive --no-deps`.
- Test đếm dữ liệu giả (ví dụ "13 people") chỉ đúng khi database local chỉ có dữ liệu giả.
- Xem một trang mà không cần chụp ảnh: `pnpm check:ui <đường dẫn> --as <tài khoản thử>` (báo lỗi console, axe, cuộn ngang, chữ bị cắt; thêm `--mobile` cho màn hình điện thoại). Thử mỗi trang bằng một tài khoản tiếng Anh (`sysadmin`) và một tài khoản tiếng Việt (`deacon`).

## 6. Quy trình đóng góp

Nhánh: `main → develop → feature/...`. Chỉ `main` được bảo vệ; `develop` không bảo vệ trên GitHub nhưng theo quy ước chỉ nhận PR đã được review. **CI chỉ chạy trên PR `develop → main`**, không chạy trên `feature/...`, PR vào `develop`, hay sau khi merge, để giảm số lần chạy.

1. Tạo nhánh `feature/...` (hoặc `fix/...`, `chore/...`) từ `develop` mới nhất.
2. Thay đổi schema chỉ qua migration ([mục 3](#3-database-và-migration)).
3. Chạy các bước ở [Kiểm thử](#5-kiểm-thử) ở máy; vì CI không chạy trên nhánh này, đây là lần kiểm tra tự động duy nhất trước khi PR vào `develop`.
4. Mở PR vào `develop`. PR này không chạy CI; người review (chủ dự án) xem code và kết quả test của bạn, đồng ý rồi mới merge.
5. Khi cần đưa lên production: **tăng phiên bản** trước (skill `bump-version`: x.y.z, x = tính năng mới, y = sửa tính năng, z = sửa lỗi; PR `chore/release-x.y.z` vào `develop`), rồi mở PR `develop → main`; CI chạy ở đây. Merge bằng **merge commit** (không squash) khi job CI **"Lint, test and build"** xanh. CI xanh thì merge ngay, không chạy lại CI. CI đỏ thì **không merge**: sửa qua PR vào `develop`, CI tự chạy lại trên PR `develop → main`. Production tự deploy và tự áp migration; bản staging cho tester cũng tự cập nhật ([`deployment.md`](deployment.md#3-quy-trình-deploy)).
6. Sau khi merge, cập nhật nhánh ở máy trong một bước: `git fetch && git switch -C develop origin/develop` (không `git checkout main` rồi `git pull`: `pnpm dev` đang chạy sẽ phục vụ bản nửa cũ nửa mới).

## 7. Quy ước

- Code, comment và commit message bằng tiếng Anh; spec và tài liệu cho Hội Thánh bằng tiếng Việt.
- Mọi chuỗi giao diện qua next-intl, có đủ `messages/en.json` và `messages/vi.json`.
- Màu, font, bo góc lấy từ design token (`src/styles/tokens.css`), không viết mã màu trong component.
- Prettier với 4 dấu cách (`pnpm format`); file luôn xuống dòng kiểu LF (`.editorconfig`).
- Tên file và đường dẫn import phải đúng hoa/thường: Linux (CI, Vercel) phân biệt, macOS thì không, nên lỗi này chỉ lộ ra khi build trên CI.
- Dữ liệu giả chỉ nằm trong [`fake-data/`](../../fake-data/). Không bao giờ có dữ liệu thật hay email thật trong repo: repo công khai.
- Ảnh báo lỗi thả vào [`assets/bugs/`](../../assets/bugs/) (git bỏ qua), xóa khi đã sửa xong.

## 8. Sự cố hay gặp

| Hiện tượng                                                              | Cách xử lý                                                                                                                                                                       |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm db:start` báo không kết nối được Docker                           | Mở Docker Desktop (hoặc `sudo systemctl start docker` trên Linux); trên WSL kiểm tra WSL integration của Docker Desktop. `docker ps` phải chạy được.                              |
| Cổng 54321–54324 hoặc 3000 đã bị dùng                                   | Một Supabase local hay `pnpm dev` khác đang chạy: `pnpm db:stop` ở thư mục kia, hoặc tắt tiến trình đang giữ cổng. Next 16 chỉ cho một `pnpm dev` trong cùng một thư mục.        |
| App báo thiếu biến `NEXT_PUBLIC_SUPABASE_*` hoặc khóa sai               | `pnpm dev:setup --force-env`, rồi chạy lại `pnpm dev`.                                                                                                         |
| Sau khi đổi nhánh hay merge, trang lỗi lạ hoặc thiếu chuỗi dịch         | `pnpm dev` còn giữ module cũ: tắt và chạy lại `pnpm dev`. Nếu vẫn lỗi, xóa thư mục `.next`.                                                                                       |
| `pnpm build` lỗi `ENOTEMPTY` trong `.next` (macOS)                      | Finder để lại file `.DS_Store`: `find .next -name .DS_Store -delete`, hoặc xóa `.next`.                                                                                          |
| e2e hay `check:ui` báo thiếu trình duyệt                                | `pnpm exec playwright install chromium`; Linux, WSL thêm `pnpm exec playwright install-deps chromium`.                                                                                                         |
| Không nhận mã đăng nhập ở máy                                          | Mã nằm trong Mailpit (http://127.0.0.1:54324), không gửi ra email thật. Chỉ email có trong `fake-data/` (hoặc đã được mời) mới đăng nhập được.                                    |
| `pnpm format:check` báo lỗi ở gần như mọi file (Windows)                | File bị đổi sang xuống dòng CRLF: làm việc trong WSL ([mục 1](#windows-dùng-wsl2)) và clone lại vào ổ Linux.                                                                     |

## 9. Dùng AI agent (Claude Code, Cursor, Antigravity...)

Mọi agent theo cùng một bộ quy tắc, dù dùng model nào:

| Công cụ | Đọc quy tắc từ | Đọc skill từ |
| --- | --- | --- |
| Claude Code | `CLAUDE.md` | `.claude/skills/<tên>/SKILL.md` |
| Cursor | `AGENTS.md` (và `CLAUDE.md`) | `.cursor/rules/<tên>.mdc` (agent tự nạp theo mô tả), `.agents/skills/` |
| Antigravity | `AGENTS.md` | `.agents/skills/<tên>/SKILL.md` |
| Codex, GitHub Copilot, Windsurf, Gemini... | `AGENTS.md` | `.agents/skills/` (công cụ nào hỗ trợ Agent Skills) |

- **Chỉ sửa nguồn**: `CLAUDE.md` và `.claude/skills/<tên>/SKILL.md`. Sau đó chạy `pnpm ai:sync` để sinh lại bản cho công cụ khác: khối `vec-site-rules` trong `AGENTS.md`, `.agents/skills/`, `.cursor/rules/`. Không sửa tay các bản sinh ra.
- `pnpm ai:sync --check` báo lỗi khi bản sinh ra cũ hơn nguồn; CI chạy lệnh này trên PR `develop → main`.
- Khối đầu `AGENTS.md` (`nextjs-agent-rules`) do `next dev` tự ghi; để nguyên và commit cùng.
- `CLAUDE.md` phải dưới 24 KB (Antigravity bỏ qua file quy tắc lớn hơn).
- Thêm skill mới: tạo `.claude/skills/<tên>/SKILL.md` có frontmatter `name` và `description` (mô tả khi nào dùng), rồi `pnpm ai:sync`.
