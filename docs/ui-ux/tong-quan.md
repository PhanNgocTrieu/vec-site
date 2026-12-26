# Tổng quan, Lịch, Thông tin cá nhân

## Tổng quan (`/admin`)

Trang đầu tiên sau khi đăng nhập. Mọi người dùng thấy; nội dung theo quyền.

Bố cục từ trên xuống:

1. **Lời chào** theo buổi kèm tên.
2. **Thẻ số liệu** (bấm để mở mục): Tín hữu đang sinh hoạt, Ban ngành, Nhóm nhỏ, Chương trình đang diễn ra.
3. **Thao tác nhanh**: Thêm người (ai sửa được tín hữu), Mời người dùng (Quản trị hệ thống, Quản trị viên phụ), Thông tin cá nhân (mọi người).
4. **Chờ duyệt**: số đề nghị chi đang chờ → Đề nghị chi.
5. **Chương trình sắp tới**: đang diễn ra hoặc bắt đầu trong 2 tháng tới, gần nhất trước, có trạng thái; cuộn khi nhiều; bấm mở chương trình.
6. **Quỹ**: số dư từng quỹ, thu/chi tháng này, biểu đồ thu chi 6 tháng.

```mermaid
flowchart LR
    D["Tổng quan"] --> S["Thẻ số liệu"] --> M["Trang mục tương ứng"]
    D --> Q["Thao tác nhanh"] --> P["Thêm người / Mời người dùng / Thông tin cá nhân"]
    D --> W["Chờ duyệt"] --> I["Đề nghị chi"]
    D --> U["Chương trình sắp tới"] --> PR["Trang chương trình"]
    D --> F["Quỹ"] --> FI["Tài chính"]
```

## Lịch (`/admin/calendar`)

Chỉ xem, không sửa trên lịch.

- Lưới tháng: **chương trình** (hiện ở mọi ngày nó kéo dài) và **giờ nhóm hằng tuần** của ban ngành, nhóm nhỏ, phân biệt bằng loại.
- Nút Tháng trước / Tháng sau / Tháng này; hôm nay được đánh dấu.

```mermaid
flowchart LR
    C["Một mục trên lịch"] -->|Bấm một lần| V["Hiện chi tiết bên dưới, có link Mở chương trình"]
    C -->|Bấm đúp| O["Mở trang của mục: chương trình, ban ngành hoặc nhóm nhỏ"]
```

## Thông tin cá nhân (`/admin/account`)

Mở bằng tên ở cuối menu hoặc Thao tác nhanh. Bốn khung:

| Khung | Làm gì |
|---|---|
| Thông tin của tôi | Sửa thông tin cơ bản của hồ sơ tín hữu gắn với tài khoản, gồm **Họ tên** (cũng là tên hiện trên trang quản trị) |
| Ảnh của tôi | Chọn ảnh (cắt vuông), đổi, xóa (hỏi lại); không có ảnh thì hiện chữ cái đầu |
| Thiết lập tài khoản | Ngôn ngữ; xem chức vụ, nhiệm vụ |
| Đổi email | Email mới → mã 6 số gửi tới email mới → nhập mã |
