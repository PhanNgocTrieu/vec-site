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

- [x] **T014: Ghi chú thăm viếng**
  - Phần Ghi chú trong hồ sơ (chỉ tải khi có `pastoral_notes.access`): thêm (ngày, nội dung), sửa ghi chú của mình, mới nhất ở trên, tên người viết. Namespace `PastoralNotes`.
  - ~~(v1.4) Migration: `pastoral_scope_person_ids()` và policy mới của `pastoral_notes` (D25).~~ (v1.5, D25) Migration: bỏ `pastoral_notes.access` của chức vụ `leader`; policy của `pastoral_notes` dùng `pastoral_notes.access` và `members.view`. Trưởng/Phó nhóm không thấy ghi chú nào.
  - **Hoàn thành khi**: pgTAP: (v1.5) Trưởng và Phó nhóm không thấy, không thêm ghi chú (kể cả về thành viên nhóm mình); `pastoral_note_thread()` báo lỗi với họ. E2e: Deacon thêm và sửa ghi chú của mình, không sửa được ghi chú người khác; Secretary và System admin không thấy phần ghi chú (không có số lượng); trang Nhật ký của System admin không có dòng ghi chú.
  - Xong 2026-12-10 (theo v1.5). Phần **Ghi chú thăm viếng** cuối trang hồ sơ (chỉ hiện khi có `pastoral_notes.access`): mới nhất ở trên theo ngày thăm, tên người viết, "(bạn)", "đã sửa"; thêm và sửa (ngày thăm không sau hôm nay, tối đa 5.000 ký tự). Migration `20261210120000_pastoral_notes_access.sql`: bỏ quyền của `leader`, policy theo `members.view`, hàm `pastoral_note_thread(person)` (tên người viết). Component `src/components/admin/pastoral/PastoralNotes.tsx`. Test nhật ký (16) đổi người viết ghi chú sang Chấp sự.

- [x] **T015: Gắn tài khoản admin với hồ sơ**
  - Trong hồ sơ (cần `users.manage` và `members.view`; xem D14, chủ dự án duyệt 2026-12-10): chọn tài khoản chưa gắn, gỡ gắn. Hồ sơ hiện "có tài khoản admin"; trang Người dùng hiện tên hồ sơ.
  - **Hoàn thành khi**: e2e: System admin gắn tài khoản Leader với một hồ sơ là Trưởng nhóm → Leader thấy thành viên nhóm đó; một tài khoản không gắn được hai hồ sơ; Secretary không thấy nút gắn.
  - Xong 2026-12-10. Migration `20261210180000_link_person_account.sql`: hàm `link_person_account(person, profile)` (`security definer`; gỡ khi `profile` null; tài khoản đã gắn hồ sơ khác báo 23505) và `unlinked_accounts()`. Phần **Tài khoản admin** trên hồ sơ (`AccountLink.tsx`: chọn tài khoản, gắn, gỡ có hộp xác nhận); mọi người có quyền xem hồ sơ thấy dòng "Tài khoản admin"; trang Người dùng hiện "Hồ sơ: <tên>". pgTAP 28; e2e `account-link.exclusive`.

- [x] **T016: Xuất và xóa hồ sơ theo yêu cầu**
  - `GET /admin/people/[id]/export` (plan D13). Nút "Xuất hồ sơ" và "Xóa theo yêu cầu" (hộp xác nhận gõ lại họ tên) cho `members.erase`. Trang Nhật ký hiển thị hành động `erase`.
  - **Hoàn thành khi**: e2e: System admin tải JSON (có hồ sơ, gia đình, nhóm, cột mốc; không có ghi chú thăm viếng); gõ sai tên → không xóa; gõ đúng → hồ sơ biến mất, nhật ký có dòng "đã xóa theo yêu cầu"; Secretary không có hai nút và route trả 403.
  - Xong 2026-12-10. Route `people/[id]/export/route.ts` (`members.erase`, `no-store`, tên file theo id) đọc qua `src/lib/members/export-person.ts` với quyền của người dùng (RLS); không có ghi chú thăm viếng. Phần **Yêu cầu về dữ liệu** trên hồ sơ (`DataRequest.tsx`): Tải hồ sơ; Xóa theo yêu cầu có hộp gõ lại họ tên, báo lỗi ngay trong hộp, nút bị khóa khi hồ sơ còn gắn tài khoản (database cũng từ chối). Danh sách Tín hữu báo "Đã xóa hồ sơ". Không cần migration (`erase_person()` có từ T010). E2e `erase-person.exclusive`.

- [ ] **T017: Import từ Excel**
  - `/admin/people/import` (`members.import`): tải mẫu, đọc file trong trình duyệt (T001), kiểm tra cột và từng dòng (`src/lib/validation/import.ts`), tìm trùng, bảng xem trước (bỏ chọn dòng, bỏ qua / vẫn tạo dòng trùng), ô đồng ý đánh dấu sẵn, xác nhận, tổng kết (plan 4.6). Tên cột theo file Excel thật. Namespace `MemberImport`.
  - **Hoàn thành khi**: unit test schema dòng import (lỗi kèm lý do bằng hai ngôn ngữ), giới hạn 2.000 dòng và 5 MB; e2e với file mẫu giả: xem trước có dòng lỗi và dòng trùng, xác nhận → đúng số đã thêm và bỏ qua, hồ sơ có ngày đồng ý; file sai định dạng → báo lỗi, không ghi gì.
  - **Cần**: tên cột file Excel thật.
  - **Chờ** (2026-12-10): chủ dự án chưa có định dạng file Excel; làm khi có.

## D. Thay đổi theo spec v1.2 (2026-12-08; spec và plan mục 11 đã duyệt)

Thứ tự theo ưu tiên của chủ dự án: sơ đồ hình trước (T020, T022), rồi quyền (T019, T021), rồi các trang mới.

- [x] **T020: Đường báo cáo và dữ liệu sơ đồ (database)**
  - Migration: `groups.reports_to_person_id`, `board_terms.reports_to_person_id` (D16, chặn tự báo cáo cho mình); đổi bộ ban khởi tạo thành Head Unit, Core Team (thêm vai trò Core Team Leader, chuyển vai trò Chấp sự sang), Staff Team (plan 11.3); hàm `org_chart_graph()` (D22). Dữ liệu giả: đường báo cáo cho các nhóm và Core Team. `pnpm db:types`.
  - **Hoàn thành khi**: pgTAP: `org_chart_graph()` trả đúng tầng, người, Trưởng/Phó trong từng nhóm, đường báo cáo, số người đang sinh hoạt, không có liên lạc; Media gọi được, `anon` không; người không có `org_chart.view` bị từ chối; không tự báo cáo cho mình; migration chạy được trên dữ liệu đã có nhiệm kỳ.
  - Xong 2026-12-08. Migration `20261208100000_org_chart_reporting.sql`. Dữ liệu giả: Võ Văn Dũng là Core Team Leader (báo cáo cho Mục sư quản nhiệm), hai Chấp sự báo cáo cho Dũng; Media, Translation báo cáo cho Nguyễn Văn An (tài khoản deacon@), Worship, Welcome, Thủ Quỹ cho Trần Thị Bích, nhóm nhỏ cho Dũng. Phát hiện: `board_terms` có hai khóa ngoại tới `people`, nên truy vấn nhúng `people` phải ghi rõ `people!board_terms_person_id_fkey` (trang quản lý sơ đồ). Test 14 và 17 sửa theo tên ban, vai trò mới; e2e T013 theo bộ ban mới. pgTAP 19 file qua; e2e 283 qua.

- [x] **T022: Sơ đồ hình**
  - `src/lib/org-chart/layout.ts` (bố cục, D22); SVG trong trang `/admin/org-chart`; route `/admin/org-chart/chart.svg`; trên điện thoại hiện ảnh, bấm để mở lớn. Trang quản lý: "báo cáo cho" ở mỗi nhiệm kỳ; mục Đường báo cáo của các nhóm. Danh sách theo ban giữ ở dưới.
  - **Hoàn thành khi**: unit: bố cục (tầng, đường nối, không chồng khung, tên dài, dữ liệu trống). E2e: Media thấy sơ đồ hình với Head Unit, Core Team, các ban ngành và nhóm nhỏ kèm Trưởng/Phó, dải Hội chúng có số người, ở hai ngôn ngữ; Thư ký đổi đường báo cáo của một nhóm → sơ đồ vẽ lại theo; đổi Trưởng ở trang nhóm → khung nhóm đổi theo; trên điện thoại có ảnh mở lớn được; `chart.svg` từ chối người không có quyền. `check:ui` cả hai ngôn ngữ, máy tính và điện thoại.
  - Xong 2026-12-09. `src/lib/org-chart/layout.ts` (bố cục thuần, không DOM), `svg.ts` (dựng SVG, màu từ `brandColors` vì ảnh đứng riêng không đọc được biến CSS; mọi chữ từ database được escape; mỗi đường nối có `data-from`, `data-to` để test biết nhóm báo cáo cho ai), `graph.ts` (đọc `org_chart_graph()`, theo ngôn ngữ người dùng). Trang xem: máy tính nhúng SVG, điện thoại hiện `<img>` trỏ `chart.svg`, bấm mở lớn; danh sách theo ban giữ ở dưới. Route `chart.svg`: `org_chart.view`, `Cache-Control: private, no-store`, CSP chặn mọi tài nguyên. Trang quản lý: ô "Báo cáo cho" ở mỗi nhiệm kỳ (không có chính người đó trong danh sách) và mục "Đường báo cáo của ban ngành và nhóm nhỏ" (cần thêm `groups.manage`, kiểm cả ở server). Người được chọn: người đang giữ vai trò trong ban chưa lưu trữ. 324 unit (12 cho bố cục và SVG); pgTAP 531; e2e `org-chart.exclusive.spec.ts` 3 qua (thêm: ẩn danh 401, Staff không nhiệm vụ 403).

- [x] **T019: Mô hình vai trò mới (database)**
  - Migration theo plan 11.2: tên chức vụ mới, chức vụ `core_team_leader`, quyền mới (`groups.manage_reporting`, `my_groups.access`, `member_changes.review`, `groups.comment_all`, `milestone_types.manage`), bỏ `users.manage` của Head Unit, bỏ `org_chart.view` của Trưởng/Phó; `managed_group_ids()`, `my_group_role()`; sửa `change_group_role` và RLS nhóm (D17, D19). Dữ liệu giả: tài khoản Core Team Leader. Cập nhật test `001` bị ảnh hưởng.
  - **Hoàn thành khi**: pgTAP ma trận quyền mới cho từng tài khoản giả; Core Team sửa được ban ngành báo cáo cho mình, không sửa ban khác hay nhóm nhỏ; Trưởng thêm/bớt thành viên nhưng không đổi Trưởng/Phó; Phó không sửa; Head Unit không mời được người dùng.
  - Xong 2026-12-09. Migration `20261209100000_role_model.sql`: tên chức vụ mới (D15), chức vụ `core_team_leader`, năm quyền mới và ma trận plan 11.2; `managed_group_ids()`, `my_group_role()`. `change_group_role` chuyển sang `security definer` và tự kiểm: người quản lý nhóm (theo `managed_group_ids()`) đổi mọi vai trò; Trưởng nhóm (có `my_groups.access`) chỉ thêm, bớt thành viên thường của nhóm mình; nhờ vậy Trưởng không cần quyền ghi trực tiếp vào `group_members`. Thêm trigger `guard_group_scope`: Core Team sửa được ban của mình nhưng không đổi loại nhóm hay đường báo cáo (nếu không sẽ tự mở rộng phạm vi). Loại cột mốc theo `milestone_types.manage` cả ở database lẫn trang và menu (làm sớm phần này của T021, vì nếu không Head Unit thấy trang mà lưu bị từ chối). Dữ liệu giả: tài khoản `coreleader@` (Fake Core Team Leader) gắn hồ sơ Võ Văn Dũng. Test bắt được một lỗ hổng trước khi xong: người không có vai trò trong nhóm làm `my_group_role()` trả null, điều kiện thành null nên không bị chặn; đã sửa bằng `is not distinct from`. Test `001` sửa theo: Head Unit không còn quản lý người dùng (05, 06, 07, 08, e2e users, invite, user-edit, last-manager), tên chức vụ mới trong form. pgTAP 21 file, 584 kiểm tra; e2e 286 qua.

- [x] **T021: Thu hẹp màn hình theo quyền mới**
  - Trang Tín hữu, Gia đình, Nhóm, Sơ đồ không còn mở cho Trưởng/Phó nhóm (D18); trang Nhóm: nút sửa theo `managed_group_ids()`; trang Người dùng hiện tên chức vụ mới; loại cột mốc theo `milestone_types.manage` (đã làm ở T019).
  - **Hoàn thành khi**: e2e: Fake Leader mở thẳng các trang trên → không có quyền; menu từng tài khoản giả đúng bảng spec v1.2; Fake Deacon sửa được ban báo cáo cho mình, chỉ xem nhóm nhỏ; Head Unit sửa được hồ sơ nhưng không vào trang loại cột mốc và Người dùng.
  - Xong 2026-12-09. `src/lib/members/access.ts`: bỏ `members.view_led` khỏi quyền mở trang Tín hữu, Gia đình, Nhóm (còn là phạm vi RLS cho T023); thêm `GROUP_EDIT_PERMISSIONS`. `src/lib/members/group-scope.ts`: `managedGroupIds()`, `canEditGroup()` đọc `managed_group_ids()` của database, nên màn hình và RLS cùng một định nghĩa. Trang nhóm: phần sửa (thành viên, thông tin, lưu trữ) theo `canEditGroup()`; ô "Loại" chỉ hiện với `groups.manage` (Core Team không đổi loại, trigger `guard_group_scope` cũng chặn). Server action sửa nhóm kiểm phạm vi trước, rồi RLS kiểm lại; lỗi mới "forbidden" ("Bạn không còn sửa được nhóm này...") khi nhóm không còn báo cáo cho mình. Tên chức vụ mới ở trang Người dùng đến từ database (T019), không cần sửa màn hình. Test: menu Trưởng nhóm chỉ còn Tổng quan, Tài khoản (Nhóm của tôi ở T023); Thủ quỹ giả (cũng là Trưởng nhóm) còn Tra tên, Sơ đồ; e2e "Trưởng nhóm thấy thành viên nhóm, mất khi không còn là Trưởng" của T012 thay bằng e2e Core Team (sửa Ban Truyền Thông, chỉ xem Ban Thờ Phượng và nhóm nhỏ); phần "bị gỡ thì mất nhóm" sẽ kiểm lại ở T023 trên trang Nhóm của tôi. Unit 324; pgTAP 584; e2e 288 qua.

- [x] **T026: Trưởng/Phó nhóm tra tên và xem nhóm** (spec v1.3, D24; làm trước T023 vì Nhóm của tôi dùng ô tra tên này)
  - Migration: chức vụ `leader` thêm `members.lookup`, `groups.view`; hàm `group_roster(group_id)`. Trang nhóm đọc thành viên qua `group_roster()`, tên liên kết hồ sơ chỉ khi có `members.view`. Menu Trưởng/Phó: Tổng quan, Tín hữu (tra tên), Nhóm, Tài khoản. `pnpm db:types`. Sửa test của T021 theo (menu, trang bị chặn).
  - **Hoàn thành khi**: pgTAP: Fake Leader tra được người ngoài nhóm mình (chỉ họ tên, gia đình), vẫn không đọc được liên lạc hay hồ sơ người ngoài nhóm; `group_roster()` trả họ tên, vai trò của nhóm khác, từ chối người không có `groups.view`/`groups.manage`. E2e: Fake Leader tra tên thấy người ngoài nhóm, không có số điện thoại; mở trang Nhóm và một nhóm khác thấy thành viên, vai trò, không có nút sửa, tên không phải liên kết; trang Gia đình, hồ sơ, Sơ đồ vẫn bị chặn. `check:ui` cả hai ngôn ngữ.
  - Xong 2026-12-10. Migration `20261209110000_lead_lookup.sql`: `leader` thêm `members.lookup`, `groups.view`; hàm `group_roster(group_id)` (null = mọi nhóm; họ tên, vai trò, ngày; không liên lạc). Trang Nhóm và trang một nhóm đọc thành viên, Trưởng nhóm qua `group_roster()` (trước đây nhúng `people` qua RLS, Trưởng nhóm sẽ thấy tên trống); tên chỉ là liên kết hồ sơ khi có `members.view`. Menu và quyền mở trang không cần sửa code: `members.lookup`, `groups.view` đã mở trang Tín hữu (tra tên) và Nhóm. Câu giới thiệu tra tên đổi từ "người dâng" sang chung ("Tra tên trong danh sách Hội Thánh"). pgTAP: file mới `21-lead-lookup` (14 kiểm tra); sửa 01, 04 (ma trận), 13, 18 (Trưởng nhóm thấy mọi nhóm, tra tên toàn Hội Thánh, danh sách vẫn chỉ phạm vi mình). E2e: `lead-view.spec.ts` mới; `people.spec` (Trưởng nhóm tra tên); `admin-shell` (menu, trang bị chặn). pgTAP 598; unit 324; e2e 290 qua.

- [x] **T023: Nhóm của tôi** (US10)
  - `/admin/my-groups`, `/admin/my-groups/[id]` (D18, D19).
  - **Hoàn thành khi**: e2e: Trưởng thấy nhóm mình, thêm và bớt thành viên; Phó chỉ xem; không ai thấy nhóm khác; bị gỡ khỏi vai trò → lần tải sau không còn nhóm đó.
  - Xong 2026-12-10. `/admin/my-groups`: các nhóm chưa lưu trữ mà hồ sơ gắn với tài khoản đang là Trưởng hoặc Phó (đọc mỗi lần tải, nên bị gỡ là mất ngay); tài khoản chưa gắn hồ sơ thấy hướng dẫn nhờ Thư ký gắn. `/admin/my-groups/[id]`: `my_group_role()` khác lead/deputy → không tìm thấy; thành viên kèm điện thoại (`tel:`), email (`mailto:`) qua RLS phạm vi nhóm mình. Trưởng: gỡ thành viên thường (có hộp xác nhận; không có nút gỡ ở Trưởng, Phó), thêm người tìm trong danh sách Hội Thánh (tra tên T026) với vai trò thành viên; người đã ở trong nhóm thì không thêm lại (giữ vai trò). Server action kiểm `my_groups.access` và `my_group_role() = lead`, database kiểm lại trong `change_group_role`. Phó: chỉ xem, có dòng giải thích. Menu: Nhóm của tôi ngay sau Tổng quan. Không có tài khoản giả là Phó: e2e tạm gắn tài khoản Thủ quỹ giả (chức vụ Trưởng/Phó, tiếng Việt) vào hồ sơ Phó nhóm Hải Châu rồi trả lại. Unit 328; e2e `my-groups.exclusive.spec.ts` 3 test, toàn bộ 293 qua; pgTAP 598 (không đổi database).

- [x] **T027: Trang không tìm thấy (404) của khu quản trị** (chủ dự án duyệt 2026-12-10; lỗi có sẵn, làm trước T024)
  - `admin/(protected)/not-found.tsx`: trang 404 hai ngôn ngữ trong layout admin (menu, `html lang`), liên kết về Tổng quan; `admin/(protected)/[...rest]/page.tsx` gọi `notFound()` cho địa chỉ admin không tồn tại, như phía public. Không dùng `global-not-found` (thử nghiệm, bỏ qua layout). Sửa các e2e đang chờ câu 404 mặc định của Next.
  - **Hoàn thành khi**: e2e: địa chỉ admin không tồn tại và hồ sơ không có hiện trang 404 đúng ngôn ngữ, có menu; người chưa đăng nhập vẫn về trang đăng nhập. `check:ui` không lỗi trên hai trường hợp, cả hai ngôn ngữ, máy tính và điện thoại.
  - Xong 2026-12-10. `admin/(protected)/not-found.tsx` (tiêu đề, câu giải thích, liên kết về Tổng quan; câu chữ `Admin.notFoundTitle`, `notFoundBody` hai ngôn ngữ) và `admin/(protected)/[...rest]/page.tsx`. Trang nằm trong layout admin nên có menu và `html lang`. Mã trạng thái: địa chỉ admin không tồn tại giờ trả 200 kèm `noindex` thay vì 404, giống các trang admin gọi `notFound()` từ trước (trang admin stream qua `loading.tsx`); khu admin cần đăng nhập và không lập chỉ mục nên không ảnh hưởng. E2e: `admin-shell` thêm 404 tiếng Anh (sysadmin), tiếng Việt (deacon), người chưa đăng nhập về trang đăng nhập; `titles`, `user-edit`, `my-groups` chờ tiêu đề mới. Unit 329; e2e 299 qua.

- [x] **T024: Yêu cầu sửa hồ sơ và duyệt** (US11)
  - Bảng `member_change_requests`, `review_member_change()` (D20); form gửi trong Nhóm của tôi; trang `/admin/member-changes`; số chờ duyệt ở menu.
  - **Hoàn thành khi**: pgTAP và e2e: Trưởng gửi → hồ sơ chưa đổi; Core Team Leader duyệt → hồ sơ đổi, nhật ký có người gửi và người duyệt; từ chối kèm lý do → hồ sơ giữ nguyên; hồ sơ đã đổi sau khi gửi → người duyệt thấy cảnh báo và giá trị hiện tại; Phó và Core Team không duyệt được.
  - Xong 2026-12-10. Migration `20261210100000_member_change_requests.sql`: bảng `member_change_requests` (chỉ đọc qua RLS: người gửi, người có `member_changes.review`; không ghi trực tiếp), hàm `request_member_change()` (Trưởng hiện tại của một nhóm có người đó; tự đọc giá trị cũ, bỏ trường không đổi, kiểm giá trị như ràng buộc của `people`), `review_member_change()` (duyệt một lần, áp dụng trong cùng transaction; từ chối cần lý do), `pending_member_changes()`, `my_member_change_requests()`, `pending_member_change_count()`; nhật ký theo quyền `members.view`; `erase_person` xóa cả nhật ký của yêu cầu. Dữ liệu giả `07-member-changes.sql`: một yêu cầu chờ duyệt (điện thoại Phạm Thị Hoa). Màn hình: nút "Đề nghị sửa" ở từng thành viên (chỉ Trưởng), trang form `/admin/my-groups/[id]/members/[personId]` (dùng chung quy tắc kiểm tra với form hồ sơ qua `basicPersonFields`); mục "Yêu cầu sửa hồ sơ bạn đã gửi" ở Nhóm của tôi (chờ, đã duyệt, bị từ chối kèm lý do); trang `/admin/member-changes` (bảng trước, đề nghị, hiện tại khi hồ sơ đã đổi; Duyệt có hộp xác nhận, Từ chối có ô lý do); menu "Yêu cầu sửa hồ sơ" kèm số chờ duyệt. pgTAP: file mới `22-member-change-requests` (37 kiểm tra), sửa 16 (bảng có quyền riêng: 7). E2e: `member-changes.exclusive.spec.ts` 3 test; `admin-shell` (menu, trang bị chặn, ngăn kéo menu 11 mục). Unit 334; pgTAP 635; e2e 302 qua.

- [x] **T025: Bình luận nhóm** (US12)
  - Bảng `group_comments` (D21); khung bình luận ở trang nhóm và Nhóm của tôi.
  - **Hoàn thành khi**: pgTAP và e2e: Phó bình luận được nhóm mình; Core Team bình luận ở ban báo cáo cho mình; người khác không thấy; sửa được của mình; nhật ký không có nội dung.
  - Xong 2026-12-10. Migration `20261210110000_group_comments.sql`: bảng `group_comments` (nội dung 1–2.000 ký tự), hàm `can_comment_group()` (Trưởng/Phó của nhóm theo `my_group_role()`; Core Team có `groups.manage_reporting` cho nhóm trong `managed_group_ids()`; `groups.comment_all`), RLS đọc, viết (không trên nhóm đã lưu trữ), sửa bình luận của mình (chỉ cột `body`), không có quyền xóa; nhật ký `audit.log_group_comment()` bỏ nội dung; `group_comment_thread()` trả tên người viết. Dữ liệu giả `08-group-comments.sql`: 4 bình luận. Màn hình: `src/components/admin/groups/GroupComments.tsx` (danh sách cũ trước, "(bạn)", "đã sửa", sửa tại chỗ, ô viết mới) và `comment-actions.ts`, hiện ở trang nhóm và Nhóm của tôi khi `can_comment_group()` đúng. Thư ký và Quản trị hệ thống không thấy khung bình luận (D21 không liệt kê). pgTAP: file mới `23-group-comments` (27 kiểm tra), tổng 662; e2e `group-comments.exclusive.spec.ts` 3 test, toàn bộ 305 qua; unit 335.

## E. Thay đổi theo spec v1.4 và v1.5 (2026-12-10, đã duyệt)

- ~~**T028: Ghi chú thăm viếng của Trưởng nhóm ở Nhóm của tôi**~~ (v1.5: **bỏ**, chủ dự án quyết 2026-12-10; thay bằng theo dõi thăm viếng ở feature Mục vụ).

- [x] **T029: Bình luận cho Thư ký và Quản trị hệ thống** (US12 v1.4, D26)
  - Migration: `groups.comment_all` cho nhiệm vụ `secretary`, `system_admin`. Sửa test T025 theo (đang chứng minh hai vai trò này không thấy).
  - **Hoàn thành khi**: pgTAP và e2e: Thư ký, Quản trị hệ thống đọc và viết bình luận ở mọi nhóm; Media, Thủ quỹ vẫn không.
  - Xong 2026-12-10. Migration `20261210130000_comments_for_admins.sql`; lời giới thiệu khung bình luận nêu thêm hai vai trò; e2e nhóm sửa theo (Thư ký giờ thấy khung bình luận ở nhóm lưu trữ).

- [x] **T030: Menu theo phần, Nhóm nhỏ và Ban ngành** (US13, D27; v1.5)
  - `nav-items.ts` thành các phần (Quản lý, Cá nhân, Hệ thống) với tiêu đề; mục con Phục vụ → Nhóm nhỏ, Ban ngành. Trang `/admin/cell-groups`, `/admin/departments`; `/admin/groups` chuyển về Ban ngành. Bỏ mục Gia đình khỏi menu, thêm liên kết ở trang Tín hữu. Nhật ký và Loại cột mốc sang phần Hệ thống.
  - **Hoàn thành khi**: unit test menu theo từng vai trò giả (phần rỗng thì ẩn); e2e: menu máy tính và điện thoại có đúng phần và mục cho Quản trị hệ thống, Head Unit, Chấp sự, Trưởng nhóm, Media; mục sáng đúng ở Nhóm nhỏ và Ban ngành; `check:ui` hai ngôn ngữ, máy tính và điện thoại.
  - Xong 2026-12-10. `nav-items.ts` có `section` và `group`, `navSections()`; `AdminNav` hiện tiêu đề phần (danh sách có tên phần cho trình đọc màn hình) và nhóm Phục vụ. `/admin/cell-groups`, `/admin/departments` dùng chung `groups/GroupList.tsx` (lọc Đang hoạt động/Đã lưu trữ); `/admin/groups` chuyển về Ban ngành; thêm nhóm nhận `?kind=`; trang nhóm quay lại đúng danh sách. Nút Gia đình ở trang Tín hữu. Mục Tài khoản và Nhóm của tôi ở phần Cá nhân (đổi tên khi làm T031, T033). pgTAP 670; unit 340; e2e 308 qua.

- [x] **T031: Nhóm nhỏ của tôi, Ban ngành của tôi** (US10 v1.5, D30; sau T030)
  - `/admin/my-cell-groups`, `/admin/my-departments` (thay mục Nhóm của tôi), trong phần Cá nhân; mỗi trang có phần Đảm nhiệm (PIC) và Giám sát (Care).
  - **Hoàn thành khi**: e2e: Trưởng nhóm nhỏ chỉ có Nhóm nhỏ của tôi (phần Đảm nhiệm); Chấp sự (Trưởng Sơn Trà, Media báo cáo cho mình) có Sơn Trà ở Đảm nhiệm và Media ở Giám sát, Media mở trang nhóm sửa được; người không có nhóm nào không thấy hai mục; `check:ui` hai ngôn ngữ.
  - Xong 2026-12-10. Hàm `my_group_overview()` (PIC: Trưởng/Phó; Care: nhóm báo cáo cho mình), `MyGroupList` dùng chung cho `/admin/my-cell-groups`, `/admin/my-departments`; mục menu chỉ hiện khi có nhóm loại đó; `/admin/my-groups` chuyển về Nhóm nhỏ của tôi. pgTAP 24; e2e `my-groups.exclusive`, `admin-shell`.

- [x] **T032: Sơ đồ dùng màu và mô tả công việc** (US6 v1.5, D28)
  - Migration `org_chart_blocks` (RLS, nhật ký, pgTAP), dữ liệu giả cho mô tả; khối Quản trị hệ thống. Sơ đồ (máy tính và ảnh điện thoại): bỏ mọi đường nối, tô màu theo người nhận báo cáo; bỏ ngày bắt đầu và lịch sử khỏi trang xem, lịch sử chuyển sang trang quản lý; sửa mô tả ở trang quản lý.
  - **Hoàn thành khi**: pgTAP cho `org_chart_blocks`; e2e: nhóm có màu của người nhận báo cáo, sơ đồ không có đường nối nào, mô tả hiện đúng ngôn ngữ, Thư ký sửa mô tả, Media không sửa được; `check:ui` hai ngôn ngữ, máy tính và điện thoại (tương phản màu qua axe).
  - Xong 2026-12-10. Bảng `org_chart_blocks` (RLS, chỉ sửa hai cột mô tả, nhật ký), mô tả giả ở `fake-data/seed/09-org-chart-blocks.sql`; `org_chart_graph()` thêm Quản trị hệ thống. Sơ đồ không còn đường nối, màu `--org-1`…`--org-6`; trang xem: sơ đồ và công việc từng khối (mô tả, người trong khối, ô màu); trang quản lý: sửa mô tả, lịch sử nhiệm kỳ. pgTAP 26; unit layout, token; e2e `org-chart.exclusive`.

- [x] **T034: Mọi thay đổi hồ sơ qua yêu cầu** (US2, US3, US11 v1.5, D31; gia đình cũng qua yêu cầu)
  - Migration: `member_changes.request`, `members.create`, phạm vi gửi và duyệt, không tự duyệt, mở rộng trường; bỏ quyền sửa `people` trực tiếp. Form sửa hồ sơ thành form gửi yêu cầu (dùng chung); Phó nhóm có nút gửi; trang Yêu cầu sửa hồ sơ chỉ hiện yêu cầu mình được duyệt. Sửa test T009, T024 theo.
  - **Hoàn thành khi**: pgTAP: ai gửi được cho ai, ai duyệt được yêu cầu nào, không tự duyệt, Thư ký và Quản trị hệ thống không sửa được `people`; e2e: Phó nhóm gửi, Chấp sự giám sát duyệt; Head Unit gửi, Core Team Leader duyệt; Thư ký thêm người mới được, không có nút sửa; gia đình mới và chuyển gia đình qua yêu cầu; `check:ui` hai ngôn ngữ.
  - Xong 2026-12-10. Migration `20261210170000_all_changes_by_request.sql` (D31): quyền `member_changes.request`, `members.create`; bỏ quyền ghi thẳng `people` (UPDATE) và `households`; hàm phạm vi `member_change_scope`, `household_change_scope`, `can_review_member_change` (không tự duyệt); `request_member_change(person, values, version)` từ chối form đã cũ (40001), nhận mọi trường của form kể cả gia đình và gia đình mới; `request_household_change`; `households.version`. Form hồ sơ dùng chung cho trang `/admin/people/[id]/edit` và trang của Trưởng/Phó nhóm (`MemberChangeForm` bỏ); trang gia đình gửi yêu cầu (tạo mới bắt đầu từ một người, sửa tên/địa chỉ, thêm, bớt, đổi quan hệ). Trang Yêu cầu sửa hồ sơ chỉ hiện yêu cầu mình duyệt được, thêm phần "Yêu cầu bạn đã gửi". pgTAP 27 (sửa 01, 04, 12, 16, 17, 20, 22); e2e `people-edit`, `households`, `member-changes` viết lại.

- [x] **T035: Cột mốc theo quyền mới** (US4 v1.5, D32)
  - Migration `milestones.manage`, `my_milestones()`; `milestone_types.manage` chỉ Quản trị hệ thống. Trang Cột mốc của tôi trong phần Cá nhân.
  - **Hoàn thành khi**: pgTAP và e2e: Chấp sự đánh dấu cột mốc, Thư ký không; mỗi người xem cột mốc của mình; Thư ký không vào trang loại cột mốc; `check:ui` hai ngôn ngữ.
  - Xong 2026-12-10. Quyền `milestones.manage` (Head Unit, Core Team Leader, Core Team), policy ghi cột mốc theo quyền mới; Thư ký bỏ `milestone_types.manage`; form hồ sơ chỉ đề nghị cột mốc Chuyển đi/Qua đời cho người có quyền; `my_milestones()` và trang `/admin/my-milestones` (phần Cá nhân, mọi người dùng). pgTAP 25 (sửa 01, 04, 12, 17, 20); e2e `people-profile`, `people-edit`, `admin-shell`.

- [x] **T036: Phiên bị thu hồi khi đổi ngôn ngữ** (phát hiện 2026-12-10, chủ dự án duyệt; làm cùng đợt T034, T015, T033)
  - Token còn hạn nhưng phiên đã bị thu hồi (đăng xuất mọi thiết bị, database local bị reset): trang vẫn mở vì `getClaims()` chỉ kiểm chữ ký, nhưng `saveOwnProfile()` gọi `auth.updateUser()` thì Supabase báo phiên không còn (`AuthSessionMissingError`) và người dùng thấy trang lỗi; ngôn ngữ đã lưu vào hồ sơ mà cookie chưa đổi. Sửa: khi Supabase báo phiên không còn, đăng xuất ở trình duyệt này và chuyển về `/admin/login` (như `requireActiveUser()` làm với tài khoản bị vô hiệu hóa); không để lưu dở.
  - **Hoàn thành khi**: e2e: xóa phiên của tài khoản giả trong database, bấm đổi ngôn ngữ ở đầu trang (và lưu ở trang Tài khoản) thì về trang đăng nhập, không có trang lỗi; `check:ui` trang Tài khoản hai ngôn ngữ.
  - Xong 2026-12-10. `saveOwnProfile()` (`src/lib/auth/account.ts`) hỏi Supabase phiên còn không trước khi ghi; khi đổi ngôn ngữ thì đổi trên tài khoản trước, hồ sơ sau, cookie cuối. Phiên không còn → đăng xuất ở trình duyệt này, về `/admin/login?error=session_ended` (lời nhắc hai ngôn ngữ). E2e `revoked-session`.

- [x] **T033: Thông tin cá nhân** (US14, D29; sau T015)
  - Hàm `update_my_person()` (pgTAP), trang `/admin/account` thành Thông tin cá nhân: sửa thông tin cơ bản của mình, cộng thiết lập tài khoản hiện có.
  - **Hoàn thành khi**: pgTAP: chỉ sửa được hồ sơ của mình, chỉ các trường cho phép, có nhật ký; e2e: Trưởng nhóm sửa điện thoại của mình, hồ sơ đổi ngay, không tạo yêu cầu; tài khoản chưa gắn hồ sơ thấy lời nhắc; `check:ui` hai ngôn ngữ.
  - Xong 2026-12-10. Migration `20261210190000_update_my_person.sql`: `update_my_person(values, version)` (`security definer`, chỉ hồ sơ `my_person_id()`, tài khoản đang hoạt động; họ tên, tên khác, giới tính, ngày sinh, điện thoại, email, địa chỉ; form cũ báo 40001) và `my_person()` (đọc hồ sơ của mình, kể cả khi không có `members.view`). Trang `/admin/account` thành **Thông tin cá nhân**: phần Thông tin của tôi (`MyDetailsForm.tsx`, lưu ngay) và Thiết lập tài khoản. Lời nhắc chưa gắn hồ sơ (ở đây, Cột mốc của tôi, Nhóm của tôi) đổi thành nhờ Quản trị hệ thống (người gắn từ T015). pgTAP 29; e2e `my-details.exclusive`.

## F. Thay đổi theo spec v1.6 (2026-12-11; spec và plan D33, D34 đã duyệt)

- [x] **T037: Mỗi người một nhóm nhỏ, tối đa hai ban ngành, Trưởng/Phó một ban ngành** (US5 v1.6, D33)
  - Trước khi viết migration: đếm trên production (chỉ đếm, không in tên) số người đang ở hơn một nhóm nhỏ hoặc hơn hai ban ngành, báo chủ dự án.
  - Migration mới: trigger giới hạn trên `group_members` (khóa dòng người khi đếm), hàm `group_limit_violations()`. Server action thêm thành viên và đổi vai trò dịch mã lỗi thành thông báo song ngữ (`en.json`, `vi.json`). Trang Nhóm (Thư ký) hiện danh sách người vượt giới hạn nếu có. Import Excel (T017) dùng chung trigger này.
  - **Hoàn thành khi**: pgTAP: thêm vào nhóm nhỏ thứ hai bị từ chối; ban ngành thứ ba bị từ chối; ban ngành thứ hai được; Trưởng/Phó ban ngành thứ hai bị từ chối nhưng làm Thành viên được; đổi vai trò trong cùng nhóm được; rời nhóm cũ rồi vào nhóm mới được; dòng đã kết thúc không tính; `group_limit_violations()` chỉ cho `groups.manage`. E2E: Thư ký thêm người đã có nhóm nhỏ vào nhóm nhỏ khác → thấy thông báo, không có dòng mới. `check:ui` trang Nhóm hai ngôn ngữ.
  - **Cần**: số đếm trên production: tôi đưa câu truy vấn chỉ đếm, bạn chạy ở SQL Editor của Supabase production (hoặc tôi chạy nếu bạn cho phép dùng kết nối production).
  - Xong 2026-12-11. Migration `20261211200000_group_limits.sql`: trigger `limit_group_members` (chạy với quyền người gọi, sau `guard_group_members` nên nhóm đã lưu trữ vẫn báo trước) gọi `check_group_limits()` (`security definer`: khóa dòng người rồi đếm; chỉ chạy cho người sửa được nhóm hoặc Trưởng nhóm đó, nên gọi thẳng API không lộ tên nhóm; ghi không có người đăng nhập như seed, migration không bị kiểm); lỗi `P0001` với ba mã, tên nhóm (hai ngôn ngữ) ở `detail`. `group_limit_violations()` (`groups.manage`). `src/lib/members/group-limits.ts` đọc lỗi; `setGroupRole`, `addToMyGroup` trả `limit`; `GroupLimitMessage` hiện lý do ở trang nhóm và Nhóm nhỏ của tôi; Nhóm nhỏ / Ban ngành hiện khung "Người vượt giới hạn nhóm" cho người quản lý mọi nhóm. Hai test cũ (pgTAP `20-role-model`, e2e `my-groups`) thêm người đang ở nhóm nhỏ khác vào Hải Châu: đổi sang người chưa có nhóm nhỏ, e2e kiểm thêm thông báo giới hạn. Kiểm tra: pgTAP 39 file qua (16 ý mới), unit 37 file, e2e toàn bộ (thường và exclusive) qua, `check:ui` hai ngôn ngữ không lỗi. Số đếm trên production (bạn chạy 2026-12-12): cả ba đều 0 (không ai ở hơn một nhóm nhỏ, hơn hai ban ngành, hay làm Trưởng/Phó hơn một ban ngành).

- [x] **T038: Giờ sinh hoạt ban ngành, cảnh báo trùng giờ** (US5 v1.6, D34; sau T037)
  - Migration: cột giờ sinh hoạt trên `groups` (kèm `check`), hàm `ministry_schedule_conflicts()`. Form sửa ban ngành có thứ, giờ bắt đầu, giờ kết thúc; trang nhóm hiện giờ sinh hoạt. Thêm thành viên vào ban ngành trùng giờ: cảnh báo kèm nút "Vẫn thêm". Chuỗi mới ở `en.json`, `vi.json`.
  - **Hoàn thành khi**: pgTAP: `check` giờ (nhóm nhỏ không có giờ, thiếu một trong ba cột bị từ chối, giờ kết thúc phải sau giờ bắt đầu); hàm trả đúng ban trùng giờ, không trả khi khác thứ, khi giờ chỉ chạm nhau, khi ban chưa có giờ. Unit: so trùng giờ. E2E: thêm người vào ban thứ hai trùng giờ → thấy cảnh báo; "Vẫn thêm" → người vào ban; không trùng → không cảnh báo. `check:ui` trang sửa nhóm và trang nhóm, hai ngôn ngữ.
  - Xong 2026-12-11. Migration `20261211210000_ministry_meeting_times.sql`: cột `meeting_weekday` (1–7, thứ Hai là 1), `meeting_start`, `meeting_end` trên `groups`; `check`: đủ ba cột hoặc không cột nào, chỉ ban ngành, kết thúc sau bắt đầu. Hàm `ministry_schedule_conflicts(person, group)` (quyền người gọi) trả các ban ngành hiện tại của người đó cùng thứ và giờ chồng nhau (chỉ chạm nhau không tính; đã ở nhóm này thì không trả). Form ban ngành có phần **Giờ sinh hoạt** (thứ, bắt đầu, kết thúc; zod kiểm đủ ba ô và giờ kết thúc); trang nhóm hiện "Sinh hoạt: Thứ Bảy 18:00–20:00". `setGroupRole`, `addToMyGroup` trả `conflicts` khi trùng giờ; `ScheduleConflictWarning` hiện tên ban trùng và nút **Vẫn thêm** (gửi lại với `confirmed`). Kiểm tra: pgTAP 40 file qua (13 ý mới), unit 38 file / 514 test, e2e toàn bộ 409 qua, `check:ui` tiếng Anh và tiếng Việt (điện thoại) không lỗi.

## C. Production và tài liệu

- [ ] **T018: Production và tài liệu**
  - Kiểm tra trên preview (staging): luồng chính với tài khoản giả. Trên production: migration đã chạy, `check:no-fake-data` qua.
  - README: các trang mới, quyền mới, quy trình import và xóa theo yêu cầu. `fake-data/README.md`: hồ sơ giả và tài khoản gắn hồ sơ. Roadmap: trạng thái `004`.
  - Bạn import danh sách thật trên production và rà soát vài hồ sơ.
  - **Hoàn thành khi**: các kiểm tra trên đạt; tài liệu khớp code.
  - **Cần**: Supabase staging, production; file Excel thật (chỉ ở máy bạn).
  - Đang làm (2026-12-10): phần tài liệu xong (README mục 8b, `fake-data/README.md` tài khoản gắn hồ sơ, roadmap). Production: workflow deploy đã chạy migration và `check:no-fake-data` (qua). Còn lại: bạn kiểm tra luồng chính trên preview (có Vercel Authentication, tôi không mở được) và import danh sách thật, sau T017.

---

## Đối chiếu user story

| User story | Tasks |
|---|---|
| US1 Danh sách và tìm kiếm | T002, T003, T007, T008 |
| US2 Hồ sơ một người | T002, T007, T009, T015 |
| US3 Gia đình | T002, T011 |
| US4 Cột mốc thuộc linh | T002, T007, T010, T035 |
| US5 Ban ngành và nhóm nhỏ | T003, T012, T026 |
| US6 Sơ đồ tổ chức | T004, T013, T020, T022, T032 |
| US10 Nhóm của tôi (v1.2, v1.3, v1.5) | T019, T021, T026, T023, T031 |
| US11 Yêu cầu sửa hồ sơ (v1.2, v1.5) | T024, T034 |
| US12 Bình luận (v1.2) | T025, T029 |
| US13 Menu theo phần (v1.5) | T030 |
| US14 Thông tin cá nhân (v1.5) | T015, T033 |
| US7 Ghi chú thăm viếng | T005, T014 |
| US8 Đồng ý, xuất, xóa | T002, T006, T009, T016 |
| US9 Import Excel | T001, T007, T017, T018 |
