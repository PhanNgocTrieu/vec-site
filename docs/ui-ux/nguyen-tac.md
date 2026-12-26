# Nguyên tắc UI & UX

## Người dùng

- Tình nguyện viên của Hội Thánh, phần lớn **không rành máy tính**; có người nước ngoài.
- Dùng cả **máy tính** và **điện thoại** (ví dụ thủ quỹ ghi thu chi ngay tại buổi nhóm).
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
| **Ô chọn** (`NativeSelect`) | mọi dropdown | một kiểu chung, dùng được bằng bàn phím và trên điện thoại |
| **Thông báo xong** (`DoneToast`) | sau khi thêm/lưu/xóa | dòng thông báo nhỏ, tự ẩn |

Xem các mẫu này trực tiếp ở `/admin/style-guide` (System admin).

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
