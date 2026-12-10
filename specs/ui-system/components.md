# Thành phần dùng chung

Mỗi thành phần chỉ có **một** cách cài đặt, đặt trong `src/components/ui/` (lớp shadcn/ui đã chỉnh theo token) hoặc `src/components/admin/` (thành phần riêng của khu quản trị). Trang mẫu giao diện (010 US6) liệt kê đủ mọi thành phần và mọi trạng thái của chúng.

Trạng thái mà thành phần nào cũng phải có:
- **Bình thường**, **di chuột**, **bàn phím trỏ tới** (vòng viền 2px màu navy, cách 2px; trên nền navy thì dùng màu vàng dịu);
- **vô hiệu** (mờ 50%, không bấm được, có lý do nếu cần);
- **đang xử lý** (vòng xoay nhỏ, giữ nguyên chiều rộng).

## Nút

| Kiểu | Hình dạng | Dùng cho |
|---|---|---|
| Chính | Nền navy, chữ trắng, bo tròn hẳn | Một hành động chính mỗi khối: Lưu, Gửi yêu cầu, Thêm người |
| Phụ | Nền trắng, viền `--line`, chữ navy, bóng `xs` | Hủy, Xuất file, các hành động phụ |
| Nhạt | Không nền, chữ navy, nền `--surface-muted` khi di chuột | Hành động trong dòng bảng, "Xem tất cả" |
| Liên kết | Chữ `--gold-text`, mũi tên → | "Xem tất cả →" ở đầu thẻ |
| Nguy hiểm | Nền đỏ nhạt, chữ đỏ, viền đỏ nhạt | Xóa, Hủy bỏ, Xóa dữ liệu; luôn có hộp thoại xác nhận |
| Biểu tượng | Tròn 40px, viền nhạt | Cài đặt, xóa, ⋮; luôn có `aria-label` |

Kích thước: cao 36px (gọn, dùng trong bảng), 40px (mặc định), 48px (trên điện thoại và nút dính đáy). Biểu tượng đứng trước chữ, cách 8px.

## Ô nhập và form

- Ô nhập cao 40px, nền trắng, viền `--line`, bo `md`. Khi đang nhập thì viền navy kèm vòng viền.
- Nhãn đặt **trên** ô nhập, chữ 13/500. Gợi ý đặt dưới ô, màu `--ink-muted`. Lỗi đặt dưới ô, màu đỏ, có biểu tượng, gắn vào ô qua `aria-describedby`.
- Trường bắt buộc có dấu `*` sau nhãn, kèm chữ ẩn cho trình đọc màn hình.
- Các ô chọn, nút chọn một, công tắc, ô chọn ngày và ô chọn danh sách có cùng chiều cao, viền và vòng viền.
- Ô tìm kiếm có biểu tượng kính lúp ở đầu, bo tròn hẳn khi nằm ở đầu trang, bo `md` khi nằm trong thẻ.
- Form dài chia thành các **thẻ theo phần**, mỗi thẻ có tiêu đề h2, giống các phần trên trang chi tiết tín hữu. Nút Lưu nằm cuối form; trên điện thoại thì dính đáy màn hình.

## Thẻ

- Nền trắng, viền `--line`, bo `lg`, bóng `sm`, đệm 24.
- **Đầu thẻ** (tùy chọn): biểu tượng 20px cạnh tiêu đề h2 ở bên trái; liên kết "Xem tất cả →" hoặc nút chuyển kiểu xem ở bên phải; đường kẻ dưới chỉ dùng khi thân thẻ là bảng.
- **Thẻ bấm được** (lưới nhóm, lối tắt): cả thẻ là một liên kết; khi di chuột thì nổi lên (foundations.md).

## Thẻ số liệu

Theo hàng thẻ trên cùng của `admin-dashboard.png`:

```
┌───────────────────────────────────────┐
│ (◎)  Tín hữu đang sinh hoạt            │
│      248   ▲ 4,8%                  ╱╲╱ │
│      so với tháng trước                 │
└───────────────────────────────────────┘
```

- Biểu tượng tròn 48px nền `--gold-soft`; nhãn 15/500; con số lớn bằng font tiêu đề; độ thay đổi có mũi tên và chữ (tăng màu xanh lá, giảm màu đỏ, kèm chữ "tăng"/"giảm" cho trình đọc màn hình); dòng so sánh màu `--ink-muted`.
- Biểu đồ nhỏ ở góc phải (tùy chọn) chỉ để trang trí, nên đặt `aria-hidden`. Số liệu thật đã có ở dạng chữ.
- Bấm được khi có trang chi tiết tương ứng.
- Bản nhỏ (giống `roles.png`): nhãn chữ hoa và con số, không có biểu đồ. Dùng ở đầu trang danh sách.

## Huy hiệu trạng thái

- Dạng viên thuốc, cao 24px, nền nhạt của trạng thái, **chấm tròn 6px** và chữ màu đậm của trạng thái, chữ 12/600.
- Có một bản đồ duy nhất từ "giá trị trạng thái" sang "kiểu và nhãn". `StatusBadge` mở rộng thành bản đồ này. Trang không tự chọn màu.
- **Nhãn** (chức vụ, vai trò, loại nhóm): cùng hình dạng nhưng không có chấm, nền `--surface-muted`, chữ `--ink`. Nhãn theo màu sơ đồ tổ chức thì dùng `--org-*`.

## Ảnh đại diện

- Tròn, cỡ 24 / 32 / 40 / 64.
- **Chưa có ảnh** (hiện là mọi người): hiện chữ cái đầu (1–2 chữ, lấy từ tên gọi, viết hoa, giữ dấu). Nền là một trong 6 màu dịu, chọn cố định theo mã người, để cùng một người luôn cùng màu.
- **Chồng ảnh đại diện:** tối đa 4 ảnh chồng lên nhau 8px, viền trắng 2px, cuối cùng là ô "+N". Cả cụm có nhãn ẩn "N thành viên".
- Ảnh đại diện chỉ hiện ở khu quản trị và cổng tín hữu, **không bao giờ** ở trang công khai.

## Bảng

Mục tiêu "bảng có sức sống", theo `roles.png` và `admin-dashboard.png`:

- **Khung:** bảng nằm trong một thẻ. Đầu thẻ có tiêu đề và số dòng ("Tín hữu · 248"), ô tìm kiếm và bộ lọc dạng viên thuốc bên phải.
- **Dòng tiêu đề:** nền `--surface-muted`, chữ hoa 12/600 màu `--ink-muted`, dính ở đầu khi cuộn. Cột sắp xếp được có mũi tên và `aria-sort`.
- **Dòng:**
  - cao tối thiểu 56px; kẻ ngang `--line`; không kẻ dọc;
  - khi di chuột thì nền `--surface-muted`;
  - dòng đang chọn có nền `--gold-soft` và vạch trái 3px màu vàng dịu.
- **Cột đầu (cột "nhận diện"):** ảnh đại diện hoặc biểu tượng 18px, rồi tên đậm 15/600, rồi chữ phụ màu nhạt ở dòng dưới (ví dụ số điện thoại hoặc nhóm). Cả ô là liên kết tới trang chi tiết.
- **Các cột còn lại:** ngày dạng ngắn theo ngôn ngữ; tiền và số căn phải với `tabular-nums`; trạng thái dùng huy hiệu; danh sách người dùng chồng ảnh đại diện.
- **Thao tác:** nút ⋮ ở cuối dòng mở menu. Nếu có thao tác hàng loạt thì có ô chọn đầu dòng và thanh thao tác hiện ra phía trên bảng.
- **Phân trang:** "1–50 / 248" bên trái, nút trước và sau bên phải.
- **Trạng thái trống và đang tải:** dùng thành phần Trạng thái trống bên dưới; khi đang tải thì hiện 5 dòng khung xám nhấp nháy nhẹ (tắt nếu máy bật giảm chuyển động).
- **Điện thoại (dưới `md`):** mỗi dòng thành một thẻ nhỏ với cột nhận diện ở trên, 2–3 thông tin chính ở dưới, huy hiệu ở góc phải. Không cuộn ngang.

## Danh sách có ô ngày

Dùng cho sự kiện sắp tới, lịch thăm viếng, hạn công việc:

- ô ngày 56×56, nền `--surface-muted`, bo `md`: tháng viết tắt chữ hoa 12/600 màu `--gold-text` ở trên, ngày bằng font tiêu đề 24 ở dưới;
- tên 16/600; dòng phụ có biểu tượng đồng hồ và địa điểm; mũi tên › bên phải;
- các mục cách nhau bằng đường kẻ, và cả dòng bấm được.

## Chuyển kiểu xem (nút gộp)

Theo "6 tháng / 1 năm / 2 năm" của `admin-dashboard.png` và "Ngày / Tuần / Tháng" của `calendar.png`: một nhóm nút viên thuốc; nút đang chọn nền navy chữ trắng, còn lại nền trắng viền nhạt. Dùng thẻ `radiogroup` hoặc tab cho đúng ngữ nghĩa.

## Tab

Gạch chân 2px màu navy dưới tab đang chọn, chữ 15/600. Dùng cho trang chi tiết nhiều phần (người, nhóm) khi danh sách phần quá dài.

## Menu thả xuống, hộp thoại, ngăn kéo

- Menu thả xuống: nền trắng, bo `md`, bóng `md`, mỗi mục cao 36px, hành động nguy hiểm đặt cuối, màu đỏ.
- Hộp thoại xác nhận (`AlertDialog` hiện có): tiêu đề nói rõ hậu quả, nút nguy hiểm ở bên phải, nút Hủy được trỏ tới đầu tiên.
- Ngăn kéo (`Sheet` hiện có): trượt từ bên phải trên máy tính, từ dưới lên trên điện thoại. Dùng cho bộ lọc và xem nhanh.

## Thông báo

- **Báo thành công sau khi lưu:** thông báo nổi góc dưới bên phải (trên điện thoại thì ở đáy), có biểu tượng ✓, tự ẩn sau 5 giây, `role="status"`.
- **Lỗi** nằm ngay trong form, không dùng thông báo nổi.
- **Hộp nhắc trong trang** (ví dụ "Tài khoản chưa liên kết với hồ sơ"): nền nhạt của trạng thái, biểu tượng, chữ, có thể kèm một nút.

## Trạng thái trống

Biểu tượng lớn 40px trong vòng tròn `--gold-soft`, rồi tiêu đề 16/600, câu giải thích nói bước tiếp theo, và một nút hành động nếu người xem có quyền. Ví dụ: "Chưa có nhóm nào. Tạo nhóm đầu tiên để bắt đầu."

## Đầu trang

Xem bố cục trong patterns.md. Thành phần `PageHeader` gồm:
- **đường dẫn** (tùy chọn, ở trang con);
- tiêu đề h1 và một dòng mô tả màu `--ink-muted`;
- nhóm nút hành động bên phải (tối đa một nút chính);
- trên điện thoại, nút xuống dòng dưới tiêu đề.

## Khối "Thao tác nhanh"

Theo `roles.png`: thẻ nhỏ chứa 2–4 dòng lối tắt. Mỗi dòng có biểu tượng, tên, mô tả một dòng và mũi tên ›. Dùng ở Tổng quan và đầu các trang danh sách lớn (ví dụ "Nhập từ Excel", "Thêm người").
