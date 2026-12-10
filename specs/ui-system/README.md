# Hệ thống giao diện (UI system)

> Trạng thái: **Đã duyệt** v1.0 (2026-12-10; v0.2: chốt màu; v1.0: chọn font Lora)
> Dùng cho: [`010-ui-refresh`](../010-ui-refresh/spec.md) và mọi feature sau (006, 009, 003, 005, 007, 008)

## Mục đích

Đây là **nguồn duy nhất** cho các quyết định giao diện: màu, chữ, khoảng cách, bóng đổ, chuyển động, thành phần dùng chung và bố cục trang. Feature `010` dựng lại giao diện theo tài liệu này. Các feature sau chỉ **dùng lại** những gì đã có ở đây. Cần một thành phần hay bố cục mới thì thêm vào đây trước, rồi mới viết code.

Thứ tự ưu tiên khi hai điều mâu thuẫn:

1. Quy tắc trong `CLAUDE.md`: token màu chỉ đặt ở một chỗ, dịch đủ hai ngôn ngữ, khả năng tiếp cận.
2. Tài liệu này.
3. Ảnh mẫu tham khảo.

## Tài liệu

| File | Nội dung |
|---|---|
| [foundations.md](foundations.md) | Màu, chữ, khoảng cách, bo góc, bóng đổ, chuyển động, biểu tượng, điểm ngắt màn hình |
| [components.md](components.md) | Thành phần dùng chung: nút, ô nhập, thẻ, thẻ số liệu, huy hiệu, ảnh đại diện, bảng, hộp thoại, trạng thái trống... |
| [patterns.md](patterns.md) | Bố cục trang: khung quản trị, Tổng quan, trang danh sách, trang chi tiết, trang soạn thảo, lưới thẻ, lịch, trang công khai; trang hiện có nào dùng bố cục nào |

## Nguồn tham khảo

Chủ dự án gửi ngày 2026-12-10. Ảnh nằm trong `private/ui-design/`. Thư mục này không vào git, vì ảnh là thiết kế của bên khác và có ảnh người thật. Ta chỉ **lấy cảm hứng**, không sao chép nguyên mẫu, tên hay hình của họ.

| Ảnh | Lấy gì |
|---|---|
| `admin-page/admin-dashboard.png` | Hướng chính: menu bên nền navy, nền trang màu ngà, tiêu đề chữ có chân, thẻ số liệu có biểu tượng tròn và biểu đồ nhỏ, danh sách sự kiện có ô ngày, bảng hoạt động gần đây |
| `admin-page/colors.png` | Bảng màu: Navy `#23364D`, Ngà `#F2EDE3`, Vàng dịu `#C2A477`, Trắng `#FFFFFF` |
| `admin-page/roles.png` | Bảng sinh động: khung thẻ có ô tìm kiếm, dòng tiêu đề có nền nhạt, dòng cao, biểu tượng đầu dòng, chồng ảnh đại diện, huy hiệu trạng thái có chấm màu, ô chọn, nút ⋮; ô số liệu nhỏ; khối "thao tác nhanh" |
| `admin-page/plan-and-tasks.png` | Lưới thẻ (cho nhóm hoặc ban): tên, chồng ảnh đại diện, dòng thông tin có biểu tượng, nút ở cuối thẻ |
| `admin-page/content-management.png` | Trang soạn thảo hai cột: nội dung chính bên trái, các bảng "Xuất bản" và "Định dạng" bên phải; nút bo tròn hẳn |
| `admin-page/calendar.png` | Lịch tháng: cột lọc theo loại lịch có màu riêng, sự kiện là các ô màu, chuyển kiểu xem Ngày/Tuần/Tháng/Danh sách |
| `public-pages/public-home.png` | Trang chủ: phần mở đầu tràn ngang với tiêu đề lớn và hai nút, lưới thẻ ảnh bo góc lớn có tiêu đề bên dưới |

Ta **không** lấy theo mẫu:
- màu tím (`roles`, `plan-and-tasks`, `content-management`) và màu xanh ngọc (`calendar`);
- trang công khai nền đen, vì ta chỉ làm giao diện sáng;
- ảnh người thật, vì Hội Thánh chưa có ảnh được đồng ý.

## Nguyên tắc

1. **Rõ trước, đẹp sau.** Người dùng là tình nguyện viên và người lớn tuổi. Chữ thân bài tối thiểu 15px ở khu quản trị và 16px ở trang công khai. Nút và dòng bấm được cao tối thiểu 44px trên điện thoại. Mọi biểu tượng hành động đều có nhãn chữ, hoặc nhãn cho trình đọc màn hình.
2. **Ấm và trang nhã.** Nền ngà, thẻ trắng, navy cho cấu trúc, vàng dịu để nhấn. Không dùng màu chói.
3. **Một cách cho một việc.** Mỗi việc chỉ có một thành phần: một kiểu nút chính, một kiểu huy hiệu trạng thái, một kiểu bảng. Không tự tạo biến thể trong từng trang.
4. **Có nhịp nhưng không ồn.** Phân tầng bằng khoảng trắng, bóng nhẹ và cỡ chữ. Chuyển động ngắn (≤ 200ms) và chỉ để báo phản hồi. Máy bật "giảm chuyển động" thì tắt hết.
5. **Màu luôn kèm chữ.** Trạng thái không bao giờ chỉ dựa vào màu: huy hiệu luôn có chữ, biểu đồ luôn có chú thích.
6. **Hai ngôn ngữ ngang nhau.** Bố cục chịu được chữ tiếng Việt dài hơn khoảng 30% và đủ dấu. Không cắt chữ ở nhãn quan trọng.

## Đã chốt

- 2026-12-10: Màu giao diện theo `colors.png` (navy `#23364D`, vàng dịu `#C2A477`, nền ngà); logo giữ `#1B2A4E` / `#E0A326`.
- 2026-12-10: Font tiêu đề **Lora** (chọn trên trang mẫu so sánh Playfair Display, Lora, Literata); thân bài **Inter**.
