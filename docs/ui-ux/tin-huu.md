# Tín hữu và Ban lãnh đạo

## Tín hữu (`/admin/people`)

Quản lý: Head Unit, Core Team Leader, Core Team, Quản trị hệ thống. Xem: Leader, Staff.

```mermaid
flowchart TD
    L["Danh sách tín hữu"] -->|Thêm người| N["Trang Thêm người"]
    N -->|Lưu| DUP{"Có hồ sơ giống?"}
    DUP -->|Không| L2["Về danh sách: Đã thêm người"]
    DUP -->|Có| W["Hiện danh sách có thể trùng"]
    W -->|Vẫn tạo mới| L2
    W -->|Bấm tên| P
    L -->|Xuất Excel| X1["File tin-huu-ngày.xlsx"]
    L -->|Bấm tên| P["Hồ sơ"]
    P -->|Sửa| E["Trang Sửa"]
    E -->|Lưu| P2["Về hồ sơ: Đã lưu"]
    E -->|Người khác vừa sửa| X["Báo xung đột, giữ nội dung đã nhập, link tải lại"]
    P -->|"[+] ở khung Cột mốc"| MS["Popup thêm cột mốc"]
```

### Danh sách

- Cột: Họ tên, Điện thoại, Email, Nhóm, **Trung tín** (nhãn Có / Không, "—" khi chưa điền), **Đồng ý** (nhãn Đã xác nhận / Chưa xác nhận). Điện thoại: các cột thành dòng trong thẻ. Mặc định chỉ người **đang sinh hoạt**.
- **Khung tìm**, từ trên xuống: ô **Tìm** (tên, điện thoại, email; gõ không dấu được; tự tìm khi ngừng gõ) → năm ô lọc **Nhóm, Đức tin, Sinh hoạt, Giới tính, Đồng ý**, chọn là lọc ngay, ô đang lọc có nền vàng → hàng chữ cái **Tất cả, A–Z** theo chữ đầu của tên gọi (Nguyễn Văn An: A), chữ không có ai thì mờ → **Bỏ lọc** khi đang lọc. Điện thoại: các ô lọc gập sau nút **Bộ lọc (số ô đang lọc)**. Bộ lọc nằm trên địa chỉ trang (chia sẻ được, nút Back giữ bộ lọc). Phân trang.
- Người quản lý thấy nút **Xác nhận** cạnh nhãn Chưa xác nhận: bấm là đổi thành Đã xác nhận với ngày hôm nay, không hỏi lại (bỏ được ở trang Sửa).
- Đầu trang (người quản lý): nút **Xuất Excel** tải toàn bộ danh sách, không theo bộ lọc, cả người đã chuyển đi hay đã qua đời; nút **Thêm người**.
- Mỗi tài khoản admin luôn có một người trong danh sách: trùng email thì gắn với người có sẵn, chưa có thì tự thêm (chỉ tên và email).

### Thêm / sửa người (trang biểu mẫu)

Cùng 6 nhóm với khung Thông tin của hồ sơ, từ trên xuống: **Thông tin cá nhân** (Họ tên*, Tên gọi khác, Giới tính, Ngày sinh, Dân tộc, Hôn nhân, Ngày kết hôn) → **Liên hệ** (Điện thoại, Email) → **Địa chỉ** (Địa chỉ, Thôn, Xã, Huyện, Tỉnh) → **Đời sống hội thánh** (Đức tin*, Sinh hoạt, Báp-têm, Trung tín, Ngày tham gia Vision, Hội thánh trước đây) → **Học vấn và công việc** (Trường, Chuyên ngành, Nghề nghiệp) → **Khác** (Ghi chú, ô đồng ý cung cấp thông tin) → nút Lưu. Mỗi nhóm có tiêu đề và đường kẻ phía trên; hai cột trên máy tính, một cột trên điện thoại.

Đổi Sinh hoạt sang "Đã chuyển đi / Đã qua đời" khi người đó còn trong nhóm: hiện lời nhắc tên các nhóm ngay trong nhóm Đời sống hội thánh (không tự gỡ).

### Hồ sơ (`/admin/people/[id]`)

Đầu trang: ảnh chữ cái, họ tên, nút **Sửa** (người quản lý). Rồi các khung:

1. **Thông tin**: các trường chia thành nhóm (máy tính rộng: hai cột nhóm; điện thoại: một cột), ô trống hiện "-":
   - **Thông tin cá nhân**: tên gọi khác, giới tính, ngày sinh, dân tộc, hôn nhân, ngày kết hôn.
   - **Liên hệ**: điện thoại, email.
   - **Địa chỉ**: địa chỉ, thôn, xã, huyện, tỉnh.
   - **Đời sống hội thánh**: đức tin, sinh hoạt, báp-têm, trung tín, ngày tham gia Vision, hội thánh trước đây.
   - **Học vấn và công việc**: trường đại học/cao đẳng, chuyên ngành, nghề nghiệp.
   - **Khác**: ghi chú, xác nhận đồng ý, tài khoản admin.
2. **Cột mốc**: danh sách (mới nhất trước; dòng không có ngày ở cuối). [+] mở popup: Cột mốc* (tự gõ), Ngày. Mỗi dòng [✎] (popup) và [Xóa]. Người chỉ xem không thấy nút.
3. **Tài khoản admin** (Quản trị hệ thống, Quản trị viên phụ): gắn/gỡ một tài khoản admin vào hồ sơ. Danh sách chọn gồm các tài khoản chưa gắn với hồ sơ thật. Gắn xong, tài khoản lấy tên của người này và hồ sơ tạm của tài khoản mất đi; gỡ thì tài khoản có lại một hồ sơ tạm (tên, email).
4. **Nhóm**: các nhóm đang tham gia và vai trò, bấm để mở nhóm.

Không xóa hồ sơ trên giao diện. Nhập danh sách Excel không có màn hình (lệnh `pnpm import:members`, [hướng dẫn](../guides/nhap-danh-sach-tin-huu.md)).

## Ban lãnh đạo (`/admin/leaders`)

Thông tin tổ chức, không cấp quyền.

```mermaid
flowchart LR
    L["Danh sách bổ nhiệm"] -->|Bổ nhiệm| A["Tìm tín hữu → chọn vai trò*, chức danh, phụ trách, từ ngày"]
    A --> L
    L -->|Bấm một người| D["Trang bổ nhiệm: Sửa, Đưa ra khỏi Ban lãnh đạo (hỏi lại)"]
```

## Sơ đồ tổ chức (`/admin/org-chart`, menu Quản lý)

Tự dựng từ Ban lãnh đạo, Ban ngành, Nhóm nhỏ. Ai xem được tín hữu thì xem được. Nút **Sửa sơ đồ** chỉ hiện với Head Unit, Core Team Leader, System admin và Sub-admin.

```
[Sửa sơ đồ] [Tải ảnh]
┌ Head Unit ───────────────────────────────┐ ┌ System ┐
│ [Chức danh (Tên)]  [Chức danh (Tên)]     │ │ Admin  │
├ Core Team ───────────────────────────────┤ │ (Tên)  │
│ [Core Team] [Core Team Leader] [Core Team]│ │        │
├ Ban nhân sự ─────────────────────────────┤ │        │
│ Ban ngành [..][..]   Nhóm nhỏ [..][..]   │ │        │
├ The Assembly ────────────────────────────┤ │        │
└──────────────────────────────────────────┘ └────────┘
```

- Cấp chưa có người thì ẩn; The Assembly và System Admin luôn hiện.
- Màu ô ban/nhóm theo người Core Team phụ trách; chưa chọn thì màu tím.
- Ô trên sơ đồ lấy chức danh của bổ nhiệm, không có thì lấy tên vai trò.

```mermaid
flowchart LR
    L["Ban lãnh đạo"] --> C["Sơ đồ tổ chức"]
    D["Ban ngành, Nhóm nhỏ"] --> C
    C -->|Tải ảnh| P["File PNG"]
    C -->|Sửa sơ đồ| E["Trang Sửa sơ đồ"]
    E -->|Thêm, sửa, xóa người| L
```

### Sửa sơ đồ (`/admin/org-chart/edit`)

Trang riêng, chỉ Head Unit, Core Team Leader, System admin và Sub-admin vào được; người khác thấy trang không có quyền. Đường dẫn trên đầu trang đưa về sơ đồ. Mỗi thay đổi lưu ngay; lỗi thì hiện thông báo đỏ.

```
Sơ đồ tổ chức > Sửa sơ đồ      [Vai trò, ngày bắt đầu ở Ban lãnh đạo]
┌ Head Unit          [+] ┐ ┌ Core Team              [+] ┐
│ Tên            ↑ ↓ ✎ 🗑 │ │ ★ Tên (Trưởng, nền vàng) ✎ 🗑│
│ Chức danh              │ │ ☆ Tên              ↑ ↓ ✎ 🗑 │
└────────────────────────┘ └────────────────────────────┘
Ban ngành
┌ Tên ban            [+] ┐ ┌ Tên ban                [+] ┐
│ Người phụ trách [chọn] │ │ Người phụ trách [chọn]     │
│ Tên            ↑ ↓ ✎ 🗑 │ │ Chưa có ai.                │
└────────────────────────┘ └────────────────────────────┘
Nhóm nhỏ: như Ban ngành
```

- **[+]** và **[✎]** mở popup: **Người** (gõ tên, gợi ý tín hữu, nhận tên ngoài danh sách), **Chức danh** (không bắt buộc). **[🗑]** hỏi lại; hồ sơ tín hữu vẫn còn.
- **Ngôi sao** ở Core Team: bấm để đặt Trưởng Core Team, người trước đó về lại thành viên; bấm lần nữa để bỏ. Không đổi quyền đăng nhập.
- Mũi tên chỉ hiện khi danh sách có từ hai người; Trưởng Core Team luôn ở giữa sơ đồ nên không có mũi tên.

**Ban lãnh đạo, bổ nhiệm:** ô **Người** gõ tên (gợi ý tín hữu; tên khác là người ngoài danh sách, không có link hồ sơ), Vai trò, Chức danh, Phụ trách, Từ ngày.
