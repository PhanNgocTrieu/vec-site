# Kế hoạch tổng thể: Website & Hệ thống quản lý Vision English Church

> Trạng thái: Bản nháp v0.5 (2026-12-03): chức danh, chốt quyền hồ sơ tín hữu và ghi chú thăm viếng
> Quy trình: Spec-driven development (spec → plan → tasks → implement), thực hiện bởi 1 dev + AI agent (Claude Code)

## 1. Bối cảnh & mục tiêu

- **Tên**: Vision English Church. Chưa có tên miền, logo, màu sắc.
- **Quy mô**: dưới 300 tín hữu, một điểm nhóm.
- **Hệ phái**: chưa thuộc hệ phái cụ thể (đang trong quá trình sáp nhập), nên chưa cần theo quy định website hay mẫu báo cáo của tổ chức cấp trên. Thiết kế báo cáo cần đủ linh hoạt để thêm mẫu sau.
- **Vận hành sau khi bàn giao**: Ban Media. Giao diện admin phải dễ dùng với người không biết code.
- **Mục tiêu**:
  1. Có **trang công khai** giới thiệu Hội Thánh, giờ nhóm, tin tức, bài giảng, sự kiện, thông tin dâng hiến.
  2. Có **trang quản lý nội bộ** thay cho sổ sách và Excel: tín hữu và gia đình, điểm danh và sự kiện, dâng hiến và tài chính, nội dung trang công khai.
  3. Chi phí vận hành thấp, một người bảo trì được, dữ liệu cá nhân được bảo vệ đúng mức.
- **Ngoài phạm vi giai đoạn đầu**: thanh toán online qua cổng thanh toán, app mobile native, nhiều chi hội, livestream tự host, **bài giảng dạng video YouTube hoặc audio** (giai đoạn này bài giảng chỉ ở dạng văn bản).

## 2. Người dùng & vai trò

- **Khách**: xem trang công khai, gửi form liên hệ, đăng ký sự kiện công khai.
- **Người được phân quyền** (lãnh đạo, nhân sự): chỉ họ mới vào được trang quản lý. Quyền ghép từ:
  - **Chức danh** (chỉ để hiển thị, không cấp quyền): MSQN, MSNC, MS Phụ tá, Truyền đạo, Chấp sự, Nhân sự trọn thời gian, Trưởng/Phó nhóm, Trưởng/Phó ban ngành.
  - **Chức vụ** (một người một chức vụ, được duyệt và gán theo từng người, không suy ra từ chức danh): Ban lãnh đạo (Pastoral Team), Deacon, Leader, Staff.
  - **Nhiệm vụ** (nhiều, giao thêm): Treasurer, Secretary, Media, Offering counter, System admin. Ví dụ: Thủ quỹ là một Leader được giao nhiệm vụ Treasurer.
- **Tín hữu** (phase 5): xem và sửa hồ sơ gia đình mình, đăng ký sự kiện, xem lịch sử dâng hiến của mình.

Định nghĩa công việc của từng chức vụ, nhiệm vụ và ma trận quyền nằm ở [001-foundation/spec.md](001-foundation/spec.md#mô-hình-phân-quyền). Nguyên tắc: **tối thiểu cần thiết**, ví dụ Thủ quỹ không xem ghi chú thăm viếng, Media không xem dữ liệu tín hữu, Leader chỉ thấy nhóm mình phụ trách.

## 3. Kiến trúc kỹ thuật

```
┌────────────── Next.js (App Router, TypeScript) ──────────────┐
│  (public)/      Trang công khai: SSG/ISR, SEO, nhanh         │
│  admin/         Trang quản lý: chỉ người đã đăng nhập + quyền │
│  portal/        Cổng tín hữu (phase 5)                        │
└──────────────────────────┬────────────────────────────────────┘
                           │ supabase-js (server components / server actions)
┌──────────────────────────▼────────────────────────────────────┐
│ Supabase: Postgres + Row Level Security, Auth (email/OTP),    │
│           Storage (ảnh, audio bài giảng, file), backup         │
└───────────────────────────────────────────────────────────────┘
```

- **Frontend/backend**: Next.js, TypeScript, Tailwind CSS, shadcn/ui; form dùng react-hook-form và zod.
- **Dữ liệu**: Supabase Postgres. **Mọi bảng bật RLS**; quyền kiểm tra ở cả DB lẫn server.
- **Migration**: Supabase CLI (`supabase/migrations/`), có seed data giả để dev.
- **Hosting**: Vercel hoặc Cloudflare. Lưu ý gói Hobby của Vercel chỉ dành cho mục đích cá nhân, phi thương mại, cần đọc lại điều khoản trước khi chọn. Supabase chọn region **Singapore** cho độ trễ thấp.
- **Ngôn ngữ giao diện**: admin **song ngữ Anh/Việt** (mỗi người tự chọn, mặc định tiếng Anh) vì có người nước ngoài trong vai trò lãnh đạo và cộng tác. Trang công khai **song ngữ Anh/Việt, mặc định tiếng Anh** (next-intl; tiếng Anh ở `/`, tiếng Việt ở `/vi/...`). Nội dung (bài viết, bài giảng, sự kiện) có bản cho từng ngôn ngữ; nếu thiếu bản dịch thì hiển thị bản tiếng Anh.
- **Tên miền tạm**: deploy trên tên miền con `*.vercel.app` cho đến khi mua tên miền riêng.
- **Nhận diện tạm**: chưa có logo và màu, nên phase 1 dùng bộ design token (màu, font) đặt ở một chỗ. Khi có logo và màu chính thức chỉ cần thay token, không phải sửa từng trang.
- **Kiểm thử**: Vitest (logic), Playwright (luồng chính), test RLS bằng SQL.
- **CI**: GitHub Actions chạy lint, typecheck, test cho mỗi PR. Repo GitHub **public** (từ 2026-12-05) để bật bảo vệ nhánh miễn phí: `main` chỉ nhận PR đã qua CI. Vì vậy repo tuyệt đối không chứa secret hay dữ liệu thật.

## 4. Mô hình dữ liệu (sơ bộ)

| Nhóm | Bảng chính |
|---|---|
| Tài khoản | `profiles` (gồm chức vụ, ngôn ngữ ưa thích), `titles` và `user_titles` (chức danh), `user_responsibilities` (nhiệm vụ), `group_leaders` (phạm vi của Leader, từ phase 2) |
| Tín hữu | `households` (gia đình), `members` (tín hữu, liên kết household), `member_milestones` (tin Chúa, báp-têm, kết hôn, chuyển đến/đi), `pastoral_notes` (ghi chú thăm viếng, quyền hạn chế) |
| Ban ngành | `groups` (ban ngành, nhóm nhỏ), `group_members` |
| Sinh hoạt | `services` (buổi nhóm), `events`, `event_registrations`, `attendance` |
| Tài chính | `funds` (danh sách quỹ **cấu hình được**, ví dụ quỹ tự trị, quỹ truyền giáo, quỹ nhân sự...), `offering_counts` (biên bản kiểm đếm, 2 người xác nhận), `donations`, `transactions` (thu/chi), `expense_approvals` (khi đã chốt quy trình duyệt chi), `accounting_periods` (khóa sổ) |
| Nội dung | `posts`, `sermons` (văn bản: tiêu đề, người giảng, ngày, câu Kinh Thánh, loạt bài, nội dung rich text), `pages`, `media` |
| Hệ thống | `audit_log` |

Chi tiết từng bảng sẽ nằm trong `plan.md` của feature tương ứng, không chốt ở đây.

## 5. Bảo mật & quyền riêng tư (bắt buộc từ phase 0)

Theo pháp luật Việt Nam, thông tin về **tôn giáo là dữ liệu cá nhân nhạy cảm** (Nghị định 13/2023/NĐ-CP và Luật Bảo vệ dữ liệu cá nhân 2025). Cần kiểm tra lại các yêu cầu cụ thể với văn bản hiện hành, nhưng thiết kế tối thiểu gồm:

- Việc lưu dữ liệu trên Supabase (Singapore) **đã được Ban chấp sự đồng ý** và có sự bảo hộ của VCM.
- Thu **sự đồng ý** khi nhập hồ sơ tín hữu (ghi nhận ngày đồng ý), có quy trình xóa hoặc xuất dữ liệu khi được yêu cầu. Với dữ liệu import từ Excel, hồ sơ được đánh dấu "chưa xác nhận đồng ý" cho đến khi thu được.
- Chỉ thu thập dữ liệu thật sự cần. Không đưa danh sách tín hữu ra trang công khai.
- RLS cho mọi bảng, `audit_log` cho thao tác trên dữ liệu tín hữu và tài chính.
- Tài chính: **không xóa cứng** giao dịch (chỉ hủy kèm lý do), khóa sổ theo tháng, báo cáo đối chiếu được.
- Kiểm đếm dâng hiến **bắt buộc 2 người xác nhận**: người thứ nhất nhập biên bản, người thứ hai (khác người nhập) xác nhận. Chỉ biên bản đã đủ 2 xác nhận mới được ghi vào sổ quỹ.
- Đăng nhập admin bằng email (mã OTP hoặc đường dẫn) hoặc Google, **chỉ với email đã được mời**. Xác thực hai lớp chưa bắt buộc (đưa vào backlog).
- Backup tự động hằng ngày và định kỳ thử khôi phục.

## 6. Lộ trình theo giai đoạn

Mỗi giai đoạn gồm một hoặc nhiều feature, mỗi feature đi qua đủ 4 bước SDD. Thời lượng ước tính cho **1 người làm bán thời gian (~10–15 giờ/tuần) cùng AI agent**.

| Phase | Feature (thư mục spec) | Nội dung chính | Ước tính |
|---|---|---|---|
| 0 | `001-foundation` | Repo, Next.js, Supabase, auth, vai trò và RLS cơ bản, layout admin, CI, audit log. **Xong 2026-12-06** (32/32 task): staging và production đang chạy | 1–2 tuần |
| 1 | `002-public-site` | Trang chủ, giới thiệu (tầm nhìn), giờ nhóm, liên hệ, trang dâng hiến (VietQR tĩnh), SEO, song ngữ Anh/Việt, logo và design token | 1–2 tuần |
| 1 | `003-cms` | Admin quản lý bài viết, **bài giảng dạng văn bản**, sự kiện, thư viện ảnh; trình soạn thảo đơn giản cho Ban Media; hướng dẫn sử dụng cho Ban Media | 2 tuần |
| | **Mốc A: ra mắt trang công khai** (trên `*.vercel.app`, chuyển sang tên miền riêng khi có) | | |
| 2 | `004-members` | Hồ sơ tín hữu, gia đình, cột mốc thuộc linh, ban ngành và nhóm nhỏ, tìm kiếm; **import Excel** có xem trước, báo lỗi từng dòng, phát hiện trùng, để bạn rà soát trước khi ghi | 2–3 tuần |
| 3 | `005-attendance-events` | Điểm danh buổi nhóm (giao diện điện thoại), đăng ký sự kiện, thống kê tham dự | 2 tuần |
| 4 | `006-finance` | Danh sách quỹ cấu hình được, biên bản kiểm đếm 2 người xác nhận, ghi nhận dâng hiến (nhập tay, import sao kê CSV), thu chi, duyệt chi (theo quy trình sẽ chốt), khóa sổ, báo cáo tháng/năm theo từng quỹ, xuất Excel/PDF | 3 tuần |
| | **Mốc B: hệ thống quản lý nội bộ đầy đủ** | | |
| 5 | `007-member-portal` | Tín hữu đăng nhập, xem/sửa hồ sơ gia đình, lịch sử dâng hiến, đăng ký sự kiện | 2 tuần |
| 5 | `008-reports-polish` | Dashboard tổng quan, sinh nhật/kỷ niệm, thông báo email, hoàn thiện | 1–2 tuần |

Tổng: khoảng **4–5 tháng** làm bán thời gian. Mốc A có thể đạt sau khoảng 1 tháng.

Thứ tự trên ưu tiên trang công khai trước vì rủi ro thấp, có kết quả sớm để Hội Thánh dùng ngay, và không đụng dữ liệu nhạy cảm khi nền tảng bảo mật chưa được kiểm chứng.

## 7. Quy trình spec-driven cho mỗi feature

```
specs/
  000-roadmap.md               ← tài liệu này
  001-foundation/
    spec.md                    ← CÁI GÌ & TẠI SAO: user stories, acceptance criteria, edge cases
    plan.md                    ← LÀM THẾ NÀO: schema, RLS, route, component, quyết định kỹ thuật
    tasks.md                   ← checklist task nhỏ, có thứ tự, mỗi task kiểm thử được
  002-public-site/
  ...
CLAUDE.md                      ← "constitution": nguyên tắc chung, stack, quy ước, lệnh chạy test
```

Các bước:

1. **spec.md**: viết user story và acceptance criteria. Bạn duyệt xong mới sang bước sau.
2. **plan.md**: AI đề xuất thiết kế dựa trên spec và CLAUDE.md, bạn duyệt.
3. **tasks.md**: chia nhỏ, mỗi task khoảng một PR nhỏ.
4. **Implement**: làm từng task, chạy test, đánh dấu hoàn thành.
5. **Thay đổi yêu cầu**: sửa spec trước, cập nhật plan/tasks, rồi mới sửa code.

## 8. Chi phí vận hành (tham khảo, cần kiểm tra giá hiện hành)

| Hạng mục | Giai đoạn dev | Production |
|---|---|---|
| Supabase | Free | Pro (~25 USD/tháng): không bị tạm dừng khi ít truy cập, có backup hằng ngày |
| Hosting | Free | Vercel Pro (~20 USD/tháng) hoặc Cloudflare (free/rẻ) |
| Tên miền `.vn` hoặc `.org` | | Vài trăm nghìn đồng/năm |
| Email giao dịch (OTP, thông báo) | Free tier | Free tier thường đủ cho quy mô này |

## 9. Quyết định đã chốt & câu hỏi còn mở

### Đã chốt (2026-12-03)

| Chủ đề | Quyết định | Ảnh hưởng đến kế hoạch |
|---|---|---|
| Tên, nhận diện | Vision English Church; chưa có tên miền | Tạm deploy trên `*.vercel.app` |
| Tầm nhìn | Trở nên gia đình môn đồ, môn đồ hóa người khác, tích cực sai phái giáo sĩ | Dùng cho trang giới thiệu và làm ý tưởng logo |
| Logo, màu | **Phương án B (Multiplying Cross)**, navy #1B2A4E và vàng #E0A326 | `brand/logo-b-multiplying-cross.svg`; cần làm thêm bản favicon rút gọn |
| Ngôn ngữ | Song ngữ, mặc định tiếng Anh, cho cả trang công khai **và admin** | i18n toàn hệ thống; mỗi người dùng admin tự chọn ngôn ngữ |
| Phân quyền | Chức danh (hiển thị) tách khỏi quyền; chức vụ Pastoral Team, Deacon, Leader, Staff; nhiệm vụ giao thêm (Treasurer thuộc Leader). Hồ sơ tín hữu chỉ System admin và Secretary sửa; ghi chú thăm viếng: Pastoral Team, Deacon, Leader (nhóm mình) | Chi tiết ở spec 001 |
| Đăng nhập | Email (OTP, đường dẫn) và Google | Chỉ email đã được mời |
| Xác thực hai lớp | Chưa cần | Backlog |
| Người kiểm đếm | Nhiệm vụ dùng chung, giao cho nhiều người; mỗi người tài khoản riêng | Người nhập và người xác nhận phải khác nhau |
| Dữ liệu giả | Gom vào một thư mục `fake-data/` | Dễ kiểm soát, chặn nạp vào production |
| Dữ liệu tín hữu | Đang ở Excel; bạn tự nhập và rà soát | `004-members` có công cụ import kèm xem trước và báo lỗi |
| Quỹ | Nhiều quỹ (tự trị, truyền giáo, nhân sự...), danh sách chưa cố định | Quỹ là dữ liệu cấu hình, không viết cứng trong code |
| Kiểm đếm dâng hiến | Bắt buộc 2 người xác nhận | Có bảng `offering_counts` và vai trò Người kiểm đếm |
| Lưu trữ cloud | Ban chấp sự đồng ý, có sự bảo hộ của VCM | Không còn chặn phase 2 |
| Hệ phái | Chưa có, đang sáp nhập | Không làm mẫu báo cáo riêng cho hệ phái |
| Bài giảng | Chỉ văn bản ở giai đoạn này | Bỏ YouTube và audio khỏi phạm vi |
| Vận hành | Ban Media | Admin đơn giản, có hướng dẫn sử dụng |
| Hiệu năng admin (2026-12-06) | Trang `/admin` trên production tải chậm | Đã đo: function Vercel chạy ở Mỹ (`iad1`), Supabase ở Singapore. Sửa ở 001 T033: region `sin1` và `loading.tsx`. Chi tiết: plan 001 mục 9, S8.1 |
| Gói Vercel (2026-12-06) | Dùng **Hobby**: trang không bán hàng, không quảng cáo; dâng hiến chỉ là quản lý thông tin và báo cáo nội bộ (`006-finance`), trang công khai chỉ hiển thị thông tin dâng hiến (VietQR tĩnh) | **Backlog**: nếu sau này nhận dâng hiến trực tuyến qua trang (cổng thanh toán), xem lại điều khoản Hobby trước, có thể phải lên Vercel Pro hoặc chuyển Cloudflare |

### Còn mở

1. **Tên miền** và ai đứng tên đăng ký. Không chặn Mốc A (web chạy trên `*.vercel.app`), nhưng **chặn việc mời người dùng thật** vì email hệ thống (Resend) cần tên miền đã xác minh. Trước đó, email chỉ gửi được đến người quản trị.
2. **Danh sách quỹ chính thức** và **quy trình duyệt chi**: ai duyệt, có hạn mức không? (cần trước phase 4)
3. **Mẫu thu sự đồng ý của tín hữu** (nội dung câu chữ). (cần trước khi import ở phase 2)
4. **Nhật ký thao tác và dữ liệu nhạy cảm**: nhật ký lưu dữ liệu trước/sau, và ai có quyền xem nhật ký đọc được mọi dòng. Với ghi chú thăm viếng và tài chính, điều này mâu thuẫn ma trận quyền (ví dụ Quản trị hệ thống không được xem các dữ liệu đó). Chốt cách xử lý: quyền xem nhật ký theo nhóm dữ liệu, hay không lưu nội dung nhạy cảm trong nhật ký. Chi tiết: [001-foundation/plan.md](001-foundation/plan.md) mục 3.5. (cần trước spec `004-members`)

## 10. Rủi ro chính

| Rủi ro | Giảm thiểu |
|---|---|
| Lộ dữ liệu tín hữu | RLS, test quyền, audit log, phân quyền tối thiểu |
| Sai lệch số liệu tài chính | Không xóa cứng, khóa sổ, báo cáo đối chiếu, test kỹ phần tính toán |
| Phụ thuộc một người | Spec, plan và CLAUDE.md đóng vai trò tài liệu; hướng dẫn vận hành cho admin |
| Người dùng lớn tuổi khó dùng | Giao diện đơn giản, chữ lớn, ưu tiên điện thoại cho điểm danh |
| Phạm vi phình to | Bám lộ trình; ý tưởng mới đưa vào backlog, không chen ngang phase đang làm |
