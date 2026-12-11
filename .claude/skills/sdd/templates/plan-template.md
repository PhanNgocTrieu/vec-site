# NNN: Tên feature: Plan kỹ thuật

> Trạng thái: Bản nháp, chờ duyệt (YYYY-MM-DD)
> Spec: [spec.md](spec.md) (đã duyệt)

## 1. Quyết định kỹ thuật chính

| # | Quyết định | Lý do | Phương án đã loại |
|---|---|---|---|
| D1 | | | |

## 2. Cấu trúc thư mục

<Chỉ những file, thư mục feature này thêm hoặc sửa.>

## 3. Database

### 3.1 Bảng

<Mỗi bảng: cột, kiểu, ràng buộc, index.>

### 3.2 Dữ liệu khởi tạo và quyền mới

<Dữ liệu thật cần có trong migration (không phải dữ liệu giả). Quyền mới và gán cho chức vụ/nhiệm vụ nào.>

### 3.3 Hàm và trigger

### 3.4 RLS và nhật ký

| Bảng | SELECT | INSERT / UPDATE / DELETE |
|---|---|---|
| | | |

Bảng gắn `audit.log_change()`: ...

## 4. Luồng xử lý chính

<Server actions, route handlers, các bước và cách xử lý lỗi.>

## 5. Giao diện và i18n

<Trang mới, component, chuỗi song ngữ, định dạng.>

## 6. Dữ liệu giả

<Thêm gì vào fake-data/.>

## 7. Kiểm thử

| Loại | Nội dung |
|---|---|
| pgTAP | |
| Vitest | |
| Playwright | |
| Kiểm tra tay | |

## 8. Rủi ro và điểm cần kiểm chứng sớm

1. <Điểm chưa chắc chắn → cách kiểm chứng → phương án dự phòng.>

## 9. Đối chiếu với spec

| User story | Đáp ứng bởi |
|---|---|
| US1 | |
