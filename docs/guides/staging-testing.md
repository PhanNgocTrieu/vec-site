# Bản staging cho tester

> Tài liệu cho chính tester (đặc tả chức năng, cách test, bộ test case): [`docs/testing/`](../testing/README.md).

Tester thử hệ thống trên **staging**: cùng code với production, nhưng database riêng với **dữ liệu giả**. Không tạo dữ liệu thử trên production, và không đưa dữ liệu thật (danh sách tín hữu, tài chính) lên staging: tester đọc được mọi thứ trên đó.

## Ai làm gì

Tester **không tự vào được**: hệ thống chỉ cho email đã được mời đăng nhập, không có đăng ký công khai, và các tài khoản giả `@vision-fake.test` không đăng nhập được (không có hộp thư nhận mã). Đây là quy định bảo mật, không đổi cho staging.

Vì vậy **chủ dự án chuẩn bị một lần trước mỗi đợt test** (mục 1). Sau đó tester chỉ cần mở link, đăng nhập bằng Google và test ngay (mục 2).

## 1. Việc của chủ dự án (trước mỗi đợt test)

### 1.1 Có dữ liệu giả trên staging

Staging cần sẵn dữ liệu mẫu (tín hữu, nhóm, quỹ, chương trình… giả) để tester có cái mà xem, sửa, lọc.

- **Lần đầu, hoặc muốn làm sạch sau đợt trước**: đặt lại staging. Lệnh xóa hết dữ liệu và tài khoản trên staging, chạy lại mọi migration rồi nạp dữ liệu giả trong `fake-data/seed/`:

    ```bash
    set -a && . ./.env.staging.local && set +a
    pnpm exec supabase db reset --remote="$STAGING_DATABASE_URL"
    ```

    Kiểm tra kỹ biến là **staging** ([deployment.md](deployment.md#đặt-lại-staging)); không bao giờ chạy với chuỗi kết nối production.

- **Giữa đợt test** (đã có dữ liệu, tester đang dùng): không đặt lại. Bản mới tự lên staging sau mỗi lần merge vào `main` (mục 3), dữ liệu tester đã tạo vẫn còn.

### 1.2 Tạo System admin (chỉ sau khi đặt lại)

Đặt lại xóa cả tài khoản, nên tạo lại System admin cho chính mình:

```bash
pnpm bootstrap:admin <email của bạn> "<Họ tên>" --position pastoral_team --locale vi --env-file .env.staging.local
```

Rồi chạy lại workflow **Deploy staging** (GitHub → Actions → Deploy staging → Run workflow trên `main`).

### 1.3 Mời tester

1. Đăng nhập staging bằng tài khoản System admin.
2. **Cài đặt → Người dùng → Mời**: nhập **email Google** của tester, chọn **chức vụ** họ cần test (theo cột "Chức vụ thực hiện" của test case), ngôn ngữ **Tiếng Việt**.
3. Cần test nhiều chức vụ: đổi chức vụ của tester ở cùng trang khi họ chuyển sang sheet khác (có hiệu lực khi họ tải lại trang), hoặc mời mỗi người một chức vụ cố định. Cần test quyền Quản trị hệ thống (sheet 17): gán trách nhiệm System admin cho một tester.

### 1.4 Gửi cho tester

- **Link staging**. Bản deploy của Vercel chỉ người có tài khoản Vercel của dự án mở được; để tester mở được: Vercel → project **vec-site** → **Deployments** → bản mới nhất của nhánh `staging` → **Share**, gửi link đó.
- Lời nhắn: đăng nhập bằng nút **Đăng nhập bằng Google** với đúng email đã được mời; tài liệu và bộ test case ở [`docs/testing/`](../testing/README.md).

Danh sách kiểm tra trước khi báo tester bắt đầu:

- [ ] Staging có dữ liệu giả (trang Members, Tài chính, Chương trình có nội dung).
- [ ] Workflow **Deploy staging** mới nhất chạy thành công.
- [ ] Mỗi tester đã được mời đúng email Google và đúng chức vụ.
- [ ] Đã gửi link Share và đường dẫn tài liệu.

## 2. Việc của tester

1. Mở link staging chủ dự án gửi.
2. Bấm **Đăng nhập bằng Google**, chọn đúng email đã được mời.
3. Làm theo [`docs/testing/README.md`](../testing/README.md): tải `test-cases.xlsx`, chạy test, ghi kết quả, báo lỗi.

Không cần cài đặt gì, không cần tài khoản Vercel hay GitHub.

## 3. Bản mới lên staging khi nào

Tự động, sau mỗi lần merge vào `main`. Workflow [`staging.yml`](../../.github/workflows/staging.yml):

1. chạy `supabase db push` lên database staging (chỉ migration mới; dữ liệu đang có vẫn còn, không nạp lại dữ liệu giả);
2. đặt nhánh `staging` bằng `main` cộng một commit trống "chore: deploy main (…) to staging", vì Vercel không deploy lại một commit đã deploy cho production;
3. Vercel deploy nhánh `staging` sau vài phút.

Muốn biết đã có bản mới chưa: GitHub → Actions → **Deploy staging**, xem lần chạy mới nhất.

Staging chỉ có code **đã merge vào `main`**. Muốn tester thử một tính năng trước khi merge thì gửi bản preview của PR đó (mỗi PR một địa chỉ riêng, dùng chung database staging).

Địa chỉ cố định (không đổi giữa các lần cập nhật): `https://vec-site-git-staging-trieus-projects-e9bb4e96.vercel.app`. Đây là nhánh `staging`; không ai sửa code trực tiếp trên nhánh này.

## 4. Email trên staging

Khi Resend còn ở chế độ thử (chưa có tên miền), email chỉ tới được chủ tài khoản Resend. Vì vậy tester **đăng nhập bằng Google**; các test cần nhận email (mã đăng nhập, đổi email) sẽ là **Bị chặn** với tester, chủ dự án tự test các mục đó.

## 5. Sau đợt test

Đặt lại staging (mục 1.1) để xóa dữ liệu `[TEST]` và tài khoản tester, rồi làm lại 1.2–1.4 cho đợt sau.
