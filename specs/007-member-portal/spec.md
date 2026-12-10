# 007: Cổng tín hữu

> Trạng thái: Bản nháp v0.1, chờ duyệt (2026-12-10)
> Phase 6 trong [000-roadmap.md](../000-roadmap.md) (sau Mốc B)

## Mục tiêu

Cho **tín hữu** (Hội chúng, không phải người dùng admin) một trang riêng để tự xem và cập nhật thông tin của mình và gia đình, xem lịch sử dâng hiến của mình, và đăng ký sự kiện. Giảm việc cho Thư ký và người phụ trách, đồng thời để mỗi người kiểm soát dữ liệu cá nhân của mình.

## Khái niệm

| Khái niệm | Tiếng Anh | Định nghĩa |
|---|---|---|
| Tín hữu | Member | Người trong danh sách Hội Thánh có tài khoản cổng tín hữu (khác tài khoản admin) |
| Cổng tín hữu | Member portal | Khu riêng cho tín hữu, tách khỏi khu quản trị; giao diện hai ngôn ngữ như admin |
| Lời mời vào cổng | Portal invite | Email mời một người trong danh sách Hội Thánh tạo đăng nhập vào cổng |
| Người trong gia đình | Household member | Những người cùng gia đình (theo `004`) |

## Quyền

- Tín hữu chỉ thấy **hồ sơ của mình và gia đình mình**; không thấy người khác, danh sách nhóm, ghi chú thăm viếng, tài chính chung.
- Tín hữu **không** vào được khu quản trị. Người dùng admin có hồ sơ gắn tài khoản thì dùng trang Thông tin cá nhân của admin như hiện nay (câu hỏi mở 2: có cần vào cổng nữa không).
- Mời tín hữu vào cổng: Thư ký, Quản trị hệ thống (câu hỏi mở 1).
- Quyền mới (tên chốt ở plan): mời vào cổng.

## User stories & tiêu chí chấp nhận

### US1: Vào cổng tín hữu (P1)

Là tín hữu, tôi muốn đăng nhập bằng email như người dùng admin.

- **Given** Thư ký gửi lời mời tới email trong hồ sơ của tôi, **when** tôi nhập mã đăng nhập (OTP) hoặc dùng Google với email đó, **then** tôi vào cổng tín hữu, ngôn ngữ theo lựa chọn của tôi.
- **Given** email chưa được mời, **then** không đăng nhập được (không có đăng ký công khai), thông báo chung không lộ email nào có trong danh sách.
- **Given** tôi là tín hữu, **when** tôi mở một trang admin, **then** bị từ chối.
- Hồ sơ bị xóa theo yêu cầu hoặc chuyển "Đã chuyển đi": tài khoản cổng bị khóa.

### US2: Thông tin của tôi và gia đình (P1)

Là tín hữu, tôi muốn cập nhật số điện thoại, địa chỉ của tôi và con tôi.

- **Given** tôi mở trang Gia đình của tôi, **then** thấy thông tin cơ bản của mọi người trong gia đình (họ tên, ngày sinh, điện thoại, email, quan hệ), cột mốc của từng người.
- **Given** tôi sửa thông tin cơ bản của **chính mình**, **then** lưu ngay, có nhật ký (giống trang Thông tin cá nhân của admin).
- **Given** tôi sửa thông tin của **người khác trong gia đình** hoặc thêm người (ví dụ con mới sinh), **then** thành **yêu cầu chờ duyệt** của `004` (câu hỏi mở 3: hay chủ hộ được sửa thẳng con chưa thành niên).
- Đức tin, sinh hoạt, ghi chú, nhóm không sửa được ở đây.

### US3: Lịch sử dâng hiến của tôi (P2)

Là tín hữu, tôi muốn xem tôi đã dâng những gì trong năm.

- **Given** có khoản dâng hiến đứng tên tôi (`006` US5), **then** tôi thấy danh sách theo ngày, quỹ, số tiền, tổng theo năm; tải được bản PDF.
- Tôi **không** thấy dâng hiến của người khác, kể cả người trong gia đình (câu hỏi mở 4).
- Chỉ có nếu `006` bật dâng hiến đứng tên.

### US4: Đăng ký sự kiện (P2)

Là tín hữu, tôi muốn đăng ký sự kiện cho cả gia đình mà không phải gõ lại thông tin.

- **Given** một sự kiện có đăng ký (`005`), **when** tôi chọn những người trong gia đình đi cùng, **then** đăng ký được tạo, thông tin lấy từ hồ sơ.
- Tôi thấy và hủy đăng ký của mình.

### US5: Quyền riêng tư của tôi (P2)

Là tín hữu, tôi muốn biết Hội Thánh lưu gì về tôi.

- **Given** tôi mở trang Quyền riêng tư, **then** thấy ngày đồng ý, liên kết chính sách quyền riêng tư (`002`), và nút gửi yêu cầu xuất hoặc xóa dữ liệu (tới Quản trị hệ thống, quy trình `004` T016).

## Trường hợp biên

- Hai gia đình dùng chung một email: không mời được email đã dùng cho một hồ sơ khác; Thư ký phải sửa email trước.
- Trẻ em không có email: không có tài khoản; cha mẹ thấy qua trang gia đình.
- Người rời gia đình (ly hôn, lập gia đình riêng): chỉ thấy gia đình hiện tại; thay đổi gia đình qua yêu cầu của `004`.
- Tài khoản admin cũng là tín hữu: xem câu hỏi mở 2.
- Đăng nhập trên máy dùng chung: phiên tự hết hạn hợp lý, có nút đăng xuất rõ.

## Ngoài phạm vi

- Danh bạ tín hữu (xem số điện thoại của người khác): không làm vì quyền riêng tư.
- Dâng hiến trực tuyến qua cổng thanh toán (backlog).
- App điện thoại native.
- Nhắn tin, diễn đàn.

## Quyết định đã chốt

- 2026-12-03: Tín hữu (phase 5–6) xem và sửa hồ sơ gia đình mình, đăng ký sự kiện, xem lịch sử dâng hiến của mình.
- 2026-12-10: Mỗi người sửa thông tin cơ bản của mình không cần duyệt; sửa thông tin người khác luôn qua yêu cầu (`004` v1.5).

## Câu hỏi mở

1. **Ai mời tín hữu vào cổng**, và mời tất cả một lần hay từng người khi họ muốn? (cần trước plan; email mời cần tên miền đã xác minh, roadmap câu hỏi mở 1)
2. Người dùng admin có hồ sơ: dùng cổng tín hữu cho phần gia đình, hay thêm phần gia đình vào trang Thông tin cá nhân của admin? (cần trước plan)
3. **Chủ hộ** có được sửa thẳng thông tin của con chưa thành niên không, hay mọi thay đổi người khác đều qua yêu cầu? (cần trước plan)
4. Vợ chồng có được xem lịch sử dâng hiến của nhau không? (cần trước plan, nếu làm US3)
