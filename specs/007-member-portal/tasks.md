# 007: Cổng tín hữu: Tasks

> Spec: [spec.md](spec.md) (đã duyệt v0.2) · Plan: [plan.md](plan.md) (đã duyệt 2026-12-16; PDF bằng hộp in của trình duyệt)
> Cập nhật: 2026-12-16

## Cách dùng

- Làm theo thứ tự, sau `009`. Mỗi task là một PR nhỏ, hoặc gộp tối đa 3 task vào một PR.
- Chỉ đánh dấu `[x]` khi tiêu chí hoàn thành đạt và test liên quan chạy qua.
- Phát hiện spec hoặc plan sai: dừng lại, sửa tài liệu trước.
- Sau mỗi migration: `pnpm db:reset`, `pnpm db:test`, `pnpm db:types`.
- Mọi task có giao diện: `pnpm check:ui` trên trang mới và một trang dùng chung khung, tiếng Anh và tiếng Việt, máy tính và điện thoại. Chạy e2e đầy đủ trước khi merge.

## Chuẩn bị dịch vụ theo thời điểm

| Khi bắt đầu | Bạn cần chuẩn bị |
|---|---|
| T001–T008 | Không cần gì: Supabase local và Mailpit |
| Trước khi mời tín hữu thật | **Tên miền đã xác minh** cho email (roadmap câu hỏi mở 1) |

---

## A. Nền

- [ ] **T001: Khu quản trị đòi `admin.access` (D2)**
  - `requireAdminUser()` trong `src/lib/auth/permissions.ts`; đổi mọi `requireActiveUser()` trong `src/app/(admin)/`; `tests/unit/admin-guard.test.ts`.
  - **Hoàn thành khi**: test quét không còn `requireActiveUser()` trong `src/app/(admin)/`; unit test: tài khoản active không có `admin.access` bị đưa đi; toàn bộ e2e qua (không ai mất quyền vào trang).

- [ ] **T002: Chức vụ Tín hữu, gắn tài khoản, khóa tự động, dâng hiến của tôi (D1, D4, D8, D9, D12)**
  - Migration `member_portal`: chức vụ `member`, quyền `portal.access`, `portal.invite`; `link_portal_account()`, `unlink_portal_account()`, `promote_portal_account()`; trigger khóa khi chuyển đi/qua đời; `my_giving()`, `my_giving_years()`. Seed `14-portal.sql` (`member1`, `member2`), cập nhật fixtures và tài liệu fake-data.
  - pgTAP `60-member-portal.test.sql`.
  - **Hoàn thành khi**: `member` chỉ có `portal.access`; tín hữu không đọc `people`, `groups`, `finance_*`, `pastoral_notes`, `audit_log`; `update_my_person()` và `my_milestones()` chạy cho tín hữu; `my_giving` chỉ của mình, bỏ khoản hủy; khóa tự động; chỉ `portal.invite` gắn tài khoản; `promote_portal_account` chỉ Quản trị hệ thống.

- [ ] **T003: Đăng ký sự kiện của tôi, yêu cầu về dữ liệu (D10, D11, D13)**
  - Migration `portal_events`: `event_registrations.profile_id`, nguồn `portal`, `portal_events()`, `register_me_for_event()`, `my_registrations()`, `cancel_my_registration()`; mở rộng xóa 90 ngày. Migration `data_requests`: bảng, `request_my_data()`, `mark_data_request_handled()`, RLS, nhật ký.
  - pgTAP `61-portal-events.test.sql`, `62-data-requests.test.sql`.
  - **Hoàn thành khi**: tín hữu chỉ thấy sự kiện công khai và nội bộ của nhóm mình; chỗ, danh sách chờ, trùng như `005`; chỉ hủy được đăng ký của mình; người dùng quản trị có hồ sơ cũng đăng ký được; một yêu cầu chưa xử lý mỗi loại; chỉ `members.erase` đánh dấu đã xử lý; toàn bộ pgTAP qua.

## B. Giao diện

- [ ] **T004: Mời vào cổng trên hồ sơ người (US1; D3, D4, D14)**
  - Phần **Cổng tín hữu** trên `/admin/people/[id]`: trạng thái, Mời (chọn ngôn ngữ), Khóa / Mở khóa, Thu hồi, Chuyển thành người dùng quản trị (Quản trị hệ thống), lý do khi không mời được; trang Người dùng ẩn tài khoản `member`.
  - **Hoàn thành khi**: e2e: Thư ký mời → thư trong Mailpit; hồ sơ không email, đã gắn tài khoản, email trùng → không mời được kèm lý do; Media không thấy phần này và server action từ chối; thu hồi xong thì "Xóa theo yêu cầu" mở được; `check:ui` sạch.

- [ ] **T005: Đăng nhập và khung cổng (US1; D5, D6)**
  - `/portal/login` dùng lại form đăng nhập; nơi đến sau đăng nhập theo quyền; layout `src/app/(portal)/portal/` (tên, ngôn ngữ, Đăng xuất), `requirePortalUser()`, `instant = false` (test hiện có mở rộng sang cổng).
  - **Hoàn thành khi**: e2e: `member1` đăng nhập ở `/portal/login` vào `/portal`; mở `/admin` bị đưa về `/portal`; người dùng quản trị đăng nhập ở `/portal/login` vào `/admin`; tài khoản đã khóa bị từ chối; `check:ui` sạch hai ngôn ngữ.

- [ ] **T006: Thông tin của tôi và dâng hiến của tôi (US2, US3; D7, D8, D9)**
  - `src/components/self/` (`MyDetailsForm` tách từ `/admin/account`, `MyGivingTable`, `GivingPrint`); `/portal`, `/portal/giving`, `/portal/giving/print`; `/admin/my-giving`, `/admin/my-giving/print`; mục menu Cá nhân.
  - **Hoàn thành khi**: e2e: tín hữu sửa điện thoại, nhật ký có dòng; xem dâng hiến theo năm, tổng đúng, khoản hủy không tính; trang in hiện đủ và không có menu; người dùng quản trị có hồ sơ thấy cùng nội dung; `/admin/account` vẫn chạy như trước; `check:ui` sạch.

- [ ] **T007: Sự kiện và đăng ký của tôi (US4; D7, D10)**
  - `src/components/self/MyRegistrations`; `/portal/events`; `/admin/my-registrations`; đăng ký (câu hỏi thêm), hủy (xác nhận).
  - **Hoàn thành khi**: e2e: tín hữu đăng ký sự kiện công khai, thấy trong danh sách, hủy được; sự kiện đầy → danh sách chờ; sự kiện nội bộ của nhóm khác không hiện; người quản lý sự kiện thấy đăng ký nguồn "cổng"; `check:ui` sạch.

- [ ] **T008: Quyền riêng tư và yêu cầu về dữ liệu (US5; D11)**
  - `/portal/privacy`: ngày đồng ý, link chính sách, gửi yêu cầu xuất / xóa (xác nhận), trạng thái; trên hồ sơ người và Tổng quan của Quản trị hệ thống: yêu cầu chờ xử lý, đánh dấu đã xử lý.
  - **Hoàn thành khi**: e2e: tín hữu gửi yêu cầu xóa, gửi lần hai bị báo đã có; Quản trị hệ thống thấy số chờ và đánh dấu đã xử lý; Thư ký không đánh dấu được; `check:ui` sạch.

## C. Tài liệu

- [ ] **T009: Tài liệu**
  - README (cổng tín hữu, mời, khóa); hướng dẫn tiếng Việt cho Thư ký `docs/portal/huong-dan-cong-tin-huu.md`; ma trận quyền `001` (cột Tín hữu); `CLAUDE.md` (`requireAdminUser()`, khu `(portal)`); roadmap.
  - **Hoàn thành khi**: nhãn khớp `messages/vi.json`; `pnpm format:check` sạch.

---

## Đối chiếu user story

| User story | Tasks |
|---|---|
| US1 Mời và vào cổng | T001, T002, T004, T005 |
| US2 Thông tin của tôi | T002, T006 |
| US3 Dâng hiến của tôi | T002, T006 |
| US4 Đăng ký sự kiện | T003, T007 |
| US5 Quyền riêng tư | T003, T008 |
| Trường hợp biên | T002 (khóa tự động, chuyển thành người dùng quản trị), T004 (email trùng, không email, thu hồi) |
