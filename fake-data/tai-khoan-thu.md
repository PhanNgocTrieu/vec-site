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
| `sysadmin@vision-fake.test` | Nhân sự | System admin | en | Toàn bộ phần Hệ thống: người dùng, chức danh, loại cột mốc, ngày bắt đầu điểm danh, style guide |
| `pastoral@vision-fake.test` | Head Unit | | en | Xem và gửi yêu cầu sửa hồ sơ mọi người, duyệt yêu cầu, ghi chú thăm viếng, tài chính (đọc) |
| `coreleader@vision-fake.test` | Core Team Leader | | en | Như Head Unit; gắn với hồ sơ giả Võ Văn Dũng |
| `deacon@vision-fake.test` | Chấp sự / Core Team | | **vi** | Core Team: duyệt yêu cầu của các nhóm báo cáo cho mình (Media, Translation); Trưởng nhóm Sơn Trà; giao diện tiếng Việt |
| `leader@vision-fake.test` | Trưởng/Phó nhóm | | en | Trưởng nhóm Hải Châu: Nhóm của tôi, điểm danh nhóm, gửi yêu cầu sửa hồ sơ thành viên |
| `secretary@vision-fake.test` | Nhân sự | Secretary | en | Thêm người, import, điểm danh Chúa Nhật cho mọi nhóm, người mới, bình luận mọi nhóm; Trưởng Worship Team |
| `treasurer@vision-fake.test` | Trưởng/Phó nhóm | Treasurer | **vi** | Toàn bộ phần Tài chính; giao diện tiếng Việt |
| `counter@vision-fake.test` | Nhân sự | Offering counter | **vi** | Đếm tiền dâng (trên điện thoại); giao diện tiếng Việt |
| `media@vision-fake.test` | Nhân sự | Media | en | Quản lý sự kiện (sự kiện công khai hiện ở `/events`) |
| `multi@vision-fake.test` | Nhân sự | Media, Offering counter | en | Người có hai nhiệm vụ |
| `staff@vision-fake.test` | Nhân sự | | en | Quyền ít nhất: tổng quan tài chính, đề nghị chi, xem người mới |

## Tài khoản cho trường hợp đặc biệt

| Email | Trạng thái | Dùng để thử |
| --- | --- | --- |
| `disabled@vision-fake.test` | Bị vô hiệu hóa | Bị chặn khi đăng nhập |
| `invited@vision-fake.test` | Đã mời, chưa kích hoạt | Lần đăng nhập đầu tiên sau khi được mời. Đăng nhập xong tài khoản thành đã kích hoạt; chạy `pnpm db:reset` để trả lại như cũ (test e2e cần nó ở trạng thái đã mời) |

## Ghi chú

- Mục vụ (`009`): `media` có việc (một việc quá hạn) và một lần thăm trong Việc của tôi; `secretary` có việc Đang chờ; `leader` có lần thăm quá hạn; `deacon` lập kế hoạch và thăm viếng cho Ban Truyền Thông và nhóm Sơn Trà.

- Trên máy local, nên thử mỗi trang bằng một tài khoản tiếng Anh (`sysadmin`) và một tài khoản tiếng Việt (`deacon`).
- `pnpm check:ui <đường dẫn> --as <tên>` đăng nhập sẵn, không cần lấy mã. Tên dùng sau `--as` là phần trước `@`, trừ hai tài khoản: `staffNoResponsibility` (cho `staff`) và `coreLeader` (cho `coreleader`).
- Chi tiết (UUID, chức danh, hồ sơ giả được gắn): `README.md` trong thư mục này. Danh sách phải khớp với `seed/01-users.sql` và `fixtures/users.ts`.
