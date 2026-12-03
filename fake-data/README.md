# fake-data/

Đây là **nơi duy nhất** chứa dữ liệu giả của dự án. Không đặt dữ liệu giả ở bất kỳ thư mục nào khác.

## Quy tắc

- **Không có dữ liệu thật**: không tên, email, số điện thoại, địa chỉ hay thông tin tín hữu thật, kể cả đã "che bớt".
- **Email giả** luôn dùng đuôi `@vision-fake.test`. Đuôi `.test` được dành riêng, không bao giờ là tên miền thật, và `scripts/check-no-fake-data.ts` dựa vào nó để chặn dữ liệu giả lọt lên production.
- **UUID cố định** (viết sẵn trong file, không sinh ngẫu nhiên), để test tham chiếu được đúng bản ghi.
- **Không bao giờ nạp vào production.** Seed chỉ chạy khi `pnpm db:reset` ở máy local và trên staging; `supabase db push` lên production không chạy seed.
- Thêm file mới thì ghi một dòng mô tả vào bảng bên dưới.

## Thư mục

| Thư mục | Nội dung | Dùng bởi |
|---|---|---|
| `seed/` | File SQL nạp dữ liệu giả, chạy theo thứ tự tên file (`01-...`, `02-...`) | `pnpm db:reset` (đường dẫn khai báo trong `supabase/config.jsonc`) |
| `fixtures/` | Dữ liệu dùng chung cho Vitest và Playwright (TypeScript/JSON) | `tests/unit/`, `tests/e2e/` |
| `imports/` | File Excel mẫu để thử chức năng import | Feature `004-members` |

## Danh sách file

| File | Mô tả |
|---|---|
| `fixtures/emails.ts` | Hàm `fakeEmail()` tạo email giả đuôi `@vision-fake.test`; dùng cho mọi email trong test |
| `seed/` (trống) | Tài khoản thử được thêm ở task T010 của `001-foundation` |
