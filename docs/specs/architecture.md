# Đặc tả cấp hệ thống (System view)

> Trạng thái: mô tả **hiện trạng** (2026-12-20). Nguồn quyết định "xây gì" vẫn là `spec-structure.md`; file này mô tả hệ thống đang được xây ra sao.
> Đọc tiếp: `erd.md` (dữ liệu), `modules.md` (từng module).

## 1. Mục đích và phạm vi

Hệ thống phục vụ Hội Thánh Vision English Church (dưới 300 tín hữu, một điểm nhóm): website công khai song ngữ và khu quản trị nội bộ do Ban Media vận hành. Một lập trình viên làm cùng AI agent.

Giai đoạn này (từ 2026-12-17): hoàn thiện khu **admin**; public site sẽ thành trang "Coming soon" (làm sau).

Ngoài phạm vi: member portal, đăng ký sự kiện, điểm danh, gia đình, ghi chú mục vụ (đã xóa, `spec-structure.md` mục 1).

## 2. Người dùng và vai trò

| Tác nhân | Vào bằng | Làm gì |
|---|---|---|
| Khách (public) | trình duyệt, không đăng nhập | Xem trang công khai; gửi form liên hệ |
| Head Unit (`pastoral_team`), Core Team Leader, Core Team (`deacon`) | email được mời | Toàn quyền admin trừ Settings; duyệt Invoice |
| Leader (`leader`), Staff (`staff`) | email được mời | Đọc Management, viết nội dung Operation, tạo Invoice |
| System admin (responsibility) | email được mời | Mọi thứ, gồm Settings → Users |

Một người = một position + các responsibility; chi tiết ở `erd.md` mục 5.4.

## 3. Ngữ cảnh hệ thống

```mermaid
flowchart LR
    Visitor([Khach public]) -->|HTTPS| Web
    Staff([Nguoi dung admin]) -->|HTTPS| Web
    subgraph Vercel["Vercel (sin1)"]
        Web["Next.js 16<br/>App Router"]
    end
    Web -->|"khoa publishable + phien nguoi dung (RLS)"| SB
    Web -->|"khoa secret, chi server"| SB
    subgraph SB["Supabase Singapore"]
        Auth[Auth]
        PG[(Postgres + RLS)]
        Store[(Storage<br/>4 bucket private)]
    end
    Web -->|gui email| Resend[Resend]
    Auth -->|email OTP / link| Resend
    Staff -.->|dang nhap Google| Google[Google OAuth]
    Google -.-> Auth
    GH[GitHub Actions] -->|"supabase db push (main)"| PG
    GH -->|CI: lint, typecheck, pgTAP, e2e| GH
```

- Ở máy và CI: Supabase local (Docker) và Mailpit thay cho Supabase cloud và Resend.
- Ba môi trường: **local** (dữ liệu giả), **staging** (preview mỗi PR, dữ liệu giả), **production** (dữ liệu thật). Dữ liệu giả chỉ ở `fake-data/`; `pnpm check:no-fake-data` chặn đưa vào production.

## 4. Kiến trúc phân lớp

```mermaid
flowchart TB
    subgraph Browser
        UI["Trang React / form<br/>react-hook-form + zod"]
    end
    subgraph Next["Next.js (server)"]
        Proxy["proxy.ts<br/>locale + phien"]
        Pages["Server Components<br/>page.tsx"]
        Actions["Server Actions / route.ts<br/>actions.ts"]
        Perm["lib/auth/permissions.ts<br/>requirePermission, checkPermission"]
        Domain["lib/*<br/>auth, finance, members, plans,<br/>documents, content, storage"]
        Valid["lib/validation/*<br/>zod dung chung"]
        SBC["lib/supabase/<br/>server, browser, admin"]
    end
    subgraph DB["Supabase"]
        RLS["RLS + has_permission()"]
        Fn["Ham RPC / trigger<br/>(security definer)"]
        Tbl[(Bang)]
        Aud[(audit.log)]
    end
    UI --> Proxy --> Pages
    UI --> Actions
    Pages --> Perm
    Actions --> Perm
    Perm --> SBC
    Pages --> Domain
    Actions --> Domain
    Actions --> Valid
    UI --> Valid
    Domain --> SBC --> RLS --> Tbl
    SBC --> Fn --> Tbl
    Tbl -->|trigger| Aud
```

Quy tắc xuyên suốt (không thương lượng, từ `CLAUDE.md`):

1. **Quyền kiểm tra 3 lớp**: menu ẩn mục không có quyền (tiện lợi); trang và server action gọi `requirePermission()` / `requireActiveUser()` / `checkPermission()`; database chặn lần cuối bằng RLS `has_permission()`.
2. **Khóa secret chỉ ở server** (`src/lib/supabase/admin.ts`, `server-only`), không bao giờ `NEXT_PUBLIC_`.
3. **Logic nặng ở database** khi cần nhất quán: chuyển trạng thái Invoice, hủy giao dịch, báo cáo quỹ, xóa người dùng, liên kết tài khoản đều là hàm RPC, ghi `audit.log` bằng trigger.
4. **Schema chỉ đổi bằng migration**; sau đó `pnpm db:types`.
5. **Zod dùng chung** client và server (`src/lib/validation/`).
6. Mọi chuỗi giao diện đi qua next-intl (`messages/en.json`, `vi.json`).

## 5. Cấu trúc mã nguồn

| Đường dẫn | Vai trò |
|---|---|
| `src/proxy.ts` | Public: chỉ định tuyến ngôn ngữ (giữ trang tĩnh). Admin: làm mới phiên, chưa đăng nhập thì chuyển về `/admin/login` |
| `src/app/(public)/[locale]/` | Trang công khai: home, about, visit, give, contact, privacy |
| `src/app/(admin)/admin/` | `login`, `auth/callback`, `auth/sign-out`, `avatar/`, `content-file/` và nhóm `(protected)/` cho mọi trang cần đăng nhập |
| `src/components/ui/`, `src/components/admin/` | shadcn; `AdminShell`, `PageHeader`, `DataTableCard`, `nav-items.ts`... |
| `src/lib/auth/` | `session.ts`, `permissions.ts`, `sign-in.ts`, `account.ts` |
| `src/lib/{finance,members,plans,documents,content,storage,users}/` (`events/time.ts` chỉ còn hàm nhập giờ dùng cho Plans) | Logic dùng chung theo lĩnh vực |
| `src/lib/supabase/` | `server.ts`, `browser.ts`, `admin.ts`, `proxy.ts`, `env.ts`, `database.types.ts` (sinh tự động) |
| `src/lib/validation/` | Schema zod |
| `src/i18n/`, `messages/` | next-intl |
| `src/styles/tokens.css` | Design token; `admin-theme` (màu theo logo) và chế độ tối của admin (`ThemeToggle`, lưu ở trình duyệt) |
| `src/lib/version.ts` | Phiên bản hiện ở thanh bên admin (`package.json`, kèm commit trên Vercel) |
| `supabase/migrations/`, `supabase/tests/`, `supabase/templates/` | Schema, pgTAP, mẫu email song ngữ |
| `scripts/` | `bootstrap-admin`, `check-i18n`, `check-ui`, `check-no-fake-data`, `check-launch`, `write-local-env`, `ops` |
| `fake-data/`, `tests/e2e/` | Dữ liệu giả duy nhất; Playwright |

Quy ước trong một trang admin: mã riêng của trang nằm cạnh `page.tsx` (`actions.ts`, `data.ts`, `*Form.tsx`).

## 6. Các luồng chính

### 6.1 Đăng nhập (chỉ email được mời)

```mermaid
sequenceDiagram
    actor U as Nguoi dung
    participant L as /admin/login
    participant A as Supabase Auth
    participant C as /admin/auth/callback
    participant DB as Postgres
    U->>L: nhap email (hoac chon Google)
    L->>A: gui ma OTP 6 so / link (khong cho dang ky moi)
    A-->>U: email song ngu (Resend / Mailpit)
    U->>A: nhap ma hoac bam link
    A->>C: callback co phien
    C->>DB: activate_current_user()
    DB-->>C: active | khong duoc moi
    C-->>U: vao /admin hoac /admin/login?error=...
```

Lỗi hiển thị: `code_invalid`, `link_invalid`, `not_invited`, `disabled`, `google_failed`, `session_ended`. Mời người dùng ở Settings → Users: tạo `auth.users` + `profiles(status=invited)`; lần đăng nhập đầu chuyển sang `active`. Xóa người dùng bằng `remove_user()` (xóa tài khoản, kết thúc phiên đang mở ngay).

### 6.2 Một thao tác ghi trong admin

1. Form (react-hook-form + zod) gửi server action.
2. Server action: `requirePermission(<mã>)`, parse lại zod, gọi Supabase bằng phiên người dùng.
3. Database: RLS kiểm `has_permission()`; trigger kiểm ràng buộc, tăng `version`, ghi `audit.log`.
4. Server action gọi `updateTag`/`revalidatePath` nếu có trang cache; trả kết quả cho `DoneToast`.

### 6.3 Tải file (tài liệu, biên nhận, ảnh)

Server kiểm quyền, tạo **signed upload URL**; trình duyệt tải thẳng lên Storage; server kiểm lại vài byte đầu của file rồi mới lưu dòng dữ liệu. Tải xuống đi qua route có kiểm quyền (`documents/[id]/file`, `content-file/...`, `avatar/...`) hoặc signed URL ngắn hạn.

### 6.4 Invoice (đề nghị chi)

```mermaid
stateDiagram-v2
    [*] --> pending: submit_expense_request()
    pending --> cancelled: nguoi de nghi huy
    pending --> approved: review_expense_request(approve)
    pending --> rejected: review_expense_request(reject, co ly do)
    approved --> paid: pay_expense_request() tao giao dich chi
    paid --> [*]
    rejected --> [*]
    cancelled --> [*]
```

Người duyệt không được duyệt đề nghị của chính mình. Khi chi, hệ thống tạo một dòng `finance_transactions(kind=expense)` và gắn `transaction_id`.

### 6.5 Tài chính theo quỹ

Quỹ → tài khoản tiền (tiền mặt/ngân hàng) → giao dịch `income | expense | opening`. Số dư của quỹ = tổng có dấu các giao dịch **chưa hủy**. Hủy bằng `void_transaction()` kèm lý do, không xóa. Báo cáo: `finance_summary(năm)` theo tháng và quỹ, `finance_report(từ, đến)` cho kỳ; xuất Excel và bản in PDF. Chuyển tiền giữa quỹ không còn là chức năng (quyết định 27).

## 7. Cache và hiệu năng

- Next.js 16 **Cache Components**: layout admin và **mọi trang admin** export `instant = false`.
- Trang public phải tĩnh: không đọc phiên, không gọi Supabase trong `proxy.ts` cho đường public. Trang public cần dữ liệu thì đọc bằng khóa publishable trong `'use cache'` + `cacheTag`, và server action sửa dữ liệu gọi `updateTag`. Hiện chưa có trang public nào cần dữ liệu (trang Events công khai đã bị xóa cùng bảng `events`; Post, Ministries, Resources sẽ hiển thị sau).
- Tìm tín hữu: cột `search_text` (không dấu) + `pg_trgm`, RPC `search_people`, `possible_duplicates`.

## 8. Song ngữ

- `en` mặc định (`/`), `vi` ở `/vi/...`. Admin: ngôn ngữ ở `profiles.locale`; nút vi/en ở góc dưới thanh bên; trước khi đăng nhập dùng cookie `NEXT_LOCALE`.
- Nội dung có hai bản (`*_en`, `*_vi`); thiếu bản vi thì dùng en.
- Email hệ thống theo `user_metadata.locale` của người nhận. Múi giờ hiển thị `Asia/Ho_Chi_Minh`.
- Kiểm tra bằng `pnpm check:i18n`.

## 9. Bảo mật và riêng tư

| Mối nguy | Biện pháp |
|---|---|
| Lộ dữ liệu tín hữu (nhạy cảm theo luật VN) | RLS mọi bảng; không có danh sách/liên lạc ở trang public; `audit.table_permissions` hạn chế ai đọc nhật ký |
| Người lạ đăng nhập | `enable_signup = false`; chỉ email có `profiles`; `activate_current_user()` từ chối người chưa mời |
| Quyền leo thang | Quyền tính từ database, kiểm lại ở server; `guard_profile_update`: người không có `users.manage` chỉ tự sửa được tên, ngôn ngữ, ảnh; luôn còn ít nhất một người giữ `users.manage` |
| Sửa tiền ngầm | Không xóa giao dịch; hủy cần lý do; trigger guard; mọi thay đổi vào `audit.log` (không sửa/xóa được từ ứng dụng) |
| Lộ khóa | Khóa secret chỉ server; repo public nên không commit `.env*`; `RESEND_API_KEY` chỉ quyền gửi |
| Spam form liên hệ | `contact_rate_limit` (băm nguồn, không lưu nội dung) + `CONTACT_RATE_SECRET` |
| File độc hại | Bucket private, giới hạn kích thước và MIME, kiểm byte đầu, tên file là UUID |
| Dữ liệu giả vào production | `pnpm check:no-fake-data` (chạy trong `deploy.yml`) |

Lưu giữ dữ liệu: nhật ký giữ 6 tháng rồi tải về và xóa tay (quyết định 25); hồ sơ người ngừng sinh hoạt ≥ 1 năm có thể xóa (quyết định 24, chưa làm); giao dịch quỹ không bao giờ xóa (quyết định 26).

## 10. Biến môi trường

Chi tiết ở `spec-structure.md` mục 2.2. Tóm tắt: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (công khai); `SUPABASE_SECRET_KEY`, `RESEND_API_KEY`, `CONTACT_*` (chỉ server, Vercel Sensitive); `NEXT_PUBLIC_SITE_URL` (chỉ local); `MAILPIT_URL` (local, CI); `STAGING_DATABASE_URL`, `PROD_DATABASE_URL` (GitHub secrets).

## 11. Triển khai và quy trình

```mermaid
flowchart LR
    F[feature/...] -->|PR + review, không CI| D[develop]
    D -->|PR + CI xanh, merge commit| M[main]
    M -->|Vercel| Prod[Production app]
    M -->|deploy.yml: db push, check:no-fake-data| ProdDB[(Production DB)]
    F -->|PR| Prev[Vercel preview + staging DB]
```

- `main` được bảo vệ: chỉ nhận PR qua CI job "Lint, test and build". `develop` không bảo vệ trên GitHub nhưng chỉ nhận PR từ `feature/...` đã được review; CI không chạy ở đó (cũng không chạy trên `feature/...`). CI xanh thì merge ngay, không chạy lại. CI đỏ thì không merge: sửa qua PR `feature/...` vào `develop`, CI tự chạy lại trên PR `develop → main`.
- Migration phải chạy được cùng code cũ lẫn mới (Vercel và `db push` chạy song song): thêm trước, bỏ sau.
- CI (`ci.yml`): `format:check`, `lint`, `typecheck`, `check:i18n`, `check:launch` (chỉ cảnh báo), pgTAP (`db:test`), e2e Playwright trên bản build production.

## 12. Kiểm thử

| Lớp | Công cụ | Phạm vi |
|---|---|---|
| Database | pgTAP (`supabase/tests/00..11, 28`) | RLS và hàm: quyền, thành viên/nhóm, tài chính, kế hoạch, người dùng, xóa người dùng, giữ người quản lý, ảnh đại diện, leader, tài liệu, nội dung, giới hạn form liên hệ, liên kết tài khoản |
| End-to-end | Playwright (`tests/e2e/`), desktop + mobile, axe | Theo từng module; các file `*.exclusive.spec.ts` đổi tài khoản dùng chung nên chạy riêng |
| Giao diện | `pnpm check:ui` | Báo cáo chữ: trạng thái, cuộn ngang, chữ bị cắt, axe, lỗi console, cả hai ngôn ngữ |

Không có unit test (đã bỏ Vitest).

## 13. Phi chức năng

- Dung lượng nhỏ (< 300 tín hữu): không cần phân trang phức tạp hay hàng đợi; `search_people` phân trang 25 dòng.
- Truy cập: HTML ngữ nghĩa, bàn phím, tương phản, axe không có lỗi serious/critical.
- Di động trước cho màn hình dùng trên điện thoại (ví dụ ghi sổ thu chi).
- Người dùng là tình nguyện viên không rành kỹ thuật: nhãn rõ, xác nhận trước khi xóa, trang rỗng có hướng dẫn.
