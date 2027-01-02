# Mục vụ, Tài liệu

## Mục vụ (`/admin/groups`)

Ban ngành và nhóm nhỏ nằm chung một danh sách, mỗi mục vụ có nhãn **Ban ngành** hoặc **Nhóm nhỏ**. Quản lý: Ban lãnh đạo, Quản trị hệ thống. Xem: Leader, Staff. Thêm bằng nút **Thêm mục vụ** đầu trang; đổi tên, lưu trữ và xóa ở trang của mục vụ. Địa chỉ cũ của Ban ngành, Nhóm nhỏ và Danh mục ban ngành tự chuyển sang đây.

Hai hàng nút lọc: **Tất cả / Ban ngành / Nhóm nhỏ** và **Đang hoạt động / Đã lưu trữ**.

**Danh sách là một bảng, mỗi mục vụ một cột,** ban ngành đứng trước. Đầu cột: tên (bấm để mở trang mục vụ), nhãn loại, số thành viên, chữ đỏ "Chưa có Trưởng" khi thiếu. Dưới là tên từng thành viên, Trưởng và Phó đứng trước, có nhãn vai trò; bấm tên mở hồ sơ. Cuối cột, người quản lý có ô **Thêm thành viên**: gõ tên, chọn người, ô vai trò và nút thêm hiện ra. Nhiều nhóm thì bảng cuộn ngang. Điện thoại: mỗi nhóm một khối, xếp dọc. Bộ lọc "Đã lưu trữ" hiện các nhóm cũ dạng thẻ.

```mermaid
flowchart TD
    L["Bảng: mỗi nhóm một cột"] -->|"Thêm mục vụ"| N["Trang thêm: loại, tên, mô tả, giờ sinh hoạt"] --> G
    L -->|Bấm tên| G["Trang nhóm"]
    L -->|Ô cuối cột| A
    G -->|Sửa| E["Trang sửa: tên, mô tả, giờ sinh hoạt"]
    G -->|Dòng cuối danh sách thành viên| A["Gõ tên → chọn người → vai trò Trưởng/Phó/Thành viên → Thêm vào nhóm"]
    G -->|Gỡ, hỏi lại| F["Chuyển vào Thành viên trước đây"]
    G -->|Xóa, hỏi lại| X{"Từng có người, sự kiện, đề nghị chi?"}
    X -->|Không| L
    X -->|Có| XK["Không xóa, chỉ cách lưu trữ"]
    G -->|Lưu trữ khi hết thành viên| AR["Ẩn khỏi danh sách; bộ lọc Đã lưu trữ; Dùng lại"]
```

Trang nhóm: thông tin, số thành viên, Trưởng nhóm (cảnh báo khi chưa có), giờ sinh hoạt hằng tuần, danh sách thành viên và thành viên trước đây.

**Thêm thành viên ngay trong danh sách**: dòng cuối danh sách luôn có ô gõ tên (không dấu cũng được), ô vai trò và nút **Thêm vào nhóm**. Bấm vào ô là danh sách tên thả xuống (tối đa 10 tên, còn lại cuộn hoặc gõ để tìm). Thêm xong, ô trống lại để thêm người tiếp theo. Người đã ở trong nhóm được ghi rõ và chỉ đổi vai trò. Không ai trùng tên: báo "Không tìm thấy ai có tên này". Người chỉ xem và nhóm đã lưu trữ không có dòng này.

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
