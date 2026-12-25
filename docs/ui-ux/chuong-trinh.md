# Chương trình (Programs)

Đường dẫn `/admin/plans` (trước đây gọi là Kế hoạch). Quản lý: Head Unit, Core Team Leader, Core Team, Quản trị hệ thống. Xem: mọi người có quyền xem. PIC của một công việc cập nhật tiến độ công việc đó.

## Luồng tổng

```mermaid
flowchart TD
    T["Chương trình: tab Tổng quan (timing chart)"] -->|Bấm tên| POP["Popup chi tiết: ngày giờ, loại, PIC, tiến độ, công việc"]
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
    P -->|"[+] Công việc"| TK["Popup thêm công việc"]
    P -->|Bấm tên công việc| TP["Trang công việc"]
```

Sau khi bấm "Mở chương trình", popup tự đóng; bấm Back quay lại timing chart không còn popup.

## Tab Tổng quan: timing chart

- Mỗi dòng một chương trình; cột là từng ngày 1/1–31/12; **cuộn ngang**, mở sẵn ở hôm nay (vạch mảnh). Nút Năm trước / Năm sau.
- Thanh mũi tên từ bắt đầu đến kết thúc, màu theo trạng thái: xám **Chưa làm**, vàng **Đang làm**, xanh **Xong** (chú thích màu ở trên).
- Trạng thái **tự tính** từ tiến độ công việc (0% hoặc chưa có công việc = Chưa làm, 100% = Xong).

## Tab Danh sách

Bảng: tên và loại, bắt đầu, kết thúc, PIC, trạng thái, nút Sửa / Xóa (người quản lý). Bộ lọc và sắp xếp có nút Áp dụng / Bỏ lọc.

## Thêm / sửa chương trình (trang biểu mẫu)

Tên* → **Thực trạng** | **Mục tiêu** (hai ô cạnh nhau, có gợi ý) → Mô tả → Bắt đầu*, Kết thúc* → Địa chỉ, Đối tượng → Loại, PIC → Lưu. Không có ô trạng thái.

## Trang chương trình (`/admin/plans/[id]`)

Từ trên xuống:

```
┌ Đầu trang: Tên chương trình                     [Sửa] [Xóa chương trình] ┐
├ Thực trạng                    │ Mục tiêu                                 ┤
├ Thông tin: trạng thái, bắt đầu, kết thúc, loại, PIC, đối tượng, địa chỉ, │
│            mô tả, thanh tiến độ chung                                    ┤
├ Khung chương trình                              [Xem chương trình] [+]  ┤
│  ⌄ ▍Ngày 1  (3)                                          [🗑] [+]       │
│  Thời gian │ Tiết mục │ Chi tiết │ PIC │ Ghi chú │ ▲ ▼ 🗑              │
├ Công việc · n                                                       [+]  ┤
│  ▸ Tên │ Hạn │ PIC │ Tiến độ │ Việc nhỏ ✎ Xóa                              │
└──────────────────────────────────────────────────────────────────────────┘
```

### Khung chương trình

Thứ tự diễn ra của chương trình (ví dụ Retreat: Phá băng → Hát thờ phượng → Chia sẻ Kinh Thánh).

- Một chương trình có nhiều **khung** (ví dụ mỗi ngày một khung). Nút **+** ở góc phải thêm ngay một khung tên "Ngày n" (sửa được) với một dòng trống; không mở popup.
- **Sửa trực tiếp trên danh sách**: Thời gian (bắt đầu, kết thúc), **Tiết mục**, **Chi tiết**, **PIC**, **Ghi chú**; ô trống hiện "-". Rời ô là lưu. Kết thúc trước bắt đầu thì báo lỗi ngay dưới dòng và không lưu giờ đó.
- **PIC**: một **ban ngành** hoặc một người trong **Ban lãnh đạo** (Quản lý → Ban lãnh đạo).
- Thứ tự dòng do người dùng xếp bằng nút **▲ ▼** (không tự sắp theo giờ). Nút **+** trên thanh tiêu đề khung thêm dòng trống ở cuối khung.
- Xóa dòng và xóa khung (nút thùng rác) có hỏi lại.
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
- **Trình tự** (nhiều khung thì mỗi khung có tên và bảng riêng): bảng 5 cột Thời gian | Tiết mục | **Chi tiết** | **PIC** | **Ghi chú**; ô trống hiện "-". Điện thoại và màn hẹp: mỗi phần là một khối dọc, mỗi ô có nhãn ("Chi tiết:", "PIC:", "Ghi chú:"), ô trống ẩn đi. **Khi in luôn là bảng**, kể cả khi chọn khổ dọc hoặc trình duyệt bỏ qua khổ ngang (Safari).
- **PIC**: PIC của chương trình ở phần thông tin; mỗi phần trong trình tự có cột PIC riêng.
- **Liên hệ khi cần**: PIC của chương trình; điện thoại và email lấy từ hồ sơ tín hữu gắn với tài khoản PIC (không gắn thì chỉ tên; chưa có PIC thì có câu nhắc).
- **Tải ảnh**: file PNG khổ ngang (rộng 1754 px, tối thiểu A4 ngang; chương trình dài thì ảnh cao thêm), mang tên chương trình.
- **In / PDF**: mở `/admin/plans/[id]/print` ở tab mới, có nút **Về trang chương trình** và **In**; trang in tự đặt **A4 ngang** (các trang in khác vẫn khổ dọc); menu, thanh trên và các nút ẩn khi in. Chọn "Lưu thành PDF".

### Công việc

- Bảng: mũi tên **xổ việc nhỏ**, tên (bấm mở trang công việc), hạn, PIC, tiến độ (tính từ việc nhỏ).
- [+] mở popup: Tên*, Mô tả, Hạn, PIC.
- Mỗi dòng: **Việc nhỏ** (thêm việc nhỏ ngay trong bảng), [✎], [Xóa].
- **Trang công việc**: ghi chú vấn đề cần thảo luận, trạng thái (khi không có việc nhỏ), danh sách việc nhỏ (tick xong, giao cho tín hữu đang sinh hoạt). PIC và người quản lý sửa được.

## Loại chương trình

Ở **Chức năng → Loại chương trình** ([chuc-nang-va-cai-dat.md](chuc-nang-va-cai-dat.md)).

## Lịch giảng (`/admin/sermons`, menu Quản lý)

Mọi người dùng admin xem; ban lãnh đạo (và Quản trị hệ thống) điền.

```
┌ Tháng 3 năm 2026                          [‹] [Tháng này] [›] ┐
│ Chúa Nhật │ Đề tài │ Kinh Thánh │ PIC │ Thông dịch             │
│ CN, 1/3   │ …      │ …          │ …   │ …                      │
└───────────────────────────────────────────────────────────────┘
```

- Mỗi Chúa Nhật trong tháng một dòng, ngày tự sinh; ô trống hiện "-".
- Gõ thẳng vào ô, rời ô (hoặc Enter) là lưu. PIC và Thông dịch gõ tên bất kỳ, có gợi ý người trong Ban lãnh đạo.
- Người chỉ xem thấy chữ, không có ô nhập. Điện thoại: mỗi Chúa Nhật xếp dọc, có nhãn.
