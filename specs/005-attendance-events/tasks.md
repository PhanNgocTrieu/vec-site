# 005: Điểm danh và sự kiện: Tasks

> Spec: [spec.md](spec.md) (đã duyệt v0.9) · Plan: [plan.md](plan.md) (đã duyệt 2026-12-12)
> Cập nhật: 2026-12-15

## Cách dùng

- Làm theo thứ tự. Mỗi task là một PR nhỏ, hoặc gộp tối đa 3 task vào một PR.
- Chỉ đánh dấu `[x]` khi tiêu chí hoàn thành đạt và test liên quan chạy qua.
- Phát hiện spec hoặc plan sai: dừng lại, sửa tài liệu trước.
- Sau mỗi migration: chạy `pnpm db:reset`, `pnpm db:test`, `pnpm db:types`. Sau khi merge, đẩy migration lên staging.
- Mọi task có giao diện: chạy `pnpm check:ui` trên trang mới và một trang dùng chung khung.
  - Tiếng Anh: `sysadmin`, `secretary` hoặc `leader`.
  - Tiếng Việt: `deacon`, thêm `--mobile`.
  - Chạy e2e đầy đủ trước khi merge.

## Chuẩn bị dịch vụ theo thời điểm

| Khi bắt đầu | Bạn cần chuẩn bị |
|---|---|
| T005 | Không cần gì. `pg_cron` là extension có sẵn của Supabase, bật bằng migration. Nếu staging không chạy được thì tôi hỏi bạn trước khi dùng phương án dự phòng (GitHub Actions) |
| Trước khi dùng thật | Quản trị hệ thống kiểm tra **ngày bắt đầu điểm danh** trên production (mặc định 2027-01-01) |

---

## A. Database

- [x] **T001: Điểm danh: buổi, bảng điểm danh, dòng có mặt, quyền (D1–D6, D10, D17)**
  - Migration `attendance`:
    - quyền mới và gán theo plan 3.2;
    - bảng `attendance_settings` (một dòng, `2027-01-01`), `meetings`, `attendance_rolls`, `attendance_marks`;
    - trigger `guard_meeting`, `version`;
    - hàm `attendance_today()`, `attendance_open()`, `set_attendance()`, `open_empty_roll()`, `attendance_roll()`, `my_roll_groups()`, `attendance_group_ids()`;
    - RLS, nhật ký và `audit.table_permissions`.
  - pgTAP `40-attendance.test.sql`:
    - chỉ Trưởng/Phó hiện tại của nhóm điểm danh được, Thư ký và Core Team không điểm danh được;
    - từ chối ngày quá 7 ngày, trước ngày bắt đầu, sau hôm nay; buổi Chúa Nhật phải là Chúa Nhật; nhóm lưu trữ không mở buổi mới;
    - ở buổi Chúa Nhật, Trưởng/Phó chỉ thấy và ghi bảng của nhóm nhỏ mình;
    - khách (người ngoài nhóm) được đánh dấu có mặt;
    - quyền xem: Core Team chỉ thấy nhóm báo cáo cho mình (cả nhóm nhỏ và ban ngành); Head Unit, Core Team Leader, Thư ký thấy tất cả; Thủ quỹ, Media, Quản trị hệ thống không thấy gì;
    - chỉ Quản trị hệ thống sửa được ngày bắt đầu.
  - **Hoàn thành khi**: `pnpm db:test` xanh; e2e đầy đủ xanh (quyền mới không làm vỡ test cũ).
  - Xong 2026-12-12. Migration `20261212100000_attendance.sql`: 8 quyền mới (cả của T002, T004) và gán theo plan 3.2; `attendance_settings`, `meetings`, `attendance_rolls`, `attendance_marks`; trigger `guard_meeting`, `guard_attendance_roll`; `attendance_today()`, `attendance_start_date()`, `attendance_open()`, `attendance_group_ids()`, `my_roll_groups()`, `set_attendance()`, `open_empty_roll()`, `attendance_roll()` (thành viên vào ngày buổi, cộng khách đã đánh dấu); `open_roll_for_write()` là hàm nội bộ, API không gọi được. RLS chỉ đọc, ghi qua hàm; nhật ký. `src/lib/auth/permissions.ts` thêm 8 mã quyền; `CLAUDE.md`: Nhân sự thêm `newcomers.view`. Các test khóa ma trận quyền cũ (pgTAP 01, 04, 16, 30) cập nhật theo. pgTAP `40-attendance` 34 ý.

- [x] **T002: Người mới, buổi Chúa Nhật, xóa theo yêu cầu (D7–D9)**
  - Migration `newcomers`: bảng `newcomers`, `newcomer_visits`; hàm `save_sunday_count()`, `sunday_overview()`, `add_newcomer_visit()`, `newcomer_matches()`, `erase_newcomer()`; RLS, nhật ký.
  - Migration `erase_person_attendance`: `erase_person()` bỏ `person_id` khỏi nhật ký điểm danh.
  - pgTAP `41-newcomers.test.sql`:
    - chỉ Thư ký ghi tổng số và người mới;
    - `newcomers.view` gồm cả Nhân sự (spec v0.8);
    - người không đồng ý chỉ được cộng vào số;
    - gợi ý trùng theo tên không dấu và số điện thoại;
    - `erase_newcomer` giữ số người mới của buổi và bỏ dữ liệu khỏi nhật ký;
    - `erase_person` xóa dòng có mặt, giữ bảng điểm danh và tổng số;
    - tổng số nhỏ hơn số có mặt các nhóm vẫn lưu được (hàm trả số để cảnh báo).
  - **Hoàn thành khi**: `pnpm db:test` xanh.
  - Xong 2026-12-12. Migration `20261212110000_newcomers.sql`: `newcomers`, `newcomer_visits`; `save_sunday_count()` (trả version và tổng có mặt các bảng nhóm), `sunday_overview()`, `add_newcomer_visit()`, `remove_newcomer_visit()`, `update_newcomer()`, `newcomer_matches()`, `newcomer_list()`, `erase_newcomer()`. Migration `20261212120000_erase_person_attendance.sql`. Khác plan: gợi ý trùng so **tên không dấu trùng khớp**, điện thoại, email, đúng như `possible_duplicates()` của `004` thực tế làm (plan ghi nhầm là trigram); không cần cột `search_text`. pgTAP `41-newcomers` 24 ý.

- [x] **T003: Tổng kết năm (D3)**
  - Migration `attendance_summary`: hàm `attendance_year_summary(year, kind)` và `sunday_year_totals(year)`, theo quyền xem của D6.
  - pgTAP `42-attendance-summary.test.sql`: vắng không tính khi
    - buổi trước ngày người đó vào nhóm, hoặc sau khi họ rời nhóm;
    - nhóm chưa điểm danh buổi đó;
    - buổi trước ngày bắt đầu điểm danh;
    - người đó là khách;
    
    và năm trước ngày bắt đầu trả `null`. Người xem chỉ nhận dòng của nhóm mình được xem.
  - **Hoàn thành khi**: `pnpm db:test` xanh.
  - Xong 2026-12-12. Migration `20261212130000_attendance_summary.sql`: `attendance_year_summary(year, kind)` (mỗi người một dòng, kèm các nhóm của họ trong năm) và `sunday_year_totals(year)`. pgTAP `42-attendance-summary` 16 ý.

- [x] **T004: Sự kiện và đăng ký (D11–D13, D16)**
  - Migration `events`:
    - bảng `events`, `event_registrations`, `event_registration_attempts`;
    - hàm `can_manage_event()`, `register_for_event()`, `promote_registration()`, `cancel_registration()`, `mark_registration_attended()`, `event_registration_attempt()`;
    - RLS, nhật ký.
  - pgTAP `43-events.test.sql`:
    - giới hạn số chỗ, tính cả người đi cùng;
    - hết chỗ thì vào danh sách chờ; đăng ký trùng email hoặc điện thoại thì báo trùng;
    - không chuyển người chờ được khi hết chỗ, hoặc khi còn người chờ trước;
    - quá hạn đăng ký thì từ chối;
    - giới hạn số lần gửi theo nguồn và cho cả trang;
    - quyền: Media chỉ sự kiện công khai, Trưởng/Phó chỉ sự kiện nội bộ của nhóm mình, Thư ký mọi sự kiện;
    - sự kiện đã có đăng ký thì không xóa được.
  - **Hoàn thành khi**: `pnpm db:test` xanh.
  - Xong 2026-12-12. Migration `20261212140000_events.sql`: `events`, `event_registrations`, `event_registration_attempts`; `can_manage_event_as()`, `can_manage_event()`, `event_seats_taken()`, `register_for_event()` (đường công khai chỉ qua secret key; trả `registered`, `waitlisted`, `duplicate`, `closed`), `promote_registration()`, `cancel_registration()`, `mark_registration_attended()`, `event_registration_attempt()`. Thứ tự danh sách chờ theo `created_at` là `clock_timestamp()` (đúng thứ tự gửi kể cả trong một transaction). Khách (anon) đọc sự kiện công khai đã đăng (chỉ các cột công khai). pgTAP `43-events` 30 ý.

- [x] **T005: Spike `pg_cron`: tự xóa thông tin đăng ký sau 90 ngày (D15, S1)**
  - Migration `event_purge`: bật `pg_cron`; hàm `purge_event_registrations()`; lịch chạy mỗi ngày.
  - pgTAP `44-event-purge.test.sql`: đăng ký của sự kiện đã qua 90 ngày mất tên, email, điện thoại, câu trả lời, và nhật ký cũng bỏ các trường đó; trạng thái, số người đi cùng, đã đến vẫn còn; sự kiện chưa đủ 90 ngày không bị đụng tới.
  - Sau khi merge: kiểm tra job có trong `cron.job` trên staging. Ghi kết quả S1 vào plan mục 8. Nếu không chạy được thì dừng và hỏi chủ dự án.
  - **Hoàn thành khi**: pgTAP xanh; job chạy được trên staging.
  - Xong 2026-12-12. Migration `20261212150000_event_purge.sql`: `pg_cron`, `purge_event_registrations()`, lịch `17 19 * * *` (02:17 giờ Việt Nam). pgTAP `44-event-purge` 8 ý. S1 đạt ở local và staging (plan mục 8).

- [x] **T006: Dữ liệu giả điểm danh và sự kiện**
  - `fake-data/seed/11-attendance.sql`:
    - ngày bắt đầu lùi về 2026-10-01;
    - buổi Chúa Nhật, buổi nhóm nhỏ, buổi ban ngành theo ngày tương đối, có buổi trong hạn và buổi ngoài hạn 7 ngày;
    - một nhóm bỏ một tuần không điểm danh;
    - người mới giả, có người đến hai lần.
  - `fake-data/seed/12-events.sql`: sự kiện công khai còn chỗ, sự kiện đã đầy có danh sách chờ, sự kiện nội bộ của một ban ngành, sự kiện đã qua 90 ngày.
  - `check:no-fake-data` đếm thêm người mới và đăng ký có email giả. Cập nhật `fake-data/README.md`.
  - **Hoàn thành khi**: `pnpm db:reset` chạy sạch; `pnpm db:test` và e2e đầy đủ xanh.
  - Xong 2026-12-12. `fake-data/seed/11-attendance.sql`, `12-events.sql` (ngày bắt đầu lùi 75 ngày theo hôm nay thay vì cố định 2026-10-01, để dữ liệu giả luôn dùng được). `check:no-fake-data` đếm thêm người mới, sự kiện, đăng ký giả (`FAKE_ATTENDANCE_IDS` trong `scripts/ops.mts`). Các test pgTAP 16, 40, 41, 43, 44 chỉ đếm dữ liệu của chính test.

## B. Giao diện

- [x] **T007: Menu "Điểm danh và sự kiện", cài đặt ngày bắt đầu (D10, D18)**
  - Thêm phần menu mới trong `nav-items.ts` (mỗi mục theo quyền của nó) và chuỗi `en.json`, `vi.json`.
  - Trang `/admin/settings/attendance` cho Quản trị hệ thống.
  - Unit test cho nav. E2E: ai thấy mục nào; Thủ quỹ không thấy phần này; Quản trị hệ thống đổi được ngày bắt đầu.
  - **Hoàn thành khi**: test xanh; `check:ui` hai ngôn ngữ.
  - Xong 2026-12-12. Phần menu "Điểm danh và sự kiện" (`nav-items.ts`): Điểm danh (người là Trưởng/Phó của ít nhất một nhóm, `leadsGroup`), Buổi Chúa Nhật (`attendance.record_sunday`), Người mới (`newcomers.view`); "Cài đặt điểm danh" ở phần Hệ thống (`attendance.configure`). Tổng kết năm và Sự kiện thêm ở T010, T011. Khác tiêu chí cũ: Thủ quỹ (chức vụ Trưởng/Phó) **thấy** mục Người mới, theo spec v0.8 (Q1). Khác D18: Thư ký không thấy "Điểm danh" nếu không là Trưởng/Phó nhóm nào; chủ dự án chốt (spec v0.9): Thư ký ghi được bảng Chúa Nhật của mọi nhóm, làm ở T014. E2E `admin-shell.spec.ts` (menu từng tài khoản), `attendance.exclusive.spec.ts`.

- [x] **T008: Điểm danh trên điện thoại (US1; phần Trưởng/Phó của US2)**
  - Trang `/admin/attendance`:
    - chọn loại, nhóm (chọn sẵn nếu chỉ có một), ngày (mặc định hôm nay; loại Chúa Nhật thì là Chúa Nhật gần nhất);
    - `RollList` chạm để đổi trạng thái, số có mặt dính ở đầu trang;
    - thêm khách bằng tra tên; nút "Không ai có mặt";
    - buổi quá 7 ngày chỉ xem; nhóm chưa có thành viên thì hiện `EmptyState`.
  - Server action `toggleAttendance`: khi lỗi, trả lại trạng thái cũ và hiện lỗi ngay ở dòng đó.
  - `src/lib/attendance/dates.ts` và unit test (giờ Việt Nam, Chúa Nhật gần nhất, hạn 7 ngày).
  - E2E (điện thoại):
    - Trưởng nhóm chạm, thấy số cập nhật, thêm khách;
    - buổi cũ chỉ xem;
    - ở buổi Chúa Nhật chỉ thấy bảng nhóm nhỏ mình;
    - người không phải Trưởng/Phó không mở được bảng.
  - **Hoàn thành khi**: test xanh; `check:ui --mobile` hai ngôn ngữ, không cuộn ngang.
  - Xong 2026-12-12. `/admin/attendance` (`page.tsx`, `RollList.tsx`, `actions.ts`): đổi trạng thái lạc quan, lỗi thì trả lại và báo ở dòng đó; khách qua `PersonPicker`. `src/lib/attendance/dates.ts` và `tests/unit/attendance-dates.test.ts`. E2E `attendance.exclusive.spec.ts` (khổ điện thoại).

- [x] **T009: Buổi Chúa Nhật của Thư ký, danh sách người mới (US2)**
  - Trang `/admin/attendance/sunday`:
    - nhập tổng số; xem số có mặt của từng nhóm nhỏ; cảnh báo khi tổng số nhỏ hơn;
    - thêm người mới, có gợi ý trùng và ô đồng ý; nút "+1 người mới không lưu thông tin".
  - Trang `/admin/newcomers`: danh sách (ngày đến, số lần đến, thông tin đã ghi), chỉ xem; Thư ký xóa theo yêu cầu, có hộp xác nhận.
  - E2E:
    - Thư ký nhập tổng số, thấy cảnh báo, thêm người mới, thấy gợi ý trùng khi người đó đến lần hai;
    - Nhân sự và Trưởng nhóm xem được danh sách người mới, không sửa được;
    - Thủ quỹ không mở được trang.
  - **Hoàn thành khi**: test xanh; `check:ui` hai ngôn ngữ.
  - Xong 2026-12-12. `/admin/attendance/sunday` (`SundayCountForm`, `NewcomerForm`, `actions.ts`), `/admin/newcomers` (`EraseNewcomer`). Khác tiêu chí cũ: Thủ quỹ mở được danh sách người mới (chỉ xem), theo spec v0.8. Chưa có giao diện sửa thông tin người mới (hàm `update_newcomer()` đã có): chủ dự án chốt làm ngay, ở T015.

- [x] **T010: Tổng kết năm và xuất Excel (US5)**
  - Trang `/admin/attendance/summary`:
    - chọn năm và loại; `YearSummaryTable` hai cột hiện diện, vắng;
    - năm chưa có dữ liệu thì hiện "-";
    - loại Chúa Nhật thì có thêm tổng số người có mặt và tổng người mới.
  - Route `summary/export/route.ts` xuất Excel, kiểm quyền như trang.
  - Unit test: hiện "-", cột của file Excel. E2E: Core Team chỉ thấy người trong các nhóm báo cáo cho mình; năm 2026 hiện "-" khi ngày bắt đầu là 2027; tải được file.
  - **Hoàn thành khi**: test xanh; `check:ui` hai ngôn ngữ.
  - Xong 2026-12-15. `/admin/attendance/summary` (`page.tsx`, `data.ts`, `export/route.ts`); `src/lib/attendance/summary.ts`, `export.ts`, `access.ts` (`canSeeAttendance()`: `attendance.view_all`, `attendance.view_reporting` hoặc là Trưởng/Phó; database giới hạn dòng). Năm chọn được: từ năm trước ngày bắt đầu (tối đa 2 năm trước) đến năm nay. Menu "Tổng kết năm". Unit `attendance-summary.test.ts`; e2e `attendance-summary.exclusive.spec.ts`.

- [x] **T011: Quản lý sự kiện và danh sách đăng ký (US4, phần admin)**
  - Trang `/admin/events`, `new/`, `[id]/`:
    - tạo, sửa sự kiện; bật đăng ký (số chỗ, hạn đăng ký, tối đa 5 câu hỏi thêm);
    - danh sách đăng ký: tìm, lọc trạng thái, đánh dấu đã đến, hủy;
    - chuyển người chờ đầu tiên (nút chỉ bật khi còn chỗ);
    - thêm người tham dự bằng tay; xuất Excel.
  - Lưu sự kiện xong thì gọi `revalidateTag('events')`.
  - E2E: Media tạo sự kiện công khai; Trưởng nhóm chỉ tạo được sự kiện nội bộ cho nhóm mình; Media chuyển người chờ và xuất Excel.
  - **Hoàn thành khi**: test xanh; `check:ui` hai ngôn ngữ.
  - Xong 2026-12-15. `/admin/events`, `new/`, `[id]/` (`EventForm`, `Registrations`, `EventLifecycle`), `actions.ts`, `[id]/export/route.ts`; `src/lib/events/` (`time.ts` giờ Việt Nam và slug, `capacity.ts`, `export.ts`, `access.ts`), `src/lib/validation/events.ts`. Lưu sự kiện gọi `updateTag('events')` (Next 16: server action dùng `updateTag` để trang công khai thấy bản mới ngay; `revalidateTag` một tham số đã bỏ). Sự kiện có đăng ký thì chỉ hủy (khôi phục được), không xóa. Trạng thái sự kiện, đăng ký thêm vào `status-tones.ts`. Menu "Sự kiện". Unit `events.test.ts`; e2e `events-admin.spec.ts`.

- [x] **T012: Spike trang công khai tĩnh, trang sự kiện, form đăng ký (US4, D13, D14, S2)**
  - Đọc hướng dẫn Cache Components trong `node_modules/next/dist/docs/`. Trang `/[locale]/events` và `/[locale]/events/[slug]` đọc sự kiện bằng `'use cache'` và `cacheTag('events')`.
  - `RegistrationForm`: ô ẩn, thời gian điền tối thiểu, `submission_id`, ô đồng ý. Server action gọi bằng secret key.
  - Chuỗi `PublicEvents` dịch đủ hai ngôn ngữ.
  - Ghi kết quả S2 vào plan mục 8. Nếu cách này không ổn thì dùng phương án dự phòng (đọc lúc build) và báo chủ dự án.
  - E2E, chạy cả với bản build production `CI=1`:
    - khách đăng ký ở hai ngôn ngữ;
    - sự kiện đầy thì vào danh sách chờ;
    - đăng ký lại thì báo đã đăng ký;
    - sửa sự kiện trong admin thì trang công khai hiện bản mới.
  - **Hoàn thành khi**: test xanh; `pnpm build` vẫn báo trang sự kiện là tĩnh; `check:ui` trang công khai hai ngôn ngữ (cả `--mobile`).

- [x] **T014: Thư ký ghi bảng Chúa Nhật của mọi nhóm nhỏ (spec v0.9, D19)** (làm trước T010)
  - Migration: `open_roll_for_write()`, `attendance_roll()` cho phép `attendance.record_sunday` ở loại `sunday` với mọi nhóm nhỏ; giữ kiểm tra ngày, Chúa Nhật, nhóm lưu trữ.
  - pgTAP: Thư ký đánh dấu, bỏ đánh dấu bảng Chúa Nhật của nhóm không mình phụ trách; không ghi được buổi nhóm nhỏ, ban ngành; quá 7 ngày bị từ chối; người khác (Media, Core Team) vẫn bị từ chối.
  - Giao diện: `/admin/attendance` cho Thư ký chọn mọi nhóm nhỏ ở loại Chúa Nhật (chỉ loại đó); menu "Điểm danh" hiện cho Thư ký; trang Buổi Chúa Nhật có link "Mở bảng" từng nhóm.
  - E2E: Thư ký mở bảng Hai Châu từ trang Buổi Chúa Nhật, đánh dấu một người; không thấy loại nhóm nhỏ, ban ngành của nhóm khác.
  - **Hoàn thành khi**: pgTAP, unit, e2e xanh; `check:ui` hai ngôn ngữ; migration lên staging sau merge.
  - Xong 2026-12-12. Migration `20261212160000_secretary_sunday_rolls.sql`: `can_write_roll()`; `open_roll_for_write()`, `attendance_roll()` dùng hàm này. pgTAP `45-secretary-sunday-rolls` 13 ý. Menu: mục Điểm danh có `leadsGroupOr: "attendance.record_sunday"`. Nút "Mở bảng" có nhãn bắt đầu bằng chữ hiển thị (axe `label-content-name-mismatch`).

- [x] **T015: Sửa thông tin người mới (spec v0.9 US2, D19)** (làm trước T010)
  - Nút "Sửa" trên `/admin/newcomers` cho `newcomers.manage`: họ tên, điện thoại, email, ghi chú (zod `newcomerSchema` dùng chung, bỏ ô đồng ý); báo khi người khác vừa sửa (`40001`).
  - E2E: Thư ký sửa ghi chú và điện thoại, danh sách cập nhật, nhật ký có dòng; Nhân sự không thấy nút.
  - **Hoàn thành khi**: test xanh; `check:ui` hai ngôn ngữ.
  - Xong 2026-12-12. Trang `/admin/newcomers/[id]` (`NewcomerEditForm`), action `updateNewcomer`; `newcomerEditSchema` dùng chung các trường với `newcomerSchema`. Theo mẫu sửa bằng trang riêng như `titles/[id]`.

## C. Production và tài liệu

- [ ] **T013: Production và tài liệu**
  - README: các trang mới, quyền mới, tự xóa đăng ký. Roadmap: trạng thái `005`. `CLAUDE.md`: thêm dòng về điểm danh, nếu cần.
  - Hướng dẫn ngắn bằng tiếng Việt cho Trưởng/Phó nhóm và Thư ký: `docs/attendance/huong-dan-diem-danh.md`.
  - Production: workflow deploy chạy migration; `check:no-fake-data` qua; job `pg_cron` có trên production; ngày bắt đầu điểm danh đúng.
  - **Hoàn thành khi**: các kiểm tra trên đạt; tài liệu khớp code.
  - **Cần**: Supabase production (qua workflow deploy).

---

## Đối chiếu user story

| User story | Tasks |
|---|---|
| US1 Điểm danh nhóm nhỏ, ban ngành | T001, T006, T008 |
| US2 Buổi Chúa Nhật | T001, T002, T008, T009, T014, T015 |
| US3 (bỏ ở v0.6) | Không làm |
| US4 Sự kiện có đăng ký | T004, T005, T011, T012 |
| US5 Tổng kết năm | T001 (ngày bắt đầu), T003, T007 (cài đặt), T010 |
| Trường hợp biên | Cùng lúc, Chúa Nhật, 7 ngày: T001. Xóa hồ sơ: T002. Mất mạng: T008. Tổng số nhỏ hơn: T002, T009. Đăng ký trùng: T004 |
