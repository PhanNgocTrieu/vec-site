# 009: Mục vụ

> Trạng thái: Bản nháp v0.1, chờ duyệt (2026-12-10)
> Phase 3b trong [000-roadmap.md](../000-roadmap.md) (feature mới v1.1, làm sau `006-finance`)

## Mục tiêu

Cho các ban ngành và nhóm nhỏ một chỗ chung để **lên kế hoạch, giao việc và theo dõi tiến độ**, thay cho tin nhắn rời rạc: lịch các chương trình sắp tới, chương trình và hoạt động trong đó giao việc cho từng người, trang riêng của từng ban (Thờ Phượng, Truyền Thông, Thông Dịch, Thủ Quỹ), **kế hoạch thăm viếng** (thay ghi chú thăm viếng của Trưởng nhóm đã bỏ ở `004` v1.5), và trang **Việc của tôi** cho mỗi người.

## Khái niệm

| Khái niệm | Tiếng Anh | Định nghĩa |
|---|---|---|
| Chương trình | Plan | Một kế hoạch có ngày (ví dụ "Lễ Giáng Sinh 2026", "Trại hè thanh niên") thuộc một nhóm (ban ngành hoặc nhóm nhỏ), có mô tả, thời gian, người phụ trách |
| Hoạt động | Activity | Một phần của chương trình (ví dụ "Tập hát", "Trang trí", "Truyền thông"), có thời hạn riêng |
| Việc | Task | Một việc cụ thể giao cho một hoặc vài người, có hạn, trạng thái và **ghi chú vấn đề cần giải quyết** |
| Trạng thái việc | Task status | Cần làm, Đang làm, Đang chờ (vướng), Xong, Hủy |
| Lịch theo dõi | Plan calendar | Lịch tháng/tuần chỉ hiện **chương trình** (không hiện việc) của các nhóm mình xem được |
| Lần thăm | Visit | Một lần thăm viếng một người hoặc một gia đình: người được thăm, người đi thăm, ngày dự kiến, trạng thái (Cần thăm, Đang chờ, Đã thăm), ghi chú ngắn về việc cần theo dõi |
| Việc của tôi | My tasks | Mọi việc và lần thăm đang giao cho tôi, sắp theo hạn |

## Quyền

Theo mô hình vai trò 2026-12-08 và phạm vi nhóm của `004` (đường báo cáo, Trưởng/Phó). Quyền mới (tên chốt ở plan): xem mục vụ, quản lý chương trình của nhóm, quản lý thăm viếng.

| Việc | Ai |
|---|---|
| Tạo, sửa chương trình, hoạt động, việc của một nhóm | Trưởng và Phó của nhóm đó; Core Team với các nhóm báo cáo cho mình; Core Team Leader, Head Unit với mọi nhóm |
| Xem chương trình và việc của một nhóm | Như trên, cộng thành viên của nhóm đó **nếu có tài khoản admin** (câu hỏi mở 1) |
| Cập nhật trạng thái và ghi chú của một việc | Người được giao việc đó, và những người sửa được chương trình |
| Lịch theo dõi | Mọi người dùng admin, chỉ thấy chương trình của các nhóm mình xem được |
| Lập kế hoạch thăm viếng | Head Unit, Core Team Leader, Core Team (người trong nhóm mình giám sát); Trưởng/Phó nhóm cho thành viên nhóm mình (câu hỏi mở 3) |
| Cập nhật lần thăm | Người được giao đi thăm và người lập kế hoạch |
| Ghi chú thăm viếng mục vụ (nội dung nhạy cảm) | **Giữ như `004`**: chỉ Head Unit, Core Team Leader, Core Team. Lần thăm ở feature này chỉ có trạng thái và ghi chú ngắn về việc cần theo dõi, **không** là nơi ghi nội dung tâm sự |
| Không thấy mục vụ của nhóm khác | Trưởng/Phó nhóm (ngoài các nhóm mình), Thủ quỹ, Media, Người kiểm đếm, Thư ký, Quản trị hệ thống (trừ khi họ là Trưởng/Phó một nhóm) |

## User stories & tiêu chí chấp nhận

### US1: Chương trình và hoạt động (P1)

Là Trưởng ban Thờ Phượng, tôi muốn tạo chương trình "Lễ Giáng Sinh" với các hoạt động và hạn, để cả ban biết việc gì làm khi nào.

- **Given** tôi là Trưởng ban, **when** tôi tạo chương trình (tên, mô tả, ngày bắt đầu, ngày kết thúc, người phụ trách), **then** chương trình hiện trên trang của ban và trên lịch theo dõi.
- **Given** chương trình, **when** tôi thêm hoạt động (tên, hạn), **then** hoạt động hiện theo thứ tự hạn.
- **Given** tôi không phải Trưởng/Phó của ban đó (và không giám sát nó), **then** tôi không tạo hay sửa được, kể cả gọi thẳng API.
- Chương trình đã xong hoặc hủy chuyển sang mục "Đã qua", vẫn xem lại được.

### US2: Giao việc và theo dõi tiến độ (P1)

Là Trưởng ban, tôi muốn giao việc cho từng người và thấy ai đang vướng ở đâu.

- **Given** một hoạt động, **when** tôi thêm việc (tên, người được giao, hạn, mô tả), **then** việc hiện trong hoạt động và trong "Việc của tôi" của người được giao.
- Người được giao là **người trong danh sách Hội Thánh**; nếu người đó không có tài khoản admin thì việc vẫn được giao (để theo dõi) nhưng họ không tự cập nhật được (câu hỏi mở 1).
- **Given** người được giao đổi trạng thái sang "Đang chờ", **then** họ phải ghi vấn đề cần giải quyết; Trưởng ban thấy việc đó nổi bật.
- **Given** mỗi việc, **then** có phần **ghi chú vấn đề** (nhiều dòng, có tên người viết và thời gian), như một luồng trao đổi ngắn.
- **Given** trang chương trình, **then** thấy tiến độ: số việc xong trên tổng số, việc quá hạn, việc đang chờ; và tiến độ theo từng người.

### US3: Trang của từng ban (P1)

Là thành viên Ban Truyền Thông, tôi muốn một trang của ban mình gom kế hoạch và việc.

- **Given** bốn ban Thờ Phượng, Truyền Thông, Thông Dịch, Thủ Quỹ, **then** mỗi ban có một trang: chương trình đang chạy, việc sắp đến hạn, thành viên.
- Các ban ngành và nhóm nhỏ khác cũng có trang kế hoạch, mở từ trang nhóm của họ (câu hỏi mở 2: có cần bốn trang riêng trong menu hay một trang chung có bộ lọc).
- Trang Ban Thủ Quỹ chỉ chứa kế hoạch và việc của ban, **không** hiện số liệu tài chính (số liệu ở `006`, theo quyền tài chính).

### US4: Lịch theo dõi (P2)

Là Core Team Leader, tôi muốn xem lịch các chương trình sắp tới của mọi nhóm để tránh trùng ngày.

- **Given** lịch tháng, **then** mỗi chương trình hiện như một dải từ ngày bắt đầu tới ngày kết thúc, màu theo nhóm; bấm vào mở chương trình.
- Lịch chỉ hiện chương trình, không hiện việc.
- **Given** điện thoại, **then** lịch chuyển sang dạng danh sách theo ngày.
- **Given** hai chương trình chồng ngày của cùng người phụ trách, **then** hiện cảnh báo nhẹ (không chặn).

### US5: Kế hoạch thăm viếng (P1)

Là Core Team, tôi muốn lên kế hoạch thăm các tín hữu trong nhóm tôi giám sát và theo dõi đã thăm ai.

- **Given** tôi chọn một người (hoặc gia đình) trong phạm vi của mình, **when** tôi tạo lần thăm (người đi thăm, ngày dự kiến, ghi chú việc cần theo dõi), **then** lần thăm ở trạng thái **Cần thăm** và hiện trong "Việc của tôi" của người đi thăm.
- **Given** người đi thăm cập nhật sang **Đã thăm** (ngày thăm thật), **then** danh sách thăm viếng ghi lại; có thể kèm ghi chú ngắn về việc cần theo dõi tiếp.
- **Given** danh sách thăm viếng, **then** thấy ai lâu chưa được thăm (ví dụ quá 6 tháng), lọc theo nhóm, trạng thái.
- Nội dung tâm sự, vấn đề riêng tư vẫn ghi ở **ghi chú thăm viếng** của `004` (chỉ Head Unit, Core Team Leader, Core Team); trang lần thăm nhắc điều này.

### US6: Việc của tôi (P1)

Là bất kỳ người dùng admin nào, tôi muốn thấy mọi việc và lần thăm đang giao cho tôi.

- **Given** tôi mở "Việc của tôi" (phần Cá nhân của menu), **then** thấy việc và lần thăm chưa xong, nhóm theo: quá hạn, hôm nay, tuần này, sau đó.
- **Given** một việc, **when** tôi đổi trạng thái hoặc thêm ghi chú ngay trên danh sách, **then** Trưởng ban thấy cập nhật.
- **Given** tài khoản chưa gắn hồ sơ, **then** trang nhắc nhờ Quản trị hệ thống gắn (việc giao theo người trong danh sách Hội Thánh).
- Mục menu "Việc của tôi" hiện số việc quá hạn.

## Trường hợp biên

- Người được giao rời nhóm hoặc chuyển đi: việc chưa xong hiện cảnh báo "người được giao không còn trong nhóm" để Trưởng ban giao lại.
- Hồ sơ người bị xóa theo yêu cầu (`004`): việc và lần thăm về người đó bị xóa theo; việc họ được giao trở thành "chưa giao".
- Nhóm bị lưu trữ: chương trình chuyển sang chỉ xem.
- Hai người sửa cùng một việc: người lưu sau được báo việc đã đổi.
- Hạn đã qua mà việc chưa xong: hiện là quá hạn, không tự đổi trạng thái.
- Lịch trống: hướng dẫn tạo chương trình đầu tiên.

## Ngoài phạm vi

- Nhắc việc qua email hay thông báo đẩy: `008-reports-polish` (cần tên miền cho email).
- Đính kèm tệp vào việc (có thể thêm khi `003-cms` có thư viện tài liệu).
- Điểm danh và đăng ký sự kiện: `005-attendance-events`.
- Ngân sách cho chương trình: liên quan `006`, chưa làm.
- Đồng bộ với Google Calendar.

## Quyết định đã chốt

- 2026-12-10: Mục vụ gồm lịch theo dõi (chỉ kế hoạch), Kế hoạch và việc, trang riêng của Ban Thờ Phượng, Truyền Thông, Thông Dịch, Thủ Quỹ, thăm viếng có trạng thái (cần làm, đang chờ, đã thăm), tiến độ từng người, mỗi việc có ghi chú vấn đề, "Việc của tôi" trong phần Cá nhân (roadmap v1.1).
- 2026-12-10: Trưởng/Phó nhóm không có ghi chú thăm viếng; theo dõi thăm viếng bằng trạng thái ở feature này (`004` v1.5).

## Câu hỏi mở

1. Người được giao việc **không có tài khoản admin** (thành viên ban thường): giao được để theo dõi nhưng không tự cập nhật. Có cần mời họ làm người dùng admin (chức vụ Nhân sự) để họ tự cập nhật không? (cần trước plan)
2. Bốn ban Thờ Phượng, Truyền Thông, Thông Dịch, Thủ Quỹ có **mục menu riêng**, hay một trang Mục vụ chung chọn ban? (cần trước plan)
3. **Ai lập kế hoạch thăm viếng**: chỉ Ban quản trị (Head Unit, Core Team Leader, Core Team), hay cả Trưởng/Phó nhóm cho thành viên nhóm mình? (cần trước plan)
4. Lần thăm có cần ghi **hình thức** (đến nhà, gọi điện, gặp ở Hội Thánh) không? (chốt ở plan)
5. Có cần **mẫu chương trình** (ví dụ Lễ Giáng Sinh năm ngoái, sao chép thành năm nay) không? (chốt ở plan)
