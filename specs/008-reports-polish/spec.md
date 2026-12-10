# 008: Tổng quan, nhắc nhở và hoàn thiện

> Trạng thái: Bản nháp v0.1, chờ duyệt (2026-12-10)
> Phase 6 trong [000-roadmap.md](../000-roadmap.md) (sau Mốc B)

## Mục tiêu

Hoàn thiện hệ thống sau khi các phần chính đã chạy: trang **Tổng quan** đầy đủ theo từng vai trò, **sinh nhật và kỷ niệm** để chăm sóc tín hữu, **email thông báo và nhắc nhở** (khi đã có tên miền), cùng các việc vận hành còn lại: hướng dẫn sử dụng, thử khôi phục dữ liệu, rà soát bảo mật trước khi mời người dùng thật rộng rãi.

## Khái niệm

| Khái niệm | Tiếng Anh | Định nghĩa |
|---|---|---|
| Thẻ tổng quan | Dashboard card | Một ô trên trang Tổng quan: số liệu, danh sách ngắn hoặc biểu đồ, hiện theo quyền của người xem |
| Kỷ niệm | Anniversary | Ngày nhớ hằng năm lấy từ hồ sơ: sinh nhật, ngày cưới, ngày báp-têm (theo cột mốc của `004`) |
| Thông báo | Notification | Email hệ thống gửi khi có việc liên quan tới người nhận (ví dụ có yêu cầu chờ duyệt) |
| Tóm tắt tuần | Weekly digest | Một email mỗi tuần gom các việc cần chú ý, thay cho nhiều email lẻ |
| Tùy chọn thông báo | Notification preferences | Mỗi người chọn nhận loại thông báo nào |

## Quyền

- Mỗi thẻ tổng quan hiện theo quyền đã có (người không xem được tài chính không thấy thẻ tài chính...). Không có quyền mới cho việc xem.
- Sinh nhật, kỷ niệm: ai xem được hồ sơ người đó thì thấy (Head Unit, Core Team Leader, Core Team, Thư ký: tất cả; Trưởng/Phó nhóm: thành viên nhóm mình).
- Tùy chọn thông báo: mỗi người tự quản của mình.

## User stories & tiêu chí chấp nhận

### US1: Trang Tổng quan theo vai trò (P1)

Là người dùng admin, tôi muốn mở admin là thấy ngay những gì cần làm.

- **Given** tôi là Head Unit, **then** thấy: số tín hữu đang sinh hoạt, tham dự tuần trước và xu hướng (`005`), yêu cầu chờ duyệt, số dư các quỹ và thu chi tháng (`006`), chương trình sắp tới (`009`).
- **Given** tôi là Trưởng nhóm, **then** thấy: nhóm của tôi, người vắng lâu, việc của tôi, sinh nhật trong nhóm tuần này.
- **Given** tôi là Thủ quỹ, **then** thấy: biên bản chờ ghi sổ, kỳ chưa khóa, đề nghị chi đã duyệt chờ chi.
- **Given** một thẻ không có dữ liệu, **then** hiện trạng thái trống có hướng dẫn, không hiện số 0 gây hiểu lầm.
- Mỗi số liệu bấm vào được, dẫn tới trang chi tiết.

### US2: Sinh nhật và kỷ niệm (P1)

Là Trưởng nhóm, tôi muốn biết sinh nhật thành viên trong tuần để chúc mừng.

- **Given** hồ sơ có ngày sinh, **then** người đó hiện trong danh sách "Sinh nhật tuần này / tháng này" của người có quyền xem họ.
- **Given** cột mốc kết hôn hoặc báp-têm có ngày đầy đủ, **then** hiện như kỷ niệm (ví dụ "10 năm ngày cưới").
- Người đã qua đời hoặc chuyển đi không hiện.
- Không hiện năm sinh (tuổi) nếu người xem không có quyền xem hồ sơ đầy đủ (câu hỏi mở 3).

### US3: Email thông báo (P2, cần tên miền)

Là người duyệt, tôi muốn được báo khi có yêu cầu chờ duyệt mà không phải mở admin liên tục.

- **Given** có yêu cầu sửa hồ sơ mới trong phạm vi tôi duyệt, **then** tôi nhận email (theo ngôn ngữ của tôi) có liên kết tới trang duyệt; email không chứa thông tin cá nhân của người được sửa (chỉ "có 1 yêu cầu mới").
- Tương tự cho: việc được giao (`009`), đề nghị chi chờ duyệt (`006`), biên bản chờ xác nhận (`006`).
- **Given** tôi tắt một loại thông báo trong tùy chọn, **then** không nhận loại đó nữa.
- **Given** tôi chọn tóm tắt tuần, **then** nhận một email mỗi tuần thay cho email lẻ.
- Không gửi email nào khi chưa có tên miền đã xác minh (hệ thống báo cho Quản trị hệ thống).

### US4: Hướng dẫn sử dụng (P2)

Là người dùng mới, tôi muốn có hướng dẫn ngắn ngay trong admin.

- **Given** mỗi khu vực chính (Tín hữu, Nhóm, Tài chính, Nội dung, Điểm danh, Mục vụ), **then** có trang hướng dẫn ngắn hai ngôn ngữ, mở từ biểu tượng "?" ở đầu trang.
- Hướng dẫn viết cho người không rành công nghệ, có ảnh minh họa.

### US5: Vận hành an toàn (P1)

Là chủ dự án, tôi muốn chắc dữ liệu không mất và không lộ trước khi mời mọi người.

- **Given** bản backup hằng ngày của production, **when** thử khôi phục vào một môi trường riêng, **then** dữ liệu đầy đủ; quy trình ghi lại trong README, làm lại định kỳ (câu hỏi mở 4).
- **Given** danh sách kiểm tra bảo mật (quyền từng vai trò, RLS mọi bảng, không lộ khóa bí mật, nhật ký), **then** mọi mục đạt trước khi mời người dùng thật rộng rãi; kết quả ghi lại.
- Xác thực hai lớp cho Quản trị hệ thống và Thủ quỹ (câu hỏi mở 5).

## Trường hợp biên

- Ngày sinh 29/2: năm không nhuận hiện vào 28/2.
- Ngày sinh chỉ biết năm (độ chính xác năm): không hiện trong sinh nhật.
- Email bị trả lại: đánh dấu và báo Quản trị hệ thống, không gửi lại liên tục.
- Người nhận bị vô hiệu hóa: không gửi.
- Nhiều thông báo cùng lúc: gom lại, không gửi dồn dập.

## Ngoài phạm vi

- Thông báo đẩy trên điện thoại, tin nhắn SMS, Zalo (có thể thêm sau).
- Báo cáo tùy biến kéo thả.
- CRM đầy đủ (backlog).

## Quyết định đã chốt

- 2026-12-03: Email hệ thống theo ngôn ngữ của người nhận; gửi qua Resend khi có tên miền.
- 2026-12-03: Xác thực hai lớp chưa bắt buộc (backlog).

## Câu hỏi mở

1. **Tên miền**: đã có chưa? Thông báo email (US3) chặn cho tới khi có (roadmap câu hỏi mở 1). (cần trước US3)
2. Những thẻ nào quan trọng nhất cho Head Unit và Core Team trên trang Tổng quan? (chốt ở plan)
3. Trưởng nhóm thấy **tuổi** của thành viên khi chúc sinh nhật không? (chốt ở plan)
4. Thử khôi phục backup bao lâu một lần (đề xuất mỗi quý)? Gói Supabase Pro có backup hằng ngày (cần trước US5)
5. Có bật **xác thực hai lớp** cho Quản trị hệ thống và Thủ quỹ không? (chốt ở plan)
