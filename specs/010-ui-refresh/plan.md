# 010: Làm mới giao diện: Plan kỹ thuật

> Trạng thái: **v1.1 (2026-12-16) đã duyệt 2026-12-16**: D16, D17 cho menu gọn (spec US7). **Đã duyệt** (2026-12-10; chủ dự án: "tự chạy tự commit tự test hết")
> Spec: [spec.md](spec.md) (đã duyệt v1.0)
> Hệ thống giao diện: [`specs/ui-system/`](../ui-system/README.md) (đã duyệt v1.0). Plan này nói **cách làm**. Giá trị (màu, cỡ chữ, bóng, thời lượng) và hình dạng thành phần lấy từ `ui-system`, không chép lại ở đây.

## 1. Quyết định kỹ thuật chính

| # | Quyết định | Lý do | Phương án đã loại |
|---|---|---|---|
| D1 | **Hai lớp màu.** `--brand-navy`/`--brand-gold` (logo `#1B2A4E`/`#E0A326`) chỉ dùng cho logo, biểu tượng trang, ảnh OG và sơ đồ xuất ảnh; giữ nguyên `brand-colors.ts`. Lớp mới là **token giao diện** theo `ui-system/foundations.md`: `--navy`, `--navy-strong`, `--gold`, `--gold-soft`, `--gold-text`, `--canvas`, `--surface`, `--surface-muted`, `--ink`, `--ink-muted`, `--line`, mỗi trạng thái 3 token (`--success-bg/-dot/-fg`, `warning`, `danger`, `info`, `neutral`), `--accent-1..6` (bảng 6 màu dịu cho ảnh chữ cái đầu, lịch, biểu đồ). Các token ngữ nghĩa của shadcn (`--primary`, `--background`, `--card`, `--muted`, `--border`, `--ring`, `--destructive`, `--sidebar*`...) **trỏ vào** token giao diện | Chủ dự án chốt đổi màu giao diện nhưng giữ logo (spec "Ngoài phạm vi"). Thành phần shadcn tự đổi theo, không phải sửa từng file | Đổi giá trị `--brand-navy` thành `#23364D`: logo sẽ đổi màu theo, trái quyết định. Bỏ token shadcn và tự đặt tên: phải viết lại mọi thành phần `ui/` |
| D2 | **Bỏ dùng lớp `brand-*` trong giao diện.** Khoảng 80 chỗ `text-brand-navy` và 30 chỗ `text-brand-gold-text` đổi sang `text-primary` / `text-heading` và `text-gold-text`. Unit test mới báo lỗi nếu file nào ngoài `Logo.tsx`, `opengraph-image.tsx`, `icon*` và org chart còn dùng `brand-*` | Một nguồn duy nhất cho màu giao diện; tránh trang này navy cũ, trang kia navy mới | Giữ song song cả hai: mắt thường khó thấy lệch màu, test cũng không bắt được |
| D3 | **Font:** Lora qua `next/font/google` (subsets `latin`, `vietnamese`, weight 500/600/700, `display: swap`) gắn vào `--font-heading`. Inter giữ nguyên ở `--font-sans`. Thêm `lora` vào `src/styles/fonts.ts`, nạp ở cả layout admin lẫn layout công khai | Chủ dự án chọn Lora. `next/font` tự host file font (không gọi Google lúc chạy) và chống nhảy bố cục | Nạp `<link>` Google Fonts: chậm hơn và gửi IP người xem cho Google. `@fontsource/lora`: cần quản lý file `@font-face` bằng tay |
| D4 | **Bóng, bo góc, chuyển động là token.** `--elevation-xs/sm/md/lg` (sắc navy), `--corner-sm/md/lg/xl` theo ui-system, đưa vào Tailwind thành `shadow-*`, `rounded-*` (tên gốc khác tên Tailwind để `@theme inline` không tự trỏ vào chính nó), chuyển động `--motion-fast/base/slow`, `--motion-ease` (bỏ công thức `calc(var(--radius) * k)`). Khai báo trong `@theme inline` để có lớp Tailwind `shadow-card`, `rounded-card`, `duration-(--motion-base)`... Một khối `@media (prefers-reduced-motion: reduce)` trong `globals.css` đặt mọi `animation-duration`/`transition-duration` về `0.01ms` | Mọi giá trị ở một chỗ (US1). Một luật toàn cục cho giảm chuyển động thì không thành phần nào quên | Dùng `motion-safe:` trên từng thành phần: dễ sót |
| D5 | **Không thêm thư viện giao diện mới.** Dùng shadcn (đã có, kiểu `radix-nova`), `radix-ui`, `lucide-react`, `tw-animate-css`. Thành phần còn thiếu (table, badge, avatar, card, skeleton, tabs, dropdown-menu, select, checkbox, switch, tooltip) thêm bằng `pnpm dlx shadcn add`, rồi chỉnh lại theo token | Ít phụ thuộc, cùng một kiểu mã. shadcn sinh mã vào repo nên không bị khóa phiên bản | `sonner` cho toast (xem D7), thư viện biểu đồ (010 chưa có số liệu theo thời gian), `framer-motion` (CSS đủ cho chuyển động nhẹ) |
| D6 | **Bảng:** `ui/table.tsx` (shadcn) chỉnh kiểu; thêm thành phần admin `DataTableCard` (khung thẻ có tiêu đề, số dòng, ô tìm và bộ lọc), `PersonCell` (ảnh chữ cái đầu, tên, dòng phụ), `RowActions` (nút ⋮ mở menu). Trên điện thoại mỗi bảng có **danh sách thẻ** `ResponsiveRows`, dùng lại cách người dùng và tín hữu đang làm (`md:hidden` / `hidden md:table`), gom thành một thành phần. Dòng tiêu đề dính bằng `position: sticky` trong khung có `max-height` và cuộn riêng | Mọi bảng (US3) dùng một bộ khung. Giữ cấu trúc dữ liệu hiện tại của từng trang: chỉ thay lớp trình bày | Bảng tự sinh từ cấu hình cột (kiểu TanStack Table): quá nặng với 4–6 bảng, và đổi cách viết mọi trang |
| D7 | **Thông báo nổi tự làm**, không thêm thư viện. Giữ cách server chuyển hướng với `?done=` (đã có ở nhiều trang), nhưng hiện bằng `Toast` (client, cố định góc dưới phải hoặc đáy trên điện thoại, `role="status"`, tự ẩn sau 5 giây, có nút đóng, không ẩn khi đang được trỏ tới). Thao tác client (form `useActionState`) hiện trạng thái tại chỗ như hiện nay, với kiểu mới | Không đổi luồng server action (CLAUDE.md: không viết lại cái không cần). Một thành phần cho mọi thông báo "đã lưu" | `sonner`: thêm phụ thuộc, và phải viết lại các trang đang dùng `?done=` |
| D8 | **Ảnh chữ cái đầu:** hàm thuần `initials(name)` (lấy chữ đầu của 2 từ cuối, theo cách gọi tên tiếng Việt: "Nguyễn Văn An" → "VA"; một từ → 1 chữ; giữ dấu, viết hoa theo `toLocaleUpperCase('vi')`) và `avatarTone(id)` (băm mã người, ra một trong `--accent-1..6`). Đặt ở `src/lib/ui/avatar.ts`, có unit test | Ổn định: cùng người luôn cùng màu (US3). Băm theo mã chứ không theo tên, nên đổi tên không đổi màu | Băm theo tên: đổi tên thì đổi màu, hai người trùng tên lại cùng màu |
| D9 | **Bản đồ trạng thái:** `src/lib/ui/status-tones.ts` ánh xạ giá trị trạng thái của từng miền (tài khoản: invited/active/disabled; tín hữu: active/moved_away/deceased; yêu cầu thay đổi: pending/approved/rejected; nhóm: archived) sang `tone` (`success`/`warning`/`danger`/`info`/`neutral`). `StatusBadge` thành `Badge` có `tone` và chấm màu; trang chỉ truyền giá trị và nhãn đã dịch | Một chỗ quyết định màu cho mỗi trạng thái (ui-system "một cách cho một việc"). Feature sau chỉ thêm dòng vào bản đồ | Mỗi trang tự chọn lớp màu: lệch nhau |
| D10 | **Khung quản trị:** menu bên rộng 16.25rem (260px), nền `--navy`, mục chọn nền `--gold` chữ navy; nhãn phần theo `NAV_SECTIONS`. Thanh trên mới với **đường dẫn**: `PageHeader` nhận `crumbs` (mảng `{label, href}`) từ từng trang, vì tên trang con (tên người, tên nhóm) chỉ trang đó biết. Menu bên chuyển thành ngăn kéo **dưới `lg`** (hiện là `md`) theo ui-system | Theo `ui-system/patterns.md` A. Đường dẫn do trang truyền vào thì đúng tên thật và đã dịch | Sinh đường dẫn từ URL trong layout: không biết tên người/nhóm, phải truy vấn lại |
| D11 | **Tổng quan:** server component đọc số liệu bằng client có phiên người dùng (RLS lọc), mỗi thẻ chỉ hiện khi `can(user, …)`: Tín hữu đang sinh hoạt (`members.view`; đếm `activity = 'active'`, `count` dạng `head`), Nhóm (`groups.view`), Yêu cầu chờ duyệt (`member_changes.review`; dùng `pending_member_change_count()` đã có), Nhóm của tôi (`my_groups.access`; `myGroupOverview()` đã có). Khối "Thao tác nhanh" là các lối tắt lọc theo quyền (Thêm người, Nhập từ Excel, Mời người dùng). Biểu đồ, "Sắp tới" và "Hoạt động gần đây" **chưa làm**: chưa có dữ liệu (005/006/008) | US4. Không thêm hàm SQL hay quyền mới; số liệu đi qua cùng RLS với trang danh sách nên không lộ hơn | RPC tổng hợp mới: cần migration và pgTAP cho một việc làm được bằng truy vấn sẵn có |
| D12 | **Trang công khai giữ tĩnh.** Hero là `div` nền navy với họa tiết thập tự là **SVG nội tuyến** (`pattern`, độ mờ qua token), không ảnh. Hiệu ứng hiện dần khi cuộn tới chỉ bằng **CSS scroll-driven animation** (`animation-timeline: view()`) bọc trong `@supports` và `prefers-reduced-motion: no-preference`; trình duyệt không hỗ trợ thì nội dung hiện sẵn | Không thêm JS ở trang công khai, nên điểm hiệu năng không giảm (US5 ≥ 90). Không phụ thuộc ảnh thật | `IntersectionObserver` trong client component: thêm JS và cần hydrate. Ảnh nền: chưa có ảnh được đồng ý |
| D13 | **Trang mẫu giao diện** `/admin/style-guide`, mục menu ở phần Hệ thống, quyền **`users.manage`** (từ T019 chỉ Quản trị hệ thống có). Trang tĩnh trong khung admin, dùng dữ liệu mẫu viết sẵn (không đọc DB), chuỗi qua i18n | Spec: không có quyền mới, chỉ Quản trị hệ thống. `users.manage` đúng tập người đó | Quyền mới `style_guide.view`: spec nói không thêm quyền. Đặt ngoài khung admin: không thấy menu, đầu trang thật |
| D14 | **Làm theo lớp, từng vùng một:** token và font → thành phần `ui/` → thành phần admin dùng chung → trang mẫu (để chủ dự án duyệt) → khung admin và Tổng quan → các trang danh sách → trang chi tiết và form → trang công khai. Mỗi task giữ mọi trang chạy được và `check:ui` sạch | Thay đổi lớn nhưng đi từng lát nhỏ kiểm tra được; chủ dự án thấy trang mẫu trước khi áp dụng rộng (US6) | Đổi hết một lần: khó xem lại, khó tìm lỗi |
| D15 | **In ấn:** khối `@media print` trong `globals.css` ẩn menu bên, thanh trên, nút; bỏ bóng và nền màu | Trường hợp biên "In trang" | In riêng từng trang: chưa có báo cáo cần in |
| D16 | **Phần thu gọn được:** `NAV_SECTIONS` còn `top`, `church`, `finance`, `self`, `system`; mục của `management` và `attendance` cũ chuyển vào `church`, với `group` (`serving`, `attendance`) để hiện nhãn nhóm trong phần. Tiêu đề phần là `<button aria-expanded aria-controls>`; danh sách phần thu gọn có thuộc tính `hidden` (link vẫn trong DOM). Trạng thái mở là một tập tên phần lưu ở `localStorage` (`vec.admin.nav.open`), đọc sau khi gắn (useEffect) nên lần vẽ đầu ở server khớp client: lần đầu chỉ phần của trang hiện tại mở. Phần của trang hiện tại luôn được thêm vào tập khi đường dẫn đổi. Hàm thuần `sectionOf(href, items)` trong `nav-items.ts` có unit test | Native, không thư viện; trình đọc màn hình báo đúng trạng thái. `localStorage` đủ vì chỉ là tiện lợi trên một máy, không cần server biết | `<details>/<summary>`: khó điều khiển tự mở theo trang và lưu trạng thái; hiệu ứng `Collapsible` của Radix: thêm thành phần cho việc đơn giản |
| D17 | **Ẩn menu bên trên `lg`:** thành phần client `AdminShell` bọc khung (lưới 2 cột ↔ 1 cột), giữ trạng thái qua context; nút `SidebarToggle` (biểu tượng `PanelLeftClose`/`PanelLeftOpen`, `aria-expanded`, `aria-controls` tới `aside`) đặt đầu `AdminHeader`, chỉ hiện từ `lg`. Lựa chọn lưu trong **cookie** `vec_admin_sidebar=closed` (path `/admin`, 1 năm, `SameSite=Lax`); layout bảo vệ đọc cookie bằng `cookies()` (layout đã động vì đọc phiên) để server vẽ đúng ngay, không nháy | Cookie cho server biết trước khi vẽ, nên không có khung nhảy khi tải trang | `localStorage`: server không đọc được, menu hiện rồi mới ẩn (nháy). Thu thành dải biểu tượng: chủ dự án muốn đóng hẳn cho rộng chỗ |

## 2. Cấu trúc thư mục

```
src/styles/
  tokens.css               sửa: token giao diện mới (D1), bóng, bo góc, chuyển động (D4)
  fonts.ts                 sửa: thêm lora (D3)
  brand-colors.ts          giữ nguyên (logo)
src/app/
  globals.css              sửa: @theme inline cho token mới, giảm chuyển động, in ấn, reveal (D12)
  (admin)/admin/layout.tsx sửa: nạp Lora
  (admin)/admin/(protected)/
    layout.tsx             sửa: khung mới (D10)
    loading.tsx            sửa: Skeleton
    page.tsx               sửa: Tổng quan (D11)
    style-guide/page.tsx   mới (D13)
    …/page.tsx             sửa: PageHeader, DataTableCard, Badge, Toast (theo task)
  (public)/[locale]/
    layout.tsx             sửa: nạp Lora
    page.tsx               sửa: hero, lưới lối vào (D12)
src/components/ui/         thêm: table, badge, avatar, card, skeleton, tabs, dropdown-menu,
                           select, checkbox, switch, tooltip, toast; sửa: button, input, label,
                           sheet, alert-dialog theo token
src/components/admin/
  PageHeader.tsx           mới: đường dẫn, tiêu đề, mô tả, nút
  StatCard.tsx             mới
  EmptyState.tsx           mới
  DataTableCard.tsx        mới
  PersonCell.tsx           mới
  RowActions.tsx           mới
  ResponsiveRows.tsx       mới
  QuickActions.tsx         mới
  DoneToast.tsx            mới: đọc `done` từ trang, hiện Toast (D7)
  StatusBadge.tsx          thay bằng Badge + status-tones (D9); xóa sau khi mọi trang đổi xong
  AdminNav.tsx, AdminHeader.tsx, MobileNav.tsx, nav-items.ts   sửa
src/components/public/     sửa: PublicHeader, PublicFooter, MobileNav; mới: Hero, EntryCard
src/lib/ui/
  avatar.ts                mới (D8)
  status-tones.ts          mới (D9)
messages/en.json, vi.json  sửa: StyleGuide, Dashboard, Common (crumbs, toast, empty states)
tests/unit/
  design-tokens.test.ts    sửa: token mới, cấm `brand-*` ngoài file logo (D2)
  avatar.test.ts           mới
  status-tones.test.ts     mới
tests/e2e/
  style-guide.spec.ts      mới
  dashboard.spec.ts        mới
  ui-system.spec.ts        mới: giảm chuyển động, dòng tiêu đề dính, bàn phím, 320px
```

## 3. Database

Không có thay đổi. Không bảng, hàm, quyền hay migration mới (D11, D13). Tổng quan đọc qua RLS sẵn có.

## 4. Luồng xử lý chính

- **Tổng quan** (`/admin`): `requireActiveUser()`; người không có `admin.access` vẫn thấy lời nhắn hiện nay, với `EmptyState`. Các truy vấn đếm chạy song song (`Promise.all`); một truy vấn lỗi thì ẩn thẻ đó và ghi `console.error(code)` như menu đang làm, trang vẫn hiện. Lời chào theo giờ máy chủ, múi `Asia/Ho_Chi_Minh` (sáng / chiều / tối).
- **Toast `?done=`**: trang server vẫn đọc `done` từ `searchParams` và kiểm tra theo danh sách cho phép như hiện nay; `DoneToast` nhận chuỗi đã dịch. Sau khi hiện, nó gỡ `done` khỏi URL bằng `router.replace` (không thêm vào lịch sử), để tải lại trang không hiện lại thông báo.
- **Nút đang xử lý**: `Button` thêm prop `pending` (vô hiệu, `aria-busy`, vòng xoay, giữ chiều rộng). Các form dùng `useFormStatus` / `useActionState` truyền vào, để không bấm được hai lần.
- **Trang mẫu giao diện**: `requirePermission("users.manage")`; người khác bị từ chối như các trang Hệ thống.

## 5. Giao diện và i18n

- Mọi chuỗi mới qua next-intl, đủ `en` và `vi`. Namespace mới: `StyleGuide`, `Dashboard` (lời chào, nhãn thẻ, thao tác nhanh), `Common.breadcrumbHome`, `Common.toastClose`, `Common.empty.*`. `pnpm check:i18n` không báo lỗi.
- Biểu tượng menu: mỗi `NavKey` có một biểu tượng lucide (đã có `ICONS` trong `AdminNav.tsx`; rà lại cho đủ và đúng nghĩa).
- Số có `tabular-nums`; ngày theo `Intl.DateTimeFormat(locale)` như hiện nay.
- Trang nào dùng bố cục nào: bảng cuối `ui-system/patterns.md`.
- Khả năng tiếp cận:
  - vòng viền khi trỏ tới bằng bàn phím dùng `--ring`, cách 2px;
  - mọi nút chỉ có biểu tượng đều có `aria-label`;
  - bảng có `scope="col"` và `aria-sort` ở cột sắp xếp được;
  - đường dẫn có `nav aria-label` và `aria-current="page"`;
  - menu thả xuống và hộp thoại do Radix lo bàn phím.

## 6. Dữ liệu giả

Không thêm dữ liệu vào `fake-data/`. Trang mẫu giao diện dùng dữ liệu mẫu viết trong code, với tên rõ là mẫu (ví dụ "Tín hữu mẫu"), không trùng người trong seed. Các bảng và Tổng quan kiểm tra bằng seed hiện có.

## 7. Kiểm thử

| Loại | Nội dung |
|---|---|
| pgTAP | Không thay đổi (không có migration). Chạy lại toàn bộ để chắc không vỡ |
| Vitest | `design-tokens.test.ts`: token giao diện và trạng thái có đủ; `brand-colors.ts` vẫn khớp `--brand-*`; **cặp chữ/nền đạt ≥ 4.5:1** (tính độ tương phản từ giá trị trong `tokens.css`: ink trên canvas và surface, ink-muted, gold-text, chữ trạng thái trên nền trạng thái, chữ trắng trên navy, chữ navy trên gold); không mã màu thô ngoài file token (đã có); không dùng lớp `brand-*` ngoài file logo (D2). `avatar.test.ts`: chữ cái đầu tiếng Việt (có dấu, một từ, tên trống), màu ổn định theo mã. `status-tones.test.ts`: mọi trạng thái đã biết đều có tone. `admin-pages.test.ts` (đã có) phủ trang mới (`instant = false`). `nav-items.test.ts`: mục Trang mẫu chỉ hiện với `users.manage` |
| Playwright | `style-guide.spec.ts`: sysadmin thấy trang ở cả hai ngôn ngữ; deacon và leader bị từ chối. `dashboard.spec.ts`: deacon thấy thẻ Tín hữu và Yêu cầu chờ duyệt có số; leader thấy Nhóm của tôi và không thấy thẻ Tín hữu; người không có quyền admin thấy trạng thái trống. `ui-system.spec.ts`: dòng tiêu đề bảng tín hữu vẫn nhìn thấy sau khi cuộn; với `reducedMotion: 'reduce'`, `transition-duration` của nút và thẻ bằng 0; đi bằng Tab tới mục menu và nút chính có vòng viền; bề rộng 320px không có cuộn ngang ở Tổng quan, tín hữu và trang chủ; toast `?done=` hiện, tự ẩn và URL mất `done`. Các spec e2e hiện có phải xanh: nếu đổi bộ chọn thì chỉ sửa bộ chọn, không đổi điều kiểm tra |
| `check:ui` | Sau mỗi task: các trang task đó đổi cộng một trang cùng khung, `sysadmin` (en) và `deacon` (vi, `--mobile`). Task cuối: **mọi trang admin và công khai**, máy tính và điện thoại, hai ngôn ngữ |
| Kiểm tra tay | Chủ dự án duyệt **trang mẫu giao diện** trước khi áp dụng cho các trang (điểm dừng, xem D14). Lighthouse trên điện thoại cho `/` và `/vi` ở bản build production: hiệu năng ≥ 90, khả năng tiếp cận ≥ 95 (ghi kết quả vào mục 8). Phóng to chữ 200% ở Tổng quan và tín hữu |

## 8. Rủi ro và điểm cần kiểm chứng sớm

1. **S1: Lora và tiếng Việt.** *Kết quả (T001, 2026-12-10): `next/font/google` có subset `vietnamese` cho Lora; `check:ui` không báo chữ bị cắt ở tiêu đề hai ngôn ngữ; giữ nguyên.* Kiểm tra `next/font/google` có subset `vietnamese` cho Lora và chữ có dấu chồng (ặ, ữ, ỷ) không bị cắt dòng ở `line-height` của tiêu đề. Cách kiểm: trang mẫu và `check:ui` (cut-off text). Dự phòng: tăng `line-height` tiêu đề lên 1.3; nếu thiếu subset thì dùng `@fontsource/lora` tự host.
2. **S2: Dòng tiêu đề dính trong khung cuộn ngang.** *Kết quả (T006): dùng phương án dự phòng: khung bảng `md:overflow-x-visible`, tiêu đề dính theo trang; e2e `ui-system.spec.ts` kiểm tiêu đề ở đỉnh cửa sổ sau khi cuộn.* `position: sticky` không chạy khi khung cha có `overflow-x: auto` mà không có chiều cao cố định. Cách kiểm: e2e ở bảng tín hữu. Dự phòng: dính theo trang (khung bảng không cuộn riêng trên máy tính, vì trên điện thoại đã là danh sách thẻ).
3. **S3: Chuyển menu sang ngăn kéo dưới `lg`.** E2e hiện có chạy desktop 1280 và mobile, nên không vỡ; nhưng `check:ui` ở 1024 có thể lộ chỗ chật. Dự phòng: giữ `md` nếu 768–1023 nhìn tốt, ghi lại vào `ui-system`.
4. **S4: Scroll-driven animation.** *Kết quả (T008): `data-reveal` trong `@supports (animation-timeline: view())` và `prefers-reduced-motion: no-preference`; e2e kiểm nội dung hiện đủ (opacity 1) khi giảm chuyển động.* Firefox chưa hỗ trợ `animation-timeline: view()`; Safari mới có. Cách kiểm: nội dung phải hiện đủ khi không hỗ trợ (đã bọc `@supports`). Dự phòng: bỏ hiệu ứng, không thay bằng JS.
5. **S5: Đổi màu chữ làm hỏng bộ chọn e2e** (ví dụ chọn theo lớp CSS). Cách kiểm: chạy e2e đầy đủ sau mỗi task. Dự phòng: e2e chọn theo vai trò và chữ, không theo lớp; sửa bộ chọn nào còn theo lớp.
6. **S6: Hiệu năng trang công khai sau khi thêm font thứ hai.** *Kết quả (T008): trang chủ vẫn tĩnh (`○ /en`, `○ /vi`), không thêm JS. Lighthouse điện thoại (bản build production, 2026-12-10): `/` và `/vi` hiệu năng 100, trợ năng 100, thực hành tốt 100; LCP 0,9 s, CLS 0, TBT 30 ms. SEO 58 chỉ do môi trường local (chặn lập chỉ mục ngoài production, canonical trỏ tới cổng khác); không cần dự phòng.* Lora thêm khoảng 2 file woff2. Cách kiểm: Lighthouse. Dự phòng: chỉ nạp weight 600, `preload` chỉ cho trang chủ.

## 9. Đối chiếu với spec

| User story | Đáp ứng bởi |
|---|---|
| US1 Hệ thống thiết kế | D1, D2, D3, D4; `tokens.css`, `globals.css`, `fonts.ts`; Vitest tương phản và màu thô; e2e giảm chuyển động |
| US2 Thành phần dùng chung | D5, D7, D9; `components/ui/*`, `PageHeader`, `StatCard`, `EmptyState`, `Toast`; nút `pending` (mục 4); trang mẫu |
| US3 Bảng có sức sống | D6, D8, D9; `DataTableCard`, `PersonCell`, `ResponsiveRows`, `Badge`, `Skeleton`, `EmptyState`; e2e dòng tiêu đề dính, 320px |
| US4 Khu quản trị | D10, D11; khung mới, biểu tượng menu, huy hiệu số chờ duyệt (đã có, đổi kiểu), `PageHeader` có đường dẫn, Tổng quan; `check:ui` mọi trang |
| US5 Trang công khai | D12; hero, lưới lối vào, đầu và chân trang; Lighthouse ≥ 90; trang vẫn tĩnh |
| US6 Trang mẫu giao diện | D13; `/admin/style-guide`; e2e quyền |
| US7 Menu gọn | D16, D17; `AdminNav`, `AdminShell`, `SidebarToggle`; unit `nav-items.test.ts` (phần, `sectionOf`); e2e `admin-shell.spec.ts` (thu gọn, tự mở, giữ khi sang trang, ẩn menu giữ sau khi tải lại) |
| Trường hợp biên | Tên dài (`truncate` kèm `title`, kiểm bằng dữ liệu mẫu tên dài ở trang mẫu); 320px và chữ 200% (e2e, kiểm tay); giảm chuyển động (D4); mạng chậm (`Skeleton`, nút `pending`); bàn phím (e2e); in (D15) |

## 10. Cần chuẩn bị

Không cần tài khoản hay dịch vụ ngoài. Chủ dự án cần dành thời gian **duyệt trang mẫu giao diện** khi tới task đó, trước khi áp dụng cho các trang.
