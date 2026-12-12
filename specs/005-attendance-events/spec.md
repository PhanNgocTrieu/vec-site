# 005: Điểm danh và sự kiện

> Trạng thái: **Đã duyệt** v0.9 (2026-12-12): Thư ký đánh dấu và sửa bảng Chúa Nhật của mọi nhóm nhỏ (cùng hạn 7 ngày), sửa thông tin người mới. v0.8 (2026-12-12): người mới: chức vụ Nhân sự (Staff Team) xem như Trưởng/Phó nhóm, vì ngang cấp. v0.7 (2026-12-11): ngày bắt đầu điểm danh (mặc định 2027-01-01); thời gian trước đó hiện "-". v0.6: bỏ theo dõi vắng lâu (US3); thống kê chỉ còn tổng hiện diện, tổng vắng theo năm (US5). v0.5: ba loại điểm danh: Chúa Nhật, nhóm nhỏ (cell group), ban ngành (department); mỗi người một nhóm nhỏ, tối đa hai ban ngành (`004` v1.6). v0.4: người mới (thân hữu) chỉ để theo dõi, không chuyển thành hồ sơ; toàn thể ban điều hành xem thông tin người mới; chỉ một buổi nhóm chính (Chúa Nhật). v0.3 (2026-12-11): chốt mọi câu hỏi mở (sửa điểm danh trong 7 ngày, có danh sách chờ, không cần dùng khi mất mạng, tổng số không chia người lớn / thiếu nhi). v0.2 (2026-12-11): ai điểm danh buổi nhóm chính, cách điểm danh, giữ thông tin đăng ký 90 ngày. v0.1 (2026-12-10)
> Phase 5 trong [000-roadmap.md](../000-roadmap.md) (trước Mốc B)

## Mục tiêu

Biết **ai đến sinh hoạt** và **bao nhiêu người** mỗi tuần, và mỗi người hiện diện, vắng bao nhiêu buổi trong năm: điểm danh buổi Chúa Nhật, buổi nhóm nhỏ và buổi ban ngành ngay trên điện thoại, ghi nhận người mới, đăng ký tham dự sự kiện (cho cả khách trên trang công khai), và tổng hợp theo năm.

## Khái niệm

| Khái niệm | Tiếng Anh | Định nghĩa |
|---|---|---|
| Buổi nhóm chính | Sunday service | Buổi nhóm Chúa Nhật của cả Hội Thánh, mỗi tuần một buổi |
| Ngày bắt đầu điểm danh | Attendance start date | Ngày website chính thức dùng để điểm danh (dự kiến 2027-01-01). Trước ngày này không có dữ liệu điểm danh; không ai bị tính vắng |
| Loại điểm danh | Attendance type | Có ba loại: **Chúa Nhật** (buổi nhóm chính), **nhóm nhỏ** (cell group), **ban ngành** (department) |
| Buổi sinh hoạt | Meeting | Một lần diễn ra cụ thể của một loại: buổi Chúa Nhật vào một ngày, hoặc một buổi của một nhóm nhỏ, hoặc một buổi của một ban ngành |
| Điểm danh theo tên | Named attendance | Đánh dấu từng người trong danh sách Hội Thánh có mặt |
| Đếm số người | Head count | Tổng số người có mặt ở một buổi nhóm chính, do Thư ký ghi; gồm cả người không thuộc nhóm nhỏ nào và khách |
| Bảng điểm danh nhóm | Group roll | Danh sách thành viên hiện tại của một nhóm trong một buổi, để đánh dấu ai có mặt. Buổi Chúa Nhật có một bảng cho **mỗi nhóm nhỏ**; buổi nhóm nhỏ, buổi ban ngành có một bảng cho chính nhóm đó |
| Người mới | Newcomer | Thân hữu đến với Hội Thánh, chưa có trong danh sách Hội Thánh. Thư ký ghi thông tin (nếu họ đồng ý) **chỉ để theo dõi** thân hữu đến; không thành hồ sơ tín hữu |
| Sự kiện | Event | Sự kiện có đăng ký tham dự (có thể là sự kiện công khai của `003`) |
| Đăng ký | Registration | Một người hoặc một gia đình đăng ký tham dự sự kiện, có thể có số chỗ giới hạn |

## Quyền

Theo ma trận `001` (dòng "Điểm danh, sự kiện") và mô hình vai trò 2026-12-08. Quyền mới (tên chốt ở plan): điểm danh, xem điểm danh, quản lý sự kiện, xem đăng ký.

| Việc | Ai |
|---|---|
| Điểm danh Chúa Nhật: bảng của nhóm nhỏ mình | Trưởng và Phó nhóm nhỏ đó; Thư ký: bảng của mọi nhóm nhỏ (quản lý, sửa được) |
| Điểm danh buổi nhóm nhỏ | Trưởng và Phó nhóm nhỏ đó |
| Điểm danh buổi ban ngành | Trưởng và Phó ban ngành đó |
| Buổi nhóm chính: ghi tổng số người, ghi và sửa thông tin người mới | Thư ký |
| Xem thông tin người mới | Toàn thể ban điều hành: Head Unit, Core Team Leader, Core Team, Trưởng và Phó mọi nhóm, chức vụ Nhân sự (Staff Team, ngang cấp Trưởng/Phó nhóm). Thư ký giữ quyền ghi, dù Thư ký thuộc Core Team hay Staff Team |
| Xem điểm danh và thống kê | Head Unit, Core Team Leader, Thư ký: tất cả; Core Team: các nhóm báo cáo cho mình; Trưởng/Phó nhóm: nhóm mình |
| Quản lý sự kiện và danh sách đăng ký | Media (sự kiện công khai), Trưởng/Phó (sự kiện của nhóm mình), Thư ký |
| Đăng ký sự kiện công khai | Bất kỳ khách nào, trên trang công khai |
| Không thấy điểm danh | Thủ quỹ, Media (ngoài sự kiện), Người kiểm đếm, Quản trị hệ thống |

## User stories & tiêu chí chấp nhận

### US1: Điểm danh buổi nhóm nhỏ và buổi ban ngành trên điện thoại (P1)

Là Trưởng hoặc Phó một nhóm nhỏ hay một ban ngành, tôi muốn điểm danh buổi sinh hoạt của nhóm mình trong một phút ngay tại chỗ.

- **Given** tôi mở trang điểm danh trên điện thoại, **when** tôi chọn loại (**nhóm nhỏ** hoặc **ban ngành**), nhóm của mình và ngày (mặc định hôm nay), **then** thấy danh sách thành viên hiện tại của nhóm đó, nút bấm to để đánh dấu có mặt. Tôi chỉ thấy các nhóm mình là Trưởng hoặc Phó; nếu chỉ có một nhóm thì nhóm đó được chọn sẵn.
- Buổi nhóm nhỏ và buổi ban ngành là hai loại điểm danh riêng, thống kê riêng; không gộp với Chúa Nhật.
- **Given** tôi chạm vào một người, **then** trạng thái đổi ngay (có mặt / vắng), không cần bấm lưu từng người; số người có mặt cập nhật trên đầu trang.
- **Given** có người ngoài nhóm đến buổi của nhóm, **then** tôi tra tên trong danh sách Hội Thánh để thêm vào buổi này. Người mới chưa có trong danh sách thì Thư ký ghi (US2).
- **Given** buổi đã điểm danh, **when** mở lại trong 7 ngày, **then** sửa được; sau đó chỉ xem.
- Dùng được bằng một tay, chữ lớn, không cuộn ngang.

### US2: Buổi nhóm chính: bảng điểm danh từng nhóm, tổng số và người mới (P1)

Một buổi nhóm chính được ghi nhận theo ba phần: mỗi Trưởng/Phó nhóm điểm danh thành viên nhóm mình; Thư ký ghi tổng số người và thông tin người mới.

- **Given** tôi là Trưởng hoặc Phó nhóm, **when** tôi mở buổi nhóm chính hôm nay, **then** thấy **bảng điểm danh của nhóm nhỏ mình** (thành viên hiện tại) và đánh dấu có mặt như US1. Mỗi nhóm nhỏ có bảng riêng; tôi không thấy bảng của nhóm khác. Ban ngành không có bảng ở buổi Chúa Nhật.
- **Given** tôi là Thư ký, **when** tôi mở buổi nhóm chính, **then** tôi nhập **tổng số người có mặt** (một con số, không chia người lớn / thiếu nhi) và thấy số đã đánh dấu có mặt của từng nhóm nhỏ. Tôi mở được bảng của **mọi nhóm nhỏ** để đánh dấu thêm hoặc sửa (như US1, cùng hạn 7 ngày), vì Trưởng/Phó điểm danh còn Thư ký quản lý.
- **Given** có người mới, **then** Thư ký ghi **thông tin người mới**: họ tên, cách liên hệ (điện thoại hoặc email), ghi chú, và ô đồng ý cho Hội Thánh lưu thông tin để chăm sóc. Không đồng ý thì chỉ được tính vào số người mới, không lưu tên và liên hệ.
- **Given** người mới đến lần hai, **then** Thư ký được gợi ý người đã ghi lần trước để không tạo trùng.
- **Given** tôi thuộc ban điều hành, **when** tôi mở danh sách người mới, **then** thấy những người mới đã đến (ngày đến, số lần đến, thông tin đã ghi) để theo dõi và chăm sóc; chỉ Thư ký sửa được thông tin đã ghi (họ tên, liên hệ, ghi chú).
- **Given** tổng số hoặc thông tin người mới được sửa, **then** có nhật ký.
- Chỉ có một buổi nhóm chính mỗi Chúa Nhật; không cần quản lý danh sách buổi nhóm.

### US3: ~~Theo dõi người vắng lâu~~ (bỏ ở v0.6)

Chủ dự án 2026-12-11: không cần danh sách vắng lâu; chỉ cần tổng hiện diện và tổng vắng theo năm (US5).

### US4: Sự kiện có đăng ký (P1)

Là Media, tôi muốn sự kiện công khai có form đăng ký.

- **Given** một sự kiện bật đăng ký (số chỗ tùy chọn, hạn đăng ký, câu hỏi thêm đơn giản), **then** trang sự kiện công khai có form: họ tên, email hoặc điện thoại, số người đi cùng, câu trả lời, ô đồng ý cho Hội Thánh lưu thông tin để liên hệ về sự kiện.
- **Given** khách gửi form, **then** họ thấy xác nhận trên trang (email xác nhận khi đã có tên miền, `008`); chống spam như form liên hệ của `002`.
- **Given** hết chỗ, **then** form báo đã đủ người và cho đăng ký vào **danh sách chờ**; khách thấy "Bạn đang trong danh sách chờ".
- **Given** có chỗ trống lại (một đăng ký bị gỡ hoặc tăng số chỗ), **then** người quản lý sự kiện thấy danh sách chờ theo thứ tự đăng ký, chuyển người đầu tiên sang đã đăng ký và tự liên hệ báo cho họ (email tự động khi có `008`).
- **Given** tôi mở danh sách đăng ký trong admin, **then** thấy, tìm, xuất Excel, đánh dấu đã đến tại sự kiện.
- Thông tin đăng ký của khách tự xóa **90 ngày** sau ngày sự kiện; số lượng đăng ký vẫn giữ cho thống kê.

### US5: Tổng hiện diện và tổng vắng theo năm (P1)

Là người có quyền xem điểm danh của một nhóm, tôi muốn biết mỗi người đã có mặt và vắng bao nhiêu buổi trong năm.

- **Given** tôi chọn một năm và một loại (Chúa Nhật, nhóm nhỏ, ban ngành), **then** thấy **một bảng tổng kết**: mỗi dòng một người trong các nhóm tôi được xem, hai cột **hiện diện** và **vắng** (số buổi trong năm đó). Không có biểu đồ hay tỉ lệ.
- Chỉ tính các buổi từ **ngày bắt đầu điểm danh** trở đi, và trong lúc người đó là thành viên nhóm; buổi trước khi vào nhóm hoặc sau khi rời nhóm không tính là vắng.
- **Given** một người đã tham gia Hội Thánh từ trước ngày bắt đầu điểm danh, **then** khoảng thời gian từ lúc họ tham gia đến ngày bắt đầu điểm danh **không có số liệu**: bảng không tính khoảng đó là vắng.
- **Given** tôi chọn một năm trước ngày bắt đầu điểm danh (ví dụ 2026), **then** mọi ô hiện **"-"** (không có dữ liệu), không hiện 0.
- Ngày bắt đầu điểm danh cấu hình được trong admin (Quản trị hệ thống), mặc định 2027-01-01. Không điểm danh được cho buổi trước ngày này.
- **Given** tôi chọn loại Chúa Nhật, **then** thấy thêm tổng số người có mặt (theo số Thư ký ghi) và tổng số người mới của năm.
- Xuất Excel.

## Trường hợp biên

- Hai người điểm danh cùng một buổi cùng lúc: cả hai thay đổi đều được giữ (đánh dấu từng người, không ghi đè cả danh sách).
- Mất mạng giữa buổi nhóm: không làm việc khi mất mạng; thao tác không lưu được thì báo lỗi rõ ngay tại người đó, không hiển thị như đã lưu.
- Nhóm chưa có thành viên: hướng dẫn thêm thành viên ở trang nhóm.
- Người bị xóa theo yêu cầu: điểm danh của họ bị xóa; tổng số các buổi cũ vẫn giữ (không gắn tên).
- Người mới đến lần hai: gợi ý người đã ghi lần trước để không tạo trùng (US2).
- Mỗi người chỉ thuộc một nhóm nhỏ, nên chỉ xuất hiện trong một bảng điểm danh của buổi nhóm chính.
- Người không thuộc nhóm nhỏ nào: không có trong bảng nhóm nào, chỉ được tính vào tổng số của Thư ký.
- Tổng số Thư ký nhập nhỏ hơn số đã đánh dấu có mặt ở các bảng nhóm: cảnh báo, vẫn cho lưu.
- Đăng ký trùng (cùng email, cùng sự kiện): báo đã đăng ký, không tạo dòng mới.

## Ngoài phạm vi

- Quét mã QR tự điểm danh (có thể thêm sau).
- Bán vé, thu phí sự kiện.
- Tín hữu đã đăng nhập tự đăng ký sự kiện: `007-member-portal`.
- Email nhắc sự kiện: `008`.
- Chuyển người mới thành hồ sơ tín hữu: không làm. Khi một thân hữu muốn vào danh sách Hội Thánh, Thư ký thêm hồ sơ ở `004` như bình thường.

## Quyết định đã chốt

- 2026-12-03: Điểm danh ưu tiên giao diện điện thoại.
- 2026-12-11: **Buổi nhóm chính** do hai bên ghi: Trưởng và Phó nhóm điểm danh thành viên nhóm nhỏ của mình, mỗi nhóm một bảng điểm danh; Thư ký ghi tổng số người và thông tin người mới. Không có nhiệm vụ "Người điểm danh" riêng.
- 2026-12-11: Thông tin đăng ký sự kiện của khách giữ 90 ngày sau ngày sự kiện.
- 2026-12-11: Sửa điểm danh được trong 7 ngày sau buổi, sau đó chỉ xem.
- 2026-12-11: Sự kiện hết chỗ có danh sách chờ; người quản lý sự kiện chuyển người từ danh sách chờ sang đăng ký.
- 2026-12-11: Điểm danh không cần dùng được khi mất mạng.
- 2026-12-11: Tổng số người buổi nhóm chính là một con số, không chia người lớn / thiếu nhi.
- 2026-12-11: Thông tin người mới chỉ để theo dõi thân hữu đến với Hội Thánh, không chuyển thành hồ sơ tín hữu. Toàn thể ban điều hành (Head Unit, Core Team Leader, Core Team, Staff Team) xem được; Thư ký ghi.
- 2026-12-11: Trưởng và Phó nhóm vẫn điểm danh được buổi của riêng nhóm mình (US1).
- 2026-12-11: Mỗi người chỉ thuộc một nhóm nhỏ và tối đa hai ban ngành (sửa `004` v1.6, task T037); chỉ có một buổi nhóm chính là buổi Chúa Nhật.
- 2026-12-11: Không theo dõi vắng lâu; thống kê chỉ cần **một bảng tổng kết** hiện diện và vắng theo năm của mỗi người, cho từng loại điểm danh. Không biểu đồ, không tỉ lệ.
- 2026-12-11: Số liệu điểm danh tính từ **ngày bắt đầu điểm danh** (dự kiến 2027-01-01, cấu hình được). Khoảng thời gian trước đó, kể cả từ lúc một người tham gia Hội Thánh đến ngày này, hiện "-" và không tính là vắng.
- 2026-12-11: Ở buổi Chúa Nhật, ban ngành không điểm danh riêng: thành viên ban ngành cũng thuộc một nhóm nhỏ, và Chúa Nhật là sinh hoạt chung của Hội Thánh.
- 2026-12-12: Chức vụ Nhân sự (Staff Team) ngang cấp Trưởng/Phó nhóm. Cấp dưới xem được gì thì cấp trên xem được hết: mọi chức vụ trong ban điều hành đều xem người mới.
- 2026-12-12: Ở buổi Chúa Nhật, Trưởng/Phó điểm danh nhóm nhỏ của mình; Thư ký quản lý và đánh dấu, sửa được bảng của mọi nhóm nhỏ, cùng hạn 7 ngày. Buổi nhóm nhỏ và buổi ban ngành vẫn chỉ Trưởng/Phó của nhóm đó. Thư ký sửa được thông tin người mới (có nhật ký).
- 2026-12-11: Ba loại điểm danh: Chúa Nhật (mỗi nhóm nhỏ một bảng, cộng tổng số và người mới của Thư ký), buổi nhóm nhỏ, buổi ban ngành. Trưởng và Phó của nhóm nào điểm danh nhóm đó.
