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
3. **Tài khoản admin** (Quản trị hệ thống, Quản trị viên phụ): gắn/gỡ một tài khoản admin vào hồ sơ. Danh sách thả xuống gồm các tài khoản chưa gắn với hồ sơ thật, gõ để tìm. Gắn xong, tài khoản lấy tên của người này và hồ sơ tạm của tài khoản mất đi; gỡ thì tài khoản có lại một hồ sơ tạm (tên, email).
4. **Nhóm**: các nhóm đang tham gia và vai trò, bấm để mở nhóm.

**Xóa hồ sơ** (người quản lý): mục **Xóa** trong nút **…** ở cuối mỗi dòng danh sách và nút **Xóa** đầu trang hồ sơ, luôn hỏi lại và nói rõ những gì mất theo (cột mốc, các nhóm, Ban lãnh đạo, PIC) và những gì giữ lại (khoản dâng, chỉ bỏ tên). Xóa xong về danh sách, báo "Đã xóa tín hữu." Hồ sơ đang gắn tài khoản admin thì không xóa, dòng báo đỏ chỉ cách làm: gắn tài khoản sang hồ sơ kia, hoặc xóa người dùng trước. Nhập danh sách Excel không có màn hình (lệnh `pnpm import:members`, [hướng dẫn](../guides/nhap-danh-sach-tin-huu.md)).

## Ban lãnh đạo (`/admin/leaders`, menu Quản lý)

Trang chỉ có **sơ đồ tổ chức, có tên người** dưới từng chức vụ. Thêm, sửa, xóa ngay trên sơ đồ. Thông tin tổ chức, không cấp quyền. Ai xem được tín hữu thì xem được.

```
Ban lãnh đạo            [Vai trò của từng khối] [Tải ảnh]
Sơ đồ tổ chức
┌ Head Unit ───────────────────────────── [+] ┐ ┌ System ┐
│ ┌Mục sư phụ tá┐ ┌Mục sư quản nhiệm┐ ┌Cộng sự┐ │ │ Admin  │
│ │ Tên         │ │ Tên             │ │Chưa có│ │ │        │
├ Core Team ───────────────────────────── [+] ┤ │        │
│ ┌Core Team A┐ ┌Trưởng Core Team┐ ┌Core Team B┐│ │        │
│ │ Tên       │ │ Tên            │ │ Tên       ││ │        │
├ Ban nhân sự ────────────────────────────────┤ │        │
│ ┌Ban Thờ Phượng┐ ┌Ban Truyền Thông┐ ┌Nhóm…┐  │ │        │
│ │ Ban ngành    │ │ Ban ngành      │ │Nhóm nhỏ│ │        │
│ │ Tên ★, Tên   │ │ Chưa có ai.    │ │ Tên   │ │ │        │
│ │ [+] [phụ trách]│ [+] [phụ trách]│ │ …     │ │ │        │
├ Hội chúng ──────────────────────────────────┤ │        │
└─────────────────────────────────────────────┘ └────────┘
Khác: người có vai trò không thuộc khối nào (chỉ hiện khi có)
```

**Sơ đồ**

- Ba khối Head Unit, Core Team, Ban nhân sự **luôn hiện**, kể cả chưa có ai (ô ghi "Chưa có ai.").
- Head Unit: mỗi vai trò một ô, tên những người giữ vai trò đó ở dưới; vai trò đứng đầu (thứ tự nhỏ nhất) ở giữa, màu vàng.
- Core Team: Trưởng Core Team màu đỏ; mỗi thành viên một ô, đánh chữ A, B, C… khi có từ hai người, mỗi ô một màu.
- Ban nhân sự: **mọi mục vụ đang hoạt động**, mỗi mục vụ một ô có nhãn Ban ngành hoặc Nhóm nhỏ. Mục vụ vừa tạo ở trang Mục vụ tự hiện ở đây. Bấm tên mục vụ để mở trang của nó. Màu ô theo người Core Team phụ trách (có ghi "Người phụ trách: …"); chưa chọn thì màu tím.
- **Căn hàng khi thêm ô:** các ô trong khối rộng bằng nhau, cao bằng nhau trong một hàng, chia đều thành các hàng canh giữa (tối đa 4 ô một hàng). Ô đứng đầu nằm giữa khi hai bên bằng nhau, nếu không thì nằm riêng một hàng phía trên. Trên điện thoại và màn hình hẹp: hai ô một hàng, ô đứng đầu chiếm cả hàng đầu.
- **Tải ảnh**: file PNG giống sơ đồ, có tên người; trưởng mục vụ in đậm, ghi "(Trưởng)".

**Thêm và sửa**

- **[+]** ở Head Unit, Core Team, từng mục vụ mở popup: **Người*** (danh sách tín hữu thả xuống, gõ để tìm, nhận tên ngoài danh sách), **Vai trò** (chỉ hiện khi khối có nhiều vai trò, ví dụ Mục sư quản nhiệm hay Mục sư cộng sự), **Chức danh**, **Từ ngày**; ở mục vụ có thêm ô **Là trưởng của …**.
- **Bấm vào tên** mở cùng popup để sửa, thêm: **Thứ tự** (mũi tên lên, xuống), **Mở hồ sơ** (nếu là tín hữu), **Chuyển sang đơn vị khác** (trang bổ nhiệm), **Xóa** (hỏi lại; hồ sơ tín hữu vẫn còn).
- Trưởng của mục vụ có ngôi sao, đứng đầu ô; một mục vụ có thể nhiều trưởng. Core Team chỉ một Trưởng: chọn vai trò Trưởng cho người khác thì người trước đó về lại thành viên. Không đổi quyền đăng nhập.
- Biểu tượng người có bánh răng ở mục vụ mở popup chọn **Người phụ trách** trong Core Team, chọn là lưu.

| Ai | Thấy gì |
|---|---|
| Head Unit, Core Team Leader, System admin, Sub-admin | Đủ các nút |
| Core Team | Thêm, sửa, xóa, đặt trưởng; không có thứ tự và nút chọn người phụ trách |
| Leader, Staff | Chỉ xem, tải ảnh được; bấm tên một tín hữu thì mở hồ sơ |

```mermaid
flowchart LR
    B["Ban lãnh đạo: sơ đồ có tên"] -->|Tải ảnh| P["File PNG"]
    B -->|"+ hoặc bấm tên"| D["Popup: Người, Vai trò, Chức danh, Từ ngày, Là trưởng"] -->|Lưu| B
    D -->|Xóa, hỏi lại| B
    D -->|Chuyển sang đơn vị khác| E["Trang bổ nhiệm"] --> B
    B -->|Người phụ trách| O["Popup chọn người Core Team"] --> B
    B -->|Bấm tên mục vụ| G["Trang của mục vụ"]
    B -->|Vai trò của từng khối| R["Chức năng → Vai trò: thêm vai trò, chọn Khối trên sơ đồ"] --> B
```
