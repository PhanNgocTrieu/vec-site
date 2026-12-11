# 006: Tài chính: Plan kỹ thuật

> Trạng thái: **Đã duyệt** (2026-12-11)
> Spec: [spec.md](spec.md) (đã duyệt v1.0, 2026-12-10)

Tài liệu này mô tả **cách làm**. Tên bảng, hàm, file viết bằng tiếng Anh. Dùng lại nền của `001` và `004`: `has_permission()`, `audit.log_change()` và `audit.table_permissions`, `requirePermission()`, `person_lookup()`, cột `version` chống ghi đè, mẫu "yêu cầu rồi duyệt" của `review_member_change()`, các thành phần giao diện của `010`, dữ liệu giả trong `fake-data/`.

## 1. Quyết định kỹ thuật chính

| # | Quyết định | Lý do | Phương án đã loại |
|---|---|---|---|
| D1 | **Tiền là `bigint` số nguyên đồng**, luôn `> 0`; chiều thu/chi nằm ở cột `kind`, không ở dấu. Nhập liệu qua một schema zod dùng chung `vndAmount` (nhận "1.500.000", "1500000", "1,500,000"; từ chối số lẻ, số âm, quá 100 tỷ). Hiển thị bằng `Intl.NumberFormat` của next-intl, đơn vị "đ" | Quy tắc tài chính của `CLAUDE.md`; một chỗ đọc số tiền cho mọi form và server | `numeric`, số có dấu: dễ cộng nhầm chiều, khó kiểm |
| D2 | **Một sổ duy nhất** `finance_transactions`. `kind` gồm `income`, `expense`, `opening` (số dư đầu kỳ), `transfer_out`, `transfer_in`. Chuyển quỹ hay chuyển tài khoản là **một cặp** dòng cùng `transfer_id`; hủy một dòng là hủy cả cặp | Số dư, báo cáo, khóa sổ, hủy đều làm trên một bảng; số dư đầu kỳ cũng là bút toán nên cộng thẳng | Bảng riêng cho số dư đầu kỳ và chuyển quỹ: mỗi báo cáo phải gộp nhiều nguồn |
| D3 | **Số dư tính lúc đọc** (tổng các dòng chưa hủy), không lưu số dư | Vài trăm dòng mỗi tháng; không bao giờ lệch giữa số dư lưu và sổ; spec yêu cầu "số dư luôn khớp tổng bút toán" | Cột số dư cập nhật bằng trigger: thêm một nguồn sai |
| D4 | **Không xóa**: không có policy DELETE trên bảng tài chính nào, và trigger từ chối `DELETE` kể cả với secret key. Hủy là `void_transaction(id, reason, version)`: đặt `voided_at`, `voided_by`, `void_reason` | Quy tắc "never hard-delete a financial record" | Chỉ dựa vào RLS: secret key và migration vẫn xóa được |
| D5 | **Khóa sổ theo tháng** ở database: bảng `accounting_periods (month, closed_at, closed_by)`; trigger trên `finance_transactions` từ chối thêm, sửa, hủy khi tháng của **ngày cũ hoặc ngày mới** đã khóa (lỗi `55000`, câu thông báo rõ). `close_period(month)` khóa theo thứ tự và cảnh báo khi còn biên bản đã xác nhận chưa ghi sổ; `reopen_period(month, reason)` mở lại, ghi vào `accounting_period_events` | Kỳ đã khóa phải chỉ đọc "kể cả gọi thẳng API"; người và lý do mở lại cần hiện trên báo cáo tháng | Kiểm ở server action: gọi thẳng PostgREST là qua mặt được |
| D6 | **Hai mức xem.** Mức **toàn bộ** (`finance.view`): đọc thẳng các bảng qua RLS. Mức **tổng** (`finance.summary`): **không** có quyền SELECT trên bảng nào; chỉ gọi hàm `finance_summary(year)` (`security definer`) trả tổng thu, tổng chi, số dư theo quỹ và tháng, không có dòng chi tiết, tên người dâng, chứng từ | RLS lọc theo dòng, không theo cột; một hàm chỉ trả số tổng là ranh giới chắc chắn (như `person_lookup()` của `004` D3) | Cấp SELECT rồi ẩn ở giao diện: lộ chi tiết qua API |
| D7 | **Ghi theo hai cách, như `004`.** Danh sách cấu hình (quỹ, tài khoản tiền, loại thu chi) ghi thẳng bảng qua phiên người dùng, RLS kiểm quyền. Việc nhiều dòng hoặc có trạng thái đi qua hàm `security definer` trong một transaction: `post_offering_count`, `confirm_offering_count`, `record_transfer`, `void_transaction`, `close_period`, `reopen_period`, `submit_expense_request`, `review_expense_request`, `pay_expense_request` | Mỗi hàm tự kiểm quyền và trạng thái; hoặc ghi hết, hoặc không ghi gì; nhật ký ghi đúng người (`auth.uid()`) | Server dùng secret key: một lỗi lọc là ghi sai quyền |
| D8 | **Biên bản kiểm đếm**: `offering_counts` (một buổi) và `offering_count_lines` (một dòng mỗi quỹ). Trạng thái `pending → confirmed → posted`, hoặc `pending → mismatch → pending`. Ràng buộc `confirmed_by <> created_by` ở bảng; xác nhận bằng `update ... where status = 'pending' and version = $v` nên hai người cùng bấm thì chỉ một lần được ghi | Hai người khác nhau là quy tắc tài chính; chặn ở database thì giao diện lỗi cũng không qua được | Kiểm ở giao diện: không đủ |
| D9 | **Quỹ nhận tiền dâng buổi nhóm**: cột `funds.receives_offerings` với unique index một phần (chỉ một quỹ `true`). Form kiểm đếm chọn sẵn quỹ này, đổi được | Spec: tiền dâng vào quỹ tự trị, nhưng quỹ là dữ liệu cấu hình | Ghi cứng tên quỹ: trái quy tắc "funds are configuration data" |
| D10 | **Không có quỹ thật trong migration.** Thủ quỹ thêm quỹ, tài khoản, loại thu chi trên trang Cài đặt tài chính (production). Dữ liệu giả có quỹ, tài khoản, loại giả | Quỹ là cấu hình; migration chạy cả ở production | Chèn ba quỹ thật trong migration: khó đổi tên, trộn dữ liệu và cấu trúc |
| D11 | **Tài khoản ngân hàng chỉ lưu tên ngân hàng và 4 số cuối**, không lưu số tài khoản đầy đủ | Spec: không hiện số đầy đủ; không lưu thì không lộ được | Lưu đầy đủ rồi che ở giao diện |
| D12 | **Dâng hiến đứng tên**: cột `donor_person_id` (FK `people`, `on delete set null`). Thủ quỹ tra tên bằng `person_lookup()` sẵn có. Tên người dâng đọc qua hàm `finance_donor_names(ids)` (`security definer`, cần `finance.view`), vì Thủ quỹ không có quyền SELECT trên `people` | Người xem toàn bộ cần thấy tên; Thủ quỹ không được đọc hồ sơ tín hữu | Cấp `members.view` cho Thủ quỹ: lộ hồ sơ |
| D13 | **Xóa hồ sơ theo yêu cầu** (`004` `erase_person()`) mở rộng: bút toán của người đó còn nguyên số tiền nhưng thành ẩn danh (`set null`), và các dòng nhật ký tài chính nhắc tới người đó được bỏ `donor_person_id` khỏi dữ liệu trước/sau | Số liệu tài chính không được mất; dữ liệu cá nhân phải đi hết | Xóa bút toán: trái quy tắc không xóa; giữ nguyên nhật ký: còn dữ liệu cá nhân |
| D14 | **Đề nghị chi**: `expense_requests`, trạng thái `pending → approved → paid`, hoặc `rejected`, `cancelled`. Người gửi thấy đề nghị của mình (RLS `requested_by = auth.uid()`); người duyệt và người xem toàn bộ thấy tất cả. `review_expense_request()` từ chối nếu người duyệt là người gửi. `pay_expense_request()` (Thủ quỹ) tạo bút toán chi liên kết với đề nghị trong cùng transaction | Đúng spec US7; cùng mẫu với yêu cầu sửa hồ sơ của `004` | Đề nghị là một loại bút toán: lẫn việc chưa chi với sổ |
| D15 | **Chứng từ đính kèm** (bút toán, đề nghị chi) lưu trong Storage, bucket riêng tư `finance-files`, đường dẫn `transactions/<id>/<uuid>.<ext>` và `expense-requests/<id>/...`. Policy trên `storage.objects` theo `finance.view` hoặc người gửi đề nghị. Chỉ PDF, JPG, PNG, tối đa 10 MB. Xem qua URL ký ngắn hạn do server tạo | Lần đầu dùng Storage trong dự án (spike S1). File không bao giờ công khai | Lưu file trong database: nặng, khó giới hạn |
| D16 | **Báo cáo** là hàm SQL `finance_report(from_month, to_month)`: theo quỹ có số dư đầu, tổng thu, tổng chi, số dư cuối; theo loại thu chi; bút toán đã hủy riêng. Tháng, quý, năm là các khoảng `from..to`. Biểu đồ năm là cột vẽ bằng HTML/CSS theo token, không thêm thư viện biểu đồ | Một nguồn số liệu cho trang, Excel và in; kiểm thử pgTAP được | Tính ở trình duyệt: phải tải mọi dòng; thư viện biểu đồ: thêm JS cho một hình |
| D17 | **Xuất Excel** bằng route handler (`write-excel-file`, đã có), quyền `finance.view`: báo cáo theo kỳ và file chi tiết các khoản chi trong quý. **Xuất PDF** bằng trang in (`/admin/finance/reports/print?...`, dùng khối in của `010` D15) rồi "Lưu thành PDF" của trình duyệt. Đầu file luôn có tên Hội Thánh, kỳ, ngày xuất, người xuất | Không thêm thư viện PDF; trang in đã ẩn menu | Thư viện tạo PDF ở server: thêm phụ thuộc nặng, font tiếng Việt phải nhúng |
| D18 | **Bình luận và đối chiếu báo cáo tháng** (US10): `finance_report_comments`, `finance_report_reviews`. Ai được: có `finance.comment` (Head Unit, Core Team Leader, Thủ quỹ để trả lời), hoặc Core Team đang là người nhận báo cáo của **Ban Thủ Quỹ** trên sơ đồ. Ban Thủ Quỹ là nhóm được chọn ở `finance_settings.treasury_group_id` (Cài đặt tài chính). Hàm `can_comment_finance()` gom các điều kiện | Spec: Core Team phụ trách Ban Thủ Quỹ theo sơ đồ tổ chức; nhóm là dữ liệu, không ghi cứng | Cấp `finance.comment` cho mọi Core Team: rộng hơn spec |
| D19 | **Chống ghi đè** bằng cột `version` trên bút toán, biên bản, đề nghị chi (như `004` D7) | Hai Thủ quỹ sửa cùng một dòng: người lưu sau được báo | So `updated_at` |
| D20 | **Nhật ký**: mọi bảng tài chính gắn `audit.log_change()` (đủ trước/sau) và đăng ký `audit.table_permissions` với `finance.view`, nên chỉ người xem toàn bộ thấy nhật ký tài chính | Quyết định roadmap 2026-12-07 | Quyền xem nhật ký riêng |
| D21 | **Menu**: phần mới **Tài chính** giữa Quản lý và Cá nhân: Tổng quan tài chính, Kiểm đếm, Sổ quỹ, Đề nghị chi (có số đếm chờ việc), Báo cáo, Kỳ kế toán, Cài đặt tài chính. Mỗi mục theo quyền riêng. Trang kiểm đếm theo bố cục I (điện thoại trước) | `CLAUDE.md`: mobile-first cho kiểm đếm | Một trang tài chính nhiều tab: khó phân quyền từng phần |

## 2. Cấu trúc thư mục

```
supabase/migrations/
  2026121xxxxxxx_finance_core.sql        quyền, quỹ, tài khoản, loại, kỳ, sổ, trigger khóa sổ
  2026121xxxxxxx_offering_counts.sql     biên bản kiểm đếm, ghi sổ biên bản
  2026121xxxxxxx_expense_requests.sql    đề nghị chi
  2026121xxxxxxx_finance_reports.sql     finance_report, finance_summary, bình luận, đối chiếu
  2026121xxxxxxx_finance_files.sql       bucket finance-files và policy (sau spike S1)
  2026121xxxxxxx_erase_person_finance.sql  mở rộng erase_person (D13)
supabase/tests/30-…35-*.test.sql         pgTAP cho từng migration
src/lib/finance/                         money.ts (vndAmount, định dạng), periods.ts, report.ts, export.ts
src/lib/validation/finance.ts            schema zod dùng chung client và server
src/app/(admin)/admin/(protected)/finance/
  page.tsx                               Tổng quan (mức tổng cho mọi người dùng admin)
  counts/                                kiểm đếm: danh sách, mới, [id] (xác nhận, không khớp)
  ledger/                                sổ quỹ: danh sách lọc, mới, [id] (sửa, hủy), chuyển quỹ
  requests/                              đề nghị chi: của tôi, chờ duyệt, [id]
  reports/                               báo cáo tháng/quý/năm, print/, export/route.ts
  periods/                               kỳ kế toán: khóa, mở lại
  settings/                              quỹ, tài khoản tiền, loại thu chi, Ban Thủ Quỹ
src/components/admin/nav-items.ts        phần "finance" (D21)
messages/en.json, vi.json                namespace Finance
fake-data/seed/10-finance.sql            quỹ, tài khoản, loại, bút toán, biên bản, đề nghị giả
fake-data/fixtures/users.ts              thêm người kiểm đếm thứ hai nếu cần (D8)
tests/e2e/finance-*.spec.ts
tests/unit/finance-*.test.ts
```

## 3. Database

### 3.1 Bảng

| Bảng | Cột chính | Ràng buộc |
|---|---|---|
| `finance_settings` | `id boolean pk default true check (id)`, `treasury_group_id uuid null` (FK `groups`) | Một dòng duy nhất |
| `funds` | `id`, `name_en`, `name_vi`, `description_en`, `description_vi`, `receives_offerings boolean`, `sort_order`, `archived_at`, `created_at`, `updated_at` | Có ít nhất một tên; unique index một phần `receives_offerings` khi `true` và chưa ngưng (D9) |
| `money_accounts` | `id`, `kind` (`cash`, `bank`), `name`, `bank_name`, `account_last4 char(4)`, `sort_order`, `archived_at` | `bank` thì có `bank_name` và `account_last4` 4 chữ số; `cash` thì không (D11) |
| `finance_categories` | `id`, `direction` (`income`, `expense`), `name_en`, `name_vi`, `sort_order`, `archived_at` | Loại đã dùng chỉ ngưng |
| `accounting_periods` | `month date pk` (ngày 1), `closed_at`, `closed_by` | `month` là ngày đầu tháng |
| `accounting_period_events` | `id`, `month`, `action` (`close`, `reopen`), `reason`, `actor_id`, `at` | `reopen` bắt buộc có lý do |
| `finance_transactions` | `id`, `occurred_on date`, `kind`, `fund_id`, `account_id`, `amount bigint`, `description`, `category_id`, `donor_person_id`, `offering_count_id`, `transfer_id`, `attachment_path`, `voided_at`, `voided_by`, `void_reason`, `version`, `created_by`, `created_at`, `updated_at` | `amount > 0 and amount <= 100000000000`; `category_id` đúng chiều thu/chi; `donor_person_id` chỉ với `income`; `transfer_*` bắt buộc có `transfer_id`; hủy thì phải có lý do. Index `(occurred_on)`, `(fund_id, occurred_on)` |
| `offering_counts` | `id`, `service_date`, `service_name`, `status`, `note`, `created_by`, `confirmed_by`, `confirmed_at`, `mismatch_note`, `posted_at`, `posted_by`, `version`, timestamps | `confirmed_by <> created_by` (D8) |
| `offering_count_lines` | `count_id`, `fund_id`, `amount bigint` | pk `(count_id, fund_id)`; `amount > 0`. Không xóa dòng (D4): người lập sửa quỹ hoặc số tiền; sửa dòng làm biên bản tăng `version` (xác nhận theo số cũ bị từ chối) và biên bản "không khớp" trở lại chờ xác nhận (T003) |
| `expense_requests` | `id`, `requested_by`, `group_id` null, `purpose`, `amount_estimate bigint`, `attachment_path`, `status`, `reviewed_by`, `reviewed_at`, `reject_reason`, `transaction_id`, `paid_by`, `paid_at`, `version`, timestamps | `reviewed_by <> requested_by`; `paid` thì có `transaction_id` (bút toán chi tìm đề nghị của nó qua cột này, sổ quỹ không có cột ngược lại; T004). Hủy bút toán chi thì đề nghị về "đã duyệt" để chi lại |
| `finance_report_comments` | `id`, `month`, `author_id`, `body` (≤ 2000), `created_at`, `edited_at` | Không xóa |
| `finance_report_reviews` | `id`, `month`, `reviewer_id`, `reviewed_at` | unique `(month, reviewer_id)`; khóa riêng `id` để lần đối chiếu còn lại (không tên) nếu tài khoản người đối chiếu bị gỡ (T005) |

### 3.2 Dữ liệu khởi tạo và quyền mới

Không có dữ liệu thật ngoài quyền (D10). Quyền mới và gán:

| Quyền | Ai có |
|---|---|
| `finance.view` (xem toàn bộ, xuất file, nhật ký tài chính) | Thủ quỹ; Head Unit; Core Team Leader; Core Team |
| `finance.summary` (xem tổng) | Mọi chức vụ, nhiệm vụ có `admin.access` (Head Unit, Core Team Leader, Core Team, Trưởng/Phó nhóm, Nhân sự, Thư ký, Media, Người kiểm đếm, Quản trị hệ thống, Thủ quỹ) |
| `finance.record` (ghi sổ, thu chi, chuyển quỹ, hủy, ghi sổ biên bản, chi đề nghị đã duyệt, khóa sổ) | Thủ quỹ |
| `finance.manage_funds` (quỹ, tài khoản tiền, Ban Thủ Quỹ) | Thủ quỹ; Core Team; Core Team Leader; Head Unit |
| `finance.manage_categories` | Thủ quỹ |
| `finance.reopen` | Thủ quỹ; Core Team; Core Team Leader; Head Unit |
| `offering_counts.enter` (lập, xác nhận biên bản) | Người kiểm đếm |
| `expense_requests.create` | Như `finance.summary` |
| `expense_requests.review` | Core Team; Core Team Leader; Head Unit |
| `finance.comment` | Head Unit; Core Team Leader; Thủ quỹ (Core Team phụ trách Ban Thủ Quỹ qua `can_comment_finance()`, D18) |

**Đã chốt khi duyệt plan (2026-12-11):** chức vụ **Nhân sự (Staff Team)** trước đây không có quyền nào, kể cả `admin.access`. Nay được cấp đúng ba quyền: `admin.access`, `finance.summary`, `expense_requests.create`. Core Team Leader có `finance.manage_funds` và `finance.reopen` như Core Team.

### 3.3 Hàm và trigger

- `finance_guard_period()` trigger `before insert or update` trên `finance_transactions`: từ chối khi tháng của `old.occurred_on` hoặc `new.occurred_on` đã khóa (D5). `finance_no_delete()` trigger `before delete` trên mọi bảng tài chính (D4).
- `finance_bump_version()` như `004`.
- `post_offering_count(id, account_id, version)`, `confirm_offering_count(id, version)`, `mark_count_mismatch(id, note, version)` (D8). Bút toán của biên bản chỉ đổi bằng cách hủy; hủy một bút toán thì cả lần ghi sổ của biên bản bị hủy và biên bản về "đã xác nhận" để ghi sổ lại.
- `record_transfer(from_fund, from_account, to_fund, to_account, amount, occurred_on, description)` tạo cặp (D2). `void_transaction(id, reason, version)` hủy cả cặp và trả biên bản về `confirmed` nếu bút toán sinh từ biên bản (spec, trường hợp biên).
- `close_period(month)` (khóa theo thứ tự, trả về số biên bản chưa ghi sổ để cảnh báo), `reopen_period(month, reason)`.
- `submit_expense_request(purpose, amount_estimate, group_id)`, `attach_expense_request_file(id, path, version)` (tải báo giá lên thư mục của đề nghị rồi gắn vào), `cancel_expense_request(id, version)`, `review_expense_request(id, approve, reason, version)`, `pay_expense_request(id, fund_id, account_id, amount, occurred_on, note, version, category_id)` (D14; loại chi tùy chọn, để báo cáo theo loại).
- `finance_report(from_month, to_month)`, `finance_summary(year)` (D6, D16), `finance_donor_names(ids uuid[])` (D12), `can_comment_finance()` (D18), `pending_finance_work_count()` cho số đếm trên menu.
- (Thêm khi làm T008–T009, 2026-12-11) `finance_group_options()` (`security definer`, cần `finance.manage_funds` hoặc `expense_requests.create`): danh sách nhóm đang hoạt động để chọn Ban Thủ Quỹ và nhóm của đề nghị chi, vì Thủ quỹ và Nhân sự không đọc được bảng `groups`. `finance_actor_names(ids uuid[])` (`security definer`, cần `finance.view`, `offering_counts.enter` hoặc `expense_requests.create`): chỉ trả tên người dùng đã thao tác trên hồ sơ tài chính (lập, xác nhận, ghi sổ biên bản; gửi, duyệt, chi đề nghị), không tên ai khác. `save_offering_count(id, service_date, service_name, note, lines jsonb, version)` (**`security invoker`**): lưu biên bản và các dòng trong một transaction; RLS của người kiểm đếm vẫn áp dụng (chỉ người lập sửa biên bản đang mở), dòng đã lưu đổi quỹ hoặc số tiền nhưng không bị bỏ (D4).
- Mọi hàm `security definer`, `set search_path = ''`, kiểm quyền đầu tiên, lỗi quyền `42501`, trạng thái sai `55000`, ghi đè `40001`, dữ liệu sai `22023` (như các migration trước).

### 3.4 RLS và nhật ký

| Bảng | SELECT | INSERT / UPDATE / DELETE |
|---|---|---|
| `finance_settings` | `finance.view` hoặc `finance.manage_funds` | UPDATE: `finance.manage_funds` |
| `funds`, `money_accounts` | `finance.view`, `finance.manage_funds`, `offering_counts.enter` (chỉ quỹ còn dùng: để chọn khi kiểm đếm) | INSERT/UPDATE: `finance.manage_funds`. DELETE: không |
| `finance_categories` | `finance.view` | INSERT/UPDATE: `finance.manage_categories` |
| `accounting_periods`, `accounting_period_events` | `finance.view` | Chỉ qua hàm |
| `finance_transactions` | `finance.view` | INSERT/UPDATE: `finance.record` (trigger khóa sổ áp dụng); hủy, chuyển quỹ qua hàm |
| `offering_counts`, `offering_count_lines` | `finance.view`; người có `offering_counts.enter`: biên bản mình lập, và biên bản đang chờ xác nhận | INSERT/UPDATE: `offering_counts.enter`, chỉ biên bản mình lập khi còn `pending` hoặc `mismatch`; xác nhận, ghi sổ qua hàm |
| `expense_requests` | `requested_by = auth.uid()`; `expense_requests.review`; `finance.view` | Chỉ qua hàm |
| `finance_report_comments`, `finance_report_reviews` | `can_comment_finance()` hoặc `finance.view` | INSERT: `can_comment_finance()`; UPDATE bình luận của chính mình |

Không bảng nào có policy DELETE. Bảng gắn `audit.log_change()`: tất cả bảng ở 3.1; đăng ký `audit.table_permissions` với `finance.view` (D20).

## 4. Luồng xử lý chính

- Mọi trang và server action gọi `requirePermission()`/`requireAnyPermission()` trước, rồi đọc, ghi bằng phiên người dùng (RLS là lớp thứ hai, như `004` D1).
- **Kiểm đếm**: Người kiểm đếm mở `/admin/finance/counts/new` trên điện thoại → chọn ngày, tên buổi, số tiền (quỹ chọn sẵn D9) → lưu `pending`. Người thứ hai mở danh sách "chờ xác nhận" → Xác nhận hoặc Không khớp. Lỗi mạng: form giữ dữ liệu, báo lỗi, gửi lại (không ngoại tuyến).
- **Ghi sổ biên bản**: Thủ quỹ thấy biên bản đã xác nhận → chọn tài khoản tiền → `post_offering_count`.
- **Thu chi**: form một trang (ngày, loại thu/chi, quỹ, tài khoản, số tiền, loại thu chi, nội dung, người dâng tùy chọn, chứng từ tùy chọn). Chi vượt số dư quỹ: hộp xác nhận trước khi lưu.
- **Đề nghị chi**: người gửi → người duyệt (không phải mình) → Thủ quỹ chi (`pay_expense_request`). Số đếm trên menu: người duyệt thấy số chờ duyệt, Thủ quỹ thấy số đã duyệt chờ chi và số biên bản chờ ghi sổ.
- **Khóa sổ**: trang Kỳ kế toán liệt kê tháng; khóa tháng cũ nhất còn mở; cảnh báo biên bản chưa ghi sổ. Mở lại: hộp thoại bắt buộc lý do.
- **Báo cáo**: chọn tháng, quý hoặc năm → `finance_report()` → bảng theo quỹ, theo loại, đã hủy; nút Xuất Excel (route handler), In / Lưu PDF (trang in), File chi tiết chi tiêu quý (Excel). Tổng quan (mức tổng) gọi `finance_summary()`.
- Thông báo kết quả bằng `DoneToast`; lỗi ghi đè: "đã có người sửa, tải lại".

## 5. Giao diện và i18n

- Bố cục theo `specs/ui-system/patterns.md`: danh sách (C) cho sổ quỹ, đề nghị, biên bản; chi tiết (D); form ngắn (E); kiểm đếm theo bố cục I (một cột, nút chính 48px dính đáy).
- Thành phần dùng chung: `PageHeader`, `DataTableCard`, `StatCard` (Tổng quan), `StatusBadge` với miền mới `offeringCount`, `expenseRequest`, `transaction` (đã hủy) trong `status-tones.ts`, `EmptyState`, `DoneToast`.
- Số tiền: cột căn phải, chữ số đều (`tabular`), bút toán đã hủy gạch ngang kèm nhãn "Đã hủy".
- (T007–T009) Số đếm việc chờ (`pending_finance_work_count()`) hiện trên mục **Tổng quan tài chính** cho người có quyền duyệt, ghi sổ hoặc kiểm đếm, vì Sổ quỹ và Đề nghị chi chưa có trang (T010, T012). Ô chọn Ban Thủ Quỹ chỉ liệt kê ban ngành. Form kiểm đếm giữ dữ liệu khi mất mạng (báo lỗi, không xóa form); người kiểm đếm báo "không khớp" thì quay về danh sách, vì RLS không còn cho họ xem biên bản đó.
- (T010–T012) Cảnh báo chi vượt số dư tính ở server action (tổng các dòng chưa hủy của quỹ), không chặn ở database: spec cho phép Thủ quỹ xác nhận rồi vẫn lưu. Chứng từ tải lên sau khi bút toán (hoặc đề nghị) đã có mã; file bị từ chối thì bút toán vẫn lưu và trang báo để thêm lại, tránh ghi trùng. Ô tìm người dâng dùng `person_lookup()` (Thủ quỹ có `members.lookup`). Trang Kỳ kế toán chỉ hiện nút Khóa sổ ở tháng mở sớm nhất và nút Mở lại ở tháng khóa muộn nhất, đúng thứ tự database bắt buộc; lịch sử khóa, mở lại kèm lý do hiện ngay trên trang (báo cáo tháng ghi "đã mở lại" ở T013). Số đếm việc chờ vẫn ở mục Tổng quan tài chính (gộp cả biên bản lẫn đề nghị).
- (T013) Trang **Báo cáo** (`/admin/finance/reports`, `finance.view`, mục menu giữa Đề nghị chi và Kỳ kế toán như D21): chọn Tháng/Quý/Năm và kỳ trước/sau qua địa chỉ (`?period=…`), nên chia sẻ được đường dẫn. Bảng quỹ trên màn hình gộp số dư khai báo vào số dư đầu kỳ và gộp chuyển đến/chuyển đi thành một cột "Chuyển quỹ" (số ròng) để vừa màn hình cạnh menu; file Excel giữ đủ từng cột. Quý và năm có bảng theo tháng, lọc theo một quỹ; năm có biểu đồ cột HTML/CSS (đọc màn hình bỏ qua, số liệu ở bảng). Tháng có trạng thái khóa sổ và mọi lần mở lại kèm lý do, mục "Đối chiếu" (người bấm và giờ) và Bình luận (sửa được bình luận của mình, không xóa). Người không bình luận được (ví dụ Core Team không phụ trách Ban Thủ Quỹ) vẫn đọc. Tên người đối chiếu đọc qua `finance_actor_names()`, nay thêm nguồn `finance_report_reviews` (migration `finance_reviewer_names`). Xuất Excel: route `reports/export` (`kind=report` hoặc `kind=expenses`), trang in `reports/print` dùng chung phần thân báo cáo (`ReportView`). Khối in của `010` D15 thêm: bảng hết chiều rộng, tiêu đề cột lặp lại và xuống dòng, không cắt dòng giữa hai trang, màu biểu đồ vẫn in (`data-print="color"`).
- Namespace `Finance` trong `messages/en.json` và `vi.json`; tên quỹ, loại theo ngôn ngữ người dùng (tiếng Anh nếu thiếu tiếng Việt và ngược lại).

## 6. Dữ liệu giả

`fake-data/seed/10-finance.sql`: ba quỹ giả (một quỹ nhận tiền dâng), tài khoản tiền mặt và hai tài khoản ngân hàng giả (4 số cuối giả), vài loại thu chi, bút toán hai tháng (một tháng đã khóa), một biên bản ở mỗi trạng thái, đề nghị chi ở mỗi trạng thái, người dâng là người giả trong `03-members.sql`. Gán nhiệm vụ Thủ quỹ và Người kiểm đếm cho tài khoản giả có sẵn; thêm một tài khoản kiểm đếm thứ hai nếu cần cho e2e hai người (D8). Không có dữ liệu thật.

## 7. Kiểm thử

| Loại | Nội dung |
|---|---|
| pgTAP | Ma trận quyền mới; RLS từng bảng theo từng vai trò (Thủ quỹ, Người kiểm đếm, Core Team, Head Unit, Thư ký, Trưởng nhóm, Quản trị hệ thống); mức tổng không SELECT được bảng nào; không DELETE được kể cả secret key; khóa sổ từ chối thêm, sửa, hủy, đổi ngày vào kỳ khóa; khóa theo thứ tự; mở lại cần lý do và quyền; tự xác nhận biên bản bị từ chối; hai xác nhận cùng lúc chỉ một được; ghi sổ biên bản một lần; hủy cặp chuyển quỹ; hủy bút toán biên bản trả biên bản về đã xác nhận; đề nghị chi: không tự duyệt, chi tạo bút toán liên kết; `finance_report` khớp tổng các bút toán (nhiều kịch bản); `erase_person` làm bút toán ẩn danh và sạch nhật ký (D13); nhật ký tài chính chỉ hiện với `finance.view` |
| Vitest | `vndAmount` (các cách viết số, số âm, số lẻ, quá giới hạn); định dạng VND hai ngôn ngữ; tính khoảng tháng, quý, năm; dựng dòng Excel; `status-tones` miền mới; `nav-items` phần Tài chính |
| Playwright | Kiểm đếm hai người trên điện thoại (lập, xác nhận, không khớp, tự xác nhận bị chặn); Thủ quỹ ghi sổ biên bản, nhập thu chi, chuyển quỹ, hủy; khóa sổ rồi thử sửa; mở lại có lý do; đề nghị chi từ Trưởng nhóm, Core Team duyệt, Thủ quỹ chi, người gửi thấy đã chi; báo cáo tháng, quý, năm, xuất Excel (tải file, đọc lại), trang in; mức tổng cho Thư ký và Media không thấy chi tiết; truy cập trái quyền bị chặn |
| Kiểm tra tay | `pnpm check:ui` mọi trang mới hai ngôn ngữ, máy tính và điện thoại; mở file Excel trong Excel/Numbers; "Lưu thành PDF" từ trang in |

## 8. Rủi ro và điểm cần kiểm chứng sớm

1. **S1: Storage lần đầu.** Bucket riêng tư, policy trên `storage.objects` theo quyền, URL ký, giới hạn loại và kích thước, chạy ở Supabase local và CI. Cách kiểm: một task spike sớm với pgTAP cho policy và e2e tải lên, mở file. Dự phòng: bỏ đính kèm khỏi phiên bản đầu (ghi chú tự do thay chứng từ), làm sau.
   - **Kết quả (2026-12-11, T002): ổn, không cần dự phòng.** Bucket `finance-files` tạo bằng migration (riêng tư, 10 MB, chỉ PDF/JPG/PNG), chạy ở Supabase local và CI (CI trước đây bỏ dịch vụ `storage-api` khi khởi động, nay đã bật lại). Policy trên `storage.objects`: đọc theo `finance.view`, thêm theo `finance.record`, không ai sửa hay xóa (Storage cũng chặn xóa thẳng bằng SQL). Tải lên và tạo URL ký 60 giây dùng phiên của chính người dùng (`src/lib/finance/file-storage.ts`), không dùng secret key. Server kiểm loại file bằng vài byte đầu (`src/lib/finance/files.ts`), không tin tên file. Storage trả `statusCode` "403" khi policy từ chối. Cột `finance_transactions.attachment_path` chỉ nhận đường dẫn trong thư mục của chính bút toán đó. Policy cho thư mục `expense-requests/` thêm ở T004, cùng bảng đề nghị chi. Kiểm: pgTAP `31-finance-files.test.sql`, unit `finance-files.test.ts`, e2e `finance-files.spec.ts`.
2. **S2: Trigger khóa sổ và hàm `security definer`.** Hàm chạy quyền chủ sở hữu nhưng trigger vẫn phải chặn. Cách kiểm: pgTAP gọi từng hàm vào kỳ đã khóa. Dự phòng: kiểm tra kỳ ở đầu mỗi hàm.
3. **S3: Excel tiếng Việt và số tiền.** `write-excel-file` ở route handler trên Vercel: kiểu số nguyên đúng (không thành chuỗi), tên file có dấu. Cách kiểm: e2e tải file và đọc lại bằng `read-excel-file`. Dự phòng: tên file không dấu, cột số tiền định dạng số.
   - **Kết quả (2026-12-11, T013): ổn, không cần dự phòng.** Số tiền ghi kiểu số (định dạng `#,##0`), ngày kiểu ngày; đọc lại bằng `read-excel-file` ra đúng số nguyên (unit `finance-report.test.ts`, e2e `finance-reports.spec.ts`). Tên file theo ngôn ngữ người xuất, có dấu (`Báo cáo tài chính 2026-11.xlsx`) qua `filename*=UTF-8''…`, kèm tên không dấu cho trình duyệt cũ. Tên sheet tối đa 31 ký tự (giới hạn của Excel).
4. **S4: Trang in thành PDF.** Bảng dài qua nhiều trang, tiêu đề cột lặp lại, chữ có dấu. Cách kiểm: in thử trên Chrome và Safari. Dự phòng: thư viện tạo PDF ở server (cần chủ dự án duyệt phụ thuộc mới).
   - **Kết quả (2026-12-11, T013): ổn trên Chromium, không cần dự phòng.** In ra PDF khổ A4 bằng Chromium (Playwright `page.pdf()`, bản build production) một bảng 120 khoản chi giả: 8 trang, tiêu đề cột lặp lại đầu mỗi trang, không dòng nào bị cắt, chữ có dấu đúng, menu và nút ẩn. Báo cáo năm: biểu đồ in màu cả khi tắt "đồ họa nền". **Safari chưa thử** (không chạy được ở đây): chủ dự án in thử một lần trên Safari/iPhone khi tiện.
5. **S5: Nhân sự chưa có quyền vào admin** (mục 3.2): *đã chốt 2026-12-11*: cấp `admin.access`, `finance.summary`, `expense_requests.create`.

## 9. Đối chiếu với spec

| User story | Đáp ứng bởi |
|---|---|
| US1 Quỹ và tài khoản tiền | D9, D10, D11; bảng `funds`, `money_accounts`, `finance_categories`; trang Cài đặt tài chính; số dư đầu kỳ là bút toán `opening` (D2) |
| US2 Biên bản kiểm đếm | D8, D9; `offering_counts`; trang kiểm đếm bố cục I |
| US3 Ghi sổ biên bản | `post_offering_count()`; trigger khóa sổ |
| US4 Thu chi, chuyển quỹ, hủy | D1–D5, D15, D19; `record_transfer()`, `void_transaction()` |
| US5 Dâng hiến đứng tên | D12, D13; `donor_person_id`, `finance_donor_names()` |
| US6 (bỏ ở spec v0.3) | Không làm |
| US7 Đề nghị chi | D14, D15; `expense_requests` và các hàm; số đếm trên menu |
| US8 Khóa sổ tháng | D5; trang Kỳ kế toán |
| US9 Báo cáo | D6, D16, D17; Tổng quan mức tổng; báo cáo tháng, quý, năm; Excel; trang in |
| US10 Bình luận và đối chiếu | D18 |

## 10. Cần chuẩn bị (hỏi khi tới task)

- Không cần dịch vụ ngoài mới: Storage có sẵn trong Supabase local, staging và production.
- Trước khi dùng thật ở production: Thủ quỹ nhập quỹ, tài khoản tiền, loại thu chi và số dư đầu kỳ trên trang Cài đặt tài chính; chọn Ban Thủ Quỹ.
