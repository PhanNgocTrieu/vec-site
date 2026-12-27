# Ban ngành, Nhóm nhỏ, Tài liệu

## Ban ngành (`/admin/departments`) và Nhóm nhỏ (`/admin/cell-groups`)

Quản lý: Ban lãnh đạo, Quản trị hệ thống. Xem: Leader, Staff. Ban ngành được thêm/đổi tên/xóa ở **Chức năng → Danh mục ban ngành**; nhóm nhỏ thêm ngay từ danh sách.

**Danh sách là một bảng, mỗi ban ngành (nhóm nhỏ) một cột.** Đầu cột: tên (bấm để mở trang nhóm), số thành viên, chữ đỏ "Chưa có Trưởng" khi thiếu. Dưới là tên từng thành viên, Trưởng và Phó đứng trước, có nhãn vai trò; bấm tên mở hồ sơ. Cuối cột, người quản lý có ô **Thêm thành viên**: gõ tên, chọn người, ô vai trò và nút thêm hiện ra. Nhiều nhóm thì bảng cuộn ngang. Điện thoại: mỗi nhóm một khối, xếp dọc. Bộ lọc "Đã lưu trữ" hiện các nhóm cũ dạng thẻ.

```mermaid
flowchart TD
    L["Bảng: mỗi nhóm một cột"] -->|"Thêm nhóm (nhóm nhỏ)"| N["Trang thêm nhóm"] --> G
    L -->|Bấm tên| G["Trang nhóm"]
    L -->|Ô cuối cột| A
    G -->|Sửa| E["Trang sửa: tên, mô tả, giờ sinh hoạt"]
    G -->|Dòng cuối danh sách thành viên| A["Gõ tên → chọn người → vai trò Trưởng/Phó/Thành viên → Thêm vào nhóm"]
    G -->|Gỡ, hỏi lại| F["Chuyển vào Thành viên trước đây"]
    G -->|Lưu trữ khi hết thành viên| AR["Ẩn khỏi danh sách; bộ lọc Đã lưu trữ; Dùng lại"]
```

Trang nhóm: thông tin, số thành viên, Trưởng nhóm (cảnh báo khi chưa có), giờ sinh hoạt hằng tuần, danh sách thành viên và thành viên trước đây.

**Thêm thành viên ngay trong danh sách**: dòng cuối danh sách luôn có ô gõ tên (không dấu cũng được), ô vai trò và nút **Thêm vào nhóm**. Gõ tên thì gợi ý hiện ngay dưới ô; chọn bằng chuột hoặc phím mũi tên và Enter. Thêm xong, ô trống lại để thêm người tiếp theo. Người đã ở trong nhóm được ghi rõ và chỉ đổi vai trò. Không ai trùng tên: báo "Không tìm thấy ai có tên này". Người chỉ xem và nhóm đã lưu trữ không có dòng này.

## Tài liệu (`/admin/documents`)

Quản lý: Ban lãnh đạo, Quản trị hệ thống. Xem và tải về: mọi người có quyền xem.

```mermaid
flowchart LR
    L["Danh sách: lọc phần (Văn bản / Bản ghi) và loại"] -->|Tải tài liệu lên| U["Trang tải lên: file PDF, phần, loại, tiêu đề*, ngày, liên quan, ghi chú"]
    U --> D["Trang tài liệu"]
    L -->|Bấm tên| D
    D -->|Tải về| F["File PDF"]
    D -->|Sửa thông tin| D
    D -->|Xóa, hỏi lại| L
```

Loại tài liệu quản lý ở **Chức năng → Loại tài liệu**.
