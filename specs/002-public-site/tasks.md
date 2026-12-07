# 002: Trang công khai: Tasks

> Spec: [spec.md](spec.md) · Plan: [plan.md](plan.md) (cả hai đã duyệt)
> Cập nhật: 2026-12-06

## Cách dùng

- Làm theo thứ tự. Mỗi task là một PR nhỏ.
- Chỉ đánh dấu `[x]` khi tiêu chí hoàn thành đạt và test liên quan chạy qua.
- Phát hiện spec hoặc plan sai: dừng, sửa tài liệu trước.
- **Cần** cho biết dịch vụ bên ngoài task phụ thuộc. Không ghi nghĩa là chỉ cần máy local (Docker đang chạy).
- Trang dùng chữ giữ chỗ `[Content needed]` / `[Cần nội dung]` cho đến khi có nội dung thật (plan D3). Nội dung thật và thông tin quỹ thêm bằng PR riêng bất cứ lúc nào, không chờ task.

## Chuẩn bị dịch vụ theo thời điểm

| Khi bắt đầu | Bạn cần chuẩn bị |
|---|---|
| T002 | Không cần gì thêm: ảnh QR thật đã ở `private/vietqr-reference.png` (chỉ ở máy). Cuối task: quét thử một mã bằng app ngân hàng |
| T012 | Resend: một API key **chỉ có quyền gửi** (Sending access). Một chuỗi bí mật cho `CONTACT_RATE_SECRET` (mình hướng dẫn tạo ở máy). Đặt cả hai trên Vercel, không gửi qua chat |
| Trước ra mắt (Mốc A) | Nội dung thật hai ngôn ngữ, thông tin quỹ dâng hiến, hộp thư nhận liên hệ (spec, mục "Việc cần trước khi ra mắt") |

---

## A. Nền nội dung và VietQR

- [x] **T001: Mô hình nội dung và kiểm tra bản dịch**
  - `src/content/church.ts` (địa chỉ, giờ nhóm, liên hệ, mạng xã hội) và `src/content/giving.ts` (danh sách quỹ, bắt đầu **rỗng**), mỗi file có schema zod (plan D1, 4.2: nội dung chuyển khoản in hoa không dấu, ≤ 25 ký tự). Giá trị chưa biết là chữ giữ chỗ.
  - Namespace messages mới `PublicNav`, `Home`, `About`, `Visit`, `Give`, `Contact`, `Privacy`, `Seo` trong `en.json` và `vi.json` (khung, chữ giữ chỗ).
  - `scripts/check-i18n.mts`: lỗi khi `vi.json` thiếu key thuộc namespace công khai; admin vẫn cảnh báo (D2).
  - `scripts/check-launch.mts` + `pnpm check:launch`: lỗi nếu còn chữ giữ chỗ hoặc danh sách quỹ rỗng (D3). CI chạy ở dạng chỉ cảnh báo.
  - **Hoàn thành khi**: unit test schema `church.ts`, `giving.ts`; unit test `check:i18n` (thiếu key công khai → lỗi, thiếu key admin → cảnh báo) và `check:launch` (chữ giữ chỗ, quỹ rỗng); CI có bước `check:launch` không làm đỏ job.
  - Xong 2026-12-06. `src/content/placeholder.ts`, `church.ts`, `giving.ts` (rỗng), `launch.ts` (`launchProblems()`, dùng lại cho robots ở T010). Khung messages cho các namespace mới; chữ giữ chỗ chỉ ở những chỗ cần nội dung của Hội Thánh (câu chuyện, niềm tin, lần đầu đến, mô tả SEO). Hiện `check:launch` liệt kê 13 mục. 176 unit test qua.

- [x] **T002: Spike VietQR (S1)**
  - `src/lib/vietqr.ts`: `buildVietQr`, `parseVietQr`, CRC16-CCITT (plan 4.2). Thêm `qrcode` (dependency); `jsqr`, `pngjs` (devDependency), bản ổn định mới nhất.
  - `fake-data/fixtures/giving.ts`: hai quỹ giả (số tài khoản giả rõ ràng).
  - `scripts/check-vietqr-reference.mts` (chỉ chạy ở máy, không chạy trong CI): giải mã `private/vietqr-reference.png`, dựng lại bằng `buildVietQr` từ BIN và số tài khoản đọc được, so hai chuỗi; chỉ in "khớp" hoặc trường nào khác, **không in số tài khoản**. Không có file thì báo và thoát.
  - Tạo một mã có nội dung chuyển khoản (ra thư mục `private/`) để bạn quét bằng app ngân hàng.
  - Ghi kết quả vào plan mục 8, S1 (kể cả khi phải chọn phương án dự phòng).
  - **Hoàn thành khi**: unit test CRC với chuỗi mẫu, dựng rồi đọc lại, PNG giải mã ra đúng chuỗi cho mọi quỹ giả; script so ảnh thật báo khớp; bạn quét mã có nội dung chuyển khoản, app điền đúng tài khoản và nội dung.
  - Xong 2026-12-06. `src/lib/vietqr.ts`, `src/lib/vietqr-image.ts`, `pnpm check:vietqr-reference`. So với mã thật của MB: các trường tài khoản giống hệt; `62` khác theo dự kiến (MB thêm mã tham chiếu riêng). Tài khoản MB có thể là tài khoản đặt tên (chữ in hoa và số): schema quỹ nhận cả chữ. Bạn quét mã có nội dung `VEC TEST QR` bằng app ngân hàng: điền đúng. 15 unit test mới (191 tổng).

## B. Khung trang và các trang nội dung

- [x] **T003: Menu, footer, trang 404**
  - `PublicHeader` thêm `PublicNav` (desktop) và `MobileNav` (dùng `Sheet`), `aria-current="page"` (D10). `PublicFooter`: địa chỉ, giờ nhóm gọn, email, điện thoại, mạng xã hội, link Chính sách (từ `church.ts`). Trang 404 có menu.
  - **Hoàn thành khi**: e2e desktop và điện thoại: menu mở, đóng, dùng được bằng bàn phím, đúng `aria-current`, hai ngôn ngữ; footer có link Chính sách trên mọi trang; trang vẫn tĩnh (build báo `/[locale]` là trang tĩnh).
  - Xong 2026-12-06. `PublicNav` (thanh và danh sách), `MobileNav` (Sheet, bên phải), `nav-links.ts`; footer ba cột; `src/lib/service-times.ts` (giờ nhóm theo giờ Việt Nam, dùng lại ở T004). Chữ giữ chỗ hiện theo ngôn ngữ trang (`placeholderFor`). Build: `/en`, `/vi` vẫn tĩnh. 200 unit, e2e bản build 192 qua.

- [x] **T004: Trang chủ và trang Giờ nhóm & địa điểm**
  - Component `ServiceTimes` (dạng đầy đủ và gọn), định dạng giờ theo ngôn ngữ, múi giờ `Asia/Ho_Chi_Minh`. Trang chủ thay trang tạm của 001 (US1). Trang `/visit`: giờ nhóm, địa chỉ, link Google Maps (D12), phần "Lần đầu đến" (US3). Metadata và `localeAlternates()` cho mỗi trang.
  - **Hoàn thành khi**: unit test định dạng giờ (`9:00 AM` / `9:00`) và link Maps; e2e: trang chủ và `/visit` hiện cùng giờ nhóm, các nút dẫn đúng trang, hai ngôn ngữ, chuyển ngôn ngữ giữ trang, không có thanh cuộn ngang ở 360px.
  - Xong 2026-12-06. `ServiceTimes` (gọn và đầy đủ) dùng ở trang chủ, `/visit`, footer. Tên buổi nhóm ở `Visit.services.<id>` (unit test: mọi buổi trong `church.ts` có tên ở hai ngôn ngữ). Bỏ namespace `Seo` rỗng: mô tả trang chủ là câu khải tượng, mỗi trang có `description` riêng. Kèm sửa hai test chập chờn: `titles.spec.ts`, `invite.spec.ts` (tìm dòng theo email). 206 unit, e2e bản build 200 qua. Nội dung đầu tiên (bạn cung cấp 2026-12-06): buổi nhóm Chủ nhật 15:00–17:00 song ngữ (thêm `endTime`, hiển thị dạng khoảng giờ), địa chỉ tạm "Đà Nẵng" (`addressComplete: false`: không có link Maps, `check:launch` nhắc), đoạn "Lần đầu đến thăm". Chỗ còn thiếu ghi `TODO(content)` trong `church.ts`. Header: cạnh logo chỉ ghi "VEC" (tên đầy đủ vẫn cho trình đọc màn hình).

- [x] **T005: Trang Giới thiệu và Chính sách quyền riêng tư**
  - `/about` (câu chuyện, tầm nhìn, niềm tin cơ bản; không có danh sách hay ảnh người) (US2). `/privacy` (dữ liệu form liên hệ, mục đích, nơi nhận, thời gian giữ, cách yêu cầu xóa, bộ đếm chống spam HMAC IP giữ 24 giờ, không cookie theo dõi) (US6).
  - **Hoàn thành khi**: e2e hai trang ở hai ngôn ngữ (tiêu đề, `<html lang>`, hreflang, nội dung chính có mặt).
  - Xong 2026-12-06. Hai trang tĩnh; `tests/e2e/about-privacy.spec.ts` (tiêu đề, `lang`, hreflang, đủ các mục h2 theo thứ tự, mười giá trị cốt lõi, không ảnh, link footer, chuyển ngôn ngữ giữ trang). Niềm tin cơ bản và email liên hệ còn chữ giữ chỗ. Chính sách là bản nháp chờ duyệt câu chữ.

- [x] **T006: Trang Dâng hiến**
  - `/give`: `FundCard` (tên, mô tả, ảnh QR PNG data URI có `alt`, ngân hàng, số tài khoản, chủ tài khoản, nội dung chuyển khoản), `CopyButton` (vùng `aria-live` "Đã sao chép"), nút tải ảnh QR, lời nhắc chống lừa đảo. Danh sách rỗng: thông báo "sẽ sớm cập nhật", không có tài khoản nào (US4).
  - Danh sách quỹ qua một hàm: quỹ giả chỉ khi `E2E_FAKE_FUNDS=1` và không có `VERCEL_ENV` (S2). Ghi kết quả S2 vào plan.
  - **Hoàn thành khi**: unit test: hàm chọn danh sách quỹ không bao giờ trả quỹ giả khi có `VERCEL_ENV`; mọi quỹ thật (nếu có) giải mã QR khớp chữ trên thẻ; e2e với quỹ giả: thẻ đủ thông tin, sao chép báo "Đã sao chép", hai ngôn ngữ; e2e bản build thường: trạng thái rỗng.
  - Xong 2026-12-07. `selectFunds` (`src/content/give-funds.ts`); CI build và chạy e2e với `E2E_FAKE_FUNDS=1` (thẻ quỹ, QR giải ra khớp chữ, sao chép); trạng thái rỗng kiểm ở bản build thường (test tự bỏ qua khi có quỹ giả). Ảnh QR trong hàm `"use cache"`. Tên và mô tả ba quỹ thật (`self-support`, `missions`, `staff`) có trong messages; quỹ giả dùng hai mã đầu. Chờ thông tin ngân hàng. 215 unit.

## C. Form liên hệ

- [x] **T007: Bảng chống spam `contact_rate_limit`**
  - Migration: bảng, index, RLS bật không có policy, thu hồi quyền `anon`/`authenticated`; hàm `contact_attempt`, `contact_mark_sent` (plan 3.1, 3.3), chỉ `service_role` gọi được. `pnpm db:types`.
  - **Hoàn thành khi**: pgTAP `11-contact-rate-limit.test.sql`: RLS bật, `anon` và `authenticated` không đọc, ghi, gọi hàm được; `ok`, `duplicate`, `limited` (5/giờ mỗi nguồn, 50/ngày toàn trang); dòng cũ hơn 24 giờ bị xóa.
  - Xong 2026-12-07. Migration `20261207090000_contact_rate_limit.sql`; pgTAP 19 test (toàn bộ 256 qua). Khóa `pg_advisory_xact_lock` chung cho cả bảng thay vì theo nguồn (chặt hơn, giữ đúng cả giới hạn 50/ngày); plan 3.3 đã sửa theo.

- [x] **T008: Gửi email và nội dung email liên hệ**
  - `src/lib/email.ts` (`sendEmail()`, server-only): Resend HTTP API khi có `RESEND_API_KEY`, Mailpit send API khi có `MAILPIT_URL` (D7). `src/lib/validation/contact.ts` (schema form). `src/lib/contact.ts`: HMAC nguồn, dựng email văn bản thuần (tiêu đề bỏ xuống dòng, ghi ngôn ngữ người gửi). `pnpm env:local` ghi `MAILPIT_URL`, `CONTACT_INBOX`, `CONTACT_FROM`, `CONTACT_RATE_SECRET` cho local; `.env.example` cập nhật; CI có các biến này.
  - **Hoàn thành khi**: unit test schema (thiếu trường, email sai, quá dài, chưa đồng ý), dựng email, chọn cách gửi theo biến; test `server-only` có `email.ts`, `contact.ts`; không có biến mới nào mang tiền tố `NEXT_PUBLIC_`.
  - Xong 2026-12-07. `tests/unit/contact.test.ts` (16 test); Mailpit send API thử bằng địa chỉ giả. Mailpit không bao giờ dùng trên Vercel (`chooseTransport`). Địa chỉ giả ở `fake-data/fixtures/contact.ts`. 231 unit.

- [x] **T009: Trang Liên hệ và server action**
  - `/contact`: thông tin liên hệ và `ContactForm` (react-hook-form + zod, `useActionState`, lỗi theo trường qua `aria-describedby`, giữ nội dung khi lỗi). `contact/actions.ts` theo plan 4.1: bẫy, thời gian tối thiểu, `contact_attempt`, gửi, `contact_mark_sent`, log chỉ một dòng không có dữ liệu khách (US5).
  - **Hoàn thành khi**: e2e: lỗi theo trường bằng ngôn ngữ trang; gửi thành công → một email trong Mailpit đúng hộp thư nhận, `reply_to` là email khách, văn bản thuần, có ngôn ngữ người gửi; bấm hai lần chỉ một email; ô bẫy có chữ → báo thành công nhưng không có email; vượt giới hạn → thông báo "gửi quá nhiều lần"; dịch vụ email lỗi → báo lỗi, giữ nội dung.
  - Xong 2026-12-07. e2e `contact.spec.ts` (11 test, Mailpit); "dịch vụ email lỗi" kiểm bằng unit test của server action (`contact-action.test.ts`) vì e2e không làm hỏng được Mailpit. Form dùng mẫu `handleSubmit` + `useTransition` như các form admin (không dùng `useActionState`). Project Playwright `setup` xóa bộ đếm chống spam trên Supabase local trước mỗi lần chạy.

## D. SEO và chất lượng

- [x] **T010: Sitemap, robots, ảnh chia sẻ, dữ liệu có cấu trúc**
  - `src/app/sitemap.ts`, `src/app/robots.ts` (D4), `robots: noindex` cho admin, `opengraph-image.tsx` theo ngôn ngữ (S3, ghi kết quả vào plan), JSON-LD `Church` trên trang chủ, tiêu đề và mô tả riêng cho mỗi trang (US7).
  - **Hoàn thành khi**: unit test robots (chặn khi không phải production hoặc còn chữ giữ chỗ); e2e: `sitemap.xml` có mọi trang hai ngôn ngữ kèm hreflang, `robots.txt`, admin có `noindex`, mỗi trang có `og:image` mở được, JSON-LD đọc được và có giờ nhóm.
  - Xong 2026-12-07. `src/lib/seo.ts` (`allowIndexing`, `robotsFor`, `churchJsonLd`, `jsonLdScript`), `src/lib/public-pages.ts`, `src/app/robots.ts` (kiểm quỹ thật, không phải quỹ giả của e2e), `src/app/sitemap.ts`, `opengraph-image.tsx` (S3: ● sinh lúc build, font từ `@fontsource/inter`), `og:site_name`/`og:locale` ở layout công khai. robots khi cho phép vẫn chặn `/admin`. Tiêu đề và mô tả riêng từng trang đã có từ T004–T009. 10 unit test mới (247 tổng); `tests/e2e/seo.spec.ts` 5 test; toàn bộ e2e trên bản build 233 qua.

- [x] **T011: Kiểm tra truy cập và hiển thị**
  - Thêm `@axe-core/playwright`; e2e quét a11y mọi trang công khai hai ngôn ngữ (desktop và điện thoại); kiểm tra không có thanh cuộn ngang ở 360px trên mọi trang; sửa lỗi tìm thấy (US8).
  - **Hoàn thành khi**: e2e axe không có vi phạm mức serious/critical; e2e 360px qua cho mọi trang.
  - Xong 2026-12-07. `tests/e2e/a11y.spec.ts`: axe (WCAG 2.1 A, AA) trên 6 trang × 2 ngôn ngữ và trang 404, ở desktop và điện thoại; thêm menu điện thoại đang mở và form Liên hệ đang báo lỗi. Không tìm thấy vi phạm nào (kể cả mức nhẹ), nên không phải sửa giao diện. Test 360px chuyển từ `home-visit.spec.ts` sang đây, áp cho mọi trang. Toàn bộ e2e trên bản build 263 qua.

## E. Preview, production và tài liệu

- [x] **T012: Đưa lên preview và production**
  - Đặt `RESEND_API_KEY`, `CONTACT_INBOX`, `CONTACT_FROM`, `CONTACT_RATE_SECRET` trên Vercel (Production và Preview). `supabase db push` migration T007 lên staging; production qua workflow deploy.
  - Trên preview: gửi liên hệ tới hộp thư của bạn (S5), kiểm tra đọc IP (S4, ghi kết quả vào plan). Trên production: `robots.txt` đang chặn (còn chữ giữ chỗ), các trang mở được.
  - Kiểm tra tay: lưu ảnh QR trên iPhone và Android (quỹ giả trên máy hoặc quỹ thật nếu đã có), chia sẻ link lên Facebook và Zalo, Lighthouse điện thoại trên production (Accessibility ≥ 95, SEO ≥ 95, Performance ≥ 90).
  - **Hoàn thành khi**: email liên hệ từ preview tới hộp thư của bạn; số Lighthouse ghi vào plan; các kiểm tra tay đạt.
  - **Cần**: Vercel, Resend, Supabase staging và production.
  - Xong 2026-12-07. Bạn đặt 4 biến trên Vercel (Production và Preview, Sensitive). Migration T007 đẩy lên staging; production đã có từ deploy của PR #19. Preview: email liên hệ tới hộp thư, trả lời đúng email khách (S5); đọc được IP (S4, kết quả trong plan). Production: `robots.txt` chặn, mọi trang và ảnh chia sẻ mở được. Facebook và Zalo hiện đúng ảnh, tiêu đề. Lighthouse điện thoại: 100/100/100, SEO 66 chỉ vì đang chặn lập chỉ mục (plan mục 8). **Hoãn**: lưu ảnh QR trên iPhone và Android, làm khi có thông tin ngân hàng thật (cùng lúc thêm quỹ, trước ra mắt).

- [x] **T013: Tài liệu**
  - README: biến môi trường mới, cách thay nội dung và thêm quỹ (sửa `src/content/`, messages, chạy `check:launch`), checklist ra mắt. `CLAUDE.md` mục Commands: `check:launch`, script so QR. Roadmap: trạng thái 002.
  - **Hoàn thành khi**: README đủ để Ban Media hoặc developer khác đổi một giờ nhóm và thêm một quỹ qua PR; tài liệu khớp code.
  - Xong 2026-12-07. README: mục 9 (sửa nội dung qua PR, kể cả sửa ngay trên GitHub; đổi giờ nhóm; thêm quỹ và quét thử QR bằng app ngân hàng; `check:launch`), mục 10 (checklist ra mắt, `robots.txt` tự mở), biến liên hệ trên Vercel và chế độ thử của Resend. `CLAUDE.md` đã có `check:launch` và `check:vietqr-reference` từ T001–T002. Roadmap: `002` xong. Kiểm tra lại với code: các trường `serviceTimes`, `fundSchema`, test tên buổi nhóm và tên quỹ ở hai ngôn ngữ, điều kiện mở `robots.txt`.

---

## Đối chiếu user story

| User story | Tasks |
|---|---|
| US1 Trang chủ | T001, T004 |
| US2 Giới thiệu | T005 |
| US3 Giờ nhóm & địa điểm | T001, T004 |
| US4 Dâng hiến | T001, T002, T006, T012 |
| US5 Liên hệ | T007, T008, T009, T012 |
| US6 Chính sách quyền riêng tư | T005 |
| US7 SEO và chia sẻ | T010, T012 |
| US8 Thương hiệu và chất lượng | T003, T011, T012 |
