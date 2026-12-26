# Bản staging cho tester

> Tài liệu cho chính tester (đặc tả chức năng, cách test, bộ test case): [`docs/testing/`](../testing/README.md). Vì sao dữ liệu không mất khi có bản mới: [du-lieu-va-moi-truong.md](du-lieu-va-moi-truong.md).

Tester thử hệ thống trên **staging**: cùng code với production, database riêng. Từ 2026-12-26 (chủ dự án quyết định) staging dùng **danh sách tín hữu thật**, không còn dữ liệu giả. Tester đọc được mọi thứ trên đó và đây là dữ liệu tôn giáo nhạy cảm: chỉ mời người được Hội Thánh tin cậy, không chụp màn hình có thông tin thật vào issue, PR hay tài liệu, và gỡ tài khoản khi người đó thôi test. Bản preview của PR cũng dùng database này. Không tạo dữ liệu thử trên production.

## Ai làm gì

Tester **không tự vào được**: hệ thống chỉ cho email đã được mời đăng nhập, không có đăng ký công khai, và các tài khoản giả `@vision-fake.test` không đăng nhập được (không có hộp thư nhận mã). Đây là quy định bảo mật, không đổi cho staging.

Vì vậy **chủ dự án chạy một lệnh** để chuẩn bị (mục 1). Sau đó tester chỉ cần mở link, đăng nhập bằng Google và test ngay (mục 2). **Dữ liệu trên staging giữ nguyên qua mỗi bản mới** (mục 3): tester test tiếp, không làm lại từ đầu.

## 1. Việc của chủ dự án: `pnpm staging:setup`

### 1.1 Chuẩn bị một lần

- File `.env.staging.local` (git-ignored) có `SUPABASE_URL`, `SUPABASE_SECRET_KEY` và `STAGING_DATABASE_URL` của staging ([deployment.md](deployment.md) mục 2).
- File danh sách tester, ví dụ `docs/private/staging-testers.txt` (thư mục đã git-ignored; **không** đặt ở nơi khác trong repo vì có email thật). Mỗi dòng một người:

    ```
    # email, Họ tên, chức vụ, ngôn ngữ, admin
    ban@gmail.com, Tên Bạn, pastoral_team, vi, admin
    tester.a@gmail.com, Tester A, staff, vi
    tester.b@gmail.com, Tester B, deacon, vi
    ```

    - Chức vụ: `pastoral_team` (Head Unit), `core_team_leader`, `deacon` (Core Team), `leader`, `staff` (Personnel). Chọn theo cột "Chức vụ thực hiện" của test case.
    - Ngôn ngữ: `vi` hoặc `en`. Chữ `admin` ở cuối: có quyền Quản trị hệ thống. Chữ `sub-admin`: Quản trị viên phụ (như admin, nhưng không sửa, xóa hay giao quyền admin). Không ghi gì: chỉ có quyền của chức vụ. **Dòng của chính bạn luôn có `admin`.**
    - Email là **email Google** tester dùng để đăng nhập.

### 1.2 Đặt lại staging (xóa sạch rồi nạp danh sách thật)

```bash
pnpm staging:setup --testers docs/private/staging-testers.txt --reset --no-fake-data --deploy
pnpm import:members docs/private/<danh-sach>.xlsx --env-file .env.staging.local          # chạy thử, chỉ báo cáo
pnpm import:members docs/private/<danh-sach>.xlsx --env-file .env.staging.local --apply  # nhập thật
```

**Xóa là mất hẳn** mọi thứ đang có trên staging, kể cả những gì đã nhập tay. Cách nhập: [nhap-danh-sach-tin-huu.md](nhap-danh-sach-tin-huu.md).

Lệnh `staging:setup` hỏi gõ tên host staging rồi:

1. **đặt lại** database staging: xóa hết, chạy lại mọi migration. `--no-fake-data` để database trống; bỏ cờ này thì nạp dữ liệu giả `fake-data/seed/`;
2. tạo tài khoản cho từng dòng trong file (không gửi email: tester đăng nhập bằng Google);
3. chạy workflow **Deploy staging** (cần đã đăng nhập GitHub CLI `gh`);
4. in số tín hữu, chương trình, quỹ, tài khoản trên staging để kiểm tra có dữ liệu.

### 1.3 Giữa đợt test (giữ dữ liệu)

Thêm tester, đổi chức vụ hoặc quyền admin: sửa file rồi chạy **không có `--reset`**:

```bash
pnpm staging:setup --testers docs/private/staging-testers.txt
```

Không xóa gì: chỉ thêm tài khoản mới và cập nhật chức vụ, ngôn ngữ, quyền admin theo file. Tester tải lại trang là có quyền mới. Người không còn trong file **không** bị xóa (gỡ ở Cài đặt → Người dùng nếu cần).

### 1.4 Gửi cho tester

- **Link staging**: Vercel → project **vec-site** → **Deployments** → bản mới nhất của nhánh `staging` → **Share** (để tester mở mà không cần tài khoản Vercel).
- Lời nhắn: đăng nhập bằng **Đăng nhập bằng Google** với đúng email đã đưa vào file; tài liệu và test case ở [`docs/testing/`](../testing/README.md).

## 2. Việc của tester

1. Mở link staging chủ dự án gửi.
2. Bấm **Đăng nhập bằng Google**, chọn đúng email đã báo cho chủ dự án.
3. Làm theo [`docs/testing/README.md`](../testing/README.md).

Không cần cài đặt gì, không cần tài khoản Vercel hay GitHub.

## 3. Bản mới lên staging: dữ liệu giữ nguyên

Tự động sau mỗi lần merge vào `main`, workflow [`staging.yml`](../../.github/workflows/staging.yml):

1. chạy `supabase db push` lên database staging: **chỉ các migration mới** (thêm bảng, thêm cột). Dữ liệu đang có, kể cả mọi thứ `[TEST]` tester đã tạo và tài khoản tester, **vẫn còn**; dữ liệu giả không bị nạp lại;
2. đặt nhánh `staging` bằng `main` cộng một commit trống, vì Vercel không deploy lại một commit đã deploy cho production;
3. Vercel thay **code** của staging sau vài phút. Tester tải lại trang là dùng bản mới và test tiếp.

Cần biết:

- Tính năng mới có bảng mới thì bảng đó **trống** trên staging: tester tự tạo dữ liệu `[TEST]` để thử.
- Dữ liệu chỉ mất khi chủ dự án chạy `--reset` (chỉ làm giữa hai đợt test, báo tester trước), hoặc khi một bản mới bỏ hẳn một tính năng (dữ liệu của tính năng đó).
- Muốn biết bản mới đã lên chưa: GitHub → Actions → **Deploy staging**.
- Staging chỉ có code **đã merge vào `main`**. Muốn thử trước khi merge: gửi bản preview của PR (dùng chung database staging).
- Địa chỉ cố định: `https://vec-site-git-staging-trieus-projects-e9bb4e96.vercel.app` (nhánh `staging`, không ai sửa code trực tiếp trên nhánh này).

## 4. Email trên staging

Khi Resend còn ở chế độ thử (chưa có tên miền), email chỉ tới được chủ tài khoản Resend. Vì vậy tester **đăng nhập bằng Google**; các test cần nhận email (mã đăng nhập, đổi email) là **Bị chặn** với tester, chủ dự án tự test các mục đó.

## 5. Sau đợt test

Gỡ tester không còn test ở Cài đặt → Người dùng. Muốn dọn dữ liệu `[TEST]` mà giữ danh sách thật: xóa trong app. Muốn làm lại từ đầu: mục 1.2.
