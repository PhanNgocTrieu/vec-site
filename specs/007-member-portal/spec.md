# 007: Cổng tín hữu

> Trạng thái: **Đã duyệt** v0.2 (2026-12-16). v0.2: chốt câu hỏi mở 1–4 theo trả lời của chủ dự án: mời từng người (Thư ký, Quản trị hệ thống); người dùng quản trị xem phần của mình trong trang quản trị; **bỏ mọi phần gia đình**, cổng chỉ quản lý cá nhân; dâng hiến chỉ của chính mình. v0.1 (2026-12-10): bản nháp đầu.
> Phase 6 trong [000-roadmap.md](../000-roadmap.md) (sau Mốc B)

## Mục tiêu

Cho **tín hữu** (Hội chúng, không phải người dùng quản trị) một trang riêng để tự xem và cập nhật **thông tin của chính mình**, xem lịch sử dâng hiến của mình, và đăng ký sự kiện cho mình. Giảm việc cho Thư ký và để mỗi người kiểm soát dữ liệu cá nhân của mình.

Phạm vi chỉ là **cá nhân**: không có phần gia đình (xem, sửa, đăng ký thay người trong gia đình) ở feature này.

## Khái niệm

| Khái niệm | Tiếng Anh | Định nghĩa |
|---|---|---|
| Tín hữu | Member | Người trong danh sách Hội Thánh có tài khoản cổng tín hữu (khác tài khoản quản trị) |
| Cổng tín hữu | Member portal | Khu riêng cho tín hữu, tách khỏi khu quản trị; giao diện hai ngôn ngữ như trang quản trị |
| Lời mời vào cổng | Portal invite | Email mời một người trong danh sách Hội Thánh đăng nhập vào cổng bằng email trong hồ sơ của họ |

## Quyền

- Tín hữu chỉ thấy **hồ sơ của mình**: thông tin cơ bản, cột mốc của mình, dâng hiến đứng tên mình, đăng ký sự kiện của mình. Không thấy người khác, gia đình, danh sách nhóm, ghi chú thăm viếng, tài chính chung.
- Tín hữu **không** vào được khu quản trị.
- Người dùng quản trị có hồ sơ gắn tài khoản **không** dùng cổng: phần của mình (Thông tin cá nhân đã có từ `004` T033, thêm Dâng hiến của tôi và Đăng ký của tôi) nằm trong phần **Cá nhân** của trang quản trị, cùng nội dung với cổng.
- Mời tín hữu vào cổng, thu hồi lời mời, khóa tài khoản cổng: **Thư ký, Quản trị hệ thống**.
- Quyền mới (tên chốt ở plan): mời vào cổng.

## User stories & tiêu chí chấp nhận

### US1: Mời và vào cổng tín hữu (P1)

Là Thư ký, tôi muốn mời một tín hữu vào cổng khi họ cần; là tín hữu, tôi muốn đăng nhập bằng email như người dùng quản trị.

- **Given** tôi là Thư ký hoặc Quản trị hệ thống, **when** tôi mở hồ sơ một người có email và bấm **Mời vào cổng**, **then** email mời được gửi theo ngôn ngữ của người đó, hồ sơ hiện trạng thái "Đã mời".
- Mời từng người; không có mời hàng loạt.
- **Given** người đó không có email, đã có tài khoản quản trị, hoặc email đã dùng cho một tài khoản khác, **then** không mời được và có lý do rõ.
- **Given** đã được mời, **when** tôi nhập mã đăng nhập (OTP) hoặc dùng Google với email đó, **then** tôi vào cổng tín hữu, ngôn ngữ theo lựa chọn của tôi.
- **Given** email chưa được mời, **then** không đăng nhập được (không có đăng ký công khai), thông báo chung không lộ email nào có trong danh sách.
- **Given** tôi là tín hữu, **when** tôi mở một trang quản trị, **then** bị từ chối.
- Hồ sơ bị xóa theo yêu cầu hoặc chuyển "Đã chuyển đi", hoặc Thư ký khóa: tài khoản cổng bị khóa.

### US2: Thông tin của tôi (P1)

Là tín hữu, tôi muốn tự cập nhật số điện thoại, địa chỉ của tôi.

- **Given** tôi mở trang Thông tin của tôi, **then** thấy thông tin cơ bản của mình (họ tên, ngày sinh, điện thoại, email, địa chỉ, ngôn ngữ) và các cột mốc của mình (chỉ xem).
- **Given** tôi sửa thông tin cơ bản của **chính mình**, **then** lưu ngay, có nhật ký (cùng quy tắc với trang Thông tin cá nhân của trang quản trị, `004` T033).
- Đức tin, sinh hoạt, ghi chú, nhóm, gia đình không sửa được ở đây.

### US3: Lịch sử dâng hiến của tôi (P2)

Là tín hữu, tôi muốn xem tôi đã dâng những gì trong năm.

- **Given** có khoản dâng hiến đứng tên tôi (`006` US5), **then** tôi thấy danh sách theo ngày, quỹ, số tiền, tổng theo năm; tải được bản PDF.
- Tôi **chỉ** thấy dâng hiến đứng tên mình, không thấy của ai khác (kể cả vợ/chồng).
- Khoản đã hủy (void) không tính vào tổng.
- Người dùng quản trị có hồ sơ thấy cùng nội dung ở **Dâng hiến của tôi** trong phần Cá nhân.

### US4: Đăng ký sự kiện cho tôi (P2)

Là tín hữu, tôi muốn đăng ký sự kiện mà không phải gõ lại thông tin.

- **Given** một sự kiện có đăng ký và mở cho tín hữu (`005`), **when** tôi bấm Đăng ký, **then** đăng ký được tạo cho tôi, họ tên và liên hệ lấy từ hồ sơ; vẫn trả lời câu hỏi thêm của sự kiện nếu có.
- Hết chỗ thì vào danh sách chờ, như form công khai.
- Tôi thấy và hủy đăng ký của mình.
- Người dùng quản trị có hồ sơ thấy cùng nội dung ở **Đăng ký của tôi** trong phần Cá nhân.

### US5: Quyền riêng tư của tôi (P2)

Là tín hữu, tôi muốn biết Hội Thánh lưu gì về tôi.

- **Given** tôi mở trang Quyền riêng tư, **then** thấy ngày đồng ý, liên kết chính sách quyền riêng tư (`002`), và nút gửi yêu cầu xuất hoặc xóa dữ liệu (tới Quản trị hệ thống, quy trình `004` T016).

## Trường hợp biên

- Hai người dùng chung một email: không mời được email đã dùng cho một tài khoản khác; Thư ký phải sửa email trước.
- Người không có email (ví dụ trẻ em): không mời được.
- Tín hữu sau đó trở thành người dùng quản trị: tài khoản cổng chuyển thành tài khoản quản trị (cùng email, cùng hồ sơ); không còn vào cổng.
- Email trong hồ sơ đổi sau khi đã mời: lời mời cũ hết hiệu lực; Thư ký mời lại.
- Đăng nhập trên máy dùng chung: phiên tự hết hạn hợp lý, có nút đăng xuất rõ.
- Chưa có tên miền đã xác minh: email mời chỉ gửi được trong môi trường thử (Mailpit); dùng thật khi có tên miền (roadmap câu hỏi mở 1).

## Ngoài phạm vi

- **Mọi phần gia đình**: xem hoặc sửa người trong gia đình, thêm người, chủ hộ, đăng ký sự kiện cho cả gia đình, xem dâng hiến của vợ/chồng (chủ dự án 2026-12-16: chưa cần, chỉ quản lý cá nhân).
- Mời hàng loạt.
- Danh bạ tín hữu (xem số điện thoại của người khác): không làm vì quyền riêng tư.
- Dâng hiến trực tuyến qua cổng thanh toán (backlog).
- App điện thoại native.
- Nhắn tin, diễn đàn.

## Quyết định đã chốt

- 2026-12-03: Tín hữu (phase 5–6) xem và sửa hồ sơ của mình, đăng ký sự kiện, xem lịch sử dâng hiến của mình.
- 2026-12-10: Mỗi người sửa thông tin cơ bản của mình không cần duyệt; sửa thông tin người khác luôn qua yêu cầu (`004` v1.5).
- 2026-12-16 (câu 1): **mời từng người**, do **Thư ký và Quản trị hệ thống**; không mời hàng loạt.
- 2026-12-16 (câu 2): người dùng quản trị có hồ sơ xem phần của mình **trong trang quản trị** (phần Cá nhân), không vào cổng.
- 2026-12-16 (câu 3, 4): **bỏ mọi phần gia đình**; cổng chỉ quản lý cá nhân; dâng hiến chỉ thấy của chính mình.
