# Bố cục trang

Mỗi trang dùng **một** bố cục dưới đây. Feature mới ghi rõ trong plan trang nào dùng bố cục nào.

## A. Khung quản trị

```
┌──────────────┬───────────────────────────────────────────────────────┐
│  [logo]      │ ⌂ › Tín hữu › Nguyễn Văn A          [EN|VI]  (A) Tên ▾ │
│  VISION      ├───────────────────────────────────────────────────────┤
│              │                                                       │
│  ■ Tổng quan │   nội dung trang (nền ngà, lề 32, rộng tối đa 1440)   │
│              │                                                       │
│  QUẢN LÝ     │                                                       │
│  ○ Tín hữu   │                                                       │
│  ○ Gia đình  │                                                       │
│  ...         │                                                       │
│  CỦA TÔI     │                                                       │
│  HỆ THỐNG    │                                                       │
│ ──────────── │                                                       │
│  ● Phiên bản │                                                       │
└──────────────┴───────────────────────────────────────────────────────┘
```

**Menu bên**
- Rộng 260px, nền navy, cố định khi cuộn.
- Logo và tên Hội Thánh ở trên, chữ trắng.
- Các mục chia theo phần (010 US7: top, Hội Thánh, Tài chính, Cá nhân, Hệ thống). Tên phần viết hoa, chữ 12/600, màu trắng 60%, là **nút mở/thu gọn** có mũi tên ở bên phải; phần của trang hiện tại tự mở, các phần khác giữ như người dùng để lần trước.
- Nút **ẩn menu** (biểu tượng khung có thanh bên) ở đầu thanh trên, từ `lg`; ẩn thì nội dung chiếm hết bề rộng và nút thành **hiện menu**.
- Mỗi mục có biểu tượng và chữ 15/500, cao 44px, bo `md`.
- Mục đang chọn: nền vàng dịu, chữ navy, kèm `aria-current="page"`. Khi di chuột: nền trắng 10%.
- Giữa các nhóm có đường kẻ trắng 15%.
- Cuối menu ghi số phiên bản ứng dụng, chữ nhỏ.

**Thanh trên cùng**
- Cao 64px, nền trùng nền trang, đường kẻ dưới.
- Bên trái là đường dẫn, bắt đầu bằng biểu tượng nhà.
- Bên phải là nút đổi ngôn ngữ và menu người dùng (ảnh chữ cái đầu, tên, ▾; menu gồm Thông tin cá nhân và Đăng xuất).
- Ô tìm kiếm toàn trang và chuông thông báo **chưa làm**: chỉ thêm khi có feature cần (tìm kiếm thì đưa vào backlog, thông báo thuộc 008).

**Dưới `lg`:** menu bên thành ngăn kéo (`MobileNav`). Thanh trên có nút ☰, logo và menu người dùng.

## B. Tổng quan (`/admin`)

Theo `admin-dashboard.png`:

1. **Lời chào:** "Chào buổi tối, {tên}", font tiêu đề 40px, kèm một dòng phụ "Đây là những gì đang diễn ra ở Hội Thánh hôm nay". Ngày hôm nay nằm bên phải. Dưới lời chào có đường kẻ màu vàng dịu.
2. **Hàng thẻ số liệu:** 4 cột trên máy tính, 2 cột trên máy tính bảng, 1 cột trên điện thoại. Mỗi người chỉ thấy số liệu mình được quyền xem. Ví dụ: Tín hữu, Nhóm, Yêu cầu thay đổi chờ duyệt, Sự kiện sắp tới (khi có 005).
3. **Hàng giữa, tỉ lệ 2:1:** bên trái là biểu đồ (khi có 005/006, ví dụ số người nhóm theo tháng), bên phải là "Sắp tới" (danh sách có ô ngày).
4. **Hàng dưới, tỉ lệ 2:1:** bên trái là "Hoạt động gần đây" (bảng gọn, đã lọc theo quyền), bên phải là "Thao tác nhanh".

Ở `010`, khối nào chưa có dữ liệu thì **không hiện**, không để khung trống. Feature 008 sẽ hoàn chỉnh Tổng quan theo vai trò.

## C. Trang danh sách

Ví dụ: Tín hữu, Gia đình, Nhóm, Người dùng, Chức danh, Yêu cầu thay đổi, Nhật ký.

```
Tiêu đề h1                                     [Phụ] [+ Chính]
Mô tả một dòng
[ô số liệu] [ô số liệu] [ô số liệu]           (tùy chọn)
┌ Thẻ bảng ─────────────────────────────────────────────────┐
│ Tín hữu · 248        (Tất cả)(Đang sinh hoạt)(…)  [🔍 Tìm] │
│ HỌ TÊN           NHÓM        ĐIỆN THOẠI    TRẠNG THÁI    ⋮ │
│ (AN) An Nguyễn   Hải Châu    0900…        ● Đang SH      ⋮ │
└───────────────────────────────────────────────────────────┘
```

- Bộ lọc dạng viên thuốc nằm trong đầu thẻ bảng. Bộ lọc nhiều hơn 3 thì mở trong ngăn kéo.
- Tìm kiếm và bộ lọc được lưu trên đường dẫn, như hiện nay.
- Thông báo "đã lưu" sau khi chuyển hướng (`?done=`): chuyển sang thông báo nổi.

## D. Trang chi tiết

Ví dụ: người, gia đình, nhóm, người dùng.

```
⌂ › Tín hữu › An Nguyễn
(64 AN)  An Nguyễn   ● Đang sinh hoạt  [Nhóm Hải Châu]      [Sửa] [⋮]
         Tên gọi khác · Ngày sinh
┌ Thông tin cơ bản ───────────┐ ┌ Nhóm ─────────────────┐
│ nhãn / giá trị (2 cột)       │ │ danh sách             │
└──────────────────────────────┘ └───────────────────────┘
┌ Cột mốc ─────────────────────┐ ┌ Ghi chú thăm viếng ───┐
```

- Phần đầu gồm ảnh đại diện lớn, tên h1, huy hiệu và nhãn, rồi các nút.
- Thân trang là lưới thẻ hai cột trên máy tính và một cột trên điện thoại. Các phần hiện có (`section` có id như `my-details`, `data-request`) giữ nguyên id, chỉ đổi cách trình bày thành thẻ.
- Thông tin hiển thị dạng danh sách nhãn và giá trị, nhãn màu nhạt ở trên, giá trị đậm ở dưới.
- Vùng nguy hiểm (xóa dữ liệu theo yêu cầu) là thẻ cuối, viền đỏ nhạt.

## E. Trang form và soạn thảo

Ví dụ: thêm hoặc sửa người, thêm nhóm, mời người dùng, sau này là soạn bài (003).

- **Form ngắn:** một cột, rộng tối đa 720, các thẻ theo phần.
- **Soạn nội dung** (003), theo `content-management.png`, chia hai cột tỉ lệ 2:1:
  - bên trái là tiêu đề lớn và trình soạn thảo;
  - bên phải là các thẻ "Xuất bản" (trạng thái, ngôn ngữ, lịch đăng, nút Lưu nháp và Đăng) và "Thuộc tính", thu gọn được;
  - trên điện thoại, cột phải chuyển xuống dưới, còn nút Đăng dính đáy màn hình.

## F. Lưới thẻ

Ví dụ: Nhóm của tôi, Tế bào, Ban ngành; sau này là chương trình (009) và album ảnh (003).

Theo `plan-and-tasks.png`:
- 3–4 cột trên máy tính, 1 cột trên điện thoại.
- Mỗi thẻ gồm:
  - tên h3;
  - chồng ảnh đại diện;
  - một dòng thông tin có biểu tượng, ví dụ "12 thành viên · Thứ Năm 19:30";
  - nhãn màu theo sơ đồ tổ chức ở góc;
  - nút phụ toàn chiều rộng "Xem chi tiết" ở cuối thẻ, **hoặc** cả thẻ là liên kết (không có cả hai).
- Trang có nhiều hơn 12 mục thì có nút chuyển giữa dạng lưới và dạng bảng.

## G. Lịch (009, 005)

Theo `calendar.png`, đổi sang màu của ta:
- Thanh công cụ: Hôm nay, ‹ ›, tên tháng; nút chuyển kiểu xem Tháng / Tuần / Danh sách.
- Cột lọc bên trái: mỗi loại lịch có công tắc và chấm màu riêng (bảng màu lịch).
- Ô ngày: nền trắng; cuối tuần nền `--surface-muted`; hôm nay có số ngày trong vòng tròn navy.
- Mỗi sự kiện là một ô nền nhạt của màu loại lịch, vạch trái 3px màu đậm, chữ đậm (không dùng nền đặc như mẫu, để chữ dễ đọc). Ô "+N" khi quá 3 sự kiện.
- **Điện thoại:** mặc định là kiểu Danh sách (danh sách có ô ngày).

## H. Trang công khai

Theo `public-home.png`, giao diện sáng, chưa có ảnh thật:

- **Thanh trên cùng:** nền trắng mờ, dính khi cuộn; logo bên trái; menu và nút đổi ngôn ngữ bên phải; nút "Dâng hiến" kiểu viên thuốc viền. Trên điện thoại dùng `MobileNav` hiện có.
- **Phần mở đầu (trang chủ):**
  - khối bo `xl`, nền navy với họa tiết thập tự lấy từ logo, mờ 6–8%, lặp lại và chuyển màu nhẹ sang navy đậm;
  - tiêu đề lớn chữ trắng bằng font tiêu đề, một dòng mời "Mời bạn đến nhóm cùng chúng tôi Chủ Nhật này";
  - hai nút: chính (nền vàng dịu, chữ navy, "Đến thăm") và viền trắng ("Tìm hiểu thêm");
  - góc phải là thẻ trắng nổi "Giờ nhóm" (lấy từ `ServiceTimes`), thay chỗ ô "bài giảng mới nhất" của mẫu cho tới khi có 003.
  - Khi có ảnh thật được đồng ý, ảnh thay họa tiết và phủ lớp navy 55% để chữ vẫn đủ tương phản.
- **Lời chào:** tiêu đề h2 "Chào mừng đến Hội Thánh", một câu mô tả, đường kẻ nhạt.
- **Lưới lối vào:** 2 cột thẻ bo `xl`: Về chúng tôi, Mục vụ, Thờ phượng, Liên hệ.
  - Mỗi thẻ có phần hình (họa tiết hoặc hình minh họa đơn sắc tông navy/vàng dịu, sau này là ảnh) và tiêu đề h3 bên dưới.
  - Khi di chuột, hình phóng nhẹ 102%.
- **Các phần nội dung:** nền xen kẽ trắng và `--surface-muted`, cách nhau 96px; khối chữ rộng tối đa 720.
- **Chân trang:** nền navy, logo, địa chỉ, giờ nhóm, liên kết, đổi ngôn ngữ; chữ trắng 80%.
- Trang công khai vẫn **tĩnh** (quy tắc Cache Components) và không hiện dữ liệu tín hữu.

## I. Màn hình thao tác trên điện thoại (005, 006)

- Một cột; đầu trang gọn gồm tên buổi và ngày.
- Danh sách người dạng thẻ lớn, chạm vào để đánh dấu: dòng đổi nền xanh lá nhạt kèm dấu ✓.
- Thanh dưới cùng dính đáy: số đã đánh dấu và nút chính 48px.
- Không dùng di chuột hay cử chỉ ẩn. Mọi thao tác đều có nút nhìn thấy được.

## Trang hiện có theo bố cục

| Bố cục | Trang |
|---|---|
| A + B | `/admin` |
| C | `/admin/people`, `/households`, `/groups`, `/users`, `/titles`, `/member-changes`, `/audit-log`, `/settings/milestone-types` |
| D | `/admin/people/[id]`, `/households/[id]`, `/groups/[id]`, `/users/[id]`, `/titles/[id]`, `/my-groups/[id]`, `/my-groups/[id]/members/[personId]` |
| E (form ngắn) | `/admin/people/new`, `/people/[id]/edit`, `/households/new`, `/groups/new`, `/titles/new`, `/users/invite`, `/account`, `/org-chart/manage` |
| F | `/admin/my-groups`, `/my-cell-groups`, `/my-departments`, `/cell-groups`, `/departments`, `/my-milestones` |
| Riêng | `/admin/org-chart` (sơ đồ tổ chức, giữ màu `--org-*`, đổi thẻ theo token mới), `/forbidden` và trang 404 (dùng thành phần trạng thái trống) |
| H | Trang công khai `/`, `/about`, `/visit`, `/give`, `/contact`, `/privacy` và 404 |
