# Sửa nội dung trang công khai

Hướng dẫn cho người sửa nội dung trang công khai (không cần biết code) và checklist trước khi ra mắt.

Nội dung trang công khai hiện nằm trong repo và được sửa **qua PR**. Bài viết, mục vụ và tài nguyên nhập ở trang quản trị sẽ được hiển thị trên trang công khai ở giai đoạn sau (`docs/specs/spec-structure.md`, quyết định 17).

## Mục lục

1. [Nội dung nằm ở đâu](#1-nội-dung-nằm-ở-đâu)
2. [Sửa trên GitHub, không cần cài gì](#2-sửa-trên-github-không-cần-cài-gì)
3. [Đổi hoặc thêm một giờ nhóm](#3-đổi-hoặc-thêm-một-giờ-nhóm)
4. [Thêm một quỹ dâng hiến](#4-thêm-một-quỹ-dâng-hiến)
5. [Xem còn thiếu gì](#5-xem-còn-thiếu-gì)
6. [Checklist ra mắt](#6-checklist-ra-mắt)

## 1. Nội dung nằm ở đâu

| Loại                           | Ở đâu                                                                                                                                                   | Ví dụ                                                                           |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Chữ, theo ngôn ngữ             | [`messages/en.json`](../../messages/en.json) và [`messages/vi.json`](../../messages/vi.json), mỗi trang một nhóm (`Home`, `About`, `Visit`, `Give`, `Contact`, `Privacy`) | Câu chuyện, niềm tin, phần "Lần đầu đến", tên buổi nhóm, tên và mô tả quỹ       |
| Thông tin có cấu trúc, viết một lần | [`src/content/church.ts`](../../src/content/church.ts), [`src/content/giving.ts`](../../src/content/giving.ts)                                              | Giờ nhóm, địa chỉ, email, điện thoại, mạng xã hội, tài khoản dâng hiến          |

> Chỉ ghi thông tin thật, **công khai**. Repo công khai: mọi thứ commit vào sẽ còn mãi trong lịch sử git.

**Sự kiện** thì không sửa trong repo: nhập ở trang quản trị (`/admin/events`), hiện ở `/events` và `/vi/events`, mỗi sự kiện ở `/events/<địa-chỉ>` (không có đăng ký tham dự). Trang là trang tĩnh: lưu sự kiện trong admin thì trang cập nhật ngay; sự kiện đã qua tự rời danh sách trong vòng một giờ. Bước build đọc sự kiện từ Supabase, nên Supabase phải chạy khi build.

## 2. Sửa trên GitHub, không cần cài gì

Cần một tài khoản GitHub có quyền ghi trên repo (người quản trị repo mời vào: Settings → Collaborators).

1. Mở file trên GitHub, bấm biểu tượng bút chì (Edit).
2. Sửa, rồi bấm **Commit changes…** → chọn **Create a new branch** → **Propose changes** → **Create pull request**.
3. Chờ CI "Lint, test and build" xanh. CI đỏ thì mở chi tiết: lỗi thường nói rõ dòng nào sai (thiếu bản dịch, giờ sai định dạng...).
4. Xem bản preview (link trong PR, chỉ người có quyền Vercel của dự án mở được), rồi người có quyền merge PR. Sau khi merge, production tự cập nhật sau vài phút.

## 3. Đổi hoặc thêm một giờ nhóm

Trong `src/content/church.ts`, mục `serviceTimes`:

```ts
{
    id: "sunday-service",     // chữ thường, không dấu, nối bằng gạch ngang; không đổi id đang dùng
    weekday: 0,               // 0 = Chủ nhật, 1 = Thứ hai ... 6 = Thứ bảy
    time: "15:00",            // giờ Việt Nam, dạng 24 giờ HH:mm
    endTime: "17:00",         // không bắt buộc; phải sau time
    language: "bilingual",    // "en", "vi" hoặc "bilingual"
},
```

- Đổi giờ: chỉ sửa `time`, `endTime`, `weekday` hoặc `language`.
- Thêm buổi mới: thêm một khối như trên với `id` mới, **và** thêm tên buổi đó vào cả hai file messages, nhóm `Visit.services`, ví dụ `"friday-prayer": "Friday Prayer"` trong `en.json` và `"friday-prayer": "Cầu nguyện tối thứ Sáu"` trong `vi.json`. Thiếu tên ở một ngôn ngữ thì `pnpm check:i18n` báo lỗi.
- Giờ nhóm tự hiện ở trang chủ, trang Giờ nhóm, footer và dữ liệu cho Google.

## 4. Thêm một quỹ dâng hiến

1. Trong `src/content/giving.ts`, thêm vào danh sách `funds` (hoặc bỏ dấu `//` ở mẫu có sẵn rồi điền):

    ```ts
    {
        id: "missions",                // trùng với tên trong messages (bước 2)
        bankBin: "970422",             // mã BIN NAPAS 6 số của ngân hàng (ví dụ 970422 là MB)
        bankName: "MB Bank",
        accountNumber: "0123456789",   // chỉ số, hoặc chữ in hoa và số với tài khoản số đẹp
        accountHolder: "HOI THANH ...",// đúng như ngân hàng hiện: in hoa, không dấu
        transferNote: "TRUYEN GIAO",   // nội dung chuyển khoản điền sẵn: in hoa, không dấu, tối đa 25 ký tự
    },
    ```

2. Tên và mô tả của quỹ ở nhóm `Give.funds.<id>` trong cả `en.json` và `vi.json`. Ba quỹ tự trị (`self-support`), truyền giáo (`missions`), nhân sự (`staff`) đã có sẵn.
3. Trước khi merge, **kiểm tra mã QR bằng app ngân hàng thật**: mở trang Dâng hiến trên bản preview, quét mã (và thử lưu ảnh QR rồi quét từ ảnh) trên một iPhone và một Android. App phải điền đúng ngân hàng, số tài khoản, tên chủ tài khoản và nội dung chuyển khoản. Chỉ app ngân hàng xác nhận được tài khoản là thật.
4. Mã QR được tạo lúc build, không cần tạo hay tải ảnh lên.

Một tài khoản dùng cho nhiều quỹ thì mỗi quỹ phải có `transferNote` khác nhau (test chặn nếu trùng).

## 5. Xem còn thiếu gì

`pnpm check:launch` liệt kê những chỗ còn chữ giữ chỗ `[Content needed]`/`[Cần nội dung]`, địa chỉ chưa đầy đủ (`addressComplete: false`) hay chưa có quỹ. CI chạy lệnh này ở dạng chỉ cảnh báo; danh sách cũng nằm trong log CI của mỗi PR.

## 6. Checklist ra mắt

Trang đang chạy ở `https://vec-site.vercel.app` nhưng **chặn Google** (`robots.txt`) cho tới khi nội dung đủ. Việc mở chặn là tự động: một bản production mà `pnpm check:launch` qua thì `robots.txt` cho phép lập chỉ mục (khu `/admin` vẫn luôn bị chặn).

1. `pnpm check:launch` báo "Ready to launch": đủ nội dung hai ngôn ngữ (niềm tin cơ bản...), địa chỉ đầy đủ và `addressComplete: true`, có ít nhất một quỹ thật. Bản tiếng Anh đã có người duyệt.
2. Mỗi quỹ đã quét thử bằng app ngân hàng trên iPhone và Android ([mục 4](#4-thêm-một-quỹ-dâng-hiến)).
3. Form liên hệ gửi tới hộp thư chung của Hội Thánh: khi có tên miền, xác minh tên miền với Resend, đổi `CONTACT_FROM` và `CONTACT_INBOX` trên Vercel, redeploy, gửi thử một tin trên production.
4. Sau khi deploy: `https://<địa chỉ>/robots.txt` có `Allow: /`; `sitemap.xml` liệt kê đủ trang.
5. Lighthouse chế độ điện thoại trên production: Accessibility ≥ 95, SEO ≥ 95, Performance ≥ 90.
6. Chia sẻ link trang chủ (cả `/vi`) lên Facebook và Zalo: đúng ảnh và tiêu đề. Facebook còn hiện bản cũ thì dùng [Sharing Debugger](https://developers.facebook.com/tools/debug/) → Scrape Again.
7. Đăng ký trang với Google Search Console và gửi `sitemap.xml`.
8. Khi có tên miền riêng: gắn tên miền trên Vercel (địa chỉ trang tự theo, xem `src/lib/site-url.ts`), cập nhật Site URL và Redirect URLs của Supabase production ([`docs/guides/deployment.md`](deployment.md) mục 5), rồi làm lại bước 4–7.
