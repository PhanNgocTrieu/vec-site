# Chức năng và Cài đặt

## Chức năng: các danh mục

Bốn danh mục, cùng một mẫu: danh sách → trang thêm / trang sửa → xóa có hỏi lại (chỉ khi chưa được dùng).

| Mục | Đường dẫn | Ai sửa | Xóa được khi |
|---|---|---|---|
| Vai trò (cho Ban lãnh đạo) | `/admin/functions/roles` | Ban lãnh đạo, Quản trị hệ thống | chưa ai giữ vai trò |
| Danh mục ban ngành | `/admin/functions/departments` | Ban lãnh đạo, Quản trị hệ thống | ban chưa từng có thành viên, chương trình, đề nghị chi (nếu không thì lưu trữ) |
| Loại tài liệu | `/admin/functions/document-types` | Ban lãnh đạo, Quản trị hệ thống | chưa có tài liệu dùng |
| Loại chương trình | `/admin/functions/plan-categories` | người quản lý chương trình | chưa có chương trình dùng |

Vai trò có thêm ô **Khối trên sơ đồ** (Không, Head Unit, Core Team (trưởng), Core Team, Ban ngành, Nhóm nhỏ): vai trò của Head Unit và Core Team hiện thành ô trên sơ đồ ở Ban lãnh đạo; danh sách có cột **Khối**.

```mermaid
flowchart LR
    L["Danh sách danh mục"] -->|Thêm| N["Trang thêm: tên Việt/Anh, thứ tự…"] --> L
    L -->|Bấm tên| E["Trang sửa"] -->|Lưu| L
    E -->|Xóa, hỏi lại| X{"Đang được dùng?"}
    X -->|Không| L
    X -->|Có| M["Báo không xóa được, nói cần đổi gì trước"]
```

## Cài đặt → Người dùng (`/admin/users`, Quản trị hệ thống và Quản trị viên phụ)

```mermaid
flowchart TD
    L["Danh sách: họ tên, email, chức vụ, nhiệm vụ, trạng thái; lọc"] -->|Mời người dùng| I["Trang mời: họ tên*, email*, ngôn ngữ, chức vụ*, nhiệm vụ"]
    I -->|Gửi| L2["Danh sách: Đã mời (email mời được gửi)"]
    L -->|Bấm tên| U["Trang người dùng"]
    U -->|Sửa chức vụ, nhiệm vụ| U2["Có hiệu lực ở lần tải trang tiếp theo của họ"]
    U -->|hồ sơ tín hữu| M["Hồ sơ trong Tín hữu: sửa tên, thông tin"]
    U -->|Xóa, hỏi lại| L
```

- **Tên người dùng là tên trong Tín hữu.** Khi mời, dưới ô Email có câu giải thích: trùng email với một tín hữu thì gắn với người đó và lấy tên của họ, chưa có thì tự thêm vào Tín hữu. Trang người dùng không có ô Họ tên, chỉ có đường dẫn tới hồ sơ. Xóa người dùng không xóa hồ sơ.
- **Quản trị viên phụ** (Sub-admin) dùng các trang này như Quản trị hệ thống, trừ: ô "Quản trị hệ thống" không hiện khi mời hoặc sửa; trang của một Quản trị hệ thống chỉ có lời báo "Chỉ Quản trị hệ thống mới sửa hoặc xóa được", không có form và nút Xóa.
- Không tự xóa chính mình; không bỏ được người Quản trị hệ thống cuối cùng.
- Tài khoản tester trên staging có thể tạo bằng lệnh `pnpm staging:setup` ([staging-testing.md](../guides/staging-testing.md)).
