# Bản staging cho tester

> Tài liệu cho chính tester (đặc tả chức năng, cách test, bộ test case): [`docs/testing/`](../testing/README.md).

Tester thử hệ thống trên **staging**: cùng code với production, nhưng database riêng với dữ liệu giả. Không tạo dữ liệu thử trên production.

## Địa chỉ

`https://vec-site-git-staging-trieus-projects-e9bb4e96.vercel.app`

Địa chỉ cố định, không đổi giữa các lần cập nhật. Đây là nhánh `staging`; không ai sửa code trực tiếp trên nhánh này.

## Bản mới lên staging khi nào

Tự động, sau mỗi lần merge vào `main`. Workflow [`staging.yml`](../../.github/workflows/staging.yml):

1. chạy `supabase db push` lên database staging (chỉ migration; dữ liệu tester đã tạo vẫn còn);
2. đặt nhánh `staging` bằng `main` cộng một commit trống "chore: deploy main (…) to staging", vì Vercel không deploy lại một commit đã deploy cho production;
3. Vercel deploy nhánh `staging` sau vài phút.

Muốn biết đã có bản mới chưa: GitHub → Actions → **Deploy staging**, xem lần chạy mới nhất. Chạy lại bằng tay (ví dụ sau khi đặt lại staging): **Run workflow** trên `main`.

Staging chỉ có code **đã merge vào `main`**. Muốn tester thử một tính năng trước khi merge thì gửi bản preview của PR đó (mỗi PR một địa chỉ riêng).

## Quyền vào

- Bản preview Vercel chỉ người đăng nhập Vercel của dự án mở được. Để tester mở mà không cần tài khoản Vercel: Vercel → project **vec-site** → **Deployments** → bản mới nhất của nhánh `staging` → **Share**, rồi gửi link đó.
- Tài khoản: System admin đăng nhập staging, mời email của tester ở Settings → Người dùng và chọn chức vụ muốn họ thử.
- Các tài khoản `@vision-fake.test` trong [`fake-data/`](../../fake-data/) không đăng nhập được trên staging, vì không có hộp thư nhận mã.
- Khi Resend còn ở chế độ thử (chưa có tên miền), email chỉ tới được chủ tài khoản Resend: tester đăng nhập bằng **Google** với đúng email đã được mời.

## Làm sạch staging

Dữ liệu tester tạo vẫn giữ qua các lần cập nhật. Muốn đưa staging về dữ liệu mẫu ban đầu: đặt lại database staging ([`deployment.md`](deployment.md#đặt-lại-staging)), tạo lại System admin bằng `pnpm bootstrap:admin ... --env-file .env.staging.local`, rồi mời lại tester. Đặt lại xóa hết dữ liệu và tài khoản trên staging.
