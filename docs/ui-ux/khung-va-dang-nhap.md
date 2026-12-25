# Đăng nhập và khung trang

## Đăng nhập (`/admin/login`)

Chỉ email đã được mời mới vào được. Có nút đổi ngôn ngữ ngay trên trang.

```mermaid
flowchart TD
    A["Trang đăng nhập"] --> B{"Cách đăng nhập"}
    B -->|Email| C["Nhập email → Gửi mã đăng nhập"]
    C --> D["Màn hình nhập mã 6 số (giống nhau dù email có được mời hay không)"]
    D -->|Mã đúng| OK["Vào Tổng quan /admin"]
    D -->|Mã sai hoặc hết hạn 10 phút| E["Báo lỗi; nút Gửi mã mới, Dùng email khác"]
    E --> D
    C -.->|Hoặc bấm link trong email| OK
    B -->|Google| G["Chọn tài khoản Google"] --> OK
    OK --> F["Lần đầu: trạng thái Đã mời → Đang hoạt động"]
```

- Chưa đăng nhập mà mở trang admin: chuyển về trang đăng nhập.
- **Đăng xuất**: nút ở thanh trên cùng → về trang đăng nhập.

## Khung trang (mọi trang sau khi đăng nhập)

```
┌──────────────┬──────────────────────────────────────────────┐
│ Logo         │ Breadcrumb             ☀/☾  Ảnh+Tên  Đăng xuất │  ← thanh trên
│──────────────│──────────────────────────────────────────────│
│ Tổng quan    │                                              │
│ Lịch         │   Đầu trang: tiêu đề, mô tả, nút của trang   │
│ ▾ Quản lý    │                                              │
│   Tín hữu …  │   Nội dung trang                             │
│ ▸ Vận hành   │                                              │
│ ▸ Đề nghị chi│                                              │
│ ▸ Chức năng  │                                              │
│ ▸ Cài đặt    │                                              │
│──────────────│                                              │
│ Ảnh + Tên    │                                              │
│ EN | VI      │                                              │
│ Phiên bản    │                                              │
└──────────────┴──────────────────────────────────────────────┘
```

- **Menu trái** chia 6 nhóm: (không tiêu đề) Tổng quan, Lịch; **Quản lý**; **Vận hành**; **Đề nghị chi**; **Chức năng**; **Cài đặt** (Quản trị hệ thống, Quản trị viên phụ). Nhóm gập/mở, nhớ trạng thái; nhóm chứa trang đang mở luôn mở. Mục đang xem được tô sáng (kể cả khi ở trang con).
- Nhóm hoặc mục không có quyền: **không hiện**.
- Máy tính màn rộng: nút **Ẩn menu / Hiện menu**. Điện thoại: menu là ngăn kéo (nút "Mở menu").
- **Cuối menu**: ảnh và tên (bấm mở Thông tin cá nhân), nút ngôn ngữ **EN / VI** (lưu vào tài khoản), dòng **Phiên bản**.
- **Thanh trên**: breadcrumb, nút sáng/tối, ảnh và tên, Đăng xuất.
- Khi chuyển trang: thanh tiến trình mảnh trên cùng, mục menu sáng lên ngay khi bấm.

## Trang lỗi

| Trường hợp | Màn hình |
|---|---|
| Địa chỉ không tồn tại | "Không tìm thấy trang" |
| Không có quyền | "Không có quyền truy cập" |
| Chưa đăng nhập | chuyển về đăng nhập |
| Người dùng bị xóa | bị đăng xuất ở lần tải trang tiếp theo |
