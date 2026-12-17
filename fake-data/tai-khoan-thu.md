# Tài khoản thử để đăng nhập trang quản trị

Chỉ dùng ở máy local (dữ liệu giả, nạp bằng `pnpm db:reset`). Các tài khoản này không tồn tại trên production.

## Cách đăng nhập

1. `pnpm db:start`, rồi `pnpm dev`.
2. Mở http://localhost:3000/admin/login, nhập email bên dưới, bấm gửi mã.
3. Mở Mailpit http://127.0.0.1:54324, lấy mã 6 số trong thư mới nhất, nhập vào trang đăng nhập.

Không có mật khẩu. Đăng nhập Google không dùng được với các email này.

## Tài khoản đăng nhập được

| Email | Chức vụ | Nhiệm vụ | Ngôn ngữ | Dùng để thử |
| --- | --- | --- | --- | --- |
| `sysadmin@vision-fake.test` | Nhân sự | System admin | en | Mọi trang, kể cả Settings → Người dùng |
| `pastoral@vision-fake.test` | Head Unit | | en | Thêm, sửa tín hữu, nhóm, sự kiện; ghi sổ, cài đặt tài chính, duyệt và chi đề nghị |
| `coreleader@vision-fake.test` | Core Team Leader | | en | Như Head Unit; gắn với hồ sơ giả Võ Văn Dũng |
| `deacon@vision-fake.test` | Chấp sự / Core Team | | **vi** | Như Head Unit; giao diện tiếng Việt |
| `leader@vision-fake.test` | Trưởng/Phó nhóm | | en | Chỉ xem; gửi đề nghị chi. Gắn với hồ sơ giả Lê Hoàng Long |
| `treasurer@vision-fake.test` | Trưởng/Phó nhóm | | **vi** | Như `leader`, giao diện tiếng Việt |
| `staff@vision-fake.test` | Nhân sự | | en | Chỉ xem; gửi đề nghị chi |
| `secretary@vision-fake.test`, `media@vision-fake.test`, `multi@vision-fake.test` | Nhân sự | | en | Như `staff` (tên giữ từ nhiệm vụ cũ đã bỏ) |
| `counter@vision-fake.test` | Nhân sự | | **vi** | Như `staff`, giao diện tiếng Việt |

## Tài khoản cho trường hợp đặc biệt

| Email | Trạng thái | Dùng để thử |
| --- | --- | --- |
| `disabled@vision-fake.test` | Bị vô hiệu hóa | Bị chặn khi đăng nhập |
| `invited@vision-fake.test` | Đã mời, chưa kích hoạt | Lần đăng nhập đầu tiên sau khi được mời. Đăng nhập xong tài khoản thành đã kích hoạt; chạy `pnpm db:reset` để trả lại như cũ (test e2e cần nó ở trạng thái đã mời) |

## Ghi chú

- Trên máy local, nên thử mỗi trang bằng một tài khoản tiếng Anh (`sysadmin`) và một tài khoản tiếng Việt (`deacon`).
- `pnpm check:ui <đường dẫn> --as <tên>` đăng nhập sẵn, không cần lấy mã. Tên dùng sau `--as` là phần trước `@`, trừ hai tài khoản: `staffNoResponsibility` (cho `staff`) và `coreLeader` (cho `coreleader`).
- Chi tiết (UUID, hồ sơ giả được gắn): `README.md` trong thư mục này. Danh sách phải khớp với `seed/01-users.sql` và `fixtures/users.ts`.
