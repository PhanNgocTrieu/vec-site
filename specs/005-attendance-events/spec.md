# 005: Điểm danh và sự kiện

> Trạng thái: Bản nháp v0.1, chờ duyệt (2026-12-10)
> Phase 5 trong [000-roadmap.md](../000-roadmap.md) (trước Mốc B)

## Mục tiêu

Biết **ai đến sinh hoạt** và **bao nhiêu người** mỗi tuần, để chăm sóc người vắng lâu và thấy xu hướng: điểm danh buổi nhóm chính và buổi nhóm nhỏ ngay trên điện thoại, đăng ký tham dự sự kiện (cho cả khách trên trang công khai), và thống kê tham dự.

## Khái niệm

| Khái niệm | Tiếng Anh | Định nghĩa |
|---|---|---|
| Buổi nhóm định kỳ | Service | Buổi nhóm lặp lại (ví dụ Thờ phượng Chúa Nhật 9:00, tiếng Anh) |
| Buổi sinh hoạt | Meeting | Một lần diễn ra cụ thể: một buổi nhóm chính vào một ngày, hoặc một buổi của một nhóm nhỏ hay ban ngành |
| Điểm danh theo tên | Named attendance | Đánh dấu từng người trong danh sách Hội Thánh có mặt |
| Đếm số người | Head count | Chỉ ghi tổng số người (người lớn, thiếu nhi, khách mới) khi không điểm danh theo tên |
| Khách mới | First-time guest | Người lần đầu đến, chưa có trong danh sách Hội Thánh; ghi tên tạm (nếu họ đồng ý) để chăm sóc |
| Sự kiện | Event | Sự kiện có đăng ký tham dự (có thể là sự kiện công khai của `003`) |
| Đăng ký | Registration | Một người hoặc một gia đình đăng ký tham dự sự kiện, có thể có số chỗ giới hạn |
| Vắng lâu | Absent streak | Một người đang sinh hoạt mà vắng nhiều buổi liên tiếp (ngưỡng cấu hình) |

## Quyền

Theo ma trận `001` (dòng "Điểm danh, sự kiện") và mô hình vai trò 2026-12-08. Quyền mới (tên chốt ở plan): điểm danh, xem điểm danh, quản lý sự kiện, xem đăng ký.

| Việc | Ai |
|---|---|
| Điểm danh buổi của một nhóm | Trưởng và Phó nhóm đó |
| Điểm danh buổi nhóm chính | Người được giao (câu hỏi mở 1), Thư ký |
| Xem điểm danh và thống kê | Head Unit, Core Team Leader, Thư ký: tất cả; Core Team: các nhóm báo cáo cho mình; Trưởng/Phó nhóm: nhóm mình |
| Quản lý sự kiện và danh sách đăng ký | Media (sự kiện công khai), Trưởng/Phó (sự kiện của nhóm mình), Thư ký |
| Đăng ký sự kiện công khai | Bất kỳ khách nào, trên trang công khai |
| Không thấy điểm danh | Thủ quỹ, Media (ngoài sự kiện), Người kiểm đếm, Quản trị hệ thống |

## User stories & tiêu chí chấp nhận

### US1: Điểm danh trên điện thoại (P1)

Là Trưởng nhóm nhỏ, tôi muốn điểm danh nhóm trong một phút ngay tại buổi nhóm.

- **Given** tôi mở trang điểm danh trên điện thoại, **when** tôi chọn nhóm và ngày (mặc định hôm nay), **then** thấy danh sách thành viên hiện tại của nhóm, nút bấm to để đánh dấu có mặt.
- **Given** tôi chạm vào một người, **then** trạng thái đổi ngay (có mặt / vắng), không cần bấm lưu từng người; số người có mặt cập nhật trên đầu trang.
- **Given** có người ngoài nhóm đến, **then** tôi tra tên trong danh sách Hội Thánh để thêm vào buổi này, hoặc ghi **khách mới** (tên, ghi chú, có đồng ý lưu thông tin không).
- **Given** buổi đã điểm danh, **when** mở lại trong 7 ngày, **then** sửa được; sau đó chỉ xem (câu hỏi mở 3).
- Dùng được bằng một tay, chữ lớn, không cuộn ngang.

### US2: Buổi nhóm chính: điểm danh hoặc đếm (P1)

Là người điểm danh buổi nhóm Chúa Nhật, tôi muốn ghi số người tham dự.

- **Given** buổi nhóm chính, **then** tôi chọn **đếm số người** (người lớn, thiếu nhi, khách mới) hoặc **điểm danh theo tên** (câu hỏi mở 2).
- **Given** tôi nhập số đếm, **then** số được lưu cho buổi đó; sửa có nhật ký.
- Danh sách buổi nhóm định kỳ (tên, thứ, giờ, ngôn ngữ) quản lý trong admin.

### US3: Theo dõi người vắng lâu (P1)

Là Core Team, tôi muốn biết ai đã vắng lâu để thăm.

- **Given** một người đang sinh hoạt vắng từ N buổi liên tiếp trở lên trong nhóm của họ (N cấu hình, mặc định 4), **then** họ hiện trong danh sách "Vắng lâu" của người có quyền xem nhóm đó.
- **Given** danh sách vắng lâu, **when** tôi bấm "Lập kế hoạch thăm", **then** mở tạo lần thăm của `009` (nếu `009` đã có).
- Người đã chuyển đi hoặc qua đời không hiện.

### US4: Sự kiện có đăng ký (P1)

Là Media, tôi muốn sự kiện công khai có form đăng ký.

- **Given** một sự kiện bật đăng ký (số chỗ tùy chọn, hạn đăng ký, câu hỏi thêm đơn giản), **then** trang sự kiện công khai có form: họ tên, email hoặc điện thoại, số người đi cùng, câu trả lời, ô đồng ý cho Hội Thánh lưu thông tin để liên hệ về sự kiện.
- **Given** khách gửi form, **then** họ thấy xác nhận trên trang (email xác nhận khi đã có tên miền, `008`); chống spam như form liên hệ của `002`.
- **Given** hết chỗ, **then** form báo đã đủ người (câu hỏi mở 4: có danh sách chờ không).
- **Given** tôi mở danh sách đăng ký trong admin, **then** thấy, tìm, xuất Excel, đánh dấu đã đến tại sự kiện.
- Thông tin đăng ký của khách tự xóa sau một thời gian sau sự kiện (câu hỏi mở 5).

### US5: Thống kê tham dự (P2)

Là Head Unit, tôi muốn thấy xu hướng tham dự.

- **Given** tôi chọn khoảng thời gian, **then** thấy biểu đồ số người tham dự buổi nhóm chính theo tuần, và theo từng nhóm.
- **Given** một nhóm, **then** thấy tỉ lệ tham dự trung bình, số khách mới, số người vắng lâu.
- Xuất Excel.

## Trường hợp biên

- Hai người điểm danh cùng một buổi cùng lúc: cả hai thay đổi đều được giữ (đánh dấu từng người, không ghi đè cả danh sách).
- Mất mạng giữa buổi nhóm: thao tác được giữ lại và gửi khi có mạng, có báo hiệu "chưa gửi" (câu hỏi mở 6).
- Nhóm chưa có thành viên: hướng dẫn thêm thành viên ở trang nhóm.
- Người bị xóa theo yêu cầu: điểm danh của họ bị xóa; tổng số các buổi cũ vẫn giữ (không gắn tên).
- Khách mới đến lần hai: gợi ý người đã ghi lần trước để không tạo trùng.
- Đăng ký trùng (cùng email, cùng sự kiện): báo đã đăng ký, không tạo dòng mới.

## Ngoài phạm vi

- Quét mã QR tự điểm danh (có thể thêm sau).
- Bán vé, thu phí sự kiện.
- Tín hữu đã đăng nhập tự đăng ký sự kiện: `007-member-portal`.
- Email nhắc sự kiện: `008`.

## Quyết định đã chốt

- 2026-12-03: Điểm danh ưu tiên giao diện điện thoại.

## Câu hỏi mở

1. **Ai điểm danh buổi nhóm chính**: Ban Chào Mừng, một nhiệm vụ mới "Người điểm danh", hay Thư ký? (cần trước plan)
2. Buổi nhóm chính: **đếm số người**, **điểm danh theo tên**, hay tùy buổi? (cần trước plan)
3. Sửa điểm danh được trong bao lâu sau buổi (đề xuất 7 ngày)? (chốt ở plan)
4. Sự kiện hết chỗ có cần **danh sách chờ** không? (chốt ở plan)
5. Thông tin đăng ký của khách giữ bao lâu sau sự kiện (đề xuất 90 ngày)? (cần trước plan)
6. Điểm danh có cần dùng được **khi không có mạng** không? (chốt ở plan)
