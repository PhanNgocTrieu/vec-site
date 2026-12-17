# fake-data/

Đây là **nơi duy nhất** chứa dữ liệu giả của dự án. Không đặt dữ liệu giả ở bất kỳ thư mục nào khác.

## Quy tắc

- **Không có dữ liệu thật**: không tên, email, số điện thoại, địa chỉ hay thông tin tín hữu thật, kể cả đã "che bớt".
- **Email giả** luôn dùng đuôi `@vision-fake.test`. Đuôi `.test` được dành riêng, không bao giờ là tên miền thật. `scripts/check-no-fake-data.mts` (`pnpm check:no-fake-data`) và workflow deploy dựa vào đuôi này để chặn dữ liệu giả lọt lên production.
- **UUID cố định** (viết sẵn trong file, không sinh ngẫu nhiên), để test tham chiếu được đúng bản ghi.
- **Không bao giờ nạp vào production.** Seed chỉ chạy khi `pnpm db:reset` ở máy local và trên staging; `supabase db push` lên production không chạy seed.
- Thêm file mới thì ghi một dòng mô tả vào bảng bên dưới.
- **Ngoại lệ duy nhất**: test pgTAP kiểm tra ràng buộc dữ liệu (`supabase/tests/`) được tạo dòng tạm ngay trong file test, bên trong transaction bị `rollback` khi xong, với email `@vision-fake.test`. Lý do: lệnh `supabase test db` chỉ đọc được thư mục `supabase/tests/`. Mọi test khác (quyền, RLS, e2e) dùng tài khoản giả nạp từ `seed/`.

## Thư mục

| Thư mục | Nội dung | Dùng bởi |
|---|---|---|
| `seed/` | File SQL nạp dữ liệu giả, chạy theo thứ tự tên file (`01-...`, `02-...`) | `pnpm db:reset` (đường dẫn khai báo trong `supabase/config.jsonc`) |
| `fixtures/` | Dữ liệu dùng chung cho Playwright (TypeScript/JSON) | `tests/e2e/`, `pnpm check:ui` |

## Danh sách file

| File | Mô tả |
|---|---|
| `tai-khoan-thu.md` | Danh sách tài khoản thử để đăng nhập trang quản trị ở máy local, cách lấy mã đăng nhập, mỗi tài khoản dùng để thử gì |
| `fixtures/emails.ts` | Hàm `fakeEmail()` tạo email giả đuôi `@vision-fake.test`; dùng cho mọi email trong test |
| `fixtures/users.ts` | Danh sách tài khoản thử (UUID, email, chức vụ, nhiệm vụ, trạng thái, ngôn ngữ) cho Playwright. **Phải khớp** với `seed/01-users.sql` |
| `seed/01-users.sql` | 13 tài khoản thử trong Supabase Auth và `profiles` (bảng bên dưới) |
| `seed/03-members.sql` | Người giả (`bbbbbbbb-…-0000000000NN`), bốn người gắn với tài khoản thử |
| `seed/04-groups.sql` | Nhóm nhỏ giả (`dddddddd-…`) và thành viên của ban ngành, nhóm nhỏ |
| `seed/10-finance.sql` | Quỹ, tài khoản tiền, loại thu chi, bút toán (tháng 11/2026, có một khoản đã hủy) và đề nghị chi giả (`eeeeeeee-…`) |
| `seed/12-events.sql` | Sự kiện giả (id `99999999-…-0000000002NN`): hòa nhạc và tĩnh tâm công khai, sự kiện nội bộ của Ban Thờ Phượng, dã ngoại đã qua 100 ngày |

## Tài khoản thử

Email đầy đủ: `<tên>@vision-fake.test`. UUID: `aaaaaaaa-0000-4000-8000-0000000000NN` với `NN` là số thứ tự.

Quyền chỉ đến từ chức vụ, trừ `sysadmin` (nhiệm vụ System admin). Vài tài khoản giữ tên của nhiệm vụ cũ đã bỏ (`treasurer`, `secretary`, `media`, `counter`, `multi`): giờ chúng chỉ có quyền của chức vụ.

| # | Email | Chức vụ | Nhiệm vụ | Trạng thái | Ngôn ngữ | Dùng để thử |
|---|---|---|---|---|---|---|
| 01 | `pastoral` | Head Unit (mã `pastoral_team`) | | active | en | Mọi quyền trừ quản lý người dùng |
| 02 | `deacon` | Deacon / Core Team | | active | vi | Như Head Unit; giao diện tiếng Việt. Gắn với hồ sơ giả Nguyễn Văn An |
| 03 | `leader` | Leader | | active | en | Chỉ xem; gửi đề nghị chi. Gắn với hồ sơ giả Lê Hoàng Long |
| 04 | `staff` | Staff | | active | en | Chỉ xem; gửi đề nghị chi |
| 05 | `treasurer` | Leader | | active | vi | Như Leader, giao diện tiếng Việt |
| 06 | `secretary` | Staff | | active | en | Như Staff. Gắn với hồ sơ giả Trần Thị Bích |
| 07 | `media` | Staff | | active | en | Như Staff |
| 08 | `counter` | Staff | | active | vi | Như Staff, giao diện tiếng Việt |
| 09 | `sysadmin` | Staff | System admin | active | en | Mọi quyền, kể cả quản lý người dùng |
| 10 | `multi` | Staff | | active | en | Như Staff |
| 11 | `disabled` | Deacon | | disabled | en | Bị vô hiệu hóa (cả trong Supabase Auth): không đăng nhập được, không có quyền |
| 12 | `invited` | Leader | | invited | en | Đã mời, chưa đăng nhập lần nào: chưa có quyền |
| 13 | `coreleader` | Core Team Leader | | active | en | Như Head Unit. Gắn với hồ sơ giả Võ Văn Dũng |

**Tài khoản gắn hồ sơ giả** (trang Thông tin cá nhân sửa hồ sơ được gắn):

| Tài khoản | Hồ sơ giả (`bbbbbbbb-0000-4000-8000-0000000000NN`) | Vai trò trong nhóm |
|---|---|---|
| `deacon` | 01 Nguyễn Văn An | Trưởng nhóm Sơn Trà |
| `secretary` | 02 Trần Thị Bích | Trưởng Worship Team |
| `leader` | 03 Lê Hoàng Long | Trưởng nhóm Hải Châu (Phó: Huy, 11) |
| `coreleader` | 06 Võ Văn Dũng | Core Team Leader |

Các tài khoản khác (kể cả `pastoral`, `sysadmin`) không gắn hồ sơ: trang Thông tin cá nhân hiện lời nhắc. Người không thuộc nhóm nào: Ngô Quốc Bảo (13).

Các tài khoản `active` đăng nhập được ở máy bằng mã email: mã gửi về Mailpit (http://127.0.0.1:54324).
