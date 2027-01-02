# Vận hành: nội dung cho trang công khai

Mọi người dùng admin xem; mọi chức vụ thêm/sửa/xóa. Nội dung **chưa hiện ra trang công khai** (trang công khai vẫn là "Sắp ra mắt").

## Mẫu chung: song ngữ và lịch đăng

- Tiêu đề/nội dung có ô **tiếng Việt** và **tiếng Anh**; cần ít nhất một.
- **Lịch đăng**: Bản nháp / Đăng ngay / Hẹn giờ (giờ Việt Nam) → nhãn Bản nháp, Đã hẹn giờ, Đã đăng.

## Bài viết, Bài viết mục vụ, Tài nguyên (trang biểu mẫu riêng, có ảnh/file)

```mermaid
flowchart LR
    L["Danh sách"] -->|Thêm| N["Trang thêm: song ngữ, ảnh/file, lịch đăng"] --> L
    L -->|Bấm một dòng| E["Trang sửa"] -->|Lưu| L
    E -->|Xóa, hỏi lại; xóa cả ảnh/file| L
```

- **Bài viết**: loại (Thông báo, Poster, Bài giảng, Nhạc), ảnh bìa; bản nháp ở trên.
- **Bài viết mục vụ** (giới thiệu từng mục vụ cho trang công khai; khác với **Quản lý → Mục vụ**): tên, mô tả, ban phụ trách, thứ tự, ảnh.
- **Tài nguyên**: hai thẻ **Bài giảng** (người giảng, ngày, link https) và **Sách** (tác giả, link, PDF).

## Trang chủ, Giới thiệu, Đến thăm, Liên hệ (`/admin/pages/...`)

Mỗi trang là danh sách **khối nội dung**, thêm/sửa trong popup.

```mermaid
flowchart LR
    P["Trang (ví dụ Giới thiệu)"] -->|"[+]"| A["Popup Thêm khối: tiêu đề, nội dung (Việt, Anh), thứ tự, hiện/ẩn"]
    A -->|Lưu| P
    P -->|"[✎]"| E["Popup Sửa khối"] --> P
    P -->|"[Xóa], hỏi lại"| P
```

- Bảng khối: tên, thứ tự (nhỏ hiện trước), trạng thái (nhãn "Đang ẩn").
- **Đến thăm** có thêm khung **Thông tin Hội Thánh** ở trên (địa chỉ, giờ nhóm, điện thoại, email, link bản đồ, Facebook, YouTube) và nút Lưu. Một bộ duy nhất, sau này dùng cho Đến thăm, Liên hệ và chân trang.

## Sự kiện (`/admin/events`)

Sự kiện công khai, **khác Chương trình** (không hiện ở Chương trình hay Lịch).

- [+] mở popup: tên, mô tả (song ngữ), địa điểm, bắt đầu, kết thúc, **Nổi bật ở trang chủ**, lịch đăng.
- Danh sách mới nhất trước, nhãn Bản nháp / Đã hẹn / Đã đăng và **Nổi bật**; mỗi dòng [✎] (popup), [Xóa].
