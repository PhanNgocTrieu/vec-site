# 006: Tài chính

> Trạng thái: **Đã duyệt** v1.0 (2026-12-10; v0.2: chủ dự án trả lời câu hỏi mở 2–6, 9, 10 và phạm vi xem; v0.3: quỹ nhận tiền dâng, bỏ import sao kê, không nối trang Dâng hiến; v1.0: bỏ hạn mức duyệt chi, thay bằng đề nghị mua sắm do ban ngành, nhóm gửi)
> Phase 3 trong [000-roadmap.md](../000-roadmap.md) (Mốc B, phần B: tài chính)

## Mục tiêu

Thay sổ quỹ và file Excel bằng một nơi ghi nhận **mọi khoản thu chi của Hội Thánh theo từng quỹ**: biên bản kiểm đếm dâng hiến sau mỗi buổi nhóm (hai người xác nhận), tiền dâng chuyển khoản vào tài khoản ngân hàng (Thủ quỹ nhập tay), các khoản chi có duyệt, khóa sổ hằng tháng và báo cáo thu chi. Mục tiêu là **minh bạch và đối chiếu được**: không xóa số liệu, mọi thay đổi có nhật ký, sổ đã khóa không sửa được, và Ban quản trị xem được báo cáo bất cứ lúc nào.

## Khái niệm

| Khái niệm | Tiếng Anh | Định nghĩa |
|---|---|---|
| Quỹ | Fund | Một nguồn tiền có mục đích riêng (ví dụ quỹ tự trị, quỹ truyền giáo, quỹ nhân sự). Danh sách cấu hình được; mỗi quỹ có số dư riêng |
| Tài khoản tiền | Money account | Nơi tiền thật nằm: **tiền mặt** (két) hoặc **tài khoản ngân hàng**. Một quỹ có thể có tiền ở nhiều tài khoản; đã biết mỗi quỹ có một tài khoản ngân hàng (2026-12-07) |
| Biên bản kiểm đếm | Offering count | Ghi nhận tổng số tiền dâng của một buổi nhóm, mặc định vào **quỹ tự trị**, do một người kiểm đếm lập |
| Xác nhận | Confirmation | Người kiểm đếm thứ hai (khác người lập) kiểm lại và xác nhận biên bản. Biên bản đủ hai xác nhận mới được ghi vào sổ |
| Bút toán | Transaction | Một dòng trong sổ quỹ: thu hoặc chi, số tiền, quỹ, tài khoản tiền, ngày, nội dung, chứng từ |
| Hủy bút toán | Void | Thay cho xóa: bút toán bị đánh dấu hủy kèm lý do, vẫn hiện trong sổ và báo cáo (gạch ngang), không tính vào số dư |
| Đề nghị chi | Expense request | Một ban ngành hoặc nhóm nhỏ đề nghị mua thứ cần thiết (ví dụ Ban Thờ Phượng mua đàn). Được duyệt thì Thủ quỹ chi và ghi sổ |
| Kỳ kế toán | Accounting period | Một tháng. **Khóa sổ** một kỳ thì mọi bút toán trong kỳ chỉ còn xem |
| Chuyển quỹ | Fund transfer | Chuyển tiền giữa hai quỹ hoặc hai tài khoản tiền: một cặp bút toán chi và thu luôn đi cùng nhau |
| Số dư đầu kỳ | Opening balance | Số dư của từng quỹ, tài khoản tiền khi bắt đầu dùng hệ thống |

## Quyền

Khớp với ma trận quyền ở `001-foundation/spec.md` (cột tài chính) và mô hình vai trò 2026-12-08. Quyền mới (tên gọi chốt ở plan): xem tài chính, ghi sổ, khóa sổ, quản lý quỹ, duyệt chi, nhập và xác nhận biên bản kiểm đếm, bình luận báo cáo.

| Việc | Ai |
|---|---|
| Lập biên bản kiểm đếm, xác nhận biên bản của người khác | Người kiểm đếm (Offering counter). Không xem sổ quỹ chi tiết |
| Ghi sổ biên bản đã đủ xác nhận, nhập thu chi, chuyển quỹ, hủy bút toán, khóa sổ tháng | Thủ quỹ (Treasurer) |
| Thêm, sửa, ngưng quỹ và tài khoản tiền | Thủ quỹ, Core Team, Head Unit |
| Quản lý danh sách loại thu chi | Thủ quỹ |
| Gửi đề nghị chi | Mọi người dùng admin; chỉ thấy đề nghị của chính mình |
| Duyệt đề nghị chi | Core Team, Core Team Leader, Head Unit (quyền như nhau). Không ai duyệt đề nghị của chính mình |
| Xem **toàn bộ**: từng bút toán, tên và số tiền của từng người dâng, báo cáo chi tiết, xuất file | Thủ quỹ, Core Team Leader, Core Team, Head Unit |
| Xem **tổng**: tổng thu, tổng chi, số dư theo quỹ, theo tháng và quý | Mọi người dùng admin còn lại (Staff Team, Thư ký, Media, Quản trị hệ thống, Trưởng/Phó nhóm, Người kiểm đếm). Không thấy từng bút toán, tên người dâng, chứng từ |
| Bình luận trên báo cáo tháng, đối chiếu chéo | Core Team phụ trách Ban Thủ Quỹ (theo sơ đồ tổ chức), Head Unit, Core Team Leader. **Không sửa** sổ sách |
| Mở lại kỳ đã khóa | Thủ quỹ, Core Team hoặc Head Unit, bắt buộc ghi lý do; có nhật ký |

Nhật ký tài chính chỉ hiện với người xem được toàn bộ. Mọi quyền kiểm tra ở cơ sở dữ liệu và server, không chỉ ẩn trên giao diện.

## User stories & tiêu chí chấp nhận

### US1: Quỹ và tài khoản tiền (P1)

Là Thủ quỹ, tôi muốn khai báo các quỹ và nơi giữ tiền, để mọi khoản thu chi gắn đúng quỹ.

- **Given** tôi thêm quỹ với tên tiếng Anh, tiếng Việt, mô tả, **then** quỹ hiện trong danh sách và trong mọi ô chọn quỹ.
- **Given** tôi thêm tài khoản tiền (tiền mặt hoặc ngân hàng: tên ngân hàng, 4 số cuối tài khoản), **then** chọn được khi ghi sổ. Số tài khoản đầy đủ không hiện trên danh sách.
- **Given** tôi nhập số dư đầu kỳ cho một quỹ và tài khoản tiền vào một ngày, **then** số dư của quỹ bắt đầu từ đó; số dư đầu kỳ chỉ sửa được khi kỳ đầu chưa khóa.
- **Given** một quỹ đã có bút toán, **when** tôi muốn bỏ nó, **then** chỉ **ngưng dùng** được (không xóa); quỹ ngưng dùng vẫn hiện trong báo cáo cũ.
- Thủ quỹ, Core Team và Head Unit đều thêm, sửa, ngưng được quỹ; mọi thay đổi có nhật ký.
- **Loại thu chi** (dâng hiến, quà tặng, điện nước, lương, truyền giáo...) là danh sách do Thủ quỹ thêm, sửa, ngưng; loại đã dùng chỉ ngưng, không xóa.
- Một quỹ được đánh dấu **nhận tiền dâng buổi nhóm** (ban đầu là quỹ tự trị); biên bản kiểm đếm mặc định ghi vào quỹ này.
- Danh sách quỹ ở đây **không nối** với thông tin dâng hiến trên trang công khai (`002`). Trang công khai có trang quản lý riêng về sau (`003`); kêu gọi dâng hiến công khai chưa làm.

### US2: Biên bản kiểm đếm hai người xác nhận (P1)

Là Người kiểm đếm, tôi muốn lập biên bản ngay trên điện thoại sau buổi nhóm và nhờ người thứ hai xác nhận.

- **Given** tôi mở trang kiểm đếm trên điện thoại, **when** tôi chọn buổi nhóm (ngày, tên buổi), nhập **tổng số tiền** (mặc định vào quỹ nhận tiền dâng buổi nhóm, đổi được sang quỹ khác; không đếm theo mệnh giá vì Hội Thánh chủ yếu dùng tài khoản ngân hàng), **then** biên bản được lưu ở trạng thái **chờ xác nhận**, tổng tự tính, số tiền là số nguyên đồng.
- **Given** một biên bản chờ xác nhận do người khác lập, **when** tôi đếm lại và bấm xác nhận, **then** biên bản sang trạng thái **đã xác nhận**, ghi tên và giờ của cả hai người.
- **Given** biên bản do chính tôi lập, **then** tôi **không** xác nhận được (giao diện và database đều chặn).
- **Given** người xác nhận thấy số không khớp, **when** họ bấm "Không khớp" kèm ghi chú, **then** biên bản trở về người lập để sửa; mọi lần sửa có nhật ký.
- Người kiểm đếm thấy các biên bản gần đây của mình và các biên bản chờ xác nhận; ngoài ra chỉ thấy phần tổng như mọi người dùng admin.
- Hai người cùng xác nhận một lúc: chỉ một lần xác nhận được ghi.

### US3: Ghi sổ biên bản (P1)

Là Thủ quỹ, tôi muốn đưa biên bản đã xác nhận vào sổ quỹ.

- **Given** biên bản đã đủ hai xác nhận, **when** tôi bấm ghi sổ và chọn tài khoản tiền nhận (thường là tiền mặt), **then** mỗi quỹ trong biên bản thành một bút toán thu, ngày là ngày buổi nhóm, liên kết ngược về biên bản.
- **Given** biên bản chưa đủ hai xác nhận, **then** không ghi sổ được.
- Một biên bản chỉ ghi sổ một lần.

### US4: Thu chi, chuyển quỹ, hủy (P1)

Là Thủ quỹ, tôi muốn ghi các khoản thu (chuyển khoản, dâng riêng) và chi, chuyển tiền giữa quỹ hoặc tài khoản.

- **Given** tôi nhập bút toán thu hoặc chi (ngày, quỹ, tài khoản tiền, số tiền, nội dung, loại thu chi, chứng từ đính kèm tùy chọn), **then** số dư quỹ và tài khoản tiền cập nhật.
- **Given** một khoản chi vượt số dư của quỹ, **then** hệ thống cảnh báo trước khi lưu (vẫn lưu được nếu Thủ quỹ xác nhận).
- **Given** tôi chuyển tiền (ví dụ nộp tiền mặt vào ngân hàng, hoặc chuyển từ quỹ này sang quỹ kia), **then** hệ thống tạo một cặp bút toán cân nhau; hủy một bên thì hủy cả cặp.
- **Given** một bút toán sai, **when** tôi hủy với lý do, **then** bút toán vẫn hiện (gạch ngang, có lý do, người hủy, giờ hủy) và không tính vào số dư. **Không có nút xóa.**
- Sửa bút toán trong kỳ chưa khóa: có nhật ký trước/sau. Kỳ đã khóa: không sửa, không hủy, không thêm.

### US5: Dâng hiến đứng tên (P1)

Là Thủ quỹ, tôi muốn ghi người dâng cho các khoản chuyển khoản có ghi tên, để ban điều hành (Head Unit, Core Team Leader, Core Team) biết ai dâng bao nhiêu.

- **Given** một bút toán thu, **when** tôi gắn một người trong danh sách Hội Thánh (tra tên), **then** khoản đó thuộc lịch sử dâng của người đó.
- Dâng ẩn danh (tiền mặt trong biên bản) không gắn tên.
- Tên và số tiền của từng người dâng chỉ hiện với người xem được toàn bộ (Thủ quỹ, Core Team Leader, Core Team, Head Unit). Staff Team và người dùng admin khác chỉ thấy tổng.
- Tín hữu tự xem lịch sử dâng của mình: chưa làm (xem `007`).

### US6: (bỏ ở v0.3)

Import sao kê ngân hàng: không làm. Giữ nguyên số của các user story sau.

### US7: Đề nghị chi (P2)

Là người phục vụ trong một ban ngành hay nhóm nhỏ, tôi muốn gửi đề nghị mua thứ cần thiết và biết khi nào được duyệt, được chi. Là người duyệt, tôi muốn thấy các đề nghị chờ duyệt.

- Khoản chi thường **không cần duyệt**: Thủ quỹ ghi sổ thẳng (US4). Duyệt chỉ áp dụng cho đề nghị chi.
- **Given** tôi là người dùng admin, **when** tôi gửi đề nghị (số tiền dự kiến, mục đích, ban ngành hoặc nhóm nếu có, chứng từ hoặc báo giá tùy chọn), **then** đề nghị ở trạng thái **chờ duyệt** và tôi thấy nó trong danh sách đề nghị của mình.
- **Given** một đề nghị chờ duyệt, **when** một Core Team, Core Team Leader hoặc Head Unit (không phải người gửi) chấp thuận, **then** đề nghị sang **đã duyệt, chờ chi**; ghi tên và giờ người duyệt.
- **Given** người duyệt từ chối kèm lý do, **then** người gửi thấy lý do.
- **Given** một đề nghị đã duyệt, **when** Thủ quỹ chi và ghi sổ khoản chi từ đề nghị (quỹ, tài khoản tiền, số tiền thật, ghi chú), **then** đề nghị sang **đã chi**, liên kết với bút toán; người gửi thấy đã chi.
- Người gửi chỉ thấy đề nghị của mình; không thấy sổ quỹ chi tiết.
- Người gửi hủy được đề nghị của mình khi còn chờ duyệt.

### US8: Khóa sổ tháng (P1)

Là Thủ quỹ, tôi muốn khóa sổ sau khi đối chiếu xong một tháng.

- **Given** tôi khóa sổ tháng 11, **then** mọi bút toán có ngày trong tháng 11 chỉ còn xem; thêm, sửa, hủy đều bị từ chối, kể cả gọi thẳng API.
- **Given** còn biên bản đã xác nhận mà chưa ghi sổ trong tháng, **then** hệ thống cảnh báo trước khi khóa.
- Khóa theo thứ tự: không khóa tháng 12 khi tháng 11 còn mở.
- **Given** một kỳ đã khóa, **when** Thủ quỹ, Core Team hoặc Head Unit mở lại kèm lý do, **then** kỳ mở cho tới khi khóa lại; việc mở lại, lý do và mọi sửa đổi sau đó có nhật ký; báo cáo tháng ghi "đã mở lại" kèm người và ngày.

### US9: Báo cáo (P1)

Là Head Unit, Core Team hoặc Thủ quỹ, tôi muốn xem thu chi theo tháng, quý, năm và theo từng quỹ.

- **Given** tôi chọn một tháng, **then** thấy cho từng quỹ: số dư đầu kỳ, tổng thu, tổng chi, số dư cuối kỳ, và chi tiết theo loại thu chi; bút toán đã hủy hiện riêng.
- **Given** tôi chọn một năm, **then** thấy bảng 12 tháng theo quỹ và biểu đồ thu chi.
- **Given** báo cáo, **when** tôi xuất **Excel** hoặc **PDF**, **then** file có tên Hội Thánh, kỳ báo cáo, ngày xuất, người xuất; số tiền định dạng VND.
- **Given** tôi chọn một quý, **then** thấy bảng tổng kết chi tiêu trong quý; **when** tôi xuất file chi tiết các khoản chi trong quý, **then** có file Excel/PDF để gửi Hội Thánh. File này **không** đưa lên trang công khai.
- **Given** tôi là người dùng admin khác (không xem được toàn bộ), **then** tôi thấy trang tổng: tổng thu, tổng chi, số dư theo quỹ, theo tháng và quý; không thấy từng bút toán, tên người dâng, chứng từ, không xuất được file chi tiết.
- Số dư trong báo cáo luôn khớp tổng các bút toán (kiểm thử tự động).

### US10: Bình luận và đối chiếu (P2)

Là Core Team phụ trách Ban Thủ Quỹ, tôi muốn bình luận trên báo cáo tháng để hỏi lại Thủ quỹ.

- **Given** báo cáo một tháng, **then** người có quyền bình luận viết được bình luận; Thủ quỹ trả lời; bình luận không sửa được số liệu.
- **Given** tôi đã xem và đối chiếu, **when** tôi bấm "Đã đối chiếu", **then** báo cáo tháng ghi tên tôi và ngày đối chiếu.

## Trường hợp biên

- Chưa có quỹ nào: trang kiểm đếm và ghi sổ hướng dẫn Thủ quỹ thêm quỹ trước.
- Chỉ có một Người kiểm đếm trong buổi nhóm: biên bản chờ xác nhận cho tới khi người thứ hai xác nhận (có thể ngày khác); hệ thống không cho bỏ bước này.
- Số tiền: chỉ số nguyên đồng, không âm, có giới hạn trên hợp lý; nhập "1.500.000" hay "1500000" đều hiểu đúng.
- Ngày bút toán trong kỳ đã khóa: từ chối, kèm lời giải thích.
- Hai Thủ quỹ sửa cùng một bút toán: người lưu sau được báo đã thay đổi.
- Hủy một bút toán sinh từ biên bản: biên bản trở lại trạng thái "đã xác nhận, chưa ghi sổ".
- Người kiểm đếm bị gỡ nhiệm vụ khi biên bản đang chờ: biên bản vẫn giữ tên họ, người khác xác nhận được.
- Mất mạng khi đang nhập biên bản trên điện thoại: báo lỗi, dữ liệu đã gõ vẫn trên màn hình để gửi lại. Không làm chế độ ngoại tuyến.
- Tiền ngoại tệ: ngoài phạm vi; mọi số tiền là VND.

## Ngoài phạm vi

- Nhận dâng hiến trực tuyến qua cổng thanh toán (backlog; xem điều khoản Vercel Hobby).
- Kế toán kép đầy đủ, hóa đơn VAT, bảng lương, thuế.
- Ngân sách năm và so sánh với thực chi (có thể thêm sau).
- Nối trực tiếp với ngân hàng (API) và **import file sao kê**: Thủ quỹ nhập tay các khoản chuyển khoản.
- Nối danh sách quỹ với thông tin dâng hiến trên trang công khai; kêu gọi dâng hiến công khai.
- Kiểm đếm theo mệnh giá; chế độ ngoại tuyến.
- Tín hữu xem lịch sử dâng của mình: `007-member-portal`.
- Mẫu báo cáo riêng cho hệ phái (chưa thuộc hệ phái nào).

## Quyết định đã chốt

- 2026-12-03: Quỹ là dữ liệu cấu hình; kiểm đếm bắt buộc hai người khác nhau; không xóa cứng; khóa sổ theo tháng; tiền là số nguyên VND.
- 2026-12-07: Đã biết ba quỹ (tự trị, truyền giáo, nhân sự), mỗi quỹ một tài khoản ngân hàng.
- 2026-12-07: Nhật ký tài chính lưu đủ trước/sau, chỉ hiện với người xem được tài chính.
- 2026-12-08: Core Team phụ trách Ban Thủ Quỹ nhận báo cáo, bình luận, đối chiếu chéo, không sửa sổ sách.
- 2026-12-10 (chủ dự án trả lời):
    - Kiểm đếm chỉ nhập tổng theo quỹ, không theo mệnh giá (Hội Thánh chủ yếu dùng tài khoản ngân hàng, vẫn có lúc dùng tiền mặt).
    - Có dâng hiến đứng tên. Thủ quỹ, Core Team Leader, Core Team, Head Unit thấy toàn bộ; mọi người dùng admin khác (kể cả Staff Team) chỉ thấy tổng thu chi theo quỹ, không công khai.
    - Báo cáo cho Hội Thánh: bảng tổng kết chi tiêu theo quý và file chi tiết các khoản chi trong quý xuất ra để gửi, không đưa lên website.
    - Thêm, ngưng quỹ: Thủ quỹ, Core Team, Head Unit.
    - Mở lại kỳ đã khóa: được, do Thủ quỹ, Core Team hoặc Head Unit, có lý do và nhật ký.
    - Có loại thu chi, Thủ quỹ quản lý danh sách.
    - Không cần chạy khi không có mạng.
    - Tiền dâng buổi nhóm vào quỹ tự trị.
    - Không import sao kê ngân hàng; file Excel xuất ra dựa trên số liệu đã nhập trong admin.
    - Không nối quỹ với trang Dâng hiến công khai; trang công khai có phần quản lý riêng về sau; chưa kêu gọi dâng hiến công khai.
    - Chi tiêu không cần duyệt. **Đề nghị chi** (mua thứ cần thiết cho ban ngành, nhóm nhỏ): mọi người dùng admin gửi; Core Team, Core Team Leader hoặc Head Unit duyệt, quyền như nhau; Thủ quỹ chi rồi ghi sổ, liên kết với đề nghị.
