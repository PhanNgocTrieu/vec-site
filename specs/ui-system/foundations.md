# Nền tảng thiết kế

Mọi giá trị dưới đây đều thành **token** (biến CSS) trong `src/styles/tokens.css`. Thành phần chỉ dùng token, không dùng mã màu trực tiếp. Tên token là đề xuất; plan 010 chốt tên cuối cùng.

## Màu

### Màu thương hiệu và bề mặt

Lấy theo `colors.png` (chủ dự án chốt 2026-12-10). Logo và ảnh tạo tự động (biểu tượng trang, sơ đồ tổ chức xuất ảnh) vẫn dùng màu logo `#1B2A4E` / `#E0A326`.

| Token | Giá trị | Dùng cho | Tương phản |
|---|---|---|---|
| `--navy` (primary) | `#23364D` | Menu bên, nút chính, tiêu đề, đường biểu đồ chính | 12.3:1 trên trắng, 10.6:1 trên ngà |
| `--navy-strong` | `#1A2838` | Nút chính khi di chuột hoặc bấm | |
| `--gold` (accent) | `#C2A477` | Mục menu đang chọn, nền ô biểu tượng, đường biểu đồ phụ, viền nhấn. **Không dùng làm màu chữ trên nền sáng** (2.4:1) | 5.2:1 với chữ navy |
| `--gold-soft` | `#EADFCB` | Nền tròn của biểu tượng trong thẻ số liệu, nền ô ngày, dòng đang chọn | |
| `--gold-text` | `#7A5C2E` | Chữ màu vàng trên nền sáng: liên kết "Xem tất cả", số liệu tăng giảm | 6.2:1 trên trắng, 5.3:1 trên ngà |
| `--canvas` (background) | `#F7F4EE` | Nền trang quản trị và trang công khai | |
| `--surface` (card) | `#FFFFFF` | Thẻ, bảng, hộp thoại, ô nhập | |
| `--surface-muted` | `#F2EDE3` | Dòng tiêu đề bảng, nền các khối phụ, dải xen kẽ ở trang công khai | |
| `--ink` (foreground) | `#1F2733` | Chữ chính | 14+:1 |
| `--ink-muted` | `#6B6459` | Chữ phụ, nhãn cột, ghi chú | 5.9:1 trên trắng, 5.0:1 trên ngà |
| `--line` (border) | `#E6DFD2` | Viền thẻ, đường kẻ giữa các dòng | |

`--canvas` hơi sáng hơn "Warm Ivory" của mẫu (`#F2EDE3`), để thẻ trắng nổi lên mà không cần viền đậm. `#F2EDE3` chuyển sang làm `--surface-muted`.

### Màu trạng thái

Mỗi trạng thái có ba token: nền nhạt, chấm, chữ. Chữ luôn đạt 4.5:1 trên nền nhạt.

| Trạng thái | Dùng cho | Chấm / chữ (gợi ý) |
|---|---|---|
| `success` | Đang sinh hoạt, Đã duyệt, Đã đăng, Đã ghi sổ | `#2F8F5B` / `#1E6B42` |
| `warning` | Chờ duyệt, Bản nháp, Chưa đủ hai người xác nhận | `#D08A1E` / `#8A5A0F` |
| `danger` | Đã hủy, Từ chối, Đã khóa tài khoản, lỗi | `#C2412D` / `#9B2C1C` |
| `info` | Đã cập nhật, Đã lên lịch, mới | `#3A6EA5` / `#2A5383` |
| `neutral` | Không hoạt động, Đã lưu trữ | `#8C857A` / `#575148` |

`StatusBadge` hiện có giữ nguyên ý nghĩa, chỉ đổi cách trình bày sang kiểu trên (xem components.md).

### Màu nhóm và lịch

- Sơ đồ tổ chức giữ 6 màu `--org-1` … `--org-6` (004 plan D28).
- Lịch (009) và biểu đồ dùng chung một bảng 6 màu dịu: navy, vàng dịu, xanh lá xám, đỏ gạch, tím xám, xanh dương. Các màu đều đủ tương phản với chữ trắng, theo cách kiểm tra của `--org-*`.

### Biểu đồ

- `--chart-1` = navy (số liệu chính), `--chart-2` = vàng dịu (số liệu so sánh), rồi tới bảng màu lịch.
- Đường nét 2px, chấm 6px, vùng dưới đường tô cùng màu với độ đậm 8%.
- Lưới ngang nhạt theo `--line`, không có lưới dọc.
- Luôn có chú thích bằng chữ, và có bảng số liệu tương đương cho trình đọc màn hình.

## Chữ

| Vai trò | Font | Cỡ / dòng / độ đậm |
|---|---|---|
| Lời chào Tổng quan, tiêu đề phần mở đầu trang công khai | Lora | 40/48, 600 (công khai trên máy tính: 56/64) |
| Tiêu đề trang (h1) | Lora | 30/38, 600 |
| Tiêu đề thẻ hoặc khối (h2) | Lora | 20/28, 600 |
| Tiêu đề nhỏ (h3), tên trong thẻ | Inter | 16/24, 600 |
| Thân bài quản trị | Inter | 15/24, 400 |
| Thân bài công khai | Inter | 17/28, 400 |
| Nhãn, chữ phụ | Inter | 13/20, 500 |
| Nhãn nhóm menu, tiêu đề cột bảng | Inter | 12/16, 600, chữ hoa, giãn chữ 0.04em |
| Con số lớn trong thẻ số liệu | Lora | 36/40, 600, chữ số đều nhau (`tabular-nums`) |
| Tiền, số trong bảng | Inter | `tabular-nums`, căn phải |

- Font tiêu đề chỉ dùng cho tiêu đề và con số lớn. Nhãn, nút, bảng và form luôn dùng Inter.
- Cả hai font tải bộ ký tự `vietnamese`, giống `src/styles/fonts.ts` hiện nay.
- Chữ hoa chỉ dùng cho nhãn ngắn (tiêu đề cột, nhóm menu). Tiếng Việt viết hoa vẫn phải giữ đủ dấu.

## Khoảng cách

Thang 4px: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 96.

| Chỗ | Giá trị |
|---|---|
| Lề trang quản trị | 32 (máy tính), 16 (điện thoại) |
| Khoảng giữa các thẻ trong lưới | 24 (máy tính), 16 (điện thoại) |
| Đệm trong thẻ | 24 (máy tính), 16 (điện thoại) |
| Khoảng giữa nhãn và ô nhập | 8 |
| Khoảng giữa các trường form | 20 |
| Khoảng giữa các phần trang công khai | 96 (máy tính), 64 (điện thoại) |
| Chiều rộng tối đa nội dung quản trị | 1440 |
| Chiều rộng tối đa trang công khai | 1200; khối chữ đọc dài 720 |

## Bo góc

Tên token thật trong `src/styles/tokens.css` (010 plan D4): biến gốc là `--corner-*`, `--elevation-*`, `--motion-*`, vì `@theme inline` của Tailwind không cho biến `--radius-*` trỏ vào biến cùng tên. Lớp Tailwind tương ứng ghi trong ngoặc.

| Token | Giá trị | Dùng cho |
|---|---|---|
| `--corner-sm` (`rounded-sm`) | 6px | Huy hiệu vuông, ô chọn |
| `--corner-md` (`rounded-md`) | 10px | Ô nhập, mục menu, ô ngày |
| `--corner-lg` (`rounded-card`, `rounded-lg`) | 14px | Thẻ, bảng, hộp thoại |
| `--corner-xl` (`rounded-3xl` ở trang công khai) | 24px | Ảnh và thẻ lớn ở trang công khai |
| `rounded-full` | 9999px | Nút, huy hiệu trạng thái, ảnh đại diện, nút chuyển kiểu xem |

Nút bo tròn hẳn (dạng viên thuốc), như `content-management.png`. Thẻ bo vừa, nên nhìn mềm nhưng vẫn gọn.

## Bóng đổ

Bóng có sắc navy rất nhạt, không dùng màu đen thuần, để hợp với nền ngà.

| Token | Dùng cho |
|---|---|
| `--elevation-xs` (`shadow-xs`) | Ô nhập, nút viền |
| `--elevation-sm` (`shadow-card`, `shadow-sm`) | Thẻ, bảng (luôn đi kèm viền `--line`) |
| `--elevation-md` (`shadow-md`) | Thẻ bấm được khi di chuột, menu thả xuống, ô lịch nổi |
| `--elevation-lg` (`shadow-lg`) | Hộp thoại, ngăn kéo trượt ra (Sheet), thông báo nổi |

## Chuyển động

| Token | Giá trị | Dùng cho |
|---|---|---|
| `--motion-fast` | 120ms | Màu nút, nền dòng bảng khi di chuột |
| `--motion-base` (mặc định của `transition`) | 180ms | Thẻ nổi khi di chuột, menu thả xuống, mở rộng hoặc thu gọn |
| `--motion-slow` | 240ms | Hộp thoại, ngăn kéo, nội dung trang hiện dần |
| `--motion-ease` | `cubic-bezier(0.2, 0.8, 0.2, 1)` | Mặc định |

Chỉ dùng những chuyển động sau:
- thẻ bấm được nhích lên 2px và bóng tăng lên `md`;
- nút sẫm màu đi; khi bấm thì thu nhỏ còn 98%;
- dòng bảng đổi nền;
- hộp thoại và menu hiện dần kèm phóng nhẹ từ 98%;
- nội dung trang hiện dần trong 240ms;
- ở trang công khai, các phần hiện dần khi cuộn tới, chỉ bằng CSS (`data-reveal`, `animation-timeline: view()`); trình duyệt không hỗ trợ hoặc bật "giảm chuyển động" thì hiện sẵn (010 plan D12, S4);
- con số trên thẻ số liệu hiện ra, không chạy số.

`prefers-reduced-motion: reduce` tắt hết các chuyển động trên. Không dùng hiệu ứng cuộn trang, nảy hay lắc.

## Biểu tượng

- Một bộ duy nhất: **lucide** (đã đi kèm shadcn/ui). Nét 1.75, cỡ 20 trong menu và nút, 18 trong bảng, 24 trong thẻ số liệu.
- Biểu tượng trong thẻ số liệu nằm trong vòng tròn 48px nền `--gold-soft`, nét màu navy.
- Mỗi mục menu có một biểu tượng cố định, ghi trong `nav-items.ts`.

## Điểm ngắt màn hình

Giữ thang của Tailwind: `sm` 640, `md` 768, `lg` 1024, `xl` 1280.

- **Dưới `lg`:** menu bên ẩn vào ngăn kéo (`MobileNav` hiện có); lưới thẻ còn 1–2 cột; bảng chuyển sang dạng danh sách thẻ (components.md).
- **Màn hình điểm danh và kiểm đếm** (005, 006): thiết kế cho điện thoại trước. Nút chính dính dưới đáy màn hình, cao 48px.
