# 007: Cổng tín hữu: Plan kỹ thuật

> Trạng thái: **Đã duyệt** (2026-12-16)
> Spec: [spec.md](spec.md) (đã duyệt v0.2, 2026-12-16)

Tài liệu này mô tả **cách làm**. Tên bảng, hàm, file viết bằng tiếng Anh. Dùng lại nền của `001`, `004`, `005`, `006`, `010`:

- đăng nhập: mã email và Google của `001` (`finishSignIn()`, `activate_current_user()`), tài khoản trong `profiles`, gắn hồ sơ qua `people.profile_id` (`004` T015);
- tự sửa thông tin: `update_my_person()` và form của `/admin/account` (`004` T033);
- dâng hiến đứng tên: `finance_transactions.donor_person_id` (`006` US5);
- đăng ký sự kiện: `events`, `event_registrations`, `register_for_event()`, `cancel_registration()` (`005`);
- nhật ký: `audit.log_change()`; giao diện: thành phần của `010`.

## 1. Quyết định kỹ thuật chính

| # | Quyết định | Lý do | Phương án đã loại |
|---|---|---|---|
| D1 | **Tài khoản tín hữu là một `profiles` với chức vụ mới `member` (Tín hữu)**. Chức vụ này chỉ có quyền `portal.access`, không có `admin.access`. Cùng đăng nhập, cùng trạng thái (`invited`, `active`, `disabled`), cùng ngôn ngữ, cùng nhật ký. | Dùng lại toàn bộ đăng nhập, mời, khóa đã kiểm của `001`. RLS hiện có dựa trên quyền, nên chức vụ không có quyền nào ngoài `portal.access` không đọc được bảng nào. | Bảng tài khoản tín hữu riêng: lặp lại đăng nhập, phiên, khóa.<br>Supabase Auth không có `profiles`: `finishSignIn()` từ chối (không có hồ sơ). |
| D2 | **Khu quản trị đòi `admin.access` ở mọi nơi.** Hiện nhiều trang và server action admin chỉ gọi `requireActiveUser()`. Thêm `requireAdminUser()` (active **và** `admin.access`, nếu không thì về `/portal`) và đổi mọi chỗ gọi `requireActiveUser()` trong `src/app/(admin)/` sang hàm này; `requirePermission()` đã đủ vì mọi quyền admin khác đều đi kèm `admin.access`. Một unit test quét `src/app/(admin)/` để không còn `requireActiveUser()` (như test `instant = false`). | Spec US1: tín hữu mở trang quản trị bị từ chối. Database vẫn an toàn (không quyền), nhưng trang không được mở. | Chỉ kiểm ở layout: với Cache Components, layout không chạy lại ở mọi lần điều hướng; mỗi trang phải tự kiểm (quy tắc `CLAUDE.md`). |
| D3 | **Mời vào cổng** (`portal.invite`: Thư ký, Quản trị hệ thống): nút **Mời vào cổng** trên hồ sơ người (`/admin/people/[id]`), chọn ngôn ngữ email. Server action dùng secret key (chỉ server):<br>1. kiểm hồ sơ có email, chưa gắn tài khoản, email chưa thuộc tài khoản khác, `activity = 'active'`;<br>2. `auth.admin.inviteUserByEmail()` (như mời người dùng `001`), đường dẫn về `/portal`;<br>3. tạo `profiles` chức vụ `member`, trạng thái `invited`;<br>4. gắn `people.profile_id` qua hàm `link_portal_account(person, profile)` (`security definer`, kiểm `portal.invite`, ghi nhật ký).<br>Lỗi ở bước 3–4 thì xóa người dùng Auth vừa tạo, như mời người dùng. | Spec US1, câu 1. Cùng cách mời đã chạy cho người dùng quản trị. | Tín hữu tự đăng ký bằng email có trong danh sách: lộ ai có trong danh sách, trái "không đăng ký công khai". |
| D4 | **Thu hồi và khóa**:<br>• **Khóa** (`disabled`): Thư ký hoặc Quản trị hệ thống bấm trên hồ sơ; hoặc tự động khi hồ sơ chuyển `moved_away`/`deceased` (trigger trên `people`).<br>• **Thu hồi** (xóa tài khoản cổng): xóa người dùng Auth bằng secret key; `profiles` xóa theo, `people.profile_id` thành rỗng. Sau đó mới "Xóa theo yêu cầu" được (quy tắc `004`: hồ sơ còn gắn tài khoản thì không xóa).<br>• Tài khoản chức vụ `member` không hiện trong trang Người dùng; trạng thái cổng hiện trên hồ sơ người. | Spec US1, trường hợp biên. Người dùng quản trị và tín hữu là hai danh sách khác nhau với Thư ký. | Hiện tín hữu trong trang Người dùng: lẫn với người có quyền quản trị, dễ đổi nhầm chức vụ. |
| D5 | **Một trang đăng nhập cho cả hai**: thêm `/portal/login` dùng lại form và server action của `/admin/login`. Sau đăng nhập, server chọn nơi đến: có `admin.access` → `/admin`, có `portal.access` → `/portal`. Đăng nhập đúng email ở trang nào cũng tới đúng khu. | Tín hữu không phải thấy chữ "admin". Một luồng đăng nhập đã kiểm. | Hai luồng đăng nhập riêng. |
| D6 | **Khu cổng** `src/app/(portal)/portal/` (cấu trúc `CLAUDE.md`), layout riêng gọn (logo, tên, ngôn ngữ, đăng xuất rõ), không có menu quản trị; mọi trang gọi `requirePortalUser()` (active và `portal.access`) và `instant = false`. Trang:<br>• `/portal`: Thông tin của tôi;<br>• `/portal/giving`: Dâng hiến của tôi;<br>• `/portal/events`: sự kiện và Đăng ký của tôi;<br>• `/portal/privacy`: Quyền riêng tư. | Spec US1–US5. | Đặt cổng trong `/admin` với menu ẩn bớt: trộn hai loại người dùng. |
| D7 | **Người dùng quản trị dùng cùng nội dung trong phần Cá nhân** (spec câu 2): thêm `/admin/my-giving` và `/admin/my-registrations`; phần thông tin cá nhân đã có ở `/admin/account`. Các thành phần dùng chung đặt ở `src/components/self/` (`MyDetailsForm`, `MyGivingTable`, `MyRegistrations`), trang admin và trang cổng chỉ bọc khác nhau. | Một chỗ sửa, hai nơi hiện; không có tài khoản phải đổi qua lại hai khu. | Sao chép thành phần vào hai nơi. |
| D8 | **Thông tin của tôi** dùng `update_my_person()` có sẵn (`004` T033: chỉ thông tin cơ bản, ghi nhật ký). Hàm này đã kiểm theo `my_person_id()`, không theo quyền admin, nên tín hữu dùng được ngay. Cột mốc của mình: `my_milestones()` có sẵn (chỉ xem). | Spec US2. Không thêm hàm. | |
| D9 | **Dâng hiến của tôi**: hàm `my_giving(year)` (`security definer`) đọc `finance_transactions` có `donor_person_id = my_person_id()`, loại thu, chưa hủy: ngày, quỹ, số tiền (VND nguyên); và `my_giving_years()`. **Không** mở RLS bảng tài chính cho tín hữu. **Bản PDF**: trang in riêng `/portal/giving/print?year=` (và `/admin/my-giving/print`) với CSS in; người dùng chọn "Lưu thành PDF" của trình duyệt. | Spec US3: chỉ của mình; `CLAUDE.md`: người không có `finance.view` không đọc bảng tài chính. In bằng trình duyệt không cần thêm thư viện. | Thư viện tạo PDF trên server: thêm phụ thuộc (cần chủ dự án duyệt), font tiếng Việt phải nhúng. Nếu cần file PDF thật thì làm sau, xem rủi ro 2. |
| D10 | **Đăng ký sự kiện của tôi**:<br>• Cột mới `event_registrations.profile_id` (rỗng được, `on delete set null`) và nguồn mới `source = 'portal'`.<br>• Hàm `register_me_for_event(event, answers, submission_id)`: lấy họ tên, email, điện thoại từ hồ sơ của mình, `guests = 0` (đăng ký cho mình), gọi lại logic của `register_for_event()` (khóa dòng, chỗ, danh sách chờ, trùng → `duplicate`).<br>• Sự kiện mở cho mình: đã đăng, đang nhận đăng ký, **công khai**, hoặc **nội bộ của một nhóm mình đang là thành viên** (hàm `portal_events()`).<br>• `my_registrations()`, hủy bằng `cancel_my_registration(id)` (chỉ dòng của mình, dùng lại `cancel_registration()`).<br>• Xóa sau 90 ngày (`005` D15) áp dụng như cũ; `profile_id` cũng bị bỏ khi xóa. | Spec US4. Một nguồn sự thật cho chỗ và danh sách chờ. | Gửi qua form công khai: phải gõ lại, không thấy và hủy được đăng ký của mình. |
| D11 | **Yêu cầu về dữ liệu** (US5): bảng `data_requests` (người, loại `export`/`erase`, ngày gửi, ngày xử lý, người xử lý). Tín hữu gửi từ `/portal/privacy` (tối đa một yêu cầu chưa xử lý mỗi loại). Quản trị hệ thống (`members.erase`) thấy yêu cầu trên hồ sơ người và trên Tổng quan (số chờ), xử lý bằng các nút có sẵn của `004` T016 rồi đánh dấu đã xử lý. | Spec US5: gửi tới Quản trị hệ thống. Chưa có tên miền thì không gửi email được, nên lưu trong database. | Gửi email cho Quản trị hệ thống: cần tên miền đã xác minh (roadmap câu hỏi mở 1). |
| D12 | **Quyền mới**: `portal.access` (chức vụ `member`), `portal.invite` (Thư ký, Quản trị hệ thống). Ma trận quyền `001` thêm cột Tín hữu. | Spec bảng Quyền. | |
| D13 | **Nhật ký**: `data_requests` gắn `audit.log_change()`; mời, khóa, thu hồi ghi nhật ký `profiles` (đã có) và `people.profile_id` (đã có). `audit.table_permissions`: `data_requests` → `members.erase`. | `CLAUDE.md`. | |
| D14 | **Email mời** khi chưa có tên miền: chạy thật ở máy (Mailpit) và trong e2e; trên production chỉ gửi được tới email được Supabase cho phép cho đến khi có tên miền (giống mời người dùng hiện nay). Trang hồ sơ không chặn nút, lỗi gửi được báo rõ. | Spec trường hợp biên. | |

## 2. Cấu trúc thư mục

```
supabase/migrations/
  2026121xxxxxxx_member_portal.sql      chức vụ member, quyền, link_portal_account, khóa tự động, my_giving, my_giving_years
  2026121xxxxxxx_portal_events.sql      event_registrations.profile_id, source 'portal', register_me_for_event, portal_events, my_registrations, cancel_my_registration
  2026121xxxxxxx_data_requests.sql      data_requests, RLS, nhật ký
supabase/tests/60-member-portal.test.sql, 61-portal-events.test.sql, 62-data-requests.test.sql
fake-data/seed/14-portal.sql            hai tín hữu giả có tài khoản cổng (một đã kích hoạt, một đã mời), dâng hiến đứng tên, đăng ký
src/lib/auth/permissions.ts             requireAdminUser(), requirePortalUser(), nơi đến sau đăng nhập
src/components/self/                    MyDetailsForm, MyGivingTable, MyRegistrations, GivingPrint
src/app/(portal)/portal/                layout, page (Thông tin của tôi), giving/, giving/print/, events/, privacy/, login/
src/app/(admin)/admin/(protected)/my-giving/, my-registrations/
src/app/(admin)/admin/(protected)/people/[id]/  phần Cổng tín hữu (mời, khóa, thu hồi), yêu cầu về dữ liệu
messages/en.json, vi.json               namespace Portal, PortalInvite
tests/unit/admin-guard.test.ts          không còn requireActiveUser() trong src/app/(admin)/
```

## 3. Database

### 3.1 Bảng

- **`positions`**: thêm `('member', 'Member', 'Tín hữu')`, `sort_order` cuối.
- **`event_registrations`**: thêm `profile_id uuid references profiles on delete set null`; ràng buộc `source` thêm `'portal'`; index duy nhất `(event_id, profile_id)` khi `profile_id` có giá trị và trạng thái khác `cancelled`.
- **`data_requests`**: `id`, `person_id → people on delete cascade`, `kind text` (`export`, `erase`), `requested_by uuid default auth.uid() → profiles on delete set null`, `created_at`, `handled_at`, `handled_by → profiles`; index duy nhất `(person_id, kind)` khi `handled_at is null`.

### 3.2 Dữ liệu khởi tạo và quyền mới

| Quyền | Gán cho |
|---|---|
| `portal.access` | chức vụ `member` |
| `portal.invite` | nhiệm vụ Thư ký, Quản trị hệ thống |

Chức vụ `member` không có quyền nào khác. Trang Người dùng không cho chọn chức vụ này (chỉ tạo qua mời vào cổng).

### 3.3 Hàm và trigger

- `link_portal_account(person, profile)`, `unlink_portal_account(person)`: `portal.invite`, ghi nhật ký.
- Trigger `people_lock_portal`: `activity` sang `moved_away`/`deceased` → tài khoản `member` gắn hồ sơ thành `disabled`.
- `my_giving(year)`, `my_giving_years()`: D9.
- `portal_events()`, `register_me_for_event(...)`, `my_registrations()`, `cancel_my_registration(id)`: D10.
- `request_my_data(kind)`, `mark_data_request_handled(id)`: D11.
- Trang Người dùng không cho chọn chức vụ `member` và không liệt kê tài khoản `member`. **Chuyển tín hữu thành người dùng quản trị** (trường hợp biên): Quản trị hệ thống bấm "Chuyển thành người dùng quản trị" trong phần Cổng tín hữu của hồ sơ, chọn chức vụ; hàm `promote_portal_account(person, position)` đổi chức vụ của chính tài khoản đó (cùng email, cùng hồ sơ), ghi nhật ký. Chiều ngược lại không có.

### 3.4 RLS và nhật ký

| Bảng | SELECT | INSERT / UPDATE / DELETE |
|---|---|---|
| `data_requests` | `members.erase`, hoặc dòng của hồ sơ mình | insert chỉ qua `request_my_data()`; update chỉ qua `mark_data_request_handled()` |
| `event_registrations` | như `005`, cộng dòng có `profile_id = auth.uid()` | như `005`; tín hữu chỉ qua các hàm D10 |

Các bảng khác không đổi: tín hữu không có quyền nào nên RLS hiện có từ chối. Nhật ký: `data_requests` (D13).

## 4. Luồng xử lý chính

- **Mời** (D3): server action `invitePortalMember(personId, locale)`: `requirePermission("portal.invite")`, zod, các bước 1–4, dọn dẹp khi lỗi.
- **Đăng nhập** (D5): `finishSignIn()` thêm bước chọn nơi đến; `/admin/login` và `/portal/login` cùng dùng.
- **Đăng ký sự kiện** (D10): server action gọi `register_me_for_event()` với phiên người dùng; mã gửi một lần chống bấm hai lần; kết quả hiện ngay (đã đăng ký, danh sách chờ, đã đăng ký rồi).
- **In dâng hiến** (D9): trang in đọc `my_giving(year)`, `cache: no-store`, không lưu file.

## 5. Giao diện và i18n

- Cổng làm cho điện thoại trước, cùng token `010`; đầu trang có tên người, ngôn ngữ, **Đăng xuất** luôn thấy.
- Thông tin của tôi: form `/admin/account` (dùng chung), cột mốc chỉ xem.
- Dâng hiến của tôi: chọn năm, bảng theo ngày, tổng năm theo quỹ, nút **In / Lưu PDF**.
- Sự kiện: thẻ sự kiện mở cho mình, nút Đăng ký (câu hỏi thêm nếu có), danh sách Đăng ký của tôi với nút Hủy (xác nhận).
- Quyền riêng tư: ngày đồng ý, link chính sách `/privacy` (`002`), hai nút gửi yêu cầu xuất / xóa (xác nhận), trạng thái yêu cầu.
- Hồ sơ người (admin): phần **Cổng tín hữu**: trạng thái (chưa mời, đã mời, đang dùng, đã khóa), nút Mời / Khóa / Mở khóa / Thu hồi (xác nhận), lý do khi không mời được.
- Chuỗi mới trong `messages/en.json`, `vi.json`.

## 6. Dữ liệu giả

`fake-data/seed/14-portal.sql`: hai hồ sơ giả có tài khoản `member1@vision-fake.test` (đã kích hoạt, tiếng Việt, có dâng hiến đứng tên hai năm, một đăng ký sự kiện) và `member2@vision-fake.test` (đã mời). Thêm vào `fixtures/users.ts`, `01-users.sql` nếu cần cho `check:ui --as`, `fake-data/README.md`, `tai-khoan-thu.md`.

## 7. Kiểm thử

| Loại | Nội dung |
|---|---|
| pgTAP | `60-member-portal`: chức vụ `member` chỉ có `portal.access`; tín hữu không đọc `people` (trừ mình qua hàm), `groups`, `finance_*`, `pastoral_notes`; `my_giving` chỉ của mình, không tính khoản hủy; khóa tự động khi chuyển đi; chỉ `portal.invite` gắn tài khoản. `61-portal-events`: chỉ sự kiện công khai và nội bộ của nhóm mình; chỗ, danh sách chờ, trùng; hủy chỉ của mình. `62-data-requests`: một yêu cầu chưa xử lý mỗi loại, chỉ `members.erase` đánh dấu |
| Vitest | `admin-guard.test.ts` (D2), nơi đến sau đăng nhập, schema zod mời và đăng ký |
| Playwright | `portal.exclusive.spec.ts`: Thư ký mời → email trong Mailpit → tín hữu đăng nhập ở `/portal/login` → vào `/portal`; mở `/admin` bị đưa về cổng; sửa điện thoại; xem dâng hiến, trang in; đăng ký và hủy sự kiện; gửi yêu cầu xóa → Quản trị hệ thống thấy. Người dùng quản trị có hồ sơ thấy Dâng hiến của tôi, Đăng ký của tôi |
| `check:ui` | các trang cổng (tín hữu tiếng Việt và tiếng Anh, điện thoại và máy tính), trang admin mới (`sysadmin`, `deacon`) |

## 8. Rủi ro và điểm cần kiểm chứng sớm

1. **Đổi `requireActiveUser()` sang `requireAdminUser()` trên khoảng 17 file admin** (D2): làm ở task đầu, chạy toàn bộ e2e để chắc không ai mất quyền vào trang. Dự phòng: không có, đây là sửa lỗ hổng bắt buộc trước khi có tài khoản tín hữu.
2. **PDF**: nếu chủ dự án cần file PDF tải về thật (không qua hộp in của trình duyệt), cần thêm thư viện tạo PDF có font tiếng Việt: hỏi duyệt phụ thuộc mới trước khi làm.
3. **Email mời trên production** chưa có tên miền (D14): không chặn code; chặn dùng thật.

## 9. Đối chiếu với spec

| User story | Đáp ứng bởi |
|---|---|
| US1 Mời và vào cổng | D1, D2, D3, D4, D5, D6, D14 |
| US2 Thông tin của tôi | D7, D8 |
| US3 Dâng hiến của tôi | D7, D9 |
| US4 Đăng ký sự kiện | D7, D10 |
| US5 Quyền riêng tư | D11 |
| Trường hợp biên | D3 (email trùng, không email), D4 (chuyển đi, thu hồi), 3.3 `promote_portal_account` (trở thành người dùng quản trị) |
