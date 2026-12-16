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
| `fixtures/` | Dữ liệu dùng chung cho Vitest và Playwright (TypeScript/JSON) | `tests/unit/`, `tests/e2e/` |
| `imports/` | File Excel mẫu (dữ liệu giả) để thử chức năng import: `people-sample.xlsx`, `people-with-errors.xlsx`. Tạo lại bằng `node fake-data/imports/make-samples.mts` | Feature `004-members` |

## Danh sách file

| File | Mô tả |
|---|---|
| `tai-khoan-thu.md` | Danh sách tài khoản thử để đăng nhập trang quản trị ở máy local, cách lấy mã đăng nhập, mỗi tài khoản dùng để thử gì |
| `fixtures/emails.ts` | Hàm `fakeEmail()` tạo email giả đuôi `@vision-fake.test`; dùng cho mọi email trong test |
| `fixtures/users.ts` | Danh sách tài khoản thử (UUID, email, chức vụ, nhiệm vụ, trạng thái, ngôn ngữ) cho Vitest và Playwright. **Phải khớp** với `seed/01-users.sql` |
| `seed/01-users.sql` | 13 tài khoản thử trong Supabase Auth và `profiles`, kèm nhiệm vụ (bảng bên dưới) |
| `seed/02-titles.sql` | Gán chức danh cho tài khoản thử. Cố ý không khớp chức vụ (ví dụ Staff có chức danh Chấp sự) để test chứng minh chức danh không cấp quyền |
| `seed/11-attendance.sql` | Điểm danh giả (`005`): ngày bắt đầu điểm danh lùi về 75 ngày trước; 8 buổi Chúa Nhật trước Chúa Nhật gần nhất (Chúa Nhật gần nhất để trống cho e2e), nhóm Sơn Trà bỏ một tuần; buổi nhóm Hải Châu (thứ Tư), Ban Thờ Phượng (thứ Bảy); hai người mới giả (`99999999-…-0000000001NN`), một người đến hai lần. Ngày tính theo hôm nay |
| `seed/12-events.sql` | Sự kiện giả (`005`, id `99999999-…-0000000002NN`, đăng ký `…3NN`): hòa nhạc công khai còn chỗ, tĩnh tâm đã đầy có hai người chờ, sự kiện nội bộ của Ban Thờ Phượng, dã ngoại đã qua 100 ngày (đăng ký đến hạn xóa) |
| `seed/13-ministries.sql` | Mục vụ giả (`009`, id `77777777-…`): Ban Thờ Phượng có "Fake Christmas service" (việc cho `media` đang làm và quá hạn, `secretary` đang chờ có ghi chú, `deacon`); Ban Truyền Thông có hai chương trình chồng ngày cùng người phụ trách và một chương trình đã qua; Hải Châu có buổi dã ngoại; lần thăm do `deacon` và `leader` lập (một lần đã thăm cách 8 tháng, một lần quá hạn), một lần giao cho `media`. Ngày tính theo hôm nay |

## Tài khoản thử

Email đầy đủ: `<tên>@vision-fake.test`. UUID: `aaaaaaaa-0000-4000-8000-0000000000NN` với `NN` là số thứ tự.

| # | Email | Chức vụ | Nhiệm vụ | Trạng thái | Ngôn ngữ | Chức danh | Dùng để thử |
|---|---|---|---|---|---|---|---|
| 01 | `pastoral` | Head Unit (mã `pastoral_team`) | | active | en | Senior Pastor | Quyền của Head Unit (từ 004 T019: không quản lý người dùng) |
| 02 | `deacon` | Deacon / Core Team | | active | vi | Deacon | Quyền của Core Team (sửa ban ngành báo cáo cho mình: Media, Translation); giao diện tiếng Việt. Gắn với hồ sơ giả Nguyễn Văn An |
| 03 | `leader` | Trưởng/Phó nhóm (mã `leader`) | | active | en | Small Group Leader | Quyền của Trưởng nhóm (Trưởng nhóm Hải Châu). Gắn với hồ sơ giả Lê Hoàng Long |
| 04 | `staff` | Staff | (không có) | active | en | Deacon, Full-time Staff | Staff chưa có nhiệm vụ; chức danh không cấp quyền |
| 05 | `treasurer` | Leader | Treasurer | active | vi | Ministry Leader | Thủ quỹ là một Leader (theo spec) |
| 06 | `secretary` | Staff | Secretary | active | en | Associate Pastor | Quyền chỉ đến từ nhiệm vụ |
| 07 | `media` | Staff | Media | active | en | | Quyền chỉ đến từ nhiệm vụ |
| 08 | `counter` | Staff | Offering counter | active | vi | | Quyền chỉ đến từ nhiệm vụ |
| 09 | `sysadmin` | Staff | System admin | active | en | | Quản trị hệ thống; người mời các tài khoản khác |
| 10 | `multi` | Staff | Media, Offering counter | active | en | | Người có nhiều nhiệm vụ |
| 11 | `disabled` | Deacon | | disabled | en | | Bị vô hiệu hóa (cả trong Supabase Auth): không đăng nhập được, không có quyền |
| 12 | `invited` | Leader | | invited | en | | Đã mời, chưa đăng nhập lần nào: chưa có quyền |
| 13 | `coreleader` | Core Team Leader | | active | en | | Core Team Leader (004 v1.2, v1.5): mọi nhóm, sơ đồ; gửi và duyệt yêu cầu sửa hồ sơ của mọi người. Gắn với hồ sơ giả Võ Văn Dũng |

**Tài khoản gắn hồ sơ giả** (004 T015; phạm vi Trưởng/Phó nhóm và Core Team đi theo liên kết này; trang Thông tin cá nhân sửa hồ sơ được gắn):

| Tài khoản | Hồ sơ giả (`bbbbbbbb-0000-4000-8000-0000000000NN`) | Vai trò trong nhóm |
|---|---|---|
| `deacon` | 01 Nguyễn Văn An | Trưởng nhóm Sơn Trà; Media và Translation báo cáo cho An |
| `secretary` | 02 Trần Thị Bích | Trưởng Worship Team |
| `leader` | 03 Lê Hoàng Long | Trưởng nhóm Hải Châu (Phó: Huy, 11) |
| `coreleader` | 06 Võ Văn Dũng | Core Team Leader |

Các tài khoản khác (kể cả `pastoral`, `sysadmin`) không gắn hồ sơ: trang Thông tin cá nhân và Cột mốc của tôi hiện lời nhắc. Test cần một Phó nhóm thì tạm gắn `treasurer` với Huy (11) rồi gỡ. Người không thuộc nhóm nào: Ngô Quốc Bảo (13).

Các tài khoản `active` đăng nhập được ở máy bằng mã email: mã gửi về Mailpit (http://127.0.0.1:54324).
