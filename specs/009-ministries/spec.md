# 009: Mục vụ

> Trạng thái: **Đã duyệt** v0.2 (2026-12-16). v0.2: chốt câu hỏi mở 1–5 theo trả lời của chủ dự án (việc chỉ giao cho người dùng quản trị; một trang Kế hoạch chung; Trưởng/Phó nhóm lập kế hoạch thăm cho nhóm mình; lần thăm có hình thức; không sao chép chương trình). v0.1 (2026-12-10): bản nháp đầu.
> Phase 3b trong [000-roadmap.md](../000-roadmap.md) (feature mới v1.1, làm sau `006-finance`)

## Mục tiêu

Cho các ban ngành và nhóm nhỏ một chỗ chung để **lên kế hoạch, giao việc và theo dõi tiến độ**, thay cho tin nhắn rời rạc: lịch các chương trình sắp tới, chương trình và hoạt động trong đó giao việc cho từng người phụ trách, một trang Kế hoạch chung chọn được từng ban (Thờ Phượng, Truyền Thông, Thông Dịch, Thủ Quỹ và các nhóm khác), **kế hoạch thăm viếng** (thay ghi chú thăm viếng của Trưởng nhóm đã bỏ ở `004` v1.5), và trang **Việc của tôi** cho mỗi người.

Việc được giao cho **người dùng quản trị** (người chịu trách nhiệm). Họ tự điều phối tiếp xuống các thành viên khác và ghi lại theo cách của mình; hệ thống không theo dõi người không có tài khoản quản trị.

## Khái niệm

| Khái niệm | Tiếng Anh | Định nghĩa |
|---|---|---|
| Chương trình | Plan | Một kế hoạch có ngày (ví dụ "Lễ Giáng Sinh 2026", "Trại hè thanh niên") thuộc một nhóm (ban ngành hoặc nhóm nhỏ), có mô tả, thời gian, người phụ trách |
| Hoạt động | Activity | Một phần của chương trình (ví dụ "Tập hát", "Trang trí", "Truyền thông"), có thời hạn riêng |
| Việc | Task | Một việc cụ thể giao cho một hoặc vài **người dùng quản trị**, có hạn, trạng thái và **ghi chú vấn đề cần giải quyết** |
| Trạng thái việc | Task status | Cần làm, Đang làm, Đang chờ (vướng), Xong, Hủy |
| Lịch theo dõi | Plan calendar | Lịch tháng chỉ hiện **chương trình** (không hiện việc) của các nhóm mình xem được |
| Lần thăm | Visit | Một lần thăm viếng một người trong danh sách Hội Thánh: người được thăm, người đi thăm (người dùng quản trị), ngày dự kiến, **hình thức** (Đến nhà, Gọi điện, Gặp ở Hội Thánh, Khác), trạng thái (Cần thăm, Đang chờ, Đã thăm), ghi chú ngắn về việc cần theo dõi |
| Việc của tôi | My tasks | Mọi việc và lần thăm đang giao cho tôi, sắp theo hạn |

## Quyền

Theo mô hình vai trò 2026-12-08 và phạm vi nhóm của `004` (đường báo cáo, Trưởng/Phó). Quyền mới (tên chốt ở plan): xem mục vụ, quản lý chương trình của nhóm, quản lý thăm viếng.

| Việc | Ai |
|---|---|
| Tạo, sửa chương trình, hoạt động, việc của một nhóm | Trưởng và Phó của nhóm đó; Core Team với các nhóm báo cáo cho mình; Core Team Leader, Head Unit với mọi nhóm |
| Xem chương trình và việc của một nhóm | Như trên, cộng người dùng quản trị **được giao một việc** trong chương trình đó (chỉ thấy chương trình đó) |
| Được giao việc, được giao đi thăm | Người dùng quản trị đang hoạt động (không phải tài khoản đã mời chưa đăng nhập hay bị vô hiệu hóa) |
| Cập nhật trạng thái và ghi chú của một việc | Người được giao việc đó, và những người sửa được chương trình |
| Lịch theo dõi | Mọi người dùng quản trị, chỉ thấy chương trình của các nhóm mình xem được |
| Lập kế hoạch thăm viếng | Head Unit, Core Team Leader (mọi người); Core Team (người trong các nhóm mình giám sát); Trưởng/Phó nhóm (thành viên nhóm mình) |
| Xem và cập nhật lần thăm | Người được giao đi thăm và những người lập được kế hoạch thăm cho người được thăm đó |
| Ghi chú thăm viếng mục vụ (nội dung nhạy cảm) | **Giữ như `004`**: chỉ Head Unit, Core Team Leader, Core Team. Lần thăm ở feature này chỉ có trạng thái, hình thức và ghi chú ngắn về việc cần theo dõi, **không** là nơi ghi nội dung tâm sự |
| Không thấy mục vụ của nhóm khác | Trưởng/Phó nhóm (ngoài các nhóm mình), Thủ quỹ, Media, Người kiểm đếm, Thư ký, Quản trị hệ thống (trừ khi họ là Trưởng/Phó một nhóm hoặc được giao việc) |

## User stories & tiêu chí chấp nhận

### US1: Chương trình và hoạt động (P1)

Là Trưởng ban Thờ Phượng, tôi muốn tạo chương trình "Lễ Giáng Sinh" với các hoạt động và hạn, để cả ban biết việc gì làm khi nào.

- **Given** tôi là Trưởng ban, **when** tôi tạo chương trình (tên, mô tả, ngày bắt đầu, ngày kết thúc, người phụ trách), **then** chương trình hiện trên trang Kế hoạch khi chọn ban đó và trên lịch theo dõi.
- **Given** chương trình, **when** tôi thêm hoạt động (tên, hạn), **then** hoạt động hiện theo thứ tự hạn.
- **Given** tôi không phải Trưởng/Phó của ban đó (và không giám sát nó), **then** tôi không tạo hay sửa được, kể cả gọi thẳng API.
- Chương trình đã xong hoặc hủy chuyển sang mục "Đã qua", vẫn xem lại được.

### US2: Giao việc và theo dõi tiến độ (P1)

Là Trưởng ban, tôi muốn giao việc cho từng người phụ trách và thấy ai đang vướng ở đâu.

- **Given** một hoạt động, **when** tôi thêm việc (tên, người được giao, hạn, mô tả), **then** việc hiện trong hoạt động và trong "Việc của tôi" của người được giao.
- Người được giao chọn trong danh sách **người dùng quản trị đang hoạt động**; không giao được cho người không có tài khoản quản trị.
- **Given** người được giao đổi trạng thái sang "Đang chờ", **then** họ phải ghi vấn đề cần giải quyết; Trưởng ban thấy việc đó nổi bật.
- **Given** mỗi việc, **then** có phần **ghi chú vấn đề** (nhiều dòng, có tên người viết và thời gian), như một luồng trao đổi ngắn.
- **Given** trang chương trình, **then** thấy tiến độ: số việc xong trên tổng số, việc quá hạn, việc đang chờ; và tiến độ theo từng người.

### US3: Trang Kế hoạch chung, chọn ban (P1)

Là thành viên Ban Truyền Thông, tôi muốn một trang gom kế hoạch và việc của ban mình.

- **Given** trang Kế hoạch (phần Mục vụ của menu), **then** có bộ lọc chọn ban hoặc nhóm; bốn ban Thờ Phượng, Truyền Thông, Thông Dịch, Thủ Quỹ đứng đầu danh sách, sau đó các ban ngành và nhóm nhỏ khác mình xem được.
- **Given** đã chọn một ban, **then** thấy chương trình đang chạy, việc sắp đến hạn, người phụ trách; lựa chọn ban giữ trong địa chỉ trang để gửi link được.
- Trang nhóm (`004`) có liên kết mở trang Kế hoạch đã chọn sẵn nhóm đó.
- Khi chọn Ban Thủ Quỹ, trang chỉ chứa kế hoạch và việc của ban, **không** hiện số liệu tài chính (số liệu ở `006`, theo quyền tài chính).
- Menu không có mục riêng cho từng ban.

### US4: Lịch theo dõi (P2)

Là Core Team Leader, tôi muốn xem lịch các chương trình sắp tới của mọi nhóm để tránh trùng ngày.

- **Given** lịch tháng, **then** mỗi chương trình hiện như một dải từ ngày bắt đầu tới ngày kết thúc, màu theo nhóm; bấm vào mở chương trình.
- Lịch chỉ hiện chương trình, không hiện việc.
- **Given** điện thoại, **then** lịch chuyển sang dạng danh sách theo ngày.
- **Given** hai chương trình chồng ngày của cùng người phụ trách, **then** hiện cảnh báo nhẹ (không chặn).

### US5: Kế hoạch thăm viếng (P1)

Là Core Team (hoặc Trưởng/Phó nhóm), tôi muốn lên kế hoạch thăm các tín hữu trong phạm vi của mình và theo dõi đã thăm ai.

- **Given** tôi chọn một người trong phạm vi của mình, **when** tôi tạo lần thăm (người đi thăm, ngày dự kiến, hình thức, ghi chú việc cần theo dõi), **then** lần thăm ở trạng thái **Cần thăm** và hiện trong "Việc của tôi" của người đi thăm.
- **Given** tôi là Trưởng/Phó nhóm, **then** chỉ chọn được thành viên nhóm mình; chọn người ngoài nhóm bị từ chối, kể cả gọi thẳng API.
- **Given** người đi thăm cập nhật sang **Đã thăm** (ngày thăm thật, hình thức thật), **then** danh sách thăm viếng ghi lại; có thể kèm ghi chú ngắn về việc cần theo dõi tiếp.
- **Given** danh sách thăm viếng, **then** thấy ai lâu chưa được thăm (ví dụ quá 6 tháng), lọc theo nhóm, trạng thái, hình thức.
- Nội dung tâm sự, vấn đề riêng tư vẫn ghi ở **ghi chú thăm viếng** của `004` (chỉ Head Unit, Core Team Leader, Core Team); trang lần thăm nhắc điều này.

### US6: Việc của tôi (P1)

Là bất kỳ người dùng quản trị nào, tôi muốn thấy mọi việc và lần thăm đang giao cho tôi.

- **Given** tôi mở "Việc của tôi" (phần Cá nhân của menu), **then** thấy việc và lần thăm chưa xong, nhóm theo: quá hạn, hôm nay, tuần này, sau đó.
- **Given** một việc, **when** tôi đổi trạng thái hoặc thêm ghi chú ngay trên danh sách, **then** Trưởng ban thấy cập nhật.
- **Given** không có việc nào, **then** trang hiện trạng thái trống thân thiện.
- Mục menu "Việc của tôi" hiện số việc quá hạn.

## Trường hợp biên

- Người được giao rời nhóm, bị vô hiệu hóa hoặc mất quyền: việc chưa xong hiện cảnh báo "người được giao không còn phụ trách" để Trưởng ban giao lại.
- Hồ sơ người bị xóa theo yêu cầu (`004`): lần thăm về người đó bị xóa theo.
- Người được thăm rời nhóm: lần thăm đã lập vẫn còn với người lập và người đi thăm; Trưởng/Phó nhóm cũ không lập lần thăm mới cho người đó.
- Nhóm bị lưu trữ: chương trình chuyển sang chỉ xem.
- Hai người sửa cùng một việc: người lưu sau được báo việc đã đổi.
- Hạn đã qua mà việc chưa xong: hiện là quá hạn, không tự đổi trạng thái.
- Lịch trống: hướng dẫn tạo chương trình đầu tiên.

## Ngoài phạm vi

- Giao việc cho người không có tài khoản quản trị (người phụ trách tự điều phối tiếp).
- Sao chép chương trình cũ thành chương trình mới (mẫu chương trình).
- Nhắc việc qua email hay thông báo đẩy: `008-reports-polish` (cần tên miền cho email).
- Đính kèm tệp vào việc (có thể thêm khi `003-cms` có thư viện tài liệu).
- Điểm danh và đăng ký sự kiện: `005-attendance-events`.
- Ngân sách cho chương trình: liên quan `006`, chưa làm.
- Đồng bộ với Google Calendar.

## Quyết định đã chốt

- 2026-12-10: Mục vụ gồm lịch theo dõi (chỉ kế hoạch), Kế hoạch và việc, trang của Ban Thờ Phượng, Truyền Thông, Thông Dịch, Thủ Quỹ, thăm viếng có trạng thái (cần làm, đang chờ, đã thăm), tiến độ từng người, mỗi việc có ghi chú vấn đề, "Việc của tôi" trong phần Cá nhân (roadmap v1.1).
- 2026-12-10: Trưởng/Phó nhóm không có ghi chú thăm viếng; theo dõi thăm viếng bằng trạng thái ở feature này (`004` v1.5).
- 2026-12-16 (câu 1): việc và lần thăm chỉ giao cho **người dùng quản trị** (người chịu trách nhiệm); họ tự điều phối xuống thành viên và ghi lại theo cách khác.
- 2026-12-16 (câu 2): **một trang Kế hoạch chung** có bộ lọc chọn ban/nhóm; không có mục menu riêng cho từng ban.
- 2026-12-16 (câu 3): Trưởng/Phó nhóm **được lập kế hoạch thăm** cho thành viên nhóm mình, ngoài Head Unit, Core Team Leader, Core Team.
- 2026-12-16 (câu 4): lần thăm có **hình thức**: Đến nhà, Gọi điện, Gặp ở Hội Thánh, Khác.
- 2026-12-16 (câu 5): **không** làm mẫu chương trình / sao chép chương trình.
