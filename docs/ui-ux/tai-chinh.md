# Tài chính và Đề nghị chi

## Tài chính (`/admin/finance`)

Một mục menu, ba **thẻ** phía trên nội dung: **Tổng quan**, **Báo cáo**, **Cài đặt** (Cài đặt chỉ Ban lãnh đạo và Quản trị hệ thống). Mọi người dùng admin xem được; ghi sổ: Ban lãnh đạo, Quản trị hệ thống.

```mermaid
flowchart TD
    O["Tổng quan: số dư các quỹ, thu chi năm, bảng quỹ"] -->|Bấm tên quỹ| F["Chi tiết quỹ (cùng trang, ?fund=)"]
    F -->|Tổng quan| O
    F -->|Ghi thu chi| N["Trang ghi thu chi (quỹ chọn sẵn)"]
    N -->|Chi vượt số dư| C["Hỏi: Vượt số dư quỹ… Vẫn ghi?"]
    N -->|Lưu| E["Trang bút toán"]
    F -->|Bấm một bút toán| E
    E -->|Sửa| ED["Trang sửa bút toán"]
    E -->|Thêm/Thay chứng từ| E
    E -->|Hủy bút toán + lý do| V["Bút toán gạch ngang, không tính số dư"]
```

### Chi tiết quỹ

Số dư của quỹ và theo từng tài khoản tiền; bút toán theo **tháng** (lọc tài khoản tiền, loại); dòng tổng thu/chi. Không có sổ chung của mọi quỹ, không có chuyển quỹ.

### Ghi thu chi (trang biểu mẫu, dùng nhiều trên điện thoại)

Loại (Thu/Chi), Ngày, Quỹ, Tài khoản tiền, Số tiền (VND), Loại thu chi, Nội dung, Chứng từ (file), Người dâng (chỉ khoản thu).

### Báo cáo

Kỳ **Tháng / Quý / Năm** với nút kỳ trước/sau → biểu đồ so sánh quỹ → bảng các quỹ (đầu kỳ, thu, chi, cuối kỳ) → theo loại, theo tháng → bút toán đã hủy. Nút **Xuất Excel** và **In / PDF** (bản in không có menu).

### Cài đặt

Bốn phần, mỗi phần một danh sách và trang thêm/sửa: **Quỹ** (Ngưng dùng / Dùng lại, một quỹ nhận tiền dâng), **Tài khoản tiền** (ngân hàng chỉ 4 số cuối), **Loại thu chi**, **Số dư đầu kỳ**. Không xóa; mục ngưng dùng không chọn được cho bút toán mới.

## Đề nghị chi (`/admin/invoices`)

```mermaid
flowchart LR
    G["Gửi đề nghị"] --> W["Chờ duyệt"]
    W -->|Người gửi hủy| X["Đã hủy"]
    W -->|Duyệt| A["Đã duyệt, chờ chi"]
    W -->|Từ chối + lý do| R["Bị từ chối"]
    A -->|"Chi: số tiền, ngày, quỹ, tài khoản, loại"| P["Đã chi (tạo bút toán chi)"]
```

- Trang chia khu: **Chờ bạn duyệt**, **Đã duyệt, chờ chi**, **Đề nghị của tôi**, **Tất cả đề nghị**.
- Gửi đề nghị (trang biểu mẫu): việc dùng tiền*, số tiền dự kiến, ban/nhóm, báo giá (file).
- Không ai duyệt đề nghị của chính mình (nút không hiện).
