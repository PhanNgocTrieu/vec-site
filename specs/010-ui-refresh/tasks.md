# 010: Làm mới giao diện: Tasks

> Spec: [spec.md](spec.md) · Plan: [plan.md](plan.md) (cả hai đã duyệt) · Hệ thống giao diện: [`specs/ui-system/`](../ui-system/README.md)
> Cập nhật: 2026-12-16 (thêm T010, menu gọn, spec v1.1)

## Cách dùng

- Làm theo thứ tự. Mỗi task là một PR nhỏ (hoặc gộp tối đa 3 task một PR).
- Chỉ đánh dấu `[x]` khi tiêu chí hoàn thành đạt và test liên quan chạy qua.
- Phát hiện spec hoặc plan sai: dừng, sửa tài liệu trước.
- Mọi task: `pnpm check:ui` trên các trang task đổi cộng một trang cùng khung, `sysadmin` (en) và `deacon` (vi, `--mobile`); e2e đầy đủ trước khi merge. Không có migration.

## Chuẩn bị dịch vụ theo thời điểm

| Khi bắt đầu | Bạn cần chuẩn bị |
|---|---|
| T004 | Dành thời gian xem trang mẫu giao diện (`/admin/style-guide`) trên preview hoặc local |

---

## A. Nền tảng

- [x] **T001: Token, font, chuyển động (D1, D3, D4, D15)**
  - `tokens.css`: token giao diện, trạng thái, `--accent-1..6`, bóng, bo góc, chuyển động theo `ui-system/foundations.md`; token shadcn trỏ vào token mới; `--brand-*` giữ cho logo.
  - `globals.css`: `@theme inline` cho token mới (`text-heading`, `text-gold-text`, `bg-canvas`, `bg-surface-muted`, `shadow-card`...), khối giảm chuyển động, khối in ấn.
  - `fonts.ts`: Lora (latin, vietnamese) vào `--font-heading`; nạp ở layout admin và công khai.
  - `design-tokens.test.ts`: token có đủ, cặp chữ/nền ≥ 4.5:1.
  - Kiểm chứng S1 (dấu tiếng Việt của Lora), ghi vào plan mục 8.
  - **Hoàn thành khi**: unit test xanh; `check:ui` sạch trên `/admin`, `/admin/people`, `/` cả hai ngôn ngữ; e2e đầy đủ xanh.

- [x] **T002: Bỏ lớp `brand-*` khỏi giao diện (D2)**
  - Đổi `text-brand-navy` → `text-heading`/`text-primary`, `text-brand-gold-text` → `text-gold-text`, `bg-brand-gold/15` → token mới, ở mọi file ngoài logo.
  - Test: cấm `brand-*` ngoài `Logo.tsx`, `opengraph-image.tsx`, `icon*`, org chart.
  - **Hoàn thành khi**: unit test xanh; `check:ui` sạch; e2e xanh.

- [x] **T003: Thành phần `ui/` (D5, D7, D8, D9)**
  - Thêm qua shadcn rồi chỉnh theo token: table, badge, avatar, card, skeleton, tabs, dropdown-menu, select, checkbox, switch, tooltip; `toast` tự làm. Chỉnh button (kiểu, cỡ, `pending`), input, label, sheet, alert-dialog.
  - `src/lib/ui/avatar.ts` (`initials`, `avatarTone`), `src/lib/ui/status-tones.ts`; unit test.
  - Thành phần admin: `PageHeader`, `StatCard`, `EmptyState`, `DataTableCard`, `PersonCell`, `RowActions`, `ResponsiveRows`, `QuickActions`, `DoneToast`.
  - **Hoàn thành khi**: unit test xanh; typecheck, lint xanh.
  - Ghi chú (2026-12-10): "ResponsiveRows" làm thành hai phần `table` / `cards` của `DataTableCard` cộng `RowCards`/`RowCard`; ảnh đại diện là `ui/initials-avatar.tsx` (không dùng Avatar của Radix vì chưa có ảnh); lớp cho `<select>`/`<textarea>` gốc gom vào `ui/native-field.ts` (trước đây 12 file tự chép); tab mặc định kiểu gạch chân.

- [x] **T004: Trang mẫu giao diện (US6, D13)**
  - `/admin/style-guide` (`users.manage`), mục menu phần Hệ thống; trưng bày mọi thành phần T003 với các trạng thái, tên dài; chuỗi en/vi.
  - `style-guide.spec.ts`; `nav-items.test.ts`.
  - **Hoàn thành khi**: e2e quyền xanh; `check:ui` sạch hai ngôn ngữ, máy tính và điện thoại. Chủ dự án xem trang mẫu (góp ý thì sửa ở task sau, không chặn).

## B. Khu quản trị

- [x] **T005: Khung quản trị và Tổng quan (US4, D10, D11)**
  - Menu bên mới (260px, mục chọn nền vàng dịu, nhãn phần, biểu tượng), thanh trên, ngăn kéo dưới `lg` (S3), `loading.tsx` dùng Skeleton.
  - Tổng quan: lời chào, thẻ số liệu theo quyền, Thao tác nhanh, trạng thái trống cho người không có quyền admin.
  - `dashboard.spec.ts`.
  - **Hoàn thành khi**: e2e xanh; `check:ui` sạch trên `/admin` và một trang khác, hai ngôn ngữ, ở 1024px nữa.

- [x] **T006: Trang danh sách (US3)**
  - Tín hữu, Gia đình, Nhóm, Người dùng, Chức danh, Yêu cầu thay đổi, Nhật ký, Loại cột mốc: `PageHeader`, `DataTableCard`, `PersonCell`, `Badge`, `ResponsiveRows`, `EmptyState`, `DoneToast`.
  - Dòng tiêu đề dính (S2). `ui-system.spec.ts`: dính sau khi cuộn, 320px không cuộn ngang, toast tự ẩn và URL mất `done`.
  - **Hoàn thành khi**: e2e xanh; `check:ui` sạch mọi trang danh sách hai ngôn ngữ.

- [x] **T007: Trang chi tiết, form và lưới thẻ (US4)**
  - Trang chi tiết (người, gia đình, nhóm, người dùng, chức danh, nhóm của tôi) thành lưới thẻ theo phần, có đường dẫn; form ngắn trong thẻ, nút `pending`; Nhóm của tôi, Tế bào, Ban ngành, Cột mốc của tôi thành lưới thẻ; sơ đồ tổ chức đổi thẻ theo token; trang từ chối và 404 dùng `EmptyState`.
  - `ui-system.spec.ts`: bàn phím (vòng viền), giảm chuyển động.
  - **Hoàn thành khi**: e2e xanh; `check:ui` sạch mọi trang admin hai ngôn ngữ, máy tính và điện thoại.

## C. Trang công khai

- [x] **T008: Trang công khai (US5, D12)**
  - Đầu trang (dính, mờ), hero navy có họa tiết thập tự SVG, thẻ Giờ nhóm, lưới lối vào, các phần nền xen kẽ, chân trang navy; hiện dần khi cuộn bằng CSS (S4).
  - Trang vẫn tĩnh (build báo `○`/`●`); Lighthouse điện thoại `/` và `/vi` ≥ 90 hiệu năng (S6), ghi vào plan mục 8.
  - **Hoàn thành khi**: e2e trang công khai xanh; `check:ui` sạch mọi trang công khai hai ngôn ngữ, máy tính và điện thoại.

## D. Tài liệu

- [x] **T009: Tài liệu**
  - `ui-system` cập nhật theo những gì đã làm (tên token thật, quyết định S1–S6); `CLAUDE.md` (UI: dùng thành phần dùng chung, trang mẫu); roadmap trạng thái 010; README nếu có lệnh mới.
  - **Hoàn thành khi**: `pnpm format:check`, `check:i18n` sạch.

---

## E. Menu gọn (v1.1)

- [x] **T010: Phần menu thu gọn được, nút ẩn menu (US7, D16, D17)**
  - `nav-items.ts`: phần `church` thay `management` và `attendance`, nhóm `serving` và `attendance` trong phần; `sectionOf()`. `AdminNav`: tiêu đề phần là nút mở/thu gọn, tự mở phần của trang hiện tại, lưu `localStorage`. `AdminShell` và `SidebarToggle`: ẩn/hiện menu từ `lg`, lưu cookie, layout đọc cookie. Chuỗi `Admin.nav` hai ngôn ngữ.
  - Sửa bộ chọn ở các e2e đang bấm link trong menu (mở phần trước khi bấm), không đổi điều kiểm tra.
  - **Hoàn thành khi**: unit `nav-items.test.ts` (phần mới, `sectionOf`); e2e `admin-shell.spec.ts`: phần thu gọn và tự mở theo trang, giữ trạng thái khi sang trang, nút ẩn menu giữ sau khi tải lại, ngăn kéo điện thoại có phần thu gọn; `check:ui` một trang mỗi phần, `sysadmin` (en) và `deacon` (vi, `--mobile`); e2e đầy đủ xanh.

## Đối chiếu user story

| User story | Tasks |
|---|---|
| US1 Hệ thống thiết kế | T001, T002 |
| US2 Thành phần dùng chung | T003, T004 |
| US3 Bảng có sức sống | T003, T006 |
| US4 Khu quản trị | T005, T006, T007 |
| US5 Trang công khai | T008 |
| US6 Trang mẫu giao diện | T004 |
| US7 Menu gọn | T010 |
