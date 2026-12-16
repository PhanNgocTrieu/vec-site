# Kế hoạch tổng thể: Website & Hệ thống quản lý Vision English Church

> Trạng thái: **v1.3 (2026-12-10), chờ duyệt**: đổi thứ tự theo chủ dự án: sau `010` làm `006-finance` rồi `005-attendance-events`; `009-ministries` và `003-cms` lùi ra sau `005`. v1.2 (2026-12-10; `010` xong 2026-12-10): feature mới **`010-ui-refresh` (làm mới giao diện)** ngay sau `004-members`, trước `006-finance` (hệ thống thiết kế, khu quản trị, trang công khai; bố cục, nút, bóng đổ, chuyển động vừa phải; bảng có sức sống hơn); bản nháp spec cho `010`, `006`, `009`, `003`, `005`, `007`, `008` (chờ duyệt). v1.1 (2026-12-10, **đã duyệt 2026-12-10**): feature mới **`009-ministries` (Mục vụ)** theo đề xuất menu của chủ dự án, làm sau `006-finance`; bỏ ghi chú thăm viếng của Trưởng nhóm (thay bằng theo dõi thăm viếng trong Mục vụ); menu quản trị chia phần, sơ đồ dùng màu, tự sửa thông tin của mình (`004` spec v1.5). v1.0 (2026-12-10, **đã duyệt 2026-12-10**): chốt câu hỏi ghi chú thăm viếng (chỉ Trưởng nhóm, không Phó); Thư ký và Quản trị hệ thống tham gia bình luận nhóm. v0.9 (2026-12-09, **đã duyệt 2026-12-09**): Trưởng/Phó nhóm tra tên toàn Hội Thánh (họ tên, gia đình) và xem các nhóm khác (chỉ xem), theo trả lời của chủ dự án. Bản nháp v0.8 (2026-12-08): **mô hình vai trò mới** (Head Unit, Core Team Leader, Core Team, Ban điều hành nhóm, Hội chúng); sơ đồ tổ chức có đường báo cáo và **cấp phạm vi sửa**; Trưởng/Phó nhóm chỉ có "Nhóm của tôi"; sửa hồ sơ từ Trưởng nhóm phải duyệt. **Đã duyệt 2026-12-08.** v0.7 (2026-12-07): chốt câu hỏi mẫu thu đồng ý (không cần mẫu văn bản); `002` xong. v0.6: đổi thứ tự sau 002 (admin trước: tín hữu và tổ chức, tài chính, nội dung và tài liệu); thêm sơ đồ tổ chức và thư viện tài liệu; chốt câu hỏi nhật ký và dữ liệu nhạy cảm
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
  - **Chức vụ** (một người một chức vụ, được duyệt và gán theo từng người, không suy ra từ chức danh). Từ v0.8 (2026-12-08, đã duyệt), theo bộ máy Hội Thánh:
    - **Ban quản trị Hội Thánh**: **Head Unit** (Mục sư quản nhiệm; thay Pastoral Team), **Core Team Leader**, **Core Team** (chức vụ Deacon hiện có được xem là Core Team, hiển thị "Deacon / Core Team").
    - **Ban điều hành nhóm** (Staff Team): Trưởng và Phó các ban ngành và nhóm nhỏ (thay Leader). Có trang **"Nhóm của tôi"** để chăm sóc nhóm mình; (v0.9) được tra tên toàn Hội Thánh (họ tên và gia đình, không liên lạc) và xem các nhóm khác gồm những ai (chỉ xem, không thao tác); không vào các trang quản trị khác.
    - Chức vụ **Staff** cũ (nhân sự, tình nguyện viên làm theo nhiệm vụ) đổi tên tiếng Anh thành **Personnel** (tiếng Việt vẫn "Nhân sự") để khỏi trùng với Staff Team.
    - **Hội chúng** (Assembly): tín hữu và thân hữu; không vào admin, xem trang công khai (cổng tín hữu ở phase 6).
  - **Nhiệm vụ** (nhiều, giao thêm): Treasurer, Secretary, Media, Offering counter, System admin. Ví dụ: Thủ quỹ là một Leader được giao nhiệm vụ Treasurer.
- **Tín hữu** (phase 5): xem và sửa hồ sơ gia đình mình, đăng ký sự kiện, xem lịch sử dâng hiến của mình.

Định nghĩa công việc của từng chức vụ, nhiệm vụ và ma trận quyền nằm ở [001-foundation/spec.md](001-foundation/spec.md#mô-hình-phân-quyền). Nguyên tắc: **tối thiểu cần thiết**, ví dụ Thủ quỹ không xem ghi chú thăm viếng, Media không xem dữ liệu tín hữu, Trưởng/Phó nhóm chỉ thấy nhóm mình phụ trách.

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
| Ban ngành, tổ chức | `groups` (ban ngành, nhóm nhỏ), `group_members`; các ban điều hành (Ban lãnh đạo, Ban chấp sự...) với vai trò và nhiệm kỳ của từng người, để hiển thị sơ đồ tổ chức |
| Sinh hoạt | `services` (buổi nhóm), `events`, `event_registrations`, `attendance` |
| Tài chính | `funds` (danh sách quỹ **cấu hình được**, ví dụ quỹ tự trị, quỹ truyền giáo, quỹ nhân sự...), `offering_counts` (biên bản kiểm đếm, 2 người xác nhận), `donations`, `transactions` (thu/chi), `expense_approvals` (khi đã chốt quy trình duyệt chi), `accounting_periods` (khóa sổ) |
| Nội dung, tài liệu | `posts`, `sermons` (văn bản: tiêu đề, người giảng, ngày, câu Kinh Thánh, loạt bài, nội dung rich text), `pages`, `media`; thư viện tài liệu (bài giảng, tài liệu học, sách), mỗi tài liệu công khai hoặc nội bộ |
| Hệ thống | `audit_log` |

Chi tiết từng bảng sẽ nằm trong `plan.md` của feature tương ứng, không chốt ở đây.

## 5. Bảo mật & quyền riêng tư (bắt buộc từ phase 0)

Theo pháp luật Việt Nam, thông tin về **tôn giáo là dữ liệu cá nhân nhạy cảm** (Nghị định 13/2023/NĐ-CP và Luật Bảo vệ dữ liệu cá nhân 2025). Cần kiểm tra lại các yêu cầu cụ thể với văn bản hiện hành, nhưng thiết kế tối thiểu gồm:

- Việc lưu dữ liệu trên Supabase (Singapore) **đã được Ban chấp sự đồng ý** và có sự bảo hộ của VCM.
- Thu **sự đồng ý** khi nhập hồ sơ tín hữu (ghi nhận ngày đồng ý), có quy trình xóa hoặc xuất dữ liệu khi được yêu cầu. Hội Thánh chỉ ghi thông tin của người đã đồng ý cung cấp (thông tin cơ bản, không có CCCD), nên không cần mẫu văn bản riêng; danh sách hiện có được coi là đã đồng ý khi import (chốt 2026-12-07, spec 004 v1.1).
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
| 1 | `002-public-site` | Trang chủ, giới thiệu (tầm nhìn), giờ nhóm, liên hệ, trang dâng hiến (VietQR tĩnh), SEO, song ngữ Anh/Việt, logo và design token. **Xong 2026-12-07** (T001–T013). Đang chạy trên `vec-site.vercel.app`, chặn Google cho tới khi đủ nội dung thật và thông tin quỹ (README mục 10) | 1–2 tuần |
| | **Mốc A: ra mắt trang công khai** (trên `*.vercel.app`, chuyển sang tên miền riêng khi có). Nội dung trang vẫn sửa qua PR cho đến `003-cms` | | |
| 2 | `004-members` (A: tín hữu và tổ chức) | **Spec đã duyệt v1.5 2026-12-10; plan đã duyệt. Đang làm (2026-12-10): mọi task xong trừ T017 import Excel (chờ định dạng file) và T018 (import thật, sau T017).** Danh sách và hồ sơ tín hữu, gia đình, cột mốc thuộc linh, ghi chú thăm viếng; ban ngành và nhóm nhỏ; **sơ đồ tổ chức**: Head Unit, Core Team, Ban điều hành nhóm, các nhóm và Hội chúng, với **đường báo cáo** (nhóm → người Core Team phụ trách → người trên); đường báo cáo quyết định **phạm vi sửa** của Core Team; trên điện thoại hiện ảnh sơ đồ; **duyệt yêu cầu sửa hồ sơ** từ Trưởng nhóm (v0.8); tìm kiếm; **import Excel** có xem trước, báo lỗi từng dòng, phát hiện trùng, để bạn rà soát trước khi ghi | 3 tuần |
| 2b | `010-ui-refresh` (làm mới giao diện) | (v1.2, 2026-12-10; spec và plan **đã duyệt** 2026-12-10, font Lora, màu theo `specs/ui-system/`; **xong** T001–T009) Hệ thống thiết kế mới (màu, chữ, khoảng cách, bóng đổ, chuyển động nhẹ, tôn trọng "giảm chuyển động"), bộ thành phần dùng chung, bảng dữ liệu có sức sống (dòng tiêu đề dính, ảnh chữ cái đầu, huy hiệu trạng thái, trạng thái trống có minh họa), khu quản trị (menu có biểu tượng, Tổng quan có thẻ số liệu) và trang công khai (hero, nhịp các phần); trang mẫu giao diện để duyệt. Không thêm tính năng | 1–2 tuần |
| 3 | `006-finance` (B: tài chính) | Danh sách quỹ cấu hình được, biên bản kiểm đếm 2 người xác nhận, ghi nhận dâng hiến (nhập tay, có đứng tên), thu chi, đề nghị chi từ ban ngành, nhóm (Core Team, Core Team Leader, Head Unit duyệt), khóa sổ, báo cáo thu/chi tháng/quý/năm theo từng quỹ, xuất Excel/PDF (spec **đã duyệt** v1.0, 2026-12-10; plan **đã duyệt** 2026-12-11; **xong 2026-12-11**, T001–T014: báo cáo tháng/quý/năm, Excel, trang in thành PDF, bình luận và đối chiếu; hướng dẫn Thủ quỹ `docs/finance/huong-dan-thu-quy.md`) | 3 tuần |
| 4 | `003-cms` (C: nội dung và tài liệu) | Admin quản lý bài viết, **bài giảng dạng văn bản**, sự kiện, thư viện ảnh cho trang công khai; **thư viện tài liệu** (bài giảng, tài liệu học, sách), mỗi tài liệu đánh dấu **công khai** (hiện trên trang công khai) hoặc **nội bộ** (chỉ người có quyền trong admin); trình soạn thảo đơn giản và hướng dẫn sử dụng cho Ban Media | 2–3 tuần |
| 3b | `009-ministries` (Mục vụ) | (spec v0.2 và plan **đã duyệt** 2026-12-16, tasks T001–T009; việc chỉ giao cho người dùng quản trị, một trang Kế hoạch chung chọn ban) Công việc chung của các ban ngành: **lịch theo dõi** các kế hoạch sắp tới (chỉ kế hoạch, không có task); **Kế hoạch và việc** (Plan & Task): tạo chương trình, hoạt động, trong đó giao việc cho từng người; trang riêng của **Ban Thờ Phượng, Ban Truyền Thông, Ban Thông Dịch, Ban Thủ Quỹ** (kế hoạch và việc của ban); **Thăm viếng**: kế hoạch thăm, trạng thái từng lần (cần làm, đang chờ, đã thăm); theo dõi **tiến độ từng người**, mỗi việc luôn có phần ghi chú các vấn đề cần giải quyết; **Việc của tôi** (My Tasks) trong phần Cá nhân của menu. Menu có phần Mục vụ | Chưa ước tính |
| 5 | `005-attendance-events` | **Spec đã duyệt v0.8, plan đã duyệt 2026-12-12; tasks T001–T015: xong T001–T012, T014, T015 (2026-12-16: trang sự kiện công khai `/events` tĩnh, có form đăng ký); còn T013 (tài liệu xong, chờ kiểm tra production sau khi merge).** Điểm danh trên điện thoại theo ba loại (Chúa Nhật theo nhóm nhỏ, buổi nhóm nhỏ, buổi ban ngành), người mới (Thư ký ghi), đăng ký sự kiện có danh sách chờ, bảng tổng hiện diện / vắng theo năm từ ngày bắt đầu điểm danh (mặc định 2027-01-01). Kéo theo `004` v1.6: một nhóm nhỏ, tối đa hai ban ngành (T037, T038) | 2 tuần |
| | **Mốc B: hệ thống quản lý nội bộ đầy đủ** | | |
| 6 | `007-member-portal` | (spec v0.2 và plan **đã duyệt** 2026-12-16, tasks T001–T009, làm sau `009`) Tín hữu được Thư ký mời từng người, đăng nhập, xem/sửa **thông tin của chính mình** (không có phần gia đình), lịch sử dâng hiến của mình, đăng ký sự kiện cho mình; người dùng quản trị xem các phần này trong phần Cá nhân | 2 tuần |
| 6 | `008-reports-polish` | Dashboard tổng quan, sinh nhật/kỷ niệm, thông báo email, hoàn thiện | 1–2 tuần |

Số thư mục giữ nguyên như đã đặt; thứ tự làm theo cột Phase.

Tổng: khoảng **4–5 tháng** làm bán thời gian. Mốc A có thể đạt sau khoảng 1 tháng.

Trang công khai làm trước vì rủi ro thấp và không đụng dữ liệu nhạy cảm khi nền tảng bảo mật chưa được kiểm chứng. **Đổi thứ tự 2026-12-07**: sau `002`, ưu tiên phần quản trị (tín hữu và tổ chức, rồi tài chính, rồi nội dung và tài liệu) vì Hội Thánh cần quản lý nội bộ trước; trang công khai chỉ cần các trang của `002`. Điểm danh và sự kiện (`005`) để sau ba feature đó.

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
| Phân quyền | **Thay bằng dòng "Mô hình vai trò (2026-12-08)"** cho phần chức vụ. Chức danh (hiển thị) tách khỏi quyền; chức vụ Pastoral Team, Deacon, Leader, Staff; nhiệm vụ giao thêm (Treasurer thuộc Leader). Hồ sơ tín hữu chỉ System admin và Secretary sửa; ghi chú thăm viếng: Pastoral Team, Deacon, Leader (nhóm mình) | Chi tiết ở spec 001 |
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
| Thứ tự sau 002 (2026-12-07) | Làm nốt `002` (T008–T013), rồi `004-members` → `006-finance` → `003-cms` → `005-attendance-events` | Mốc A ngay sau `002`; Ban Media sửa nội dung qua PR cho đến `003` |
| Sơ đồ tổ chức (2026-12-07) | "Hệ thống phân cấp, ban điều hành" là **sơ đồ tổ chức**: các ban và vai trò, nhiệm kỳ của từng người. ~~Chỉ quản lý và hiển thị, không cấp quyền~~ (thay ở dòng 2026-12-08) | Thuộc `004-members` |
| Mô hình vai trò (2026-12-08, đã duyệt) | Head Unit (Mục sư quản nhiệm, không phải System admin): xem và quản trị hầu hết thông tin Hội Thánh, trừ cấu hình hệ thống (chức danh, danh sách cấu hình, database). Core Team Leader: cập nhật và giám sát mọi hoạt động, nhận báo cáo của các Core Team. Core Team: xem mọi thông tin quản trị, **chỉ sửa các nhóm báo cáo cho mình** trong sơ đồ (không sửa nhóm nhỏ). Deacon hiện có = Core Team. Trưởng nhóm: quản lý thành viên nhóm mình, sửa thông tin thành viên qua **yêu cầu chờ duyệt** (một người duyệt là đủ: Core Team Leader, Head Unit hoặc System admin). Phó nhóm: xem và bình luận, không sửa. Core Team phụ trách Ban Thủ Quỹ: nhận báo cáo, bình luận, đối chiếu thu chi, **không sửa** sổ sách (vẫn là việc của nhiệm vụ Thủ quỹ). Các nhiệm vụ Thư ký, Thủ quỹ, Media, Kiểm đếm, Quản trị hệ thống giữ nguyên | `001` spec v0.4 (chức vụ, ma trận quyền), `004` spec v1.2 (sơ đồ, Nhóm của tôi, duyệt sửa hồ sơ); sửa lại phần đã làm ở `004` T008–T013 |
| Bình luận (2026-12-08) | Mỗi nhóm có một luồng bình luận (Trưởng, Phó, Core Team phụ trách, Head Unit, Core Team Leader; (2026-12-10) thêm Thư ký và Quản trị hệ thống); bình luận trên báo cáo tài chính thuộc `006-finance` | `004` US12 |
| Sơ đồ trên điện thoại (2026-12-08) | Hiện **ảnh sơ đồ**, bấm để phóng to; ảnh tạo từ dữ liệu mỗi lần xem nên luôn cập nhật sau khi đổi vai trò | `004` US6 |
| Quản trị tài nguyên (2026-12-08) | Tài liệu cuộc họp, bài giảng... (thêm sau khi cần) | Gộp vào thư viện tài liệu của `003-cms`; thêm loại **tài liệu cuộc họp** |
| CRM sau này (2026-12-08) | Thiết kế sẵn cho CRM: **hồ sơ người là trung tâm**; tập tin trong Supabase Storage gắn với người, nhóm hoặc tài liệu, có phân quyền; mọi thay đổi có nhật ký | Nguyên tắc cho mọi feature; CRM là feature riêng trong backlog |
| Thư viện tài liệu (2026-12-07) | Bài giảng, tài liệu học, sách; **từng tài liệu** chọn công khai hoặc nội bộ | Thuộc `003-cms` |
| Thu đồng ý (2026-12-07) | Không cần mẫu văn bản: Hội Thánh chỉ ghi thông tin cơ bản của người đã đồng ý cung cấp; hồ sơ vẫn có ngày đồng ý | `004-members` US8, US9 |
| Nhật ký và dữ liệu nhạy cảm (2026-12-07) | **Ghi chú thăm viếng**: nhật ký chỉ ghi ai, khi nào, thao tác gì, trên dòng nào; **không lưu nội dung**. **Hồ sơ tín hữu và tài chính**: lưu đủ trước/sau, nhưng một dòng nhật ký chỉ hiện với người **có quyền xem loại dữ liệu đó** (ví dụ Quản trị hệ thống không thấy nhật ký tài chính) | `004` và `006` gắn nhật ký theo quy tắc này; plan 001 mục 3.5 |
| Menu quản trị và Mục vụ (2026-12-10, đã duyệt) | Menu chia phần: Tổng quan, Sơ đồ; **Quản lý** (Yêu cầu sửa hồ sơ, Tín hữu, Phục vụ: Nhóm nhỏ và Ban ngành); **Mục vụ**; **Cá nhân** (Thông tin cá nhân, Cột mốc của tôi, Nhóm nhỏ của tôi, Ban ngành của tôi, Việc của tôi); **Hệ thống** (Chức danh, Người dùng, Loại cột mốc, Nhật ký; Người dùng chỉ Quản trị hệ thống). Sơ đồ giữ tên người, bỏ mọi đường nối, nhóm tô màu theo người nhận báo cáo, có mô tả công việc từng khối. Tự sửa thông tin của mình không cần duyệt; **mọi thay đổi hồ sơ người khác qua yêu cầu, Core Team giám sát duyệt** (Thư ký, Quản trị hệ thống không sửa hồ sơ); cột mốc do Head Unit và Core Team đánh dấu | Menu, sơ đồ, Thông tin cá nhân, yêu cầu, cột mốc: `004` spec v1.5 (T030–T035). Phần Mục vụ và Việc của tôi: feature mới `009-ministries`, sau `006-finance` |
| Làm mới giao diện (2026-12-10) | Có một mốc làm mới giao diện ngay sau `004`: hệ thống thiết kế, khu quản trị, trang công khai; thêm bố cục, nút bấm, bóng đổ, chuyển động (không nhiều); bảng cần sinh động hơn. Viết nháp spec cho mọi feature còn lại trước; plan viết sau khi từng spec được duyệt | Feature mới `010-ui-refresh` (phase 2b); thứ tự: `004` → `010` → `006` → `009` → `003` → `005` → `007`, `008` |
| Thứ tự sau `010` (2026-12-10) | Chủ dự án: "từ UI đến 005-006", chọn làm `006` rồi `005`; `009` và `003` để sau | Thứ tự: `004` → `010` → `006` → `005` → `009` → `003` → `007`, `008` |
| Menu gọn (2026-12-16) | Chủ dự án: sidebar quá dài và phức tạp; gộp thành các phần rộng hơn, bấm để mở rộng; có nút ẩn menu cả trên màn hình rộng; tự sửa spec và tự kiểm thử | `010` spec v1.1 US7 (T010); `004` spec v1.7 US13: Quản lý + Điểm danh và sự kiện → Hội Thánh |
| `009` và `007` tiếp theo (2026-12-16) | Chủ dự án: sau khi xong phần quản trị, làm luôn `007` và `009`. Trả lời câu hỏi mở: `009` việc chỉ giao cho người dùng quản trị (họ tự điều phối xuống), một trang Kế hoạch chung, Trưởng/Phó nhóm lập kế hoạch thăm, lần thăm có hình thức, không sao chép chương trình; `007` mời từng người (Thư ký, Quản trị hệ thống), người dùng quản trị xem phần của mình trong trang quản trị, **bỏ mọi phần gia đình** (chỉ quản lý cá nhân) | `009` spec v0.2, `007` spec v0.2. Thứ tự: `009` → `007`, rồi `003`, `008` |

### Còn mở

1. **Tên miền** và ai đứng tên đăng ký. Không chặn Mốc A (web chạy trên `*.vercel.app`), nhưng **chặn việc mời người dùng thật** vì email hệ thống (Resend) cần tên miền đã xác minh. Trước đó, email chỉ gửi được đến người quản trị.
2. ~~**Danh sách quỹ chính thức** và **quy trình duyệt chi**~~: **đã chốt 2026-12-10** (`006` spec v1.0): ba quỹ tự trị, truyền giáo, nhân sự; tiền dâng buổi nhóm vào quỹ tự trị; chi tiêu không cần duyệt, chỉ đề nghị chi từ ban ngành, nhóm được Core Team, Core Team Leader hoặc Head Unit duyệt.
3. ~~**Ghi chú thăm viếng cho Trưởng/Phó nhóm**~~: **đã chốt 2026-12-10**: ~~chỉ Trưởng nhóm (`004` spec v1.4)~~; cùng ngày đổi (v1.1): Trưởng/Phó nhóm **không** có ghi chú thăm viếng; việc thăm viếng theo dõi bằng trạng thái trong `009-ministries` (`004` spec v1.5).

## 10. Rủi ro chính

| Rủi ro | Giảm thiểu |
|---|---|
| Lộ dữ liệu tín hữu | RLS, test quyền, audit log, phân quyền tối thiểu |
| Sai lệch số liệu tài chính | Không xóa cứng, khóa sổ, báo cáo đối chiếu, test kỹ phần tính toán |
| Phụ thuộc một người | Spec, plan và CLAUDE.md đóng vai trò tài liệu; hướng dẫn vận hành cho admin |
| Người dùng lớn tuổi khó dùng | Giao diện đơn giản, chữ lớn, ưu tiên điện thoại cho điểm danh |
| Phạm vi phình to | Bám lộ trình; ý tưởng mới đưa vào backlog, không chen ngang phase đang làm |
