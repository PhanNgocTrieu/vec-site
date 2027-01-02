# Chương trình (Programs)

Đường dẫn `/admin/plans` (trước đây gọi là Kế hoạch). Quản lý: Head Unit, Core Team Leader, Core Team, Quản trị hệ thống. Xem: mọi người có quyền xem. PIC của một công việc cập nhật trạng thái, ghi chú và việc nhỏ của công việc đó.

## Luồng tổng

```mermaid
flowchart TD
    T["Chương trình: tab Tổng quan (timing chart)"] -->|Bấm tên| POP["Popup chi tiết: ngày giờ, loại, PIC, trạng thái, công việc"]
    POP -->|Mở chương trình| P["Trang chương trình"]
    POP -->|X / Esc| T
    P -.->|Back| T
    T -->|tab Danh sách| L["Danh sách: lọc loại, trạng thái; sắp theo hạn, bắt đầu, tên"]
    L -->|Bấm tên| P
    L -->|Thêm chương trình| N["Trang Thêm chương trình"] -->|Lưu| P
    P -->|Sửa| E["Trang Sửa"] -->|Lưu| P
    P -->|Xóa chương trình, hỏi lại| L
    P -->|"[+] Khung chương trình"| FR["Khung mới với một dòng trống, gõ ngay trên danh sách"]
    P -->|Xem chương trình| SH["Popup bản chương trình"]
    SH -->|Tải ảnh| PNG["File PNG"]
    SH -->|"In / PDF (tab mới)"| PR["Trang in → Lưu thành PDF"]
    P -->|"[+] Công việc"| TK["Dòng công việc trống, gõ ngay trên danh sách"]
```

Sau khi bấm "Mở chương trình", popup tự đóng; bấm Back quay lại timing chart không còn popup.

## Tab Tổng quan: timing chart

- Mỗi dòng một chương trình; cột là từng ngày 1/1–31/12; **cuộn ngang**, mở sẵn ở hôm nay (vạch mảnh). Nút Năm trước / Năm sau.
- Thanh mũi tên từ bắt đầu đến kết thúc, màu theo trạng thái: xám **Chưa làm**, vàng **Đang làm**, xanh **Xong** (chú thích màu ở trên).
- Trạng thái do người quản lý **chọn tay**, không tính từ công việc. **Xong thì khóa**: chỉ còn đổi trạng thái và xóa.

## Tab Danh sách

Bảng: tên và loại, bắt đầu, kết thúc, PIC, trạng thái, nút Sửa / Xóa (người quản lý). Người quản lý **đổi trạng thái ngay trên dòng**, lưu liền; chương trình Xong không còn nút Sửa. Người khác thấy nhãn trạng thái. Bộ lọc và sắp xếp có nút Áp dụng / Bỏ lọc.

## Thêm / sửa chương trình (trang biểu mẫu)

Tên* → **Thực trạng** | **Mục tiêu** (hai ô cạnh nhau, có gợi ý) → Mô tả → Bắt đầu*, Kết thúc* → Địa chỉ, Đối tượng → Loại, PIC → Lưu. Không có ô trạng thái. Chương trình đã Xong thì trang sửa tự quay về trang chương trình.

## Trang chương trình (`/admin/plans/[id]`)

Từ trên xuống:

```
┌ Đầu trang: Tên chương trình                     [Sửa] [Xóa chương trình] ┐
├ Thực trạng                    │ Mục tiêu                                 ┤
├ Thông tin: trạng thái, bắt đầu, kết thúc, loại, PIC, đối tượng, địa chỉ, │
│            mô tả (không có thanh tiến độ: chỉ có trạng thái)             ┤
├ Khung chương trình                              [Xem chương trình] [+]  ┤
│  ⌄ ▍Ngày 1  (3)                                          [🗑] [+]       │
│  Thời gian │ Tiết mục │ Chi tiết │ PIC │ Ghi chú │ …                  │
├ Công việc · n                                                       [+]  ┤
│  Công việc │ Hạn │ PIC │ Trạng thái │ Việc nhỏ │ Ghi chú │ 🗑             │
└──────────────────────────────────────────────────────────────────────────┘
```

- **Trạng thái** ở khung Thông tin là ô chọn với người quản lý. Khi Xong: đầu trang có dải xanh báo đã khóa, mọi ô nhập và nút thêm, sửa, xóa của khung chương trình và công việc biến mất; PIC cũng không sửa. Đổi trạng thái để mở lại.

### Khung chương trình

Thứ tự diễn ra của chương trình (ví dụ Retreat: Phá băng → Hát thờ phượng → Chia sẻ Kinh Thánh).

- Một chương trình có nhiều **khung** (ví dụ mỗi ngày một khung). Nút **+** ở góc phải thêm ngay một khung tên "Ngày n" (sửa được) với một dòng trống; không mở popup.
- **Sửa trực tiếp trên danh sách**: Thời gian (bắt đầu, kết thúc), **Tiết mục**, **Chi tiết**, **PIC**, **Ghi chú**; ô trống hiện "-". Rời ô là lưu. Kết thúc trước bắt đầu thì báo lỗi ngay dưới dòng và không lưu giờ đó.
- **PIC**: bấm vào ô là danh sách thả xuống gồm ban ngành, nhóm nhỏ, tín hữu (gõ để tìm); tên khác giữ nguyên (khách mời). Chỉ một PIC.
- **Một hàng một dòng**: cuối mỗi dòng chỉ có nút **…**: Đưa dòng lên / xuống (cả khung giờ), Đưa dòng phụ lên / xuống (khi có dòng phụ), Thêm dòng phụ, Xóa (có hỏi lại). Dòng phụ dùng chung ô Thời gian với dòng chính.
- **Chi tiết** và Ghi chú xuống dòng được (Enter).
- Thứ tự dòng do người dùng xếp (không tự sắp theo giờ). Nút **+** trên thanh tiêu đề khung thêm dòng mới ở cuối khung.
- Xóa dòng (trong **…**) và xóa khung (nút thùng rác trên tiêu đề khung) có hỏi lại.
- Trình bày dạng bảng: thanh tiêu đề mỗi khung (mũi tên thu gọn, tên khung, số dòng), hàng tên cột có biểu tượng, đường kẻ mảnh; ô nhập chỉ hiện viền khi trỏ hoặc bấm vào. Nút thêm khung ghi **+ Thêm khung chương trình**.
- Người chỉ có quyền xem thấy chữ, không có ô nhập và nút.
- Màn hẹp (dưới 1280px): mỗi ô có nhãn, xếp một hoặc hai cột.

### Bản chương trình (popup "Xem chương trình")

Bản trình bày gọn để đọc, in hoặc gửi cho người tham gia, **khổ ngang** (popup rộng, ảnh và PDF khổ A4 ngang). Mọi người xem được chương trình đều mở được.

```
┌ VISION ENGLISH CHURCH · CHƯƠNG TRÌNH                                                ┐
│ Tên chương trình (to)                                                               │
│ ═══════════════════════ (gạch vàng)                                                 │
│ Thời gian              20 thg 12, 2026, 19:30–21:30                                 │
│ Người phụ trách (PIC)  …                                                            │
│ Địa điểm               …                                                            │
│ Mục tiêu               …                                                            │
│ Trình tự chương trình                                                               │
│  THỜI GIAN    TIẾT MỤC            CHI TIẾT                    PIC          GHI CHÚ    │
│  08:00–08:30  Phá băng            Chơi gì, chơi ra sao…       Fake Leader  Mang bóng  │
│ ┌ Liên hệ khi cần: tên PIC · điện thoại · email ┐                                   │
│                                                         [Tải ảnh] [In / PDF]        │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

- **Thời gian**: chương trình trong một ngày chỉ ghi ngày một lần; nhiều ngày thì ghi đủ hai mốc.
- **Trình tự** (nhiều khung thì mỗi khung có tên và bảng riêng): bảng 5 cột (giờ gộp ghi một lần cho các tiết mục cùng khung) Thời gian | Tiết mục | **Chi tiết** | **PIC** | **Ghi chú**; ô trống hiện "-". Điện thoại và màn hẹp: mỗi phần là một khối dọc, mỗi ô có nhãn ("Chi tiết:", "PIC:", "Ghi chú:"), ô trống ẩn đi. **Khi in luôn là bảng**, kể cả khi chọn khổ dọc hoặc trình duyệt bỏ qua khổ ngang (Safari).
- **PIC**: PIC của chương trình ở phần thông tin; mỗi phần trong trình tự có cột PIC riêng.
- **Liên hệ khi cần**: PIC của chương trình; điện thoại và email lấy từ hồ sơ tín hữu gắn với tài khoản PIC (không gắn thì chỉ tên; chưa có PIC thì có câu nhắc).
- **Tải ảnh**: file PNG khổ ngang (rộng 1754 px, tối thiểu A4 ngang; chương trình dài thì ảnh cao thêm), mang tên chương trình.
- **In / PDF**: mở `/admin/plans/[id]/print` ở tab mới, có nút **Về trang chương trình** và **In**; trang in tự đặt **A4 ngang** (các trang in khác vẫn khổ dọc); menu, thanh trên và các nút ẩn khi in. Chọn "Lưu thành PDF".

### Công việc

Bảng sửa trực tiếp, trình bày giống khung chương trình; không còn popup và trang chi tiết công việc.

- Cột: **Công việc**, **Hạn**, **PIC** (cùng ô gõ tên với khung chương trình), **Trạng thái**, **Việc nhỏ**, **Ghi chú** (vấn đề cần thảo luận), nút xóa. Ô trống hiện "-"; rời ô là lưu.
- Nút **+** ở góc phải thêm ngay một dòng công việc trống.
- Cột **Việc nhỏ**: số đã xong / tổng (bấm để xổ hoặc thu) và nút **+** thêm việc nhỏ ngay dưới công việc. Mỗi việc nhỏ: tên, giao cho tín hữu, trạng thái, nút xóa.
- **Trạng thái** (công việc và việc nhỏ dùng chung một ô chọn): Chưa làm / Đang làm / Xong. Trạng thái công việc **không phụ thuộc** việc nhỏ.
- Xóa công việc, việc nhỏ có hỏi lại.
- Người quản lý sửa mọi ô. PIC của công việc (tín hữu có tài khoản) sửa trạng thái, ghi chú, việc nhỏ của công việc mình. Người khác chỉ đọc.
- Màn hẹp (dưới 1280px): mỗi ô có nhãn, xếp một hoặc hai cột.

## Loại chương trình

Ở **Chức năng → Loại chương trình** ([chuc-nang-va-cai-dat.md](chuc-nang-va-cai-dat.md)).

## Lịch phân công (`/admin/schedule`, menu Quản lý → Schedule)

Mọi người dùng admin xem; ban lãnh đạo (và Quản trị hệ thống) điền.

```
Lịch phân công                             [‹] [Tháng này] [›]
┌ Phân công · Tháng 3 năm 2026 ────────────────────────────────┐
│ Chúa Nhật │ Cầu nguyện khai lễ │ Dẫn thờ phượng │ Người giảng │ Thông dịch │ Chào đón │
│ CN, 1/3   │ …                   │ …              │ …           │ …          │ …       │
└───────────────────────────────────────────────────────────────┘
```

- Mỗi Chúa Nhật trong tháng một dòng, ngày tự sinh; ô trống hiện "-". Nút tháng ở đầu trang.
- Gõ thẳng vào ô, rời ô (hoặc Enter) là lưu. Bấm vào ô là danh sách người trong Ban lãnh đạo thả xuống; gõ được tên bất kỳ. Ghi nhiều tên cách nhau bằng dấu phẩy, danh sách tìm theo tên đang gõ sau cùng. Tên dài tự xuống dòng để hiện đủ.
- Người chỉ xem thấy chữ, không có ô nhập. Điện thoại: mỗi Chúa Nhật xếp dọc, có nhãn.

### Hậu cần (ngay dưới bảng phân công)

```
┌ Hậu cần · 2026 ───────────────────────────────── [‹] [›] ┐
│ Tháng 1      │ Tháng 2      │ Tháng 3      │ Tháng 4      │
│ [Nhóm… ▾]    │ [- ▾]        │ [- ▾]        │ [- ▾]        │
│ Tháng 5      │ …                                          │
└───────────────────────────────────────────────────────────┘
```

- 12 tháng của năm đang xem, mỗi tháng một nhóm nhỏ phụ trách. Chọn nhóm trong ô chọn là lưu ngay; "-" là chưa phân. Tên gõ từ trước hiện ở ô chọn cho đến khi chọn nhóm. [‹] [›] ở góc khung chuyển năm.
- Máy tính 4 tháng một hàng, điện thoại mỗi tháng một dòng. Người chỉ xem thấy chữ.

### Thông báo (dưới khung Hậu cần)

```
┌ Thông báo · Tháng 3 năm 2026 ─────────────────────────────┐
│ CN, 1/3 [+]  │ CN, 8/3 [+]  │ CN, 15/3 [+] │ CN, 22/3 [+] │
│ ⠿ Tiêu đề  … │ ⠿ Tiêu đề  … │              │              │
│ ⠿ Tiêu đề  … │              │              │              │
└───────────────────────────────────────────────────────────┘
```

- Mỗi Chúa Nhật một cột (4 hoặc 5 cột tùy tháng), điện thoại xếp dọc. Mỗi thông báo là một thẻ có tiêu đề; thẻ có ảnh thì thêm biểu tượng ảnh.
- **Bấm vào thẻ**: popup hiện tiêu đề, ngày giờ, địa điểm, nội dung (giữ nguyên xuống dòng) và ảnh (chỉ mục nào có), kèm nút **Sửa**.
- **[+]** ở đầu cột: popup thêm thẻ. Tiêu đề bắt buộc; ngày giờ (ghi chữ tự do), địa điểm, nội dung (ô nhiều dòng), ảnh không bắt buộc. Ảnh được thu nhỏ trước khi gửi.
- **[…]** trên thẻ: Sửa, Chép sang tuần sau, Chép sang…, Chuyển sang… (chọn Chúa Nhật, có cả Chúa Nhật đầu tháng sau), Xóa (có hỏi lại).
- **Kéo thả** thẻ sang cột khác bằng chuột; cột nhận thẻ đổi nền vàng nhạt. Điện thoại dùng **Chuyển sang…**.
- Người chỉ xem: bấm xem được thẻ, không có [+], […] và không kéo được.

```mermaid
flowchart LR
    A[Schedule: các cột Chúa Nhật] -->|bấm thẻ| B[Popup nội dung]
    B -->|Sửa| C[Popup biểu mẫu]
    A -->|+| C
    C -->|Lưu| A
    A -->|"… Chép / Chuyển, hoặc kéo thả"| D[Thẻ ở Chúa Nhật khác]
    A -->|"… Xóa, xác nhận"| E[Thẻ bị xóa]
```
