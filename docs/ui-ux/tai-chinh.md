# Tài chính và Đề nghị chi

## Tài chính (`/admin/finance`)

Nơi **lưu file báo cáo tài chính theo tháng**. Không ghi thu chi, không có quỹ. Mọi người dùng admin xem và tải về; tải lên, sửa, xóa: Ban lãnh đạo, Quản trị hệ thống, Quản trị viên phụ.

```mermaid
flowchart TD
    L["Danh sách một năm, theo tháng"] -->|"Mũi tên trái / phải"| Y["Năm trước / năm sau"]
    L -->|"+"| A["Popup Tải báo cáo lên"]
    A -->|"Tải lên"| T["Danh sách của năm đã chọn + thông báo Đã tải báo cáo lên"]
    L -->|"Tải về"| F["File gốc"]
    L -->|"Bút chì"| E["Popup Sửa báo cáo"] -->|"Lưu"| L
    L -->|"Xoá"| C["Hỏi lại"] -->|"Xoá"| L
```

Bố cục từ trên xuống:

1. Tiêu đề và một dòng giới thiệu.
2. Khung **Báo cáo năm …** kèm số file; bên phải: mũi tên đổi năm và nút **+** (chỉ người quản lý).
3. Mỗi **tháng** một hàng, tháng gần nhất ở trên. Tháng chưa có file ghi "Chưa có file."; tháng chưa tới không hiện. Mỗi file: tiêu đề, ghi chú, loại và dung lượng, người tải lên, ngày giờ; bên phải (dưới, trên điện thoại): **Tải về**, bút chì, **Xoá**.

**Popup tải lên**: File* (PDF hoặc Excel, tối đa 20 MB), Tháng, Năm (chọn sẵn tháng này), Tiêu đề* (lấy sẵn tên file), Ghi chú. **Popup sửa** không đổi được file: muốn thay file thì xóa rồi tải lại. File sai loại, đổi đuôi hoặc quá lớn: báo lỗi ngay trong popup, thông tin đã nhập vẫn còn.

## Đề nghị chi (`/admin/invoices`)

```mermaid
flowchart LR
    G["Gửi đề nghị"] --> W["Chờ duyệt"]
    W -->|Người gửi hủy| X["Đã hủy"]
    W -->|Duyệt| A["Đã duyệt, chờ chi"]
    W -->|Từ chối + lý do| R["Bị từ chối"]
    A -->|"Đánh dấu đã chi: số tiền, ngày"| P["Đã chi"]
```

- Trang chia khu: **Chờ bạn duyệt**, **Đã duyệt, chờ chi**, **Đề nghị của tôi**, **Tất cả đề nghị**.
- Gửi đề nghị (trang biểu mẫu): việc dùng tiền*, số tiền dự kiến, ban/nhóm, báo giá (file).
- Không ai duyệt đề nghị của chính mình (nút không hiện).
- **Đánh dấu đã chi** (Ban lãnh đạo, Quản trị hệ thống, Quản trị viên phụ): số tiền đã chi (điền sẵn số dự kiến) và ngày chi (hôm nay). Trang đề nghị hiện số tiền, ngày chi và người ghi.
