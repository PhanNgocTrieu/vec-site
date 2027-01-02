# Nguyên tắc UI & UX

## Người dùng

- Tình nguyện viên của Hội Thánh, phần lớn **không rành máy tính**; có người nước ngoài.
- Dùng cả **máy tính** và **điện thoại** (ví dụ xem lịch phân công ngay tại buổi nhóm).
- Mỗi người một **chức vụ** quyết định họ thấy gì, sửa được gì. Mục không có quyền thì **không hiện** trong menu; gõ thẳng địa chỉ thì thấy trang "Không có quyền truy cập".

## Nguyên tắc

1. **Chữ rõ, việc rõ**: nhãn nói đúng việc ("Thêm người", "Ghi thu chi"), không dùng thuật ngữ kỹ thuật.
2. **Không bất ngờ**: thao tác xóa, hủy, gỡ luôn hỏi lại; tiền không bao giờ bị xóa, chỉ hủy kèm lý do.
3. **Báo kết quả**: lưu xong có thông báo nhỏ tự ẩn ("Đã lưu."); lỗi nói cách sửa ("Hãy nhập giờ bắt đầu.").
4. **Trống thì hướng dẫn**: danh sách trống có lời nhắc việc nên làm ("Bấm + để thêm…"); người chỉ xem thấy câu phù hợp, không thấy lời mời thêm.
5. **Giữ nội dung đã nhập**: lỗi hay xung đột (hai người cùng sửa) không làm mất những gì người dùng đã gõ.
6. **Hai ngôn ngữ đầy đủ**: mọi chữ theo ngôn ngữ người dùng chọn (Anh/Việt); không lẫn.
7. **Ô trống hiện "-"** trong trang xem chi tiết.
8. **Trang thêm mới luôn mở ra trống, trang sửa luôn mở ra dữ liệu mới nhất**, không còn chữ của lần trước. Riêng nút Back của trình duyệt vẫn đưa về phần đang nhập dở.

## Mẫu giao diện dùng chung

| Mẫu | Dùng khi | Cách hoạt động |
|---|---|---|
| **Đầu trang** (`PageHeader`) | mọi trang | đường dẫn (breadcrumb), tiêu đề, mô tả ngắn; các nút của trang (Sửa, Xóa…) **đứng cạnh nhau** ở góc phải |
| **Khung danh sách** (`DataTableCard`) | mọi danh sách | tiêu đề + số lượng, bộ lọc, nút **[+]** ở góc phải; máy tính là bảng, điện thoại là thẻ xếp dọc |
| **Thêm / sửa trong popup** | mục nhỏ (công việc, cột mốc, khối nội dung, khung chương trình, sự kiện) | [+] hoặc [✎] mở popup có biểu mẫu; lưu xong popup đóng, danh sách cập nhật |
| **Trang biểu mẫu riêng** | biểu mẫu lớn, có tải file (tín hữu, bút toán, tài liệu, bài viết…) | trang `/new` hoặc `/edit`, lưu xong quay về trang chi tiết với thông báo |
| **Xóa có hỏi lại** (`ConfirmDelete`) | mọi thao tác xóa | hộp thoại nêu rõ cái gì bị xóa, nút Hủy và Xóa |
| **Trạng thái trống** (`EmptyState`) | danh sách không có dòng | biểu tượng, câu ngắn, hướng dẫn |
| **Nhãn trạng thái** (`StatusBadge`) | trạng thái (Bản nháp, Đã đăng, Chờ duyệt, Đang làm…) | màu theo ý nghĩa: xám chưa làm/nháp, vàng đang làm/chờ, xanh xong |
| **Ô chọn** (`NativeSelect`) | mọi dropdown, trừ chọn tên người | một kiểu chung, dùng được bằng bàn phím và trên điện thoại |
| **Ô chọn tên** (`NameCombobox`, `PersonSelect`) | mọi chỗ chọn tín hữu hoặc người lãnh đạo | bấm vào ô là danh sách mở ra (chữ viết tắt tên, họ tên, ghi chú nếu có); thấy tối đa 10 tên, còn lại cuộn hoặc gõ để tìm, không cần dấu. Chọn bằng chuột, ngón tay hoặc phím mũi tên và Enter; Esc chỉ đóng danh sách. Phía dưới hết chỗ thì danh sách mở lên trên |
| **Thông báo xong** (`DoneToast`) | sau khi thêm/lưu/xóa | dòng thông báo nhỏ, tự ẩn |

Xem các mẫu này trực tiếp ở `/admin/style-guide` (System admin).

## Chuyển động

Nhẹ và ngắn (dưới 1/4 giây), chỉ để người dùng thấy việc gì vừa xảy ra; không đổi màu, chữ hay bố cục.

| Chỗ | Chuyển động |
|---|---|
| Popup, hộp hỏi lại, menu, ô chọn ngày | hiện dần và lớn nhẹ từ nút vừa bấm (popup ở giữa màn hình); đóng nhanh hơn mở |
| Dòng mới trong danh sách | hiện dần vào chỗ của nó |
| Dòng đang bị xóa | mờ đi trong lúc xóa rồi biến mất; nếu không xóa được thì hiện rõ lại kèm lý do |
| Chuyển tab (Chương trình, Tài nguyên, Tài liệu, nhóm hiện có / đã lưu trữ) | vệt màu trượt từ tab cũ sang tab mới, nội dung mới hiện dần |
| Chuyển trang ở menu bên trái | ô đánh dấu trượt sang mục mới, trang mới hiện dần; trang tải nhanh thì không nháy khung chờ |
| Mở một mục của menu bên trái | danh sách mở ra từ từ; gấp lại thì ngay lập tức |
| Thông báo xong | trượt lên khi hiện, trượt xuống và mờ dần khi tắt |

Ai bật **giảm chuyển động** trên máy (Reduce motion) thì mọi thứ hiện ngay, không chuyển động. Thời gian lấy từ `--motion-*` trong `src/styles/tokens.css`; dòng danh sách tự làm (không dùng bảng hay thẻ chung) thì thêm `data-row`.

## Màu và chữ

- Màu theo logo: **navy** (màu chính) và **vàng** (nhấn). Không dùng mã màu trực tiếp trong component; mọi màu, font, bo góc lấy từ `src/styles/tokens.css`.
- Có **chế độ sáng / tối** (nút ở thanh trên, nhớ lựa chọn trên trình duyệt). Màu mới phải định nghĩa cho cả hai chế độ.
- Tiêu đề: Playfair Display; chữ thường: Inter (Be Vietnam Pro dự phòng). Phẳng, không đổ bóng.

## Điện thoại

- Menu là ngăn kéo mở bằng nút "Mở menu".
- Bảng chuyển thành thẻ xếp dọc; không được có thanh cuộn ngang (trừ timing chart, cố ý cuộn ngang).
- Nút đủ lớn để bấm bằng ngón tay; biểu mẫu một cột.

## Truy cập (accessibility)

- Mọi ô nhập có nhãn; lỗi gắn với ô bị lỗi.
- Nút chỉ có biểu tượng ([+], [✎]) có tên đọc được ("Thêm công việc", "Sửa: Phá băng").
- Dùng được bằng bàn phím (Tab, Enter, Esc đóng popup); đủ tương phản (kiểm tra bằng `pnpm check:ui`).
