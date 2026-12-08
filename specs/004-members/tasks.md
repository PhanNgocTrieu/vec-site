# 004: Tín hữu và tổ chức: Tasks

> Spec: [spec.md](spec.md) · Plan: [plan.md](plan.md) (cả hai đã duyệt)
> Cập nhật: 2026-12-07

## Cách dùng

- Làm theo thứ tự. Mỗi task là một PR nhỏ.
- Chỉ đánh dấu `[x]` khi tiêu chí hoàn thành đạt và test liên quan chạy qua.
- Phát hiện spec hoặc plan sai: dừng, sửa tài liệu trước.
- **Cần** cho biết dịch vụ bên ngoài task phụ thuộc. Không ghi nghĩa là chỉ cần máy local (Docker đang chạy).
- **Migration**: merge vào `main` thì workflow deploy tự đưa lên production. Mỗi task có migration, sau khi merge, đưa lên staging bằng tay (README mục 5). Migration chỉ thêm (expand), chạy được với code cũ.
- Mỗi task có migration: `pnpm db:types` và thêm dữ liệu giả vào `fake-data/seed/03-members.sql` khi bảng mới cần cho test.

## Chuẩn bị dịch vụ theo thời điểm

| Khi bắt đầu | Bạn cần chuẩn bị |
|---|---|
| T017 | Tên các cột của file Excel danh sách thành viên hiện có (chỉ tên cột, không gửi dữ liệu) |
| T018 | Sẵn sàng tự chạy import dữ liệu thật trên production và rà soát (không cần dịch vụ mới) |

---

## A. Spike và database

- [x] **T001: Spike đọc Excel trong trình duyệt (S4)**
  - So sánh các thư viện đọc `.xlsx` (còn bảo trì, không có lỗ hổng đã biết qua `pnpm audit`, kích thước khi tải động), chọn một; bản ổn định mới nhất.
  - `fake-data/imports/people-sample.xlsx` và `people-with-errors.xlsx` (dữ liệu giả): ngày sinh dạng ngày và dạng chữ, số điện thoại dạng số (mất số 0 đầu) và dạng chữ, ô trống, dòng thừa.
  - `src/lib/members/read-sheet.ts`: đọc sheet đầu tiên ra mảng dòng theo tên cột (chưa kiểm tra nghiệp vụ).
  - Ghi kết quả vào plan mục 8, S4 (kể cả khi chọn phương án dự phòng CSV).
  - **Hoàn thành khi**: unit test đọc hai file mẫu ra đúng số dòng, ngày đúng, số điện thoại giữ số 0 đầu; kết quả S4 ghi trong plan.
  - Xong 2026-12-07. Chọn `read-excel-file` (kết quả S4 trong plan). `src/lib/members/read-sheet.ts`: `readPeopleSheet` (dòng theo tên cột, số dòng Excel, bỏ dòng trống, NFC), `phoneFromCell`, `dateFromCell`. `fake-data/imports/make-samples.mts` tạo hai file mẫu giả bằng `write-excel-file` (devDependency; T017 có thể cần làm dependency để tạo file mẫu trong trình duyệt). 14 unit test mới (261 tổng).

- [x] **T002: Hồ sơ người, gia đình, cột mốc (database, S1)**
  - Migration `members_core`: extension `unaccent`, `pg_trgm`; `immutable_unaccent`, `normalize_phone`; bảng `people`, `households`, `milestone_types` (7 loại khởi tạo), `milestones` (plan 3.1); trigger `search_text`, `version`, lưu trữ gia đình khi hết người, trigger chặn đổi `profile_id` nếu thiếu `users.manage`.
  - Quyền mới (plan 3.2) và gán cho chức vụ, nhiệm vụ. `can_view_person()` bản đầu: chỉ `members.view` (Leader thêm ở T003).
  - RLS và nhật ký cho bốn bảng (plan 3.4). `src/lib/auth/permissions.ts`: thêm quyền vào kiểu `Permission`.
  - Dữ liệu giả: `fake-data/seed/03-members.sql` (người có tên Việt có dấu, gia đình, cột mốc); hồ sơ gắn tài khoản `deacon@`, `secretary@`.
  - **Hoàn thành khi**: pgTAP `12-members-core.test.sql`: RLS bật, `anon` không làm gì được; Pastoral/Deacon/Secretary/System admin đọc được, Media và Thủ quỹ đọc 0 dòng; chỉ `members.manage` ghi; không ai DELETE `people`; `version` tăng; `search_text` bỏ dấu đúng cả chữ tổ hợp và "đ/Đ" (S1, ghi kết quả vào plan); gia đình tự lưu trữ; gắn `profile_id` cần `users.manage`; nhật ký ghi đủ.
  - Xong 2026-12-07. Migration `20261207100000_members_core.sql`: 11 quyền của 004 (cả quyền dùng ở T003–T005), bốn bảng, trigger, RLS, nhật ký. Staff **không** nhận `org_chart.view` theo chức vụ (giữ quy tắc `001`: Staff không có quyền mặc định); plan 3.2 đã sửa. `check:no-fake-data` và bước kiểm trong workflow deploy đếm thêm hồ sơ người giả. pgTAP `12-members-core` 53 test; `01`, `04` cập nhật theo ma trận quyền mới (309 tổng). Seed `03-members.sql`: 15 người, 5 gia đình, 8 cột mốc; hồ sơ gắn tài khoản giả Deacon, Secretary, Leader. 261 unit; toàn bộ e2e trên bản build 263 qua.

- [x] **T003: Nhóm và phạm vi Leader (database, S5)**
  - Migration `groups`: bảng `groups` (năm ban ngành khởi tạo), `group_members` có lịch sử (plan D8); `my_person_id()`, `led_group_ids()`, `can_view_person()` đầy đủ (Leader); `change_group_role()`; trigger: nhóm lưu trữ không nhận thành viên, không lưu trữ nhóm còn thành viên. RLS, nhật ký.
  - Dữ liệu giả: hai nhóm nhỏ; hồ sơ của `leader@vision-fake.test` là Trưởng một nhóm nhỏ.
  - **Hoàn thành khi**: pgTAP `13-groups.test.sql`: Leader chỉ thấy người (và gia đình, cột mốc) trong nhóm mình là Trưởng/Phó; sau `change_group_role(..., null)` thấy 0 người; Leader chưa gắn hồ sơ thấy 0 người (S5); đổi vai trò giữ lịch sử; ràng buộc nhóm lưu trữ; chỉ `groups.manage` ghi.
  - Xong 2026-12-07. Migration `20261207110000_groups.sql`: hai bảng, năm ban ngành, `my_person_id()`, `led_group_ids()`, `can_view_person()` đầy đủ, `change_group_role()` (từ chối ngày đổi trước ngày bắt đầu vai trò hiện tại), hai trigger lưu trữ; Leader thấy gia đình của người trong phạm vi; không ai DELETE nhóm hay dòng thành viên. Seed `04-groups.sql`: hai nhóm nhỏ (Trưởng: hồ sơ của `leader@` và `deacon@`), thành viên bốn ban ngành, một người đã rời nhóm. pgTAP `13-groups` 48 test; `12` sửa kỳ vọng của Leader (4 người); tổng 357. S5 ghi trong plan.

- [x] **T004: Sơ đồ tổ chức (database)**
  - Migration `org_chart`: `boards`, `board_roles`, `board_terms`; trigger chặn vòng `include_board_id`; `org_chart()`, `org_chart_history(board_id)` (plan D9). Khởi tạo Ban lãnh đạo (Mục sư quản nhiệm, Chấp sự; gồm Trưởng các nhóm) và Ban nhân sự mở rộng (gồm Ban lãnh đạo và Phó các nhóm). RLS, nhật ký.
  - Dữ liệu giả: nhiệm kỳ Mục sư quản nhiệm, Chấp sự (một người vừa Chấp sự vừa Trưởng nhóm).
  - **Hoàn thành khi**: pgTAP `14-org-chart.test.sql`: `org_chart()` có người gán tay và Trưởng/Phó tự động kèm tên nhóm, gộp người xuất hiện nhiều lần, bỏ nhiệm kỳ đã kết thúc (còn trong lịch sử); Media và Thủ quỹ gọi được `org_chart()` nhưng đọc 0 dòng ở bảng; vòng lặp ban bị chặn; chỉ `org_chart.manage` ghi.
  - Xong 2026-12-07. Migration `20261207120000_org_chart.sql`: ba bảng, hai ban khởi tạo (vai trò Mục sư quản nhiệm, Chấp sự), trigger chặn vòng ban; `org_chart()` trả mỗi người một dòng mỗi ban kèm mảng vai trò (`role`, `group_lead`, `group_deputy`, tên nhóm Anh/Việt để màn hình ghép "Trưởng <nhóm>"); `org_chart_history(board_id)`. `org_chart()` trả thêm `board_id` và tên ban (người xem không đọc được bảng `boards`, cần id để mở lịch sử); ban chưa có ai thì người chỉ có quyền xem không thấy. Không ai DELETE ban, vai trò, nhiệm kỳ. Seed `05-org-chart.sql`: Mục sư quản nhiệm, hai Chấp sự (cũng là Trưởng nhóm), một nhiệm kỳ đã kết thúc. pgTAP `14-org-chart` 39 test (tổng 396).

- [x] **T005: Ghi chú thăm viếng và nhật ký theo quyền (database)**
  - Migration `pastoral_notes`: bảng, RLS (plan 3.4), trigger chặn đổi `person_id`/`author_id`, `audit.log_pastoral_note()`.
  - Migration `members_audit`: `audit.table_permissions` (plan 3.4); thay `audit_log_entries()`, `audit_log_tables()` để lọc theo quyền; tên người được nói tới lấy cả từ `people`.
  - Trang Nhật ký: tên Anh/Việt cho các bảng mới.
  - **Hoàn thành khi**: pgTAP `15-pastoral-notes.test.sql`: Pastoral/Deacon thấy mọi ghi chú, Leader chỉ của người trong nhóm mình, Secretary/System admin/Thủ quỹ đọc 0 dòng; chỉ tác giả sửa; không ai xóa; nhật ký ghi chú không có nội dung. `16-members-audit.test.sql`: dòng nhật ký `people` chỉ trả cho người có `members.view`, dòng `pastoral_notes` chỉ cho `pastoral_notes.access`; System admin không thấy dòng ghi chú nào. Test nhật ký có sẵn (`10-read-audit-log`) vẫn qua.
  - Xong 2026-12-07. Migration `20261207130000_pastoral_notes.sql` (bảng, RLS, trigger chặn đổi người/tác giả, `audit.log_pastoral_note()` bỏ `body`) và `20261207130100_members_audit.sql` (`audit.table_permissions`, `audit.can_read_table()`; thay `audit_log_entries()`, `audit_log_tables()`, và cả `audit_log_actors()` để người chỉ viết ghi chú không lộ qua bộ lọc; policy SELECT trực tiếp trên `audit.log` cũng lọc theo quyền). Trang Nhật ký: tên Anh/Việt và mô tả dòng cho 10 bảng mới, câu giới thiệu nói rõ chỉ thấy dòng về dữ liệu được xem. Seed `06-pastoral-notes.sql`: 3 ghi chú. pgTAP `15` 24 test, `16` 17 test (tổng 437); e2e `audit-log.spec.ts` thêm một test (265 qua).

- [x] **T006: Xóa hồ sơ theo yêu cầu (database, S3)**
  - Migration: `erase_person(person_id, typed_name)` (plan D11); sửa `audit.prevent_change()` cho cờ `audit.erasing`; thêm hành động `erase` vào nhật ký.
  - **Hoàn thành khi**: pgTAP `17-erase-person.test.sql`: xóa hồ sơ, cột mốc, thành viên nhóm, nhiệm kỳ, ghi chú; nhật ký về người đó chỉ còn một dòng `erase` không có dữ liệu cá nhân; gõ sai tên hoặc hồ sơ gắn tài khoản → từ chối, không xóa gì; người không có `members.erase` bị từ chối; role `authenticated` tự đặt `audit.erasing` rồi xóa nhật ký → vẫn bị từ chối (S3, ghi kết quả vào plan).
  - Xong 2026-12-07. Migration `20261207140000_erase_person.sql`: hành động `erase` trong `audit.log`; `audit.prevent_change()` cho DELETE chỉ khi có cờ và không chạy dưới role API; `erase_person()` so họ tên đã bỏ khoảng trắng thừa và chuẩn hóa Unicode (phân biệt dấu), từ chối hồ sơ gắn tài khoản (gỡ ở T015) hoặc không tồn tại. Gia đình của người bị xóa giữ nguyên (tự lưu trữ nếu hết người). Trang Nhật ký: hành động "Xóa theo yêu cầu", dòng hiện "(hồ sơ đã xóa theo yêu cầu…)". pgTAP `17` 24 test (tổng 461); S3 ghi trong plan.

- [x] **T007: Hàm tìm kiếm, tra tên, tìm trùng, import (database, S2)**
  - Migration `members_functions`: `search_people()` (invoker; bộ lọc plan 3.3; mặc định ẩn người không còn sinh hoạt), `person_lookup()`, `possible_duplicates()`, `import_people(rows jsonb)`.
  - S2: đo `search_people` với 2.000 người giả (script tạo dữ liệu tạm trong test, không vào seed) bằng `explain analyze`; ghi kết quả vào plan.
  - **Hoàn thành khi**: pgTAP `18-members-functions.test.sql`: "nguyen van" tìm được "Nguyễn Văn …", tìm theo một phần số điện thoại và email; mọi bộ lọc; Leader chỉ nhận người trong phạm vi; Thủ quỹ: `search_people` 0 dòng, `person_lookup` đúng ba cột; `possible_duplicates` khớp họ tên không dấu, số điện thoại (`+84`/`0`), email; `import_people` có một dòng sai → không thêm dòng nào; S2 ghi trong plan.
  - Xong 2026-12-07. Migration `20261207150000_members_functions.sql`: `search_terms()`, `search_people()`, `person_lookup()` (người có `members.lookup` hoặc `members.view` tra mọi người, Leader trong phạm vi), `possible_duplicates()` và bản theo lô `possible_duplicates_many()` cho xem trước import, `import_people()` (lỗi ghi số dòng). S2 không đạt với `can_view_person()` từng dòng (277/768 ms) → chọn phương án dự phòng `led_person_ids()` trong bốn policy SELECT (12–14/5 ms). Tìm theo chuỗi con: "an" khớp cả "Văn". pgTAP `18` 49 test (tổng 510).

## B. Màn hình

- [x] **T008: Menu và danh sách Tín hữu**
  - Mục menu (plan 5) trong `nav-items.ts`. Trang `/admin/people`: tìm (debounce, URL), lọc, phân trang, bảng desktop và thẻ điện thoại, trạng thái trống. Thủ quỹ: chỉ ô tra tên với họ tên và gia đình. Không có quyền → trang "Không có quyền truy cập". Namespace `Members` (en, vi).
  - **Hoàn thành khi**: unit test menu theo quyền; e2e: Secretary tìm "nguyen van" và lọc; Leader chỉ thấy người nhóm mình; Thủ quỹ không thấy điện thoại, email; Media bị từ chối; 360px không cuộn ngang; axe không có lỗi serious/critical.
  - Xong 2026-12-08. `requireAnyPermission()`; mục menu nhận danh sách quyền (một trong các quyền là đủ). Thủ quỹ đồng thời là Leader cũng thấy trang tra tên (plan 5); thành viên nhóm xem ở trang Nhóm (T012). Thêm tiêu đề tab cho khu admin (trước đây không có, axe báo `document-title`). Tên chưa có liên kết (trang hồ sơ ở T010). 275 unit; e2e 274 qua.

- [x] **T009: Thêm và sửa hồ sơ**
  - `/admin/people/new`, `/admin/people/[id]/edit`: `PersonForm` (react-hook-form + zod `src/lib/validation/person.ts`), cảnh báo trùng (mở người đó / vẫn tạo), ô đồng ý đánh dấu sẵn, `version` và thông báo hồ sơ đã thay đổi, đổi sinh hoạt gợi ý cột mốc và nhắc gỡ khỏi nhóm, ban (plan 4.1–4.3).
  - **Hoàn thành khi**: unit test schema; e2e: thêm người (trùng → cảnh báo → vẫn tạo), sửa, đổi sang Đã chuyển đi → ẩn khỏi danh sách mặc định; hai tab sửa cùng hồ sơ → tab sau báo, giữ nội dung; Deacon (chỉ xem) không có nút sửa và server từ chối nếu gửi.
  - Xong 2026-12-08. `PersonForm` và server action nằm cạnh route (`people/PersonForm.tsx`, `people/actions.ts`) theo mẫu trang Chức danh, thay vì `src/components/admin/members/` của plan mục 2. Cột mốc kèm khi chuyển đi/qua đời được thêm sau khi lưu hồ sơ (không cùng transaction): nếu lỗi, form báo "đã lưu hồ sơ nhưng chưa thêm được cột mốc". Danh sách có nút Thêm người và liên kết Sửa cho người có `members.manage`. Liên kết "mở người đó" trong cảnh báo trùng tạm trỏ tới trang sửa; T010 đổi sang trang hồ sơ. E2e thêm/sửa đặt trong `people-edit.exclusive.spec.ts` (tạo người làm lệch số đếm của `people.spec.ts` khi chạy song song). 284 unit; e2e 275 qua.

- [x] **T010: Trang hồ sơ, cột mốc, loại cột mốc**
  - `/admin/people/[id]`: phần Thông tin, Gia đình, Nhóm, Cột mốc (dòng thời gian, ngày theo độ chính xác). Thêm, sửa, xóa cột mốc (`members.manage`). `/admin/settings/milestone-types`: thêm, sửa tên, lưu trữ.
  - Từ T009: đổi liên kết trong cảnh báo trùng (`PersonForm`) và tên trong danh sách sang trang hồ sơ `/admin/people/[id]` (đã làm).
  - **Hoàn thành khi**: unit test định dạng ngày theo độ chính xác ("2015", "03/2015"); e2e: thêm cột mốc chỉ có năm, dòng thời gian đúng thứ tự; lọc "báp-têm trong khoảng" ở danh sách; loại cột mốc lưu trữ không còn trong lựa chọn mới nhưng cột mốc cũ vẫn hiện.
  - Xong 2026-12-08. Ngày cột mốc nhập bằng năm (bắt buộc), tháng và ngày (không bắt buộc); độ chính xác suy ra từ đó, hiển thị "2015", "03/2015", "17/03/2015" ở cả hai ngôn ngữ. Trang hồ sơ mở cho `members.view` và `members.view_led` (RLS: người ngoài nhóm của Leader là "không tìm thấy"); Thủ quỹ vẫn chỉ tra tên. Mục menu **Loại cột mốc** (`members.manage`). Hàm tạo mã từ tên tiếng Anh chuyển sang `src/lib/code.ts`, dùng chung cho chức danh và loại cột mốc. Tên trong danh sách và liên kết trong cảnh báo trùng giờ mở trang hồ sơ. Ghi chú thăm viếng trên hồ sơ làm ở T014. 296 unit; e2e qua (thêm `people-profile.exclusive.spec.ts`).

- [x] **T011: Gia đình**
  - `/admin/households`, `/admin/households/[id]`: tạo gia đình, thêm người với quan hệ, chuyển người sang gia đình khác; hồ sơ hiện các thành viên còn lại; địa chỉ chung.
  - **Hoàn thành khi**: e2e: tạo gia đình, thêm hai người, chuyển một người sang gia đình khác (rời gia đình cũ), gia đình hết người không còn trong danh sách.
  - Xong 2026-12-08. Mục menu **Gia đình** cho `members.view` và `members.view_led` (Leader thấy gia đình của người trong nhóm mình; Thủ quỹ chỉ tra tên thì không có mục này, nhưng tài khoản giả Thủ quỹ cũng là Leader nên có). Thêm người vào gia đình bằng ô tìm tên (`person_lookup`); người đang ở gia đình khác được báo trước là sẽ rời gia đình đó. Đổi quan hệ, gỡ khỏi gia đình (xác nhận). Gia đình đã lưu trữ vẫn mở được bằng địa chỉ, thêm người thì hiện lại. Hồ sơ hiện tên gia đình, quan hệ và những người còn lại. 301 unit; e2e qua (thêm `households.exclusive.spec.ts`).

- [x] **T012: Ban ngành và nhóm nhỏ**
  - `/admin/groups`, `/admin/groups/new`, `/admin/groups/[id]`: lọc theo loại, số thành viên; thêm người với vai trò, đổi vai trò, rời nhóm (`change_group_role`); cảnh báo nhóm không có Trưởng; lưu trữ. Leader xem nhóm mình phụ trách.
  - **Hoàn thành khi**: e2e: Secretary tạo nhóm nhỏ, thêm Trưởng và thành viên; nhóm không Trưởng có cảnh báo; Leader thấy thành viên nhóm mình, bỏ Trưởng → Leader không còn thấy (lần tải sau); nhóm lưu trữ không thêm được người.
  - Xong 2026-12-08. Mục menu **Nhóm** cho `groups.view`, `groups.manage` và `members.view_led`. Lọc theo loại và "Đã lưu trữ" bằng địa chỉ trang. Thêm người bằng ô tìm tên dùng chung với trang Gia đình (`PersonPicker`, `src/lib/members/lookup.ts`; trang Gia đình chuyển sang dùng chung). Đổi vai trò và rời nhóm qua `change_group_role` với ngày hôm nay theo giờ Việt Nam (không dùng `current_date` của database, vốn theo UTC). Nhóm còn người thì nút lưu trữ bị khóa. Trang nhóm có "Thành viên trước đây" (Leader không thấy người đã rời nhóm mình, theo RLS). Hồ sơ: tên nhóm mở trang nhóm. 308 unit; e2e 281 qua (thêm `groups.exclusive.spec.ts`).

- [x] **T013: Sơ đồ tổ chức** (theo spec v1.1; phần thêm của v1.2: đường báo cáo, ảnh trên điện thoại, làm ở T022)
  - `/admin/org-chart` (mọi người dùng admin): các ban, vai trò, người, ngày bắt đầu; lịch sử nhiệm kỳ. `/admin/org-chart/manage` (`org_chart.manage`): ban, vai trò, nhiệm kỳ, các cờ tự động. Namespace `OrgChart`.
  - **Hoàn thành khi**: e2e: Media xem sơ đồ ở hai ngôn ngữ, không có liên lạc; Secretary gán Chấp sự, kết thúc nhiệm kỳ → vào lịch sử; đổi Trưởng ở trang nhóm → sơ đồ đổi theo; Media vào trang quản lý → không có quyền.
  - Xong 2026-12-08. Mục menu **Sơ đồ tổ chức** cho `org_chart.view` (mọi người dùng admin trừ Staff không có nhiệm vụ). Trang xem đọc `org_chart()` và `org_chart_history()`: họ tên, vai trò, ngày bắt đầu, không liên lạc, không link hồ sơ. Trang quản lý: thêm/sửa ban (tên, thứ tự, các cờ tự động, "gồm mọi người của ban khác"; vòng lặp bị database chặn), thêm/sửa vai trò, giao vai trò với ngày bắt đầu, kết thúc nhiệm kỳ với ngày chọn (xác nhận), lưu trữ ban hoặc vai trò (vai trò còn người giữ thì không lưu trữ được, kiểm tra cả ở server). Ban chưa có ai hiện thời không hiện trên trang xem, vì `org_chart()` chỉ trả dòng có người. 312 unit; e2e 283 qua (thêm `org-chart.exclusive.spec.ts`).

- [ ] **T014: Ghi chú thăm viếng**
  - Phần Ghi chú trong hồ sơ (chỉ tải khi có `pastoral_notes.access`): thêm (ngày, nội dung), sửa ghi chú của mình, mới nhất ở trên, tên người viết. Namespace `PastoralNotes`.
  - **Hoàn thành khi**: e2e: Deacon thêm và sửa ghi chú của mình, không sửa được ghi chú người khác; Secretary và System admin không thấy phần ghi chú (không có số lượng); Leader thấy ghi chú người trong nhóm mình; trang Nhật ký của System admin không có dòng ghi chú.

- [ ] **T015: Gắn tài khoản admin với hồ sơ**
  - Trong hồ sơ (cần `members.manage` và `users.manage`): chọn tài khoản chưa gắn, gỡ gắn. Hồ sơ hiện "có tài khoản admin"; trang Người dùng hiện tên hồ sơ.
  - **Hoàn thành khi**: e2e: System admin gắn tài khoản Leader với một hồ sơ là Trưởng nhóm → Leader thấy thành viên nhóm đó; một tài khoản không gắn được hai hồ sơ; Secretary không thấy nút gắn.

- [ ] **T016: Xuất và xóa hồ sơ theo yêu cầu**
  - `GET /admin/people/[id]/export` (plan D13). Nút "Xuất hồ sơ" và "Xóa theo yêu cầu" (hộp xác nhận gõ lại họ tên) cho `members.erase`. Trang Nhật ký hiển thị hành động `erase`.
  - **Hoàn thành khi**: e2e: System admin tải JSON (có hồ sơ, gia đình, nhóm, cột mốc; không có ghi chú thăm viếng); gõ sai tên → không xóa; gõ đúng → hồ sơ biến mất, nhật ký có dòng "đã xóa theo yêu cầu"; Secretary không có hai nút và route trả 403.

- [ ] **T017: Import từ Excel**
  - `/admin/people/import` (`members.import`): tải mẫu, đọc file trong trình duyệt (T001), kiểm tra cột và từng dòng (`src/lib/validation/import.ts`), tìm trùng, bảng xem trước (bỏ chọn dòng, bỏ qua / vẫn tạo dòng trùng), ô đồng ý đánh dấu sẵn, xác nhận, tổng kết (plan 4.6). Tên cột theo file Excel thật. Namespace `MemberImport`.
  - **Hoàn thành khi**: unit test schema dòng import (lỗi kèm lý do bằng hai ngôn ngữ), giới hạn 2.000 dòng và 5 MB; e2e với file mẫu giả: xem trước có dòng lỗi và dòng trùng, xác nhận → đúng số đã thêm và bỏ qua, hồ sơ có ngày đồng ý; file sai định dạng → báo lỗi, không ghi gì.
  - **Cần**: tên cột file Excel thật.

## D. Thay đổi theo spec v1.2 (2026-12-08, chờ duyệt spec rồi plan)

Chi tiết từng task (đường dẫn, test, tiêu chí hoàn thành) viết sau khi plan v1.2 được duyệt. Dự kiến:

- [ ] **T019: Mô hình vai trò mới (database)**: chức vụ Head Unit, Core Team Leader, Core Team (Deacon hiện có thành Core Team), Trưởng/Phó nhóm (thay Leader), đổi tên Staff; quyền mới; pgTAP.
- [ ] **T020: Đường báo cáo trong sơ đồ (database)**: nhóm → người, người → người; phạm vi sửa nhóm của Core Team theo đường báo cáo; pgTAP.
- [ ] **T021: Thu hẹp quyền Trưởng/Phó nhóm** ở các màn hình đã làm (T008–T012): không còn vào Tín hữu, Gia đình, Nhóm, Sơ đồ; Core Team sửa nhóm báo cáo cho mình.
- [ ] **T022: Sơ đồ tổ chức v1.2**: vẽ các tầng và đường báo cáo; ảnh sơ đồ trên điện thoại; trang quản lý thêm "báo cáo cho"; khởi tạo Head Unit, Core Team, Ban điều hành nhóm thay hai ban cũ (dựa trên T013 đã xong).
- [ ] **T023: Nhóm của tôi** (US10).
- [ ] **T024: Yêu cầu sửa hồ sơ và duyệt** (US11).
- [ ] **T025: Bình luận nhóm** (US12), sau khi xác nhận diễn giải.

## C. Production và tài liệu

- [ ] **T018: Production và tài liệu**
  - Kiểm tra trên preview (staging): luồng chính với tài khoản giả. Trên production: migration đã chạy, `check:no-fake-data` qua.
  - README: các trang mới, quyền mới, quy trình import và xóa theo yêu cầu. `fake-data/README.md`: hồ sơ giả và tài khoản gắn hồ sơ. Roadmap: trạng thái `004`.
  - Bạn import danh sách thật trên production và rà soát vài hồ sơ.
  - **Hoàn thành khi**: các kiểm tra trên đạt; tài liệu khớp code.
  - **Cần**: Supabase staging, production; file Excel thật (chỉ ở máy bạn).

---

## Đối chiếu user story

| User story | Tasks |
|---|---|
| US1 Danh sách và tìm kiếm | T002, T003, T007, T008 |
| US2 Hồ sơ một người | T002, T007, T009, T015 |
| US3 Gia đình | T002, T011 |
| US4 Cột mốc thuộc linh | T002, T007, T010 |
| US5 Ban ngành và nhóm nhỏ | T003, T012 |
| US6 Sơ đồ tổ chức | T004, T013, T020, T022 |
| US10 Nhóm của tôi (v1.2) | T019, T021, T023 |
| US11 Yêu cầu sửa hồ sơ (v1.2) | T024 |
| US12 Bình luận (v1.2) | T025 |
| US7 Ghi chú thăm viếng | T005, T014 |
| US8 Đồng ý, xuất, xóa | T002, T006, T009, T016 |
| US9 Import Excel | T001, T007, T017, T018 |
