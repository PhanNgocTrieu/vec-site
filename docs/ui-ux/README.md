# UI & UX của trang quản trị

> **Đọc dễ nhất:** mở file [`index.html`](index.html) trong thư mục này bằng trình duyệt (bấm đúp). Một trang có mục lục bên trái, sơ đồ được vẽ thành hình (cần mạng để vẽ sơ đồ; không có mạng thì sơ đồ hiện dạng chữ).

Bản mô tả giao diện bằng chữ và sơ đồ luồng: **mỗi màn hình có gì, ai thấy, bấm vào đâu thì đi tới đâu**. Dùng để chủ dự án, người phát triển mới, tester hay người thiết kế nhìn vào là hiểu hệ thống hoạt động thế nào, không cần mở code hay chụp màn hình.

- Sơ đồ viết bằng Mermaid (chữ), GitHub tự vẽ thành hình khi mở file.
- Quy tắc nghiệp vụ chi tiết (giới hạn ký tự, điều kiện hợp lệ): [`docs/testing/dac-ta-chuc-nang.md`](../testing/dac-ta-chuc-nang.md). Quyết định gốc: [`docs/specs/spec-structure.md`](../specs/spec-structure.md).

## Quy tắc cập nhật

Mọi thay đổi giao diện (trang mới, nút mới, đổi luồng, đổi bố cục, đổi tên hiển thị) **cập nhật file `.md` tương ứng ở đây trong cùng PR**, rồi chạy `pnpm docs:ui` để sinh lại `index.html` (không sửa `index.html` bằng tay). Tài liệu này phải luôn khớp với giao diện trên `develop`.

## Mục lục

| File | Nội dung |
|---|---|
| [nguyen-tac.md](nguyen-tac.md) | Người dùng, nguyên tắc UX, các mẫu giao diện dùng chung, màu, chữ, điện thoại, ngôn ngữ |
| [khung-va-dang-nhap.md](khung-va-dang-nhap.md) | Đăng nhập, khung trang (menu, thanh trên), trang lỗi |
| [tong-quan.md](tong-quan.md) | Dashboard, Lịch, Thông tin cá nhân |
| [tin-huu.md](tin-huu.md) | Tín hữu (danh sách, hồ sơ, cột mốc), Ban lãnh đạo |
| [chuong-trinh.md](chuong-trinh.md) | Chương trình (Programs): timing chart, danh sách, trang chương trình, khung chương trình, công việc |
| [tai-chinh.md](tai-chinh.md) | Tài chính (Tổng quan, Báo cáo, Cài đặt), Đề nghị chi |
| [nhom-va-tai-lieu.md](nhom-va-tai-lieu.md) | Ban ngành, Nhóm nhỏ, Tài liệu |
| [van-hanh.md](van-hanh.md) | Bài viết, Mục vụ, Tài nguyên, Trang công khai, Sự kiện |
| [chuc-nang-va-cai-dat.md](chuc-nang-va-cai-dat.md) | Chức năng (danh mục), Cài đặt → Người dùng |
| [trang-cong-khai.md](trang-cong-khai.md) | Trang công khai: "Sắp ra mắt", quyền riêng tư, trang lỗi |

## Ký hiệu

- **[+]** nút thêm hình dấu cộng ở góc phải khung danh sách; **[✎]** nút bút chì (sửa); **[Xóa]** nút xóa có hộp hỏi lại.
- **Popup**: cửa sổ nổi trên trang, đóng bằng X, Esc hoặc khi lưu xong.
- "Quản lý" = người có quyền sửa của mục đó; "Xem" = chỉ đọc (không thấy nút sửa).

## Bản đồ trang

```mermaid
flowchart LR
    Login["Đăng nhập /admin/login"] --> Dash["Tổng quan /admin"]
    Dash --> Cal["Lịch"]
    Dash --> Acc["Thông tin cá nhân"]
    Dash --> QL["Quản lý"]
    Dash --> VH["Vận hành"]
    Dash --> DN["Đề nghị chi"]
    Dash --> CN["Chức năng"]
    Dash --> CD["Cài đặt"]
    QL --> People["Tín hữu"]
    QL --> Leaders["Ban lãnh đạo"]
    QL --> Fin["Tài chính"]
    QL --> Dep["Ban ngành"]
    QL --> Prog["Chương trình"]
    QL --> Cell["Nhóm nhỏ"]
    QL --> Docs["Tài liệu"]
    VH --> Posts["Bài viết"]
    VH --> Min["Mục vụ"]
    VH --> Res["Tài nguyên"]
    VH --> Pages["Trang chủ, Giới thiệu, Đến thăm, Liên hệ"]
    VH --> Ev["Sự kiện"]
    CN --> Roles["Vai trò"]
    CN --> DepCat["Danh mục ban ngành"]
    CN --> DocTypes["Loại tài liệu"]
    CN --> ProgCat["Loại chương trình"]
    CD --> Users["Người dùng"]
```
