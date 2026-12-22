# Trang công khai

Hướng dẫn về trang công khai hiện nay và checklist khi ra mắt trang thật.

## 1. Hiện trạng: "Coming soon"

Theo `docs/specs/spec-structure.md` mục 1, trang công khai chỉ còn:

| Trang                     | Đường dẫn                 | Nội dung                                                                 |
| ------------------------- | ------------------------- | ------------------------------------------------------------------------ |
| Trang chủ ("Coming soon") | `/`, `/vi`                | Logo, tên Hội Thánh, câu "Sắp ra mắt", khải tượng                         |
| Chính sách quyền riêng tư | `/privacy`, `/vi/privacy` | Trang web không thu thập gì (không có biểu mẫu), cookie, email liên hệ  |

Các trang Giới thiệu, Đến thăm, Dâng hiến, Liên hệ (kèm form gửi email) đã bị **xóa** (12/2026), không chỉ ẩn. Header chỉ có logo và nút đổi ngôn ngữ; footer có tên Hội Thánh và link quyền riêng tư. `robots.txt` luôn chặn công cụ tìm kiếm (`src/app/robots.ts`, `allow: false`).

## 2. Nội dung nằm ở đâu

| Loại               | Ở đâu                                                                                                                         |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| Chữ, theo ngôn ngữ | [`messages/en.json`](../../messages/en.json), [`messages/vi.json`](../../messages/vi.json), nhóm `Public`, `Home`, `Privacy` |
| Email liên hệ      | [`src/content/church.ts`](../../src/content/church.ts) (dùng ở trang quyền riêng tư)                                         |

> Chỉ ghi thông tin thật, **công khai**. Repo công khai: mọi thứ commit vào sẽ còn mãi trong lịch sử git.

Sửa qua PR như mọi thay đổi khác. Trên GitHub: mở file, bấm bút chì (Edit) → **Commit changes…** → **Create a new branch** → **Propose changes** → **Create pull request**. Thiếu bản dịch ở một ngôn ngữ thì `pnpm check:i18n` báo lỗi.

## 3. Nội dung cho trang thật sau này

Nội dung trang chủ, Giới thiệu, Đến thăm, Liên hệ, thông tin Hội Thánh (địa chỉ, giờ nhóm, liên hệ dùng ở footer) và sự kiện công khai đã được nhập trong trang quản trị: **Operation → Home Page / About Us / Visit Us / Contact / Events** (spec quyết định 43–49). Khi dựng lại trang công khai, các trang đọc dữ liệu đó (khóa publishable, không session, trong `'use cache'` với `cacheTag`; hành động admin gọi `updateTag`, xem `CLAUDE.md`).

## 4. Checklist ra mắt trang thật

1. Dựng các trang từ dữ liệu admin, đủ hai ngôn ngữ; bản tiếng Anh đã có người duyệt. Thêm đường dẫn mới vào `src/lib/public-pages.ts` (sitemap và test đọc danh sách này).
2. Cập nhật trang quyền riêng tư nếu trang mới thu thập thông tin (ví dụ một form).
3. Mở chặn Google: đổi `allow` trong `src/app/robots.ts` (chỉ cho bản production; khu `/admin` vẫn luôn bị chặn). Sau khi deploy, `https://<địa chỉ>/robots.txt` có `Allow: /`, `sitemap.xml` liệt kê đủ trang.
4. Lighthouse chế độ điện thoại trên production: Accessibility ≥ 95, SEO ≥ 95, Performance ≥ 90.
5. Chia sẻ link trang chủ (cả `/vi`) lên Facebook và Zalo: đúng ảnh và tiêu đề. Facebook còn hiện bản cũ thì dùng [Sharing Debugger](https://developers.facebook.com/tools/debug/) → Scrape Again.
6. Đăng ký trang với Google Search Console và gửi `sitemap.xml`.
7. Khi có tên miền riêng: gắn tên miền trên Vercel (địa chỉ trang tự theo, xem `src/lib/site-url.ts`), cập nhật Site URL và Redirect URLs của Supabase production ([`deployment.md`](deployment.md) mục 5), rồi làm lại bước 3–6.
