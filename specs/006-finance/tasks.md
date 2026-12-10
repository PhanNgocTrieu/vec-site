# 006: Tài chính: Tasks

> Spec: [spec.md](spec.md) · Plan: [plan.md](plan.md) (cả hai đã duyệt)
> Cập nhật: 2026-12-11

## Cách dùng

- Làm theo thứ tự. Mỗi task là một PR nhỏ (hoặc gộp tối đa 3 task một PR).
- Chỉ đánh dấu `[x]` khi tiêu chí hoàn thành đạt và test liên quan chạy qua.
- Phát hiện spec hoặc plan sai: dừng, sửa tài liệu trước.
- Mỗi migration: `pnpm db:reset`, `pnpm db:test`, `pnpm db:types`; sau khi merge, đẩy lên staging.
- Mọi task có giao diện: `pnpm check:ui` trên trang mới cộng một trang cùng khung, `sysadmin` hoặc `treasurer` (en) và một tài khoản tiếng Việt (`--mobile`); e2e đầy đủ trước khi merge.

## Chuẩn bị dịch vụ theo thời điểm

| Khi bắt đầu | Bạn cần chuẩn bị |
|---|---|
| T002 | Không cần gì: Storage có sẵn trong Supabase local, staging, production |
| Trước khi dùng thật | Thủ quỹ nhập quỹ, tài khoản tiền, loại thu chi, số dư đầu kỳ, chọn Ban Thủ Quỹ trên production |

---

## A. Database

- [x] **T001: Sổ quỹ, quyền, khóa sổ (D1–D7, D9–D11, D19, D20)**
  - Migration `finance_core`: quyền mới và gán theo plan 3.2 (kể cả Nhân sự: `admin.access`, `finance.summary`, `expense_requests.create`); bảng `finance_settings`, `funds`, `money_accounts`, `finance_categories`, `accounting_periods`, `accounting_period_events`, `finance_transactions`; trigger không xóa, khóa sổ, `version`; `record_transfer()`, `void_transaction()`, `close_period()`, `reopen_period()`; RLS; nhật ký và `audit.table_permissions`.
  - pgTAP `30-finance-core.test.sql`: ma trận quyền, RLS theo vai trò, không DELETE (kể cả secret key), khóa sổ (thêm, sửa, hủy, đổi ngày), khóa theo thứ tự, mở lại cần quyền và lý do, cặp chuyển quỹ, hủy cả cặp.
  - `pnpm db:types`.
  - **Hoàn thành khi**: `pnpm db:test` xanh; e2e đầy đủ xanh (Nhân sự vào được admin không làm vỡ test cũ).

- [x] **T002: Spike Storage: chứng từ đính kèm (D15, S1)**
  - Migration `finance_files`: bucket riêng tư `finance-files`, giới hạn loại (PDF, JPG, PNG) và 10 MB, policy `storage.objects` theo `finance.view` và người gửi đề nghị chi.
  - Helper server tạo URL ký ngắn hạn; pgTAP cho policy.
  - Ghi kết quả S1 vào plan mục 8; nếu không ổn, chọn dự phòng (bỏ đính kèm) và báo chủ dự án.
  - **Hoàn thành khi**: pgTAP xanh; e2e tải lên và mở một file chạy qua ở local (CI chạy được).

- [x] **T003: Biên bản kiểm đếm (D8)**
  - Migration `offering_counts`: bảng biên bản và dòng; `confirm_offering_count()`, `mark_count_mismatch()`, `post_offering_count()`; hủy bút toán biên bản trả biên bản về đã xác nhận; RLS, nhật ký.
  - pgTAP `32-offering-counts.test.sql`: tự xác nhận bị chặn, hai xác nhận cùng lúc chỉ một được, Người kiểm đếm thấy đúng biên bản, ghi sổ một lần, ghi sổ vào kỳ khóa bị chặn.
  - **Hoàn thành khi**: `pnpm db:test` xanh.

- [x] **T004: Đề nghị chi (D14)**
  - Migration `expense_requests`: bảng và các hàm gửi, hủy, duyệt, chi; RLS (người gửi thấy của mình); nhật ký; `pending_finance_work_count()`.
  - pgTAP `33-expense-requests.test.sql`: không tự duyệt, chỉ người duyệt có quyền, chi tạo bút toán liên kết, người gửi thấy trạng thái, không ai khác thấy đề nghị người khác.
  - **Hoàn thành khi**: `pnpm db:test` xanh.

- [x] **T005: Báo cáo, bình luận, xóa hồ sơ (D6, D12, D13, D16, D18)**
  - Migration `finance_reports`: `finance_report()`, `finance_summary()`, `finance_donor_names()`, `can_comment_finance()`, bảng bình luận và đối chiếu.
  - Migration `erase_person_finance`: mở rộng `erase_person()` (bút toán thành ẩn danh, nhật ký sạch `donor_person_id`).
  - pgTAP `34-finance-reports.test.sql`, `35-erase-person-finance.test.sql`: báo cáo khớp tổng bút toán (nhiều kịch bản: hủy, chuyển quỹ, số dư đầu kỳ, nhiều tháng), mức tổng không đọc được bảng, quyền bình luận theo sơ đồ.
  - **Hoàn thành khi**: `pnpm db:test` xanh.

- [x] **T006: Dữ liệu giả**
  - `fake-data/seed/10-finance.sql` theo plan mục 6; nhiệm vụ Thủ quỹ, Người kiểm đếm cho tài khoản giả; thêm người kiểm đếm thứ hai nếu cần.
  - `check:no-fake-data` nhận ra dữ liệu tài chính giả nếu cần.
  - **Hoàn thành khi**: `pnpm db:reset` chạy; pgTAP và e2e đầy đủ xanh.

## B. Giao diện

- [x] **T007: Nền giao diện tài chính**
  - `src/lib/finance/money.ts` (`vndAmount`, định dạng), `src/lib/validation/finance.ts`, miền trạng thái mới trong `status-tones.ts`, phần **Tài chính** trong `nav-items.ts` (có số đếm), namespace `Finance` en/vi.
  - Trang **Tổng quan tài chính** (`/admin/finance`, mức tổng, `finance_summary()`).
  - Vitest: `vndAmount`, định dạng, khoảng tháng/quý/năm, menu. E2e: Thư ký và Nhân sự thấy tổng, không thấy chi tiết; người không có quyền bị chặn.
  - **Hoàn thành khi**: unit, e2e xanh; `check:ui` sạch hai ngôn ngữ.

- [x] **T008: Cài đặt tài chính (US1)**
  - Quỹ (thêm, sửa, ngưng, quỹ nhận tiền dâng), tài khoản tiền, loại thu chi, chọn Ban Thủ Quỹ; số dư đầu kỳ.
  - **Hoàn thành khi**: e2e quản lý quỹ, tài khoản, loại; quyền Thủ quỹ, Core Team, Head Unit; `check:ui` sạch.

- [x] **T009: Kiểm đếm trên điện thoại (US2, US3)**
  - Trang kiểm đếm bố cục I: lập, xác nhận, không khớp, sửa; Thủ quỹ ghi sổ biên bản.
  - **Hoàn thành khi**: e2e hai người trên điện thoại (gồm tự xác nhận bị chặn, mất mạng giữ dữ liệu); `check:ui --mobile` sạch.

- [ ] **T010: Sổ quỹ (US4, US5)**
  - Danh sách lọc, nhập thu chi (người dâng, chứng từ), sửa, hủy, chuyển quỹ, cảnh báo chi vượt số dư.
  - **Hoàn thành khi**: e2e Thủ quỹ nhập, sửa, hủy, chuyển; người dâng hiện với Head Unit, không với Thư ký; `check:ui` sạch.

- [ ] **T011: Kỳ kế toán (US8)**
  - Khóa theo thứ tự, cảnh báo biên bản chưa ghi sổ, mở lại có lý do; báo cáo tháng ghi "đã mở lại".
  - **Hoàn thành khi**: e2e khóa rồi thử sửa, mở lại; `check:ui` sạch.

- [ ] **T012: Đề nghị chi (US7)**
  - Gửi, hủy, danh sách của tôi; chờ duyệt cho Core Team, Core Team Leader, Head Unit; Thủ quỹ chi.
  - **Hoàn thành khi**: e2e Trưởng nhóm gửi, Core Team duyệt, Thủ quỹ chi, người gửi thấy đã chi; không tự duyệt; `check:ui` sạch.

- [ ] **T013: Báo cáo, xuất file, bình luận (US9, US10)**
  - Báo cáo tháng, quý, năm (biểu đồ CSS); Xuất Excel, file chi tiết chi tiêu quý; trang in; bình luận và đối chiếu.
  - Kiểm chứng S3, S4, ghi vào plan.
  - **Hoàn thành khi**: e2e báo cáo, tải Excel và đọc lại, trang in, bình luận; `check:ui` sạch.

## C. Tài liệu

- [ ] **T014: Tài liệu**
  - `CLAUDE.md` (Permissions: hai mức xem tài chính, Nhân sự), README nếu có lệnh mới, roadmap trạng thái `006`, hướng dẫn Thủ quỹ bắt đầu dùng ở production (`docs/`).
  - **Hoàn thành khi**: `pnpm format:check`, `check:i18n` sạch.

---

## Đối chiếu user story

| User story | Tasks |
|---|---|
| US1 Quỹ và tài khoản tiền | T001, T008 |
| US2 Biên bản kiểm đếm | T003, T009 |
| US3 Ghi sổ biên bản | T003, T009 |
| US4 Thu chi, chuyển quỹ, hủy | T001, T002, T010 |
| US5 Dâng hiến đứng tên | T005, T010 |
| US7 Đề nghị chi | T004, T012 |
| US8 Khóa sổ tháng | T001, T011 |
| US9 Báo cáo | T005, T007, T013 |
| US10 Bình luận và đối chiếu | T005, T013 |
