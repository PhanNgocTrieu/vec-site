# 006: Tài chính

> Trạng thái: Bản nháp v0.1, chờ duyệt (2026-12-10)
> Phase 3 trong [000-roadmap.md](../000-roadmap.md) (Mốc B, phần B: tài chính)

## Mục tiêu

Thay sổ quỹ và file Excel bằng một nơi ghi nhận **mọi khoản thu chi của Hội Thánh theo từng quỹ**: biên bản kiểm đếm dâng hiến sau mỗi buổi nhóm (hai người xác nhận), tiền chuyển khoản vào tài khoản ngân hàng, các khoản chi có duyệt, khóa sổ hằng tháng và báo cáo thu chi. Mục tiêu là **minh bạch và đối chiếu được**: không xóa số liệu, mọi thay đổi có nhật ký, sổ đã khóa không sửa được, và Ban quản trị xem được báo cáo bất cứ lúc nào.

## Khái niệm

| Khái niệm | Tiếng Anh | Định nghĩa |
|---|---|---|
| Quỹ | Fund | Một nguồn tiền có mục đích riêng (ví dụ quỹ tự trị, quỹ truyền giáo, quỹ nhân sự). Danh sách cấu hình được; mỗi quỹ có số dư riêng |
| Tài khoản tiền | Money account | Nơi tiền thật nằm: **tiền mặt** (két) hoặc **tài khoản ngân hàng**. Một quỹ có thể có tiền ở nhiều tài khoản; đã biết mỗi quỹ có một tài khoản ngân hàng (2026-12-07) |
| Biên bản kiểm đếm | Offering count | Ghi nhận số tiền dâng của một buổi nhóm, chia theo quỹ (và theo loại tiền giấy nếu cần), do một người kiểm đếm lập |
| Xác nhận | Confirmation | Người kiểm đếm thứ hai (khác người lập) kiểm lại và xác nhận biên bản. Biên bản đủ hai xác nhận mới được ghi vào sổ |
| Bút toán | Transaction | Một dòng trong sổ quỹ: thu hoặc chi, số tiền, quỹ, tài khoản tiền, ngày, nội dung, chứng từ |
| Hủy bút toán | Void | Thay cho xóa: bút toán bị đánh dấu hủy kèm lý do, vẫn hiện trong sổ và báo cáo (gạch ngang), không tính vào số dư |
| Đề nghị chi | Expense request | Một khoản chi chờ duyệt theo quy trình duyệt chi (quy trình sẽ chốt, câu hỏi mở 2) |
| Kỳ kế toán | Accounting period | Một tháng. **Khóa sổ** một kỳ thì mọi bút toán trong kỳ chỉ còn xem |
| Chuyển quỹ | Fund transfer | Chuyển tiền giữa hai quỹ hoặc hai tài khoản tiền: một cặp bút toán chi và thu luôn đi cùng nhau |
| Số dư đầu kỳ | Opening balance | Số dư của từng quỹ, tài khoản tiền khi bắt đầu dùng hệ thống |

## Quyền

Khớp với ma trận quyền ở `001-foundation/spec.md` (cột tài chính) và mô hình vai trò 2026-12-08. Quyền mới (tên gọi chốt ở plan): xem tài chính, ghi sổ, khóa sổ, quản lý quỹ, duyệt chi, nhập và xác nhận biên bản kiểm đếm, bình luận báo cáo.

| Việc | Ai |
|---|---|
| Lập biên bản kiểm đếm, xác nhận biên bản của người khác | Người kiểm đếm (Offering counter). **Không** xem sổ quỹ và báo cáo |
| Ghi sổ biên bản đã đủ xác nhận, nhập thu chi, chuyển quỹ, hủy bút toán, import sao kê, khóa sổ tháng | Thủ quỹ (Treasurer) |
| Quản lý danh sách quỹ và tài khoản tiền | Thủ quỹ (câu hỏi mở 5: có cần Head Unit duyệt khi thêm quỹ không) |
| Duyệt đề nghị chi | Theo quy trình duyệt chi (câu hỏi mở 2); dự kiến Head Unit |
| Xem sổ quỹ và báo cáo | Thủ quỹ, Head Unit, Core Team Leader, Core Team |
| Bình luận trên báo cáo tháng, đối chiếu chéo | Core Team phụ trách Ban Thủ Quỹ (theo sơ đồ tổ chức), Head Unit, Core Team Leader. **Không sửa** sổ sách |
| Mở lại kỳ đã khóa | Head Unit, theo đề nghị của Thủ quỹ, kèm lý do (câu hỏi mở 6) |
| Không thấy gì về tài chính | Thư ký, Media, Quản trị hệ thống, Trưởng/Phó nhóm (trừ khi được giao nhiệm vụ Thủ quỹ hay Người kiểm đếm). Nhật ký tài chính chỉ hiện với người xem được tài chính |

Mọi quyền kiểm tra ở cơ sở dữ liệu và server, không chỉ ẩn trên giao diện.

## User stories & tiêu chí chấp nhận

### US1: Quỹ và tài khoản tiền (P1)

Là Thủ quỹ, tôi muốn khai báo các quỹ và nơi giữ tiền, để mọi khoản thu chi gắn đúng quỹ.

- **Given** tôi thêm quỹ với tên tiếng Anh, tiếng Việt, mô tả, **then** quỹ hiện trong danh sách và trong mọi ô chọn quỹ.
- **Given** tôi thêm tài khoản tiền (tiền mặt hoặc ngân hàng: tên ngân hàng, 4 số cuối tài khoản), **then** chọn được khi ghi sổ. Số tài khoản đầy đủ không hiện trên danh sách.
- **Given** tôi nhập số dư đầu kỳ cho một quỹ và tài khoản tiền vào một ngày, **then** số dư của quỹ bắt đầu từ đó; số dư đầu kỳ chỉ sửa được khi kỳ đầu chưa khóa.
- **Given** một quỹ đã có bút toán, **when** tôi muốn bỏ nó, **then** chỉ **ngưng dùng** được (không xóa); quỹ ngưng dùng vẫn hiện trong báo cáo cũ.
- Quỹ công khai trên trang Dâng hiến (`002`) vẫn quản lý riêng cho tới khi chủ dự án quyết nối hai danh sách (câu hỏi mở 7).

### US2: Biên bản kiểm đếm hai người xác nhận (P1)

Là Người kiểm đếm, tôi muốn lập biên bản ngay trên điện thoại sau buổi nhóm và nhờ người thứ hai xác nhận.

- **Given** tôi mở trang kiểm đếm trên điện thoại, **when** tôi chọn buổi nhóm (ngày, tên buổi), nhập số tiền theo từng quỹ (và số tờ theo mệnh giá nếu bật, câu hỏi mở 3), **then** biên bản được lưu ở trạng thái **chờ xác nhận**, tổng tự tính, số tiền là số nguyên đồng.
- **Given** một biên bản chờ xác nhận do người khác lập, **when** tôi đếm lại và bấm xác nhận, **then** biên bản sang trạng thái **đã xác nhận**, ghi tên và giờ của cả hai người.
- **Given** biên bản do chính tôi lập, **then** tôi **không** xác nhận được (giao diện và database đều chặn).
- **Given** người xác nhận thấy số không khớp, **when** họ bấm "Không khớp" kèm ghi chú, **then** biên bản trở về người lập để sửa; mọi lần sửa có nhật ký.
- Người kiểm đếm chỉ thấy các biên bản gần đây của mình và các biên bản chờ xác nhận; không thấy sổ quỹ, số dư hay báo cáo.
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

### US5: Dâng hiến đứng tên (P2)

Là Thủ quỹ, tôi muốn ghi người dâng cho các khoản chuyển khoản có ghi tên, để sau này tín hữu xem được lịch sử dâng của mình (`007`).

- **Given** một bút toán thu, **when** tôi gắn một người trong danh sách Hội Thánh (tra tên), **then** khoản đó thuộc lịch sử dâng của người đó.
- Dâng ẩn danh (tiền mặt trong biên bản) không gắn tên.
- Tên người dâng chỉ hiện với người xem được tài chính.
- (câu hỏi mở 4: Hội Thánh có cần theo dõi dâng hiến theo từng người không.)

### US6: Import sao kê ngân hàng (P2)

Là Thủ quỹ, tôi muốn tải file sao kê (CSV hoặc Excel) để không phải gõ từng giao dịch chuyển khoản.

- **Given** tôi tải file sao kê của một tài khoản ngân hàng, **then** hệ thống hiện bảng xem trước: ngày, số tiền, nội dung chuyển khoản; giao dịch đã có trong sổ (cùng ngày, số tiền, mã giao dịch) được đánh dấu trùng và bỏ chọn sẵn.
- **Given** tôi gán quỹ (và người dâng nếu có) cho từng dòng rồi xác nhận, **then** các dòng được chọn thành bút toán; báo tổng số đã thêm, đã bỏ qua.
- File sai định dạng: báo lỗi, không ghi gì. File chỉ đọc trong trình duyệt và không lưu lại.
- (câu hỏi mở 8: ngân hàng nào, mẫu file nào.)

### US7: Duyệt chi (P2)

Là người đề nghị chi, tôi muốn gửi đề nghị và biết khi nào được duyệt. Là người duyệt, tôi muốn thấy các đề nghị chờ duyệt.

- **Given** một đề nghị chi (số tiền, quỹ, mục đích, chứng từ), **then** nó chờ người duyệt theo quy trình (câu hỏi mở 2).
- **Given** người duyệt chấp thuận, **then** Thủ quỹ thấy đề nghị trong danh sách "đã duyệt, chờ chi" và ghi sổ khoản chi từ đó; khoản chi liên kết với đề nghị.
- **Given** người duyệt từ chối kèm lý do, **then** người đề nghị thấy lý do.
- Không ai duyệt đề nghị của chính mình.

### US8: Khóa sổ tháng (P1)

Là Thủ quỹ, tôi muốn khóa sổ sau khi đối chiếu xong một tháng.

- **Given** tôi khóa sổ tháng 11, **then** mọi bút toán có ngày trong tháng 11 chỉ còn xem; thêm, sửa, hủy đều bị từ chối, kể cả gọi thẳng API.
- **Given** còn biên bản đã xác nhận mà chưa ghi sổ trong tháng, **then** hệ thống cảnh báo trước khi khóa.
- Khóa theo thứ tự: không khóa tháng 12 khi tháng 11 còn mở.
- Mở lại kỳ đã khóa theo câu hỏi mở 6; có nhật ký và lý do.

### US9: Báo cáo (P1)

Là Head Unit, Core Team hoặc Thủ quỹ, tôi muốn xem thu chi theo tháng, năm và theo từng quỹ.

- **Given** tôi chọn một tháng, **then** thấy cho từng quỹ: số dư đầu kỳ, tổng thu, tổng chi, số dư cuối kỳ, và chi tiết theo loại thu chi; bút toán đã hủy hiện riêng.
- **Given** tôi chọn một năm, **then** thấy bảng 12 tháng theo quỹ và biểu đồ thu chi.
- **Given** báo cáo, **when** tôi xuất **Excel** hoặc **PDF**, **then** file có tên Hội Thánh, kỳ báo cáo, ngày xuất, người xuất; số tiền định dạng VND.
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
- Mất mạng khi đang nhập biên bản trên điện thoại: dữ liệu đã gõ không mất khi gửi lại (câu hỏi mở 9 nếu cần dùng hoàn toàn ngoại tuyến).
- Tiền ngoại tệ: ngoài phạm vi; mọi số tiền là VND.

## Ngoài phạm vi

- Nhận dâng hiến trực tuyến qua cổng thanh toán (backlog; xem điều khoản Vercel Hobby).
- Kế toán kép đầy đủ, hóa đơn VAT, bảng lương, thuế.
- Ngân sách năm và so sánh với thực chi (có thể thêm sau).
- Nối trực tiếp với ngân hàng (API); chỉ import file sao kê.
- Tín hữu xem lịch sử dâng của mình: `007-member-portal`.
- Mẫu báo cáo riêng cho hệ phái (chưa thuộc hệ phái nào).

## Quyết định đã chốt

- 2026-12-03: Quỹ là dữ liệu cấu hình; kiểm đếm bắt buộc hai người khác nhau; không xóa cứng; khóa sổ theo tháng; tiền là số nguyên VND.
- 2026-12-07: Đã biết ba quỹ (tự trị, truyền giáo, nhân sự), mỗi quỹ một tài khoản ngân hàng.
- 2026-12-07: Nhật ký tài chính lưu đủ trước/sau, chỉ hiện với người xem được tài chính.
- 2026-12-08: Core Team phụ trách Ban Thủ Quỹ nhận báo cáo, bình luận, đối chiếu chéo, không sửa sổ sách.

## Câu hỏi mở

1. **Danh sách quỹ chính thức** (ngoài ba quỹ đã biết) và quỹ nào nhận tiền dâng trong buổi nhóm. (cần trước plan)
2. **Quy trình duyệt chi**: khoản nào cần duyệt (mọi khoản, hay trên một hạn mức)? Ai duyệt (Head Unit, Core Team Leader, hai người)? Người đề nghị chi là ai (Trưởng ban, bất kỳ người dùng admin)? (cần trước plan; nếu chưa chốt, US7 tách sang sau)
3. Biên bản kiểm đếm có cần **đếm theo mệnh giá** (số tờ 500.000đ, 200.000đ...) hay chỉ tổng theo quỹ? (cần trước plan)
4. Có cần **dâng hiến đứng tên** (US5) không, và tín hữu có được xem lịch sử dâng của mình không (`007`)? (cần trước plan)
5. Thêm hoặc ngưng một quỹ: Thủ quỹ tự làm, hay cần Head Unit duyệt? (cần trước plan)
6. **Mở lại kỳ đã khóa**: có cho phép không; nếu có, ai làm (Head Unit) và có cần hai người không? (cần trước plan)
7. Có nối danh sách quỹ với các quỹ hiện trên trang Dâng hiến công khai không? (chốt ở plan)
8. Ngân hàng của các tài khoản và **mẫu file sao kê** (tên cột, chỉ cột; không gửi dữ liệu thật). (cần trước task import)
9. Trang kiểm đếm có cần chạy khi **không có mạng** (lưu tạm, gửi sau) không? (chốt ở plan)
10. Có cần **loại thu chi** cố định (ví dụ: dâng hiến, quà tặng, điện nước, lương, truyền giáo...) để báo cáo theo loại không? Danh sách do ai quản lý? (cần trước plan)
