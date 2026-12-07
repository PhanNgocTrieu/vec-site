# 002: Trang công khai: Plan kỹ thuật

> Trạng thái: **Đã duyệt** (2026-12-06)
> Spec: [spec.md](spec.md) (đã duyệt v1.0)

Dựng trên khung trang công khai của `001-foundation` (plan 001 mục 5; T015, T016, T026): `[locale]` với `localePrefix: "as-needed"`, `localeAlternates()` trong `src/lib/site.ts`, header, footer, trang 404, design token. Trang công khai vẫn **tĩnh**: không đọc session, không gọi Supabase khi dựng trang (CLAUDE.md).

## 1. Quyết định kỹ thuật chính

| # | Quyết định | Lý do | Phương án đã loại |
|---|---|---|---|
| D1 | **Chữ** nằm trong `messages/en.json` và `messages/vi.json`, mỗi trang một namespace (`Home`, `About`, `Visit`, `Give`, `Contact`, `Privacy`, `PublicNav`). **Dữ liệu có cấu trúc** (giờ nhóm, địa chỉ, liên hệ, mạng xã hội, quỹ dâng hiến) nằm trong `src/content/*.ts`, có kiểu và schema zod | Spec chốt nội dung trong mã nguồn, sửa qua PR. Giờ nhóm và quỹ cần một nguồn dùng chung cho nhiều trang (trang chủ, footer, JSON-LD), và cần test được (QR khớp chữ). Cấu trúc tách khỏi chữ thì bản dịch chỉ là chữ | MDX hay Markdown cho mỗi trang (thêm công cụ, khó kiểm tra đủ hai ngôn ngữ); để trong database (là việc của `003-cms`) |
| D2 | **Kiểm tra bản dịch nghiêm ngặt cho trang công khai**: `check:i18n` báo **lỗi** khi `vi.json` thiếu key thuộc các namespace công khai (`Public`, `PublicNav`, `Home`, `About`, `Visit`, `Give`, `Contact`, `Privacy`, `Seo`); admin vẫn chỉ cảnh báo | Đã chốt trong spec (2026-12-06) | Lỗi cho mọi namespace (admin đang cố ý cho phép thiếu) |
| D3 | **Chữ giữ chỗ**: giá trị chưa có nội dung thật ghi đúng `[Content needed]` (en) và `[Cần nội dung]` (vi). Script `pnpm check:launch` báo lỗi nếu còn chữ giữ chỗ trong messages hoặc `src/content/`, hoặc danh sách quỹ rỗng. CI chạy nó ở dạng **chỉ cảnh báo**; chạy bắt buộc trước khi ra mắt | Spec: không ra mắt khi còn chữ giữ chỗ. Nội dung thật đến dần, nên không chặn PR | Chặn CI ngay (không merge được trang nào trước khi có đủ nội dung) |
| D4 | **Chỉ cho Google lập chỉ mục khi đã sẵn sàng**: `robots.txt` cho phép khi `VERCEL_ENV === "production"` **và** `check:launch` qua lúc build (không còn chữ giữ chỗ); ngược lại chặn toàn bộ. Admin thêm `robots: noindex` trong metadata | Production đang chạy trên `vec-site.vercel.app` trước ngày ra mắt; không để Google lập chỉ mục trang chữ giữ chỗ. Preview của Vercel đã tự gửi `X-Robots-Tag: noindex` | Biến môi trường bật/tắt bằng tay (dễ quên) |
| D5 | **VietQR tự tạo, không gọi dịch vụ ngoài**: `src/lib/vietqr.ts` dựng chuỗi theo chuẩn EMVCo/NAPAS (VietQR tĩnh, chuyển nhanh tới tài khoản, có nội dung chuyển khoản, không có số tiền), CRC16-CCITT. Ảnh QR là **PNG dạng data URI** sinh lúc build bằng thư viện `qrcode` (bản ổn định mới nhất lúc làm) | Trang tĩnh, không phụ thuộc dịch vụ bên thứ ba và không lộ khách cho bên thứ ba. PNG (không phải SVG nội tuyến) để giữ lâu trên điện thoại lưu được ảnh; có thêm nút "Tải ảnh QR" (`<a download>`) | API ảnh của vietqr.io (bên thứ ba, có thể theo dõi, phụ thuộc mạng); SVG nội tuyến (iOS không cho lưu ảnh) |
| D6 | **Form liên hệ là server action**, schema zod dùng chung client và server; gửi email **văn bản thuần** với `reply_to` là email khách. Không lưu nội dung, không ghi nội dung vào log | Spec US5 và quyết định 2026-12-03 | Route handler (server action đã đủ; form không cần JS phía client khi có lỗi phía server) |
| D7 | **Gửi email qua một lớp `sendEmail()`** với hai cách gửi: **Resend HTTP API** (`fetch`, khóa `RESEND_API_KEY` chỉ ở server) trên Vercel; **Mailpit send API** (`POST /api/v1/send`, có sẵn trong Supabase local) ở máy và CI | e2e đọc được email thật ở Mailpit như các test đăng nhập. Không thêm SDK | SDK `resend` (thêm thư viện cho một lời gọi); SMTP (`nodemailer`, thêm thư viện, Mailpit SMTP local chưa mở cổng) |
| D8 | **Chống spam không dùng captcha**: ô bẫy ẩn (`website`), thời gian điền tối thiểu 3 giây (thời điểm mở form do JS ghi), **giới hạn tần suất** 5 lần mỗi giờ cho một nguồn và 50 lần mỗi ngày cho toàn trang (giữ hạn mức gửi miễn phí của Resend). Bộ đếm ở bảng `contact_rate_limit` (mục 3), nguồn lưu dạng **HMAC-SHA256 của IP** với khóa bí mật, giữ 24 giờ | Spec: không dùng captcha theo dõi. Serverless không giữ bộ nhớ giữa các lần gọi, nên cần chỗ lưu chung; Postgres đã có sẵn | Bộ nhớ trong function (không đáng tin); Upstash/Vercel KV (thêm dịch vụ); Turnstile hay reCAPTCHA (bên thứ ba) |
| D9 | **Chống gửi hai lần**: nút bị khóa khi đang gửi; mỗi lần mở form có một `submissionId` (uuid) ghi vào `contact_rate_limit` với ràng buộc unique: gửi lại cùng id thì không gửi email lần nữa | Spec: bấm hai lần chỉ gửi một email, kể cả khi mạng chậm | Chỉ khóa nút (không chặn được gửi lại từ trình duyệt) |
| D10 | **Menu**: header thêm liên kết các trang (desktop) và menu thu gọn dùng component `Sheet` đã có (điện thoại); liên kết đang mở có `aria-current="page"` | Tái dùng component của admin, đã dùng được bằng bàn phím | Thư viện menu mới |
| D11 | **SEO**: `src/app/sitemap.ts` (mọi trang, hai ngôn ngữ, kèm `alternates.languages`), `src/app/robots.ts` (D4), ảnh chia sẻ `opengraph-image.tsx` theo ngôn ngữ (sinh lúc build bằng `next/og`, logo và màu thương hiệu), JSON-LD `Church` trên trang chủ (tên, địa chỉ, giờ nhóm lấy từ `src/content/church.ts`) | API có sẵn của Next, sinh tĩnh | Gói SEO bên ngoài |
| D12 | **Google Maps bằng liên kết** (`https://www.google.com/maps/search/?api=1&query=...`), không nhúng bản đồ | Spec US3: không cookie theo dõi | Nhúng iframe Maps; OpenStreetMap nhúng |
| D13 | **Không có quyền mới, không có trang admin mới** | Spec mục Quyền | |

## 2. Cấu trúc thư mục

```
src/app/(public)/[locale]/
    page.tsx                    # trang chủ (thay trang tạm của 001)
    about/page.tsx
    visit/page.tsx
    give/page.tsx
    contact/page.tsx
    contact/actions.ts          # server action gửi liên hệ
    privacy/page.tsx
    opengraph-image.tsx         # ảnh chia sẻ theo ngôn ngữ
src/app/sitemap.ts
src/app/robots.ts
src/app/(admin)/admin/layout.tsx   # thêm robots: noindex
src/components/public/
    PublicHeader.tsx            # thêm menu
    PublicNav.tsx, MobileNav.tsx
    PublicFooter.tsx            # thêm địa chỉ, giờ nhóm, liên hệ, mạng xã hội, chính sách
    ServiceTimes.tsx            # dùng ở trang chủ và trang Giờ nhóm
    FundCard.tsx, CopyButton.tsx
    ContactForm.tsx
src/content/
    church.ts                   # địa chỉ, giờ nhóm, liên hệ, mạng xã hội (có schema zod)
    giving.ts                   # quỹ dâng hiến công khai (có schema zod)
src/lib/
    vietqr.ts                   # dựng và đọc chuỗi VietQR, CRC16
    email.ts                    # sendEmail(): Resend hoặc Mailpit (server-only)
    contact.ts                  # rate limit, HMAC nguồn, dựng nội dung email (server-only)
    validation/contact.ts       # schema zod của form
scripts/check-i18n.mts          # lỗi khi thiếu key công khai (D2)
scripts/check-launch.mts        # chữ giữ chỗ, quỹ rỗng (D3)
supabase/migrations/<ts>_contact_rate_limit.sql
supabase/tests/11-contact-rate-limit.test.sql
fake-data/fixtures/giving.ts    # quỹ giả cho test
```

## 3. Database

### 3.1 Bảng

**`contact_rate_limit`**: bộ đếm chống spam của form liên hệ. **Không** chứa nội dung tin nhắn, tên hay email của khách.

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `id` | bigint identity PK | |
| `submission_id` | uuid not null, **unique** | Chống gửi hai lần (D9) |
| `source_hash` | text not null | HMAC-SHA256 của IP, khóa `CONTACT_RATE_SECRET` (chỉ ở server). Không đảo ngược được nếu không có khóa |
| `sent` | boolean not null default false | Đã gửi email thành công |
| `created_at` | timestamptz not null default now() | |

Index: `(source_hash, created_at)`, `(created_at)`. Dòng cũ hơn 24 giờ bị xóa mỗi lần có lượt gửi mới (hàm ở 3.3), nên bảng luôn nhỏ.

### 3.2 Dữ liệu khởi tạo và quyền mới

Không có dữ liệu khởi tạo. Không có quyền mới.

### 3.3 Hàm và trigger

`public.contact_attempt(p_submission_id uuid, p_source_hash text) returns text`, `security definer`, `search_path` cố định, chỉ `service_role` được gọi:

1. Xóa dòng có `created_at` cũ hơn 24 giờ.
2. Nếu `submission_id` đã có: trả `duplicate`.
3. Nếu nguồn đã có ≥ 5 dòng trong 1 giờ, hoặc toàn bảng ≥ 50 dòng trong 24 giờ: trả `limited`.
4. Thêm dòng, trả `ok`.

Làm trong một hàm để đếm và thêm trong cùng một giao dịch (một khóa `pg_advisory_xact_lock` chung cho cả bảng, để giữ đúng cả giới hạn toàn trang; lượng gửi nhỏ nên không đáng kể), tránh hai lượt gửi cùng lúc cùng lọt giới hạn. `public.contact_mark_sent(p_submission_id uuid)` đặt `sent = true` (chỉ `service_role`).

### 3.4 RLS và nhật ký

| Bảng | SELECT | INSERT / UPDATE / DELETE |
|---|---|---|
| `contact_rate_limit` | Không ai (RLS bật, không có policy; thu hồi quyền của `anon`, `authenticated`) | Chỉ qua hai hàm ở 3.3, gọi bằng khóa secret ở server |

Không gắn `audit.log_change()`: bảng không chứa dữ liệu tín hữu, mục vụ hay tài chính, chỉ là bộ đếm tạm.

## 4. Luồng xử lý chính

### 4.1 Gửi liên hệ (`contact/actions.ts`)

1. Đọc form, kiểm tra bằng schema zod dùng chung (`lib/validation/contact.ts`): họ tên 1–120 ký tự, email hợp lệ ≤ 254, chủ đề thuộc `first_visit | prayer | other`, nội dung 1–5000 ký tự, ô đồng ý bắt buộc, `submissionId` uuid, `startedAt`, `website` (bẫy), `locale`. Lỗi → trả lỗi theo trường, giữ nguyên giá trị đã nhập.
2. Ô bẫy có chữ, hoặc thời gian điền < 3 giây: trả **thành công giả**, không gửi gì (bot không biết bị chặn).
3. Lấy IP từ header `x-forwarded-for` (Vercel), tính HMAC. Gọi `contact_attempt` bằng client secret (`lib/supabase/admin.ts`). `duplicate` → trả thành công (lượt trước đã gửi hoặc đang gửi). `limited` → lỗi "gửi quá nhiều lần".
4. Dựng email văn bản thuần (`lib/contact.ts`): tiêu đề `[Website] <chủ đề> – <họ tên>` (bỏ ký tự xuống dòng trong họ tên), thân gồm họ tên, email, chủ đề, ngôn ngữ người gửi đã dùng, nội dung. Gửi tới `CONTACT_INBOX`, từ `CONTACT_FROM`, `reply_to` là email khách.
5. Gửi được → `contact_mark_sent`, trả thành công. Lỗi → trả lỗi chung kèm gợi ý email và điện thoại của Hội Thánh; form giữ nguyên nội dung.
6. Log: chỉ một dòng `contact: sent` hoặc `contact: failed <mã lỗi>`. Không bao giờ log họ tên, email, nội dung, IP.

Biến môi trường mới (server-only, không có tiền tố `NEXT_PUBLIC_`): `RESEND_API_KEY`, `CONTACT_INBOX`, `CONTACT_FROM`, `CONTACT_RATE_SECRET`. Thiếu `RESEND_API_KEY` thì `sendEmail()` gửi qua Mailpit nếu có `MAILPIT_URL` (local, CI); trên Vercel thiếu biến thì lỗi rõ. `pnpm env:local` ghi sẵn giá trị local.

### 4.2 Mã VietQR (`lib/vietqr.ts`)

- `buildVietQr({ bin, account, note })`: trường `00` = `01`, `01` = `11` (QR tĩnh), `38` = { `00` `A000000727`, `01` { `00` BIN ngân hàng, `01` số tài khoản }, `02` `QRIBFTTA` }, `53` = `704`, `58` = `VN`, `62` = { `08` nội dung chuyển khoản }, `63` = CRC16-CCITT (0xFFFF). Không có trường số tiền (`54`).
- `parseVietQr(payload)`: đọc ngược để test, kiểm CRC.
- Nội dung chuyển khoản: chỉ chữ in hoa không dấu, số, khoảng trắng, tối đa 25 ký tự (schema zod của `giving.ts`).
- Trang Dâng hiến dựng PNG lúc build (`qrcode.toDataURL`), trang vẫn tĩnh.

## 5. Giao diện và i18n

- **Trang**: theo bảng trong spec. Mỗi trang có `generateMetadata` (tiêu đề, mô tả theo ngôn ngữ, `localeAlternates()`), `setRequestLocale`, và được sinh tĩnh cho `en`, `vi`.
- **Trang chủ**: logo, tên, câu tầm nhìn, giờ nhóm chính (`ServiceTimes` dạng gọn), địa chỉ ngắn, ba nút Giờ nhóm, Liên hệ, Dâng hiến. JSON-LD `Church`.
- **Giờ nhóm**: `src/content/church.ts` lưu thứ (0–6), giờ `HH:mm`, mã ngôn ngữ buổi nhóm, mã tên buổi. Hiển thị bằng formatter của next-intl, múi giờ `Asia/Ho_Chi_Minh`: `9:00 AM` (en), `9:00` (vi).
- **Dâng hiến**: `FundCard` gồm tên, mô tả (messages theo id quỹ), ảnh QR có `alt`, ngân hàng, số tài khoản, chủ tài khoản, nội dung chuyển khoản, nút sao chép và nút tải ảnh QR. Lời nhắc chống lừa đảo. Danh sách quỹ rỗng (chưa có thông tin thật): hiện thông báo "Thông tin dâng hiến sẽ sớm được cập nhật", **không** hiện tài khoản giả.
- **Nút sao chép** (`CopyButton`, client): `navigator.clipboard.writeText`, thông báo trong vùng `aria-live`. Không có JS: chữ vẫn hiển thị để chép tay.
- **Liên hệ**: thông tin liên hệ và `ContactForm` (react-hook-form + zod, `useActionState`), lỗi gắn với từng trường qua `aria-describedby`, ô đồng ý có link Chính sách.
- **Footer**: địa chỉ, giờ nhóm gọn, email, điện thoại, mạng xã hội, link Chính sách.
- **Trang 404**: thêm menu (từ header) và link về trang chủ (đã có).
- Mọi màu, font, bo góc từ design token. Bố cục mobile-first, kiểm ở 360px.

## 6. Dữ liệu giả

- `fake-data/fixtures/giving.ts`: hai quỹ giả (BIN ngân hàng thật nhưng số tài khoản giả rõ ràng, ví dụ `0000000001`) cho unit test của VietQR và e2e trang Dâng hiến (e2e nạp danh sách giả qua biến `E2E_FAKE_FUNDS=1`, chỉ có tác dụng khi `NODE_ENV !== "production"` hoặc khi chạy CI, xem mục 8 S2).
- Không thêm dữ liệu vào seed: bảng `contact_rate_limit` bắt đầu rỗng.
- `src/content/*.ts` chứa **thông tin thật của Hội Thánh** (công khai) hoặc chữ giữ chỗ; không bao giờ chứa dữ liệu giả.

## 7. Kiểm thử

| Loại | Nội dung |
|---|---|
| pgTAP | `contact_rate_limit`: RLS bật; `anon`, `authenticated` không đọc, không ghi, không gọi được hai hàm; `contact_attempt` trả `ok`, `duplicate`, `limited` (5/giờ mỗi nguồn, 50/ngày toàn trang); dòng cũ hơn 24 giờ bị xóa |
| Vitest | `vietqr`: CRC đúng với chuỗi mẫu đã biết, dựng rồi đọc lại khớp; **mọi quỹ thật trong `giving.ts` và mọi quỹ giả**: ảnh PNG giải mã (`jsqr` + `pngjs`) ra chuỗi có BIN, số tài khoản, nội dung chuyển khoản trùng chữ trên thẻ (US4). Schema `giving.ts`, `church.ts`. Schema form liên hệ (trường thiếu, email sai, quá dài, chưa đồng ý). Dựng email: văn bản thuần, bỏ xuống dòng trong tiêu đề, có ngôn ngữ người gửi. `check:i18n` báo lỗi khi thiếu key công khai. `check:launch` phát hiện chữ giữ chỗ và quỹ rỗng. Robots: chặn khi không phải production hoặc còn chữ giữ chỗ |
| Playwright | Mỗi trang ở `/...` và `/vi/...`: tiêu đề, `<html lang>`, chuyển ngôn ngữ giữ trang, hreflang. Menu: desktop và điện thoại (mở, đóng, bàn phím, `aria-current`). Trang chủ và trang Giờ nhóm hiện cùng giờ nhóm. Không có thanh cuộn ngang ở 360px. Dâng hiến (quỹ giả): thẻ đủ thông tin, sao chép báo "Đã sao chép". Liên hệ: lỗi theo trường bằng ngôn ngữ trang; gửi thành công → email trong Mailpit có `reply_to` đúng, văn bản thuần, ghi ngôn ngữ; bấm hai lần chỉ một email; ô bẫy không gửi email; vượt giới hạn báo lỗi. `sitemap.xml`, `robots.txt`. Admin có `noindex`. Kiểm tra a11y tự động bằng `@axe-core/playwright` trên mọi trang công khai |
| Kiểm tra tay | Quét QR bằng app ngân hàng thật (khi có tài khoản thật, mục 8 S1). Lưu ảnh QR trên iPhone và Android. Chia sẻ link lên Facebook và Zalo xem ảnh, tiêu đề. Lighthouse điện thoại trên production: Accessibility ≥ 95, SEO ≥ 95, Performance ≥ 90. Email liên hệ tới hộp thư thật qua Resend |

## 8. Rủi ro và điểm cần kiểm chứng sớm

| # | Điểm chưa chắc | Cách kiểm chứng | Dự phòng |
|---|---|---|---|
| S1 | App ngân hàng Việt Nam đọc đúng chuỗi VietQR tự dựng (đặc biệt trường nội dung chuyển khoản) | Ảnh QR thật do app MB tạo nằm ở `private/vietqr-reference.png` (**chỉ ở máy**, thư mục `private/` bị git bỏ qua vì repo công khai). Script chỉ chạy ở máy giải mã ảnh đó, đọc ra BIN và số tài khoản, rồi so với chuỗi `buildVietQr` dựng từ cùng dữ liệu (không in số tài khoản ra màn hình). Sau đó tạo QR có nội dung chuyển khoản và quét thử bằng app ngân hàng thật. Không đưa số tài khoản hay ảnh này vào repo, test hay log **Kết quả 2026-12-06** (`pnpm check:vietqr-reference`): mã của app MB đọc được, checksum đúng; các trường `00`, `01`, `38` (BIN, tài khoản, dịch vụ), `53`, `58` do `buildVietQr` tạo **giống hệt** mã của MB. Khác ở `62` theo dự kiến: MB thêm mã tham chiếu riêng (`62.01`) và để trống nội dung (`62.08`); mình chỉ ghi nội dung chuyển khoản. Phát hiện: tài khoản MB có thể là **tài khoản đặt tên** (chữ in hoa và số), nên schema quỹ nhận cả chữ in hoa. Quét mã có nội dung chuyển khoản bằng app ngân hàng: điền đúng tài khoản và nội dung, số tiền trống. **Không cần phương án dự phòng** | Bỏ ảnh QR, chỉ hiện thông tin tài khoản và nút sao chép (phương án đã cân nhắc ở spec) |
| S2 | Cho e2e thấy quỹ giả mà **không bao giờ** để quỹ giả lên production | Danh sách quỹ đọc qua một hàm: chỉ dùng `fake-data/fixtures/giving.ts` khi `E2E_FAKE_FUNDS=1` lúc build **và** `VERCEL_ENV` không có; unit test kiểm tra điều kiện. **Kết quả 2026-12-07**: `selectFunds()` trong `src/content/give-funds.ts` dùng quỹ giả chỉ khi `E2E_FAKE_FUNDS=1` và không có cả `VERCEL` lẫn `VERCEL_ENV` (unit test cho mọi giá trị `VERCEL_ENV`). Trang tĩnh nên danh sách chốt lúc build: CI build và chạy e2e với `E2E_FAKE_FUNDS=1` (thẻ quỹ); trạng thái rỗng kiểm ở bản build thường trên máy (test tự bỏ qua khi có quỹ giả). Không cần phương án dự phòng | Test trang Dâng hiến chỉ bằng unit test của component với dữ liệu giả, e2e chỉ kiểm trạng thái quỹ rỗng |
| S3 | `opengraph-image.tsx` sinh tĩnh cùng Cache Components và font Inter | Build thử, mở `/opengraph-image` và `/vi/opengraph-image`. **Kết quả 2026-12-07**: để nguyên `ImageResponse` thì route ảnh là ƒ (vẽ lại mỗi lần mở). Vẽ PNG trong một hàm `"use cache"` theo ngôn ngữ, kèm `generateStaticParams`, thì thành ● (`/en/opengraph-image-…`, `/vi/opengraph-image-…`, sinh lúc build). Font Inter lấy từ gói `@fontsource/inter` (file woff Latin và Vietnamese, vì trình vẽ ảnh không đọc woff2): dấu tiếng Việt hiện đúng. `proxy.ts` bỏ qua `/<locale>/opengraph-image` để next-intl không chuyển hướng. Không cần phương án dự phòng | Một ảnh PNG tĩnh trong `public/` cho cả hai ngôn ngữ |
| S4 | Đọc IP trong server action trên Vercel (`x-forwarded-for`) | Log tạm (không in IP, chỉ in có/không) trên preview. **Kết quả 2026-12-07**: có IP. Log tạm (chỉ 6 ký tự đầu của HMAC) cho thấy `x-forwarded-for` (một địa chỉ), `x-real-ip` và `x-vercel-forwarded-for` (Vercel tự đặt) luôn trùng nhau, nên đọc `x-forwarded-for` là đúng. Hai lần thử wifi và 4G ra cùng nguồn vì laptop dùng mạng chia sẻ từ điện thoại. Log tạm đã gỡ. Không cần phương án dự phòng | Không có IP: dùng nguồn chung `unknown`, chỉ còn giới hạn toàn trang 50/ngày |
| S5 | Gửi email từ Resend ở chế độ thử chỉ tới hộp thư chủ tài khoản | Gửi thử trên preview. **Kết quả 2026-12-07**: email từ preview (wifi và 4G) tới hộp thư chủ tài khoản Resend (`CONTACT_FROM` = `onboarding@resend.dev`), "Trả lời" đúng email khách. Khi có tên miền: xác minh với Resend, đổi `CONTACT_FROM` và `CONTACT_INBOX` (hộp thư chung của Hội Thánh) | Đã biết; ghi trong README, đổi `CONTACT_INBOX` khi có tên miền |

**Lighthouse (điện thoại, production, 2026-12-07)**: `/`, `/vi/give`, `/contact`: Performance 100, Accessibility 100, Best Practices 100, SEO 66. SEO chỉ trượt một mục `is-crawlable` ("trang bị chặn lập chỉ mục"), đúng thiết kế D4 khi còn chữ giữ chỗ; khi `robots.txt` mở sau ngày ra mắt thì đo lại.

## 9. Đối chiếu với spec

| User story | Đáp ứng bởi |
|---|---|
| US1 Trang chủ | D1, mục 2, 5 (trang chủ, `ServiceTimes`) |
| US2 Giới thiệu | D1, mục 5 |
| US3 Giờ nhóm & địa điểm | D1, D12, mục 5 (giờ nhóm) |
| US4 Dâng hiến | D5, mục 4.2, 5 (Dâng hiến), 7 (giải mã QR), S1, S2 |
| US5 Liên hệ | D6–D9, mục 3, 4.1, 5, 7 |
| US6 Chính sách quyền riêng tư | mục 5, footer; nội dung nêu bộ đếm chống spam (HMAC IP, giữ 24 giờ) |
| US7 SEO và chia sẻ | D4, D11, mục 7, S3 |
| US8 Thương hiệu và chất lượng | D10, mục 5, 7 (axe, Lighthouse) |
| Trường hợp biên: thiếu bản dịch | D2 |
| Trường hợp biên: chữ giữ chỗ trước ra mắt | D3, D4 |

## 10. Cần chuẩn bị (hỏi khi tới task)

- **Resend**: một API key **chỉ có quyền gửi** (Sending access), đặt trên Vercel (Production và Preview, đánh dấu Sensitive). Cần ở task gửi email trên preview.
- **`CONTACT_RATE_SECRET`**: chuỗi ngẫu nhiên, đặt trên Vercel. Mình hướng dẫn tạo bằng lệnh ở máy, không gửi qua chat.
- **Nội dung thật và thông tin quỹ**: trước khi ra mắt (spec, mục "Việc cần trước khi ra mắt"); không chặn việc dựng trang.
