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
    L -->|Bút chì| Q["Popup Sửa nhanh"] -->|Lưu| L
    Q -->|Sửa đầy đủ thông tin| E
    L -->|"… → Xóa, hỏi lại"| XO{"Gắn tài khoản admin?"}
    P -->|Xóa, hỏi lại| XO
    XO -->|Không| L3["Về danh sách: Đã xóa tín hữu"]
    XO -->|Có| XK["Không xóa, chỉ cách làm"]
    P -->|Sửa| E["Trang Sửa"]
    E -->|Lưu| P2["Về hồ sơ: Đã lưu"]
    E -->|Người khác vừa sửa| X["Báo xung đột, giữ nội dung đã nhập, link tải lại"]
    P -->|"[+] ở khung Cột mốc"| MS["Popup thêm cột mốc"]
```

### Danh sách

- Cột: Họ tên, Điện thoại, Email, Nhóm, **Trung tín** (nhãn Có / Không, "—" khi chưa điền), **Đồng ý** (nhãn Đã xác nhận / Chưa xác nhận). Điện thoại: các cột thành dòng trong thẻ. Mặc định chỉ người **đang sinh hoạt**.
- Dòng thấp để xem được nhiều người cùng lúc. **Bấm tiêu đề cột để sắp xếp**, bấm lần nữa để đảo chiều (mũi tên chỉ chiều đang xếp); ô trống luôn ở cuối. Mặc định xếp theo tên.
- **Khung tìm trên một dòng**: ô **Tìm** (tên, điện thoại, email; gõ không dấu được; tự tìm khi ngừng gõ) → năm ô lọc **Nhóm, Đức tin, Sinh hoạt, Giới tính, Đồng ý**, chọn là lọc ngay, ô đang lọc có nền vàng → nút **X** (Bỏ lọc) khi đang tìm hoặc lọc. Điện thoại và màn hình hẹp: các ô lọc gập sau nút **Bộ lọc (số ô đang lọc)**. Tìm, lọc và sắp xếp nằm trên địa chỉ trang (chia sẻ được, nút Back giữ nguyên). Phân trang.
- Cuối mỗi dòng (người quản lý): **bút chì** mở popup **Sửa nhanh** (Họ tên, Điện thoại, Email, Đức tin, Sinh hoạt, Trung tín, ô đồng ý; link **Sửa đầy đủ thông tin** mở trang Sửa); nút **…** có **Mở hồ sơ**, **Xác nhận đồng ý** (khi chưa xác nhận; ghi ngày hôm nay, không hỏi lại), **Xóa** (hỏi lại). Người khác vừa sửa cùng hồ sơ thì popup báo và không ghi đè.
- Đầu trang (người quản lý): nút **Xuất Excel** tải toàn bộ danh sách, không theo bộ lọc, cả người đã chuyển đi hay đã qua đời; nút **Thêm người**.
- **Cảnh báo chung email** (người quản lý): khung vàng trên ô tìm khi có từ hai tín hữu cùng một email, ghi email và tên từng người (bấm để mở hồ sơ) để xem có bị nhập trùng không. Chỉ nhắc, không tự gộp hay xóa; người trong gia đình dùng chung email thì bỏ qua. Trang hồ sơ cũng hiện khung này, chỉ với email của người đó.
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

**Xóa hồ sơ** (người quản lý): mục **Xóa** trong nút **…** ở cuối mỗi dòng danh sách và nút **Xóa** đầu trang hồ sơ, luôn hỏi lại và nói rõ những gì mất theo (cột mốc, các nhóm, Ban lãnh đạo, PIC) và những gì giữ lại (khoản dâng, chỉ bỏ tên). Xóa xong về danh sách, báo "Đã xóa tín hữu." Hồ sơ đang gắn tài khoản admin thì không xóa, dòng báo đỏ chỉ cách làm: gắn tài khoản sang hồ sơ kia, hoặc xóa người dùng trước. Nhập danh sách Excel không có màn hình (lệnh `pnpm import:members`, [hướng dẫn](../guides/nhap-danh-sach-tin-huu.md)).

## Ban lãnh đạo (`/admin/leaders`, menu Quản lý)

Sơ đồ tổ chức theo **chức vụ** (không có tên người), dưới sơ đồ là danh sách người trong từng đơn vị. Thông tin tổ chức, không cấp quyền. Ai xem được tín hữu thì xem được.

```
Ban lãnh đạo            [Vai trò của từng khối] [Tải ảnh]
Sơ đồ tổ chức
┌ Head Unit ─────────────────────────────────┐ ┌ System ┐
│ [Mục sư phụ tá] [Mục sư quản nhiệm] [..cộng sự] │ │ Admin  │
├ Core Team ─────────────────────────────────┤ │        │
│ [Core Team A] [Trưởng Core Team] [Core Team B] │ │        │
├ Ban nhân sự ───────────────────────────────┤ │        │
│ Ban ngành [..][..]     Nhóm nhỏ [..][..]   │ │        │
├ Hội chúng ─────────────────────────────────┤ │        │
└────────────────────────────────────────────┘ └────────┘
┌ Head Unit          [+] ┐ ┌ Core Team              [+] ┐
│ Tên            ↑ ↓ ✎ 🗑 │ │ ★ Tên (Trưởng, nền vàng) ✎ 🗑│
│ Vai trò · chức danh · từ│ │ ☆ Tên              ↑ ↓ ✎ 🗑 │
└────────────────────────┘ └────────────────────────────┘
Ban nhân sự
Ban ngành
┌ Tên ban            [+] ┐ ┌ Tên ban                [+] ┐
│ Người phụ trách [chọn] │ │ Người phụ trách [chọn]     │
│ ★ Tên (Trưởng)     ✎ 🗑 │ │ Chưa có ai.                │
└────────────────────────┘ └────────────────────────────┘
Nhóm nhỏ: như Ban ngành
Khác: người có vai trò không thuộc khối nào (chỉ hiện khi có)
```

**Sơ đồ**

- Head Unit: mỗi vai trò thuộc khối là một ô, kể cả chưa có ai; vai trò đứng đầu (thứ tự nhỏ nhất) ở giữa, màu vàng.
- Core Team: Trưởng Core Team màu đỏ; mỗi thành viên một ô, đánh chữ A, B, C… theo thứ tự trong danh sách, mỗi ô một màu.
- Ban ngành, nhóm nhỏ: mỗi ban/nhóm một ô, màu theo người Core Team phụ trách; chưa chọn thì màu tím.
- **Căn hàng khi thêm ô:** các ô trong khối rộng bằng nhau, chia đều thành các hàng canh giữa (tối đa 4 ô một hàng; thẻ ban/nhóm 2 ô, trên 8 ban/nhóm thì 3 ô). Ô đứng đầu nằm giữa khi hai bên bằng nhau, nếu không thì nằm riêng một hàng phía trên. Trên điện thoại: hai ô một hàng, ô đứng đầu chiếm cả hàng đầu.
- **Tải ảnh**: file PNG giống sơ đồ, cũng không có tên người.

**Danh sách người**

- **[+]** và **[✎]** mở popup: **Người*** (gõ tên, gợi ý tín hữu, nhận tên ngoài danh sách), **Vai trò** (chỉ hiện khi khối có nhiều vai trò), **Chức danh**, **Từ ngày**. Trong popup sửa có link **Chuyển sang đơn vị khác**: mở trang bổ nhiệm, đổi vai trò hoặc ban/nhóm. **[🗑]** hỏi lại; hồ sơ tín hữu vẫn còn. Mỗi thay đổi lưu ngay; lỗi hiện thông báo đỏ.
- **Ngôi sao** đánh dấu trưởng của đơn vị (nền vàng, đứng đầu danh sách, không có mũi tên). Core Team: chỉ một người, người trước đó về lại thành viên. Ban ngành, nhóm nhỏ: một hoặc nhiều người; chuyển sang ban/nhóm khác thì thôi làm trưởng. Bấm lần nữa để bỏ. Head Unit không có ngôi sao. Không đổi quyền đăng nhập.
- Bấm tên một tín hữu mở hồ sơ; người ngoài danh sách không có link.

| Ai | Thấy gì |
|---|---|
| Head Unit, Core Team Leader, System admin, Sub-admin | Đủ các nút |
| Core Team | Thêm, sửa, xóa, ngôi sao; không có mũi tên thứ tự, người phụ trách chỉ đọc |
| Leader, Staff | Chỉ xem, tải ảnh được |

```mermaid
flowchart LR
    B["Ban lãnh đạo: sơ đồ và danh sách"] -->|Tải ảnh| P["File PNG"]
    B -->|"+ hoặc bút chì"| D["Popup: Người, Vai trò, Chức danh, Từ ngày"] -->|Lưu| B
    D -->|Chuyển sang đơn vị khác| E["Trang bổ nhiệm: Sửa, Đưa ra (hỏi lại)"] --> B
    B -->|Vai trò của từng khối| R["Chức năng → Vai trò: thêm vai trò, chọn Khối trên sơ đồ"]
    R --> B
```
