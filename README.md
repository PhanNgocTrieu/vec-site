# Vision English Church

[![CI](https://github.com/PhanNgocTrieu/vec-site/actions/workflows/ci.yml/badge.svg)](https://github.com/PhanNgocTrieu/vec-site/actions/workflows/ci.yml)

Trang web công khai và hệ thống quản trị nội bộ cho Hội Thánh **Vision English Church** (dưới 300 tín hữu), do Ban Media vận hành hằng ngày.

- **Trang công khai**: song ngữ, tiếng Anh mặc định ở `/`, tiếng Việt ở `/vi`.
- **Khu quản trị** (`/admin`): tín hữu, ban ngành, nhóm nhỏ, kế hoạch, quỹ, đề nghị chi, tài liệu, nội dung; song ngữ Anh/Việt, chỉ người được mời mới đăng nhập được.

> [!IMPORTANT]
> Repo này **công khai**. Không bao giờ commit secret, dữ liệu thật hay email thật. Dữ liệu giả chỉ nằm trong [`fake-data/`](fake-data/).

## Mục lục

- [Tài liệu](#tài-liệu)
- [Tính năng](#tính-năng)
- [Công nghệ](#công-nghệ)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Bắt đầu](#bắt-đầu)
- [Lệnh thường dùng](#lệnh-thường-dùng)
- [Phát triển](#phát-triển)
- [Bảo mật và dữ liệu](#bảo-mật-và-dữ-liệu)

## Tài liệu

| Tài liệu                                                                               | Nội dung                                                                     |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| [`docs/specs/spec-structure.md`](docs/specs/spec-structure.md)                         | Phạm vi, tính năng, phân quyền và các quyết định của chủ dự án (nguồn chính) |
| [`docs/guides/development.md`](docs/guides/development.md)                             | Lệnh, kiểm thử, quy trình đóng góp                                           |
| [`docs/guides/deployment.md`](docs/guides/deployment.md)                               | Môi trường, biến môi trường, deploy, script vận hành, cấu hình Supabase      |
| [`docs/guides/staging-testing.md`](docs/guides/staging-testing.md)                     | Bản staging cho tester: địa chỉ, quyền vào, đăng nhập                        |
| [`docs/testing/`](docs/testing/)                                                       | Cho tester: đặc tả chức năng, hướng dẫn test, bộ test case Excel             |
| [`docs/guides/public-content.md`](docs/guides/public-content.md)                       | Sửa nội dung trang công khai, checklist ra mắt                               |
| [`docs/guides/finance/huong-dan-thu-quy.md`](docs/guides/finance/huong-dan-thu-quy.md) | Hướng dẫn thủ quỹ                                                            |
| [`fake-data/README.md`](fake-data/README.md)                                           | Tài khoản thử và dữ liệu giả                                                 |
| [`CLAUDE.md`](CLAUDE.md)                                                               | Quy tắc làm việc trong repo, cho người và AI agent                           |
| [`docs/reports/`](docs/reports/)                                                       | Báo cáo công việc hằng ngày                                                  |

## Tính năng

Menu quản trị có 6 phần, mỗi phần thu gọn được; phần chứa trang đang mở tự mở, phần nào người đăng nhập không có mục nào thì ẩn. Trên máy tính, nút ở đầu thanh trên ẩn hoặc hiện menu.

| Phần           | Mục                                                                                     |
| -------------- | --------------------------------------------------------------------------------------- |
| **Dashboard**  | Số liệu tổng quan, số dư quỹ, việc cần xử lý, lịch 7 ngày tới                           |
| **Management** | Tín hữu, Ban lãnh đạo, Quỹ (tổng quan và chi tiết từng quỹ, báo cáo, cài đặt), Ban ngành, Plans, Nhóm nhỏ, Tài liệu |
| **Operation**  | Bài viết, Mục vụ, Tài nguyên (bài giảng, sách), Lịch                                     |
| **Invoice**    | Đề nghị chi: tạo, duyệt, chi                                                             |
| **Functions**  | Vai trò trong Hội Thánh, Ban ngành                                                       |
| **Settings**   | Người dùng (chỉ System admin)                                                            |

Mỗi người dùng tự sửa thông tin cơ bản, email, ảnh đại diện và ngôn ngữ của mình ở `/admin/account`.

### Phân quyền

Quyền = **một chức vụ** + các **trách nhiệm** (hiện chỉ còn System admin). Ma trận đầy đủ: [`docs/specs/spec-structure.md`](docs/specs/spec-structure.md) mục 4.

| Việc                                                                          | Ai                                                    |
| ----------------------------------------------------------------------------- | ----------------------------------------------------- |
| Xem tín hữu, nhóm, kế hoạch, tài chính; gửi đề nghị chi; quản lý nội dung       | Mọi người dùng trang quản trị                         |
| Thêm, sửa tín hữu, ban ngành, nhóm nhỏ, kế hoạch, tài liệu                     | Head Unit, Core Team Leader, Core Team, System admin  |
| Ghi sổ, cài đặt quỹ, duyệt và chi đề nghị (không tự duyệt đề nghị của mình)   | Head Unit, Core Team Leader, Core Team, System admin  |
| Mời, sửa quyền, xóa người dùng; gắn tài khoản với hồ sơ                        | System admin                                          |

Dữ liệu tài chính **không bao giờ bị xóa**: hủy kèm lý do, hoặc ngưng dùng.

## Công nghệ

| Lớp           | Công nghệ                                                                        |
| ------------- | -------------------------------------------------------------------------------- |
| Framework     | Next.js 16 (App Router, Cache Components), React 19, TypeScript (strict)         |
| Giao diện     | Tailwind CSS 4, shadcn/ui, design token trong `src/styles/tokens.css`            |
| Form          | react-hook-form + zod (schema dùng chung client/server)                          |
| Song ngữ      | next-intl                                                                        |
| Backend       | Supabase: Postgres với Row Level Security, Auth (email OTP, Google), Storage     |
| Email         | Resend (production), Mailpit (local, CI)                                         |
| Kiểm thử      | pgTAP (RLS), Playwright + axe (e2e)                                              |
| Hạ tầng       | Vercel (`sin1`), Supabase Singapore, GitHub Actions                              |

## Cấu trúc thư mục

```text
.
├── src/
│   ├── app/
│   │   ├── (public)/[locale]/       # trang công khai (tĩnh)
│   │   └── (admin)/admin/           # khu quản trị; trang cần đăng nhập ở (protected)/
│   ├── components/                  # ui/ (shadcn), admin/ (PageHeader, DataTableCard...)
│   ├── lib/                         # auth, supabase, validation, finance...
│   ├── content/                     # thông tin công khai của Hội Thánh
│   └── styles/tokens.css            # design token
├── messages/                        # chuỗi giao diện en.json, vi.json
├── supabase/
│   ├── migrations/                  # mọi thay đổi schema
│   ├── tests/                       # pgTAP
│   └── templates/                   # mẫu email song ngữ
├── tests/e2e/                       # Playwright
├── scripts/                         # script vận hành và kiểm tra
├── fake-data/                       # nơi duy nhất chứa dữ liệu giả
├── docs/
│   ├── specs/                       # spec của dự án (nguồn chính)
│   ├── guides/                      # phát triển, deploy, staging, nội dung, thủ quỹ
│   ├── testing/                     # cho tester: đặc tả chức năng, test case Excel
│   ├── church/                      # tài liệu công khai của Hội Thánh
│   └── reports/                     # báo cáo công việc hằng ngày
└── assets/
    ├── brand/                       # logo (đã chọn: logo-b-multiplying-cross.svg)
    └── bugs/                        # ảnh báo lỗi, git bỏ qua (trừ README)
```

## Bắt đầu

### Yêu cầu

- **Node.js 26** và **pnpm 12** (phiên bản ở trường `packageManager` trong `package.json`). Node 26 không kèm `corepack`: cài pnpm bằng `npm install -g pnpm@12`, hoặc `npm install -g corepack && corepack enable`.
- **Docker** đang chạy (Supabase local chạy trong Docker).
- Git; `gh` (GitHub CLI) nếu muốn mở PR từ terminal.

Supabase CLI có sẵn trong dependency (`pnpm exec supabase ...`).

### Cài đặt

```bash
git clone https://github.com/PhanNgocTrieu/vec-site.git
cd vec-site
pnpm install

cp supabase/.env.example supabase/.env   # xem ghi chú Google bên dưới
pnpm db:start                            # Supabase local: migration và dữ liệu giả
pnpm env:local                           # ghi .env.local từ Supabase local
pnpm dev                                 # http://localhost:3000
```

| Dịch vụ          | Địa chỉ                          |
| ---------------- | -------------------------------- |
| App              | http://localhost:3000            |
| Supabase Studio  | http://127.0.0.1:54323           |
| Mailpit (thư giả) | http://127.0.0.1:54324          |

### Đăng nhập admin ở máy

Mở http://localhost:3000/admin/login, nhập một email thử, ví dụ `sysadmin@vision-fake.test`, rồi lấy mã 6 số trong Mailpit. Danh sách tài khoản và quyền: [`fake-data/README.md`](fake-data/README.md).

### Ghi chú

- `pnpm db:start` lần đầu tải image Docker, mất vài phút.
- **Google ở máy** (không bắt buộc): `supabase/.env` cần Client ID và secret của một OAuth client trên Google Cloud. Không thử Google thì điền tạm một chuỗi bất kỳ để Supabase local khởi động được.
- Database local chỉ nên có dữ liệu giả: tài khoản thật ở local làm hỏng vài test đếm tài khoản giả. `pnpm db:reset` đưa local về trạng thái sạch.
- Next 16 chỉ cho chạy một `pnpm dev` trong cùng một thư mục.

## Lệnh thường dùng

| Lệnh                         | Việc                                                                 |
| ---------------------------- | -------------------------------------------------------------------- |
| `pnpm dev`                   | Chạy app ở máy                                                       |
| `pnpm build`                 | Build production                                                     |
| `pnpm db:start` / `db:stop`  | Bật / tắt Supabase local                                             |
| `pnpm db:reset`              | Dựng lại database local từ migration và dữ liệu giả                  |
| `pnpm db:types`              | Sinh lại kiểu TypeScript từ database (chạy sau mỗi migration)        |
| `pnpm lint` / `pnpm typecheck` | ESLint / TypeScript                                                |
| `pnpm format`                | Prettier (4 dấu cách)                                                |
| `pnpm check:i18n`            | So khớp bản dịch `messages/*.json`                                   |
| `pnpm check:ui <path>`       | Báo cáo dạng chữ về một trang (lỗi, axe, cuộn ngang, chữ bị cắt)     |
| `pnpm check:launch`          | Những gì còn thiếu trước khi ra mắt trang công khai                 |

Script vận hành (`bootstrap:admin`, `check:no-fake-data`): [`docs/guides/deployment.md`](docs/guides/deployment.md#4-script-vận-hành). Danh sách đầy đủ: mục "Commands" trong [`CLAUDE.md`](CLAUDE.md).

## Phát triển

Kiểm thử trước khi mở PR, chạy giống CI, quy trình nhánh và PR, quy ước: [`docs/guides/development.md`](docs/guides/development.md). Deploy và staging cho tester: [`docs/guides/deployment.md`](docs/guides/deployment.md), [`docs/guides/staging-testing.md`](docs/guides/staging-testing.md).

## Bảo mật và dữ liệu

Thông tin tôn giáo là dữ liệu cá nhân nhạy cảm theo luật Việt Nam.

- RLS bật trên mọi bảng; quyền được kiểm tra lại ở server, không chỉ ẩn giao diện.
- Khóa secret của Supabase chỉ dùng ở server, không bao giờ ở biến `NEXT_PUBLIC_`.
- Mọi thêm, sửa, xóa trên dữ liệu thành viên và quỹ được ghi vào nhật ký (`audit_log`).
- Không có dữ liệu thật trong repo; dữ liệu giả không bao giờ được nạp vào production (`pnpm check:no-fake-data`).
- Không đăng ký công khai: chỉ email được mời mới đăng nhập được.

Phát hiện lỗ hổng bảo mật: báo riêng cho người quản trị repo, không mở issue công khai.
