# Trang công khai

Ai cũng xem được, không cần đăng nhập. Song ngữ: tiếng Anh ở `/`, tiếng Việt ở `/vi/...`. Hiện chỉ có hai trang (spec mục 1); nội dung nhập ở [Vận hành](van-hanh.md) chưa hiện ra đây.

## Khung trang

- **Header**: logo "VEC" (về trang chủ) và nút đổi ngôn ngữ (English / Tiếng Việt, giữ nguyên trang đang xem). Không có menu.
- **Footer**: tên Hội Thánh và link "Chính sách quyền riêng tư".
- Link "Bỏ qua đến nội dung" hiện khi bấm Tab lần đầu.

## Trang chủ "Sắp ra mắt" (`/`, `/vi`)

Một khối nền xanh navy có họa tiết thập tự mờ, ở giữa: logo, chữ "Sắp ra mắt", tên Hội Thánh (tiêu đề chính), "Trang web mới đang được chuẩn bị", lời mời quay lại sau, khải tượng in nghiêng. Không có nút hay link nào khác.

## Chính sách quyền riêng tư (`/privacy`, `/vi/privacy`)

Các mục: Chúng tôi thu những gì (không gì cả: trang không có biểu mẫu), Cookie, Quyền của bạn, Liên hệ (link email của Hội Thánh).

## Trang không tồn tại

Mọi địa chỉ khác (kể cả `/about`, `/visit`, `/give`, `/contact` cũ) trả về trang "Không tìm thấy trang" có header, footer và link "Về trang chủ".

```mermaid
flowchart LR
    Home["Trang chủ: Sắp ra mắt"] -->|footer| Privacy["Quyền riêng tư"]
    Home -->|"đổi ngôn ngữ"| HomeVi["/vi"]
    Privacy -->|"logo"| Home
    Other["Địa chỉ khác"] --> NotFound["Không tìm thấy trang"] -->|"Về trang chủ"| Home
```
