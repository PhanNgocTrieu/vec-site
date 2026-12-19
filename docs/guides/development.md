# Phát triển

Cho người viết code trong repo này. Cài đặt và chạy ở máy: [`README.md`](../../README.md#bắt-đầu). Quy tắc chi tiết cho người và AI agent: [`CLAUDE.md`](../../CLAUDE.md).

## Mục lục

1. [Lệnh](#1-lệnh)
2. [Kiểm thử](#2-kiểm-thử)
3. [Quy trình đóng góp](#3-quy-trình-đóng-góp)
4. [Quy ước](#4-quy-ước)

## 1. Lệnh

Bảng lệnh thường dùng: [`README.md`](../../README.md#lệnh-thường-dùng). Danh sách đầy đủ, kể cả script vận hành: mục "Commands" trong [`CLAUDE.md`](../../CLAUDE.md). Script chạy trên staging và production: [`deployment.md`](deployment.md#4-script-vận-hành).

## 2. Kiểm thử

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

Xem một trang mà không cần chụp ảnh: `pnpm check:ui <đường dẫn> --as <tài khoản thử>` (báo lỗi console, axe, cuộn ngang, chữ bị cắt). Nên thử mỗi trang bằng một tài khoản tiếng Anh (`sysadmin`) và một tài khoản tiếng Việt (`deacon`).

## 3. Quy trình đóng góp

Nhánh: `main → develop → feature/...`. Chỉ `main` được bảo vệ; `develop` không bảo vệ trên GitHub nhưng theo quy ước chỉ nhận PR đã được review. **CI chỉ chạy trên PR `develop → main`**, không chạy trên `feature/...`, PR vào `develop`, hay sau khi merge, để giảm số lần chạy.

1. Tạo nhánh `feature/...` từ `develop` mới nhất.
2. Thay đổi schema chỉ qua migration trong `supabase/migrations/`, kèm RLS và test pgTAP; không sửa tay trên dashboard.
3. Chạy các bước ở [Kiểm thử](#2-kiểm-thử) ở máy; vì CI không chạy trên nhánh này, đây là lần kiểm tra tự động duy nhất trước khi PR vào `develop`.
4. Mở PR `feature/...` → `develop`. PR này không chạy CI; người review (chủ dự án) xem code và kết quả test của bạn, đồng ý rồi mới merge.
5. Khi cần đưa lên production: **tăng phiên bản** trước (skill `bump-version`: x.y.z, x = tính năng mới, y = sửa tính năng, z = sửa lỗi; PR `chore/release-x.y.z` vào `develop`), rồi mở PR `develop → main`; CI chạy ở đây. Merge bằng **merge commit** (không squash) khi job CI **"Lint, test and build"** xanh. CI xanh thì merge ngay, không chạy lại CI. CI đỏ thì **không merge**: sửa qua PR `feature/...` vào `develop`, CI tự chạy lại trên PR `develop → main`. Production tự deploy và tự áp migration; bản staging cho tester cũng tự cập nhật ([`deployment.md`](deployment.md#3-quy-trình-deploy)).
6. Sau khi merge, cập nhật nhánh ở máy trong một bước: `git fetch && git switch -C develop origin/develop`.

## 4. Quy ước

- Code, comment và commit message bằng tiếng Anh; spec và tài liệu cho Hội Thánh bằng tiếng Việt.
- Mọi chuỗi giao diện qua next-intl, có đủ `messages/en.json` và `messages/vi.json`.
- Màu, font, bo góc lấy từ design token (`src/styles/tokens.css`), không viết mã màu trong component.
- Prettier với 4 dấu cách (`pnpm format`).
- Dữ liệu giả chỉ nằm trong [`fake-data/`](../../fake-data/). Không bao giờ có dữ liệu thật hay email thật trong repo: repo công khai.
- Ảnh báo lỗi thả vào [`assets/bugs/`](../../assets/bugs/) (git bỏ qua), xóa khi đã sửa xong.
