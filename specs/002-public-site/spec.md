# 002: Trang công khai (Public site)

> Trạng thái: **Đã duyệt** v1.2 (2026-12-07)
> Phase 1 trong [000-roadmap.md](../000-roadmap.md)

## Mục tiêu

Cho người lạ, người mới và tín hữu một trang web song ngữ (Anh/Việt, mặc định tiếng Anh) để biết Vision English Church là ai, nhóm lúc nào ở đâu, liên hệ thế nào và dâng hiến ra sao. Đây là phần lớn của **Mốc A** (ra mắt trang công khai).

Feature này **không** có màn hình quản lý: nội dung các trang nằm trong mã nguồn (file bản dịch), developer sửa qua PR. Ban Media bắt đầu tự sửa nội dung từ `003-cms` (làm sau `004` và `006`, theo roadmap v0.6).

Feature này dựng trên những gì `001-foundation` đã làm, **không làm lại**: khung trang công khai song ngữ (`/` tiếng Anh, `/vi` tiếng Việt, nút chuyển ngôn ngữ giữ nguyên trang, `<html lang>`, hreflang, trang 404 song ngữ: US6, T026), design token màu navy và vàng, logo và favicon rút gọn (T015), cơ chế bản dịch có dự phòng tiếng Anh (T016), email qua Resend ở chế độ thử cho đến khi có tên miền. Feature 002 chỉ thêm **nội dung và các trang thật** lên khung đó.

## Khái niệm

| Khái niệm | Tiếng Anh | Định nghĩa |
|---|---|---|
| Giờ nhóm | Service times | Các buổi nhóm định kỳ trong tuần: tên buổi, thứ, giờ, ngôn ngữ của buổi nhóm, địa điểm |
| Quỹ dâng hiến công khai | Giving fund | Một quỹ mà khách có thể chuyển khoản dâng vào, hiển thị trên trang Dâng hiến kèm mã QR riêng. Danh sách này nằm trong mã nguồn ở feature này; chưa nối với danh sách quỹ cấu hình được của `006-finance` |
| Nội dung chuyển khoản | Transfer note | Chuỗi chữ ghi trong lệnh chuyển khoản để Thủ quỹ biết tiền thuộc quỹ nào, ví dụ `TRUYEN GIAO`. Mỗi quỹ có một nội dung riêng, đã điền sẵn trong mã QR |
| Mã VietQR | VietQR code | Mã QR theo chuẩn chuyển khoản liên ngân hàng Việt Nam; quét bằng app ngân hàng sẽ điền sẵn ngân hàng, số tài khoản, tên chủ tài khoản và nội dung chuyển khoản. Không điền sẵn số tiền |

## Quyền

- Mọi trang trong feature này **công khai**, không cần đăng nhập.
- **Không có quyền mới.** Không ai sửa được nội dung qua admin ở feature này. Mọi thay đổi nội dung, đặc biệt thông tin tài khoản dâng hiến, đi qua PR do developer duyệt.
- Tin nhắn từ form liên hệ **không lưu trong hệ thống**, chỉ gửi qua email tới một hộp thư cấu hình sẵn (xem US5). Vì vậy không ai xem được tin nhắn trong admin.
- Trang công khai không hiển thị bất kỳ danh sách tín hữu, thông tin liên lạc cá nhân hay dữ liệu nội bộ nào.

## Danh sách trang

| Trang | Tiếng Anh (`/...`) | Tiếng Việt (`/vi/...`) |
|---|---|---|
| Trang chủ | `/` | `/vi` |
| Giới thiệu | `/about` | `/vi/about` |
| Giờ nhóm & địa điểm | `/visit` | `/vi/visit` |
| Liên hệ | `/contact` | `/vi/contact` |
| Dâng hiến | `/give` | `/vi/give` |
| Chính sách quyền riêng tư | `/privacy` | `/vi/privacy` |

Đường dẫn giữ tiếng Anh ở cả hai ngôn ngữ để nút chuyển ngôn ngữ luôn tìm được trang tương ứng. Tên đường dẫn cụ thể chốt ở `plan.md`.

## User stories & tiêu chí chấp nhận

### US1: Trang chủ (P1)

Là người lần đầu biết đến Hội Thánh, tôi muốn trong vài giây hiểu Hội Thánh là ai và nhóm khi nào, để quyết định có đến không.

- **Given** tôi mở `/`, **then** tôi thấy logo, tên Vision English Church, câu tầm nhìn, giờ nhóm chính và địa chỉ ngắn, cùng các nút dẫn tới Giờ nhóm & địa điểm, Liên hệ và Dâng hiến.
- **Given** tôi mở `/vi`, **then** toàn bộ nội dung trên hiển thị bằng tiếng Việt.
- Giờ nhóm trên trang chủ lấy từ **cùng một nguồn** với trang Giờ nhóm (sửa một chỗ, hai trang đổi theo).
- **Given** màn hình điện thoại rộng 360px, **then** không có thanh cuộn ngang và các nút đủ lớn để bấm.

### US2: Trang giới thiệu (P1)

Là khách, tôi muốn biết Hội Thánh tin gì và hướng tới điều gì.

- **Given** tôi mở trang Giới thiệu, **then** tôi thấy: câu chuyện ngắn về Hội Thánh, khải tượng (tuyên ngôn và ý nghĩa từng phần), sứ mạng, mười giá trị cốt lõi, tóm tắt chương trình đào tạo môn đồ, và phần niềm tin cơ bản.
- Trang không có danh sách hay ảnh của mục sư, lãnh đạo, tín hữu (xem Ngoài phạm vi).

### US3: Giờ nhóm & địa điểm (P1)

Là người muốn đến dự, tôi muốn biết nhóm lúc nào, ở đâu và đi đến bằng cách nào.

- **Given** tôi mở trang Giờ nhóm, **then** tôi thấy từng buổi nhóm định kỳ: tên buổi, thứ, giờ bắt đầu, ngôn ngữ của buổi nhóm.
- Giờ hiển thị theo giờ Việt Nam, định dạng theo ngôn ngữ trang (ví dụ `9:00 AM` ở tiếng Anh, `9:00` ở tiếng Việt).
- Trang có địa chỉ đầy đủ và **đường dẫn mở Google Maps** tới địa điểm. Trang không nhúng bản đồ của bên thứ ba (tránh cookie theo dõi).
- Trang có phần "Lần đầu đến" ngắn: nên đến sớm bao nhiêu, gửi xe ở đâu, có gì cho trẻ em (nếu có).

### US4: Dâng hiến bằng chuyển khoản (P1)

Là tín hữu hoặc khách, tôi muốn quét mã QR để dâng hiến vào đúng quỹ mà không phải gõ tay số tài khoản.

- **Given** tôi mở trang Dâng hiến, **then** tôi thấy mỗi quỹ dâng hiến công khai một thẻ riêng, gồm: tên quỹ, mô tả ngắn, **mã VietQR riêng của quỹ**, tên ngân hàng, số tài khoản, tên chủ tài khoản và nội dung chuyển khoản.
- **Given** tôi quét mã QR của một quỹ bằng app ngân hàng, **then** app điền sẵn đúng ngân hàng, số tài khoản và nội dung chuyển khoản của quỹ đó; số tiền để trống.
- Có test tự động giải mã từng mã QR và kiểm tra số tài khoản, ngân hàng, nội dung chuyển khoản trong mã **trùng khớp** với chữ hiển thị trên thẻ.
- **Given** tôi bấm nút sao chép cạnh số tài khoản hoặc nội dung chuyển khoản, **then** giá trị được sao chép và có thông báo ngắn "Đã sao chép".
- **Given** tôi đang xem trên điện thoại, **then** tôi lưu được ảnh mã QR để mở trong app ngân hàng.
- Tên và mô tả quỹ có bản tiếng Anh và tiếng Việt. Nội dung chuyển khoản **giống nhau** ở cả hai ngôn ngữ, không dấu, để sao kê ngân hàng đọc được.
- Trang có lời nhắc: Hội Thánh **không bao giờ** nhắn tin xin chuyển khoản vào tài khoản khác; chỉ tin thông tin trên trang này.
- Trang không thu tiền trực tiếp, không có cổng thanh toán.

### US5: Liên hệ (P1)

Là khách, tôi muốn gửi câu hỏi cho Hội Thánh hoặc liên lạc trực tiếp.

- **Given** tôi mở trang Liên hệ, **then** tôi thấy email, số điện thoại, các kênh mạng xã hội chính thức của Hội Thánh, địa chỉ và form liên hệ.
- Form gồm: họ tên, email, chủ đề (Lần đầu đến thăm / Xin cầu nguyện / Câu hỏi khác), nội dung, và ô đồng ý với chính sách quyền riêng tư (có đường dẫn tới trang Chính sách).
- **Given** tôi điền đủ và hợp lệ, **when** tôi bấm Gửi, **then** một email được gửi tới hộp thư nhận liên hệ của Hội Thánh, với địa chỉ trả lời (reply-to) là email của tôi, và tôi thấy thông báo gửi thành công.
- **Given** tôi bỏ trống trường bắt buộc, nhập email sai định dạng hoặc chưa tích ô đồng ý, **when** tôi bấm Gửi, **then** form báo lỗi ngay tại từng trường, bằng ngôn ngữ của trang, và không gửi gì.
- Tin nhắn **không được lưu** trong cơ sở dữ liệu và **không xuất hiện trong log** của hệ thống (chỉ ghi nhận là có một lần gửi, thành công hay thất bại).
- Hộp thư nhận là cấu hình môi trường, không viết cứng trong mã. Trước khi có tên miền, email chỉ gửi được tới hộp thư của người quản trị (giới hạn của dịch vụ email ở chế độ thử).
- Email gửi tới hộp thư nhận ghi rõ ngôn ngữ người gửi đã dùng, để người trả lời chọn ngôn ngữ phù hợp.

### US6: Chính sách quyền riêng tư (P1)

Là khách, tôi muốn biết Hội Thánh làm gì với thông tin tôi gửi.

- **Given** tôi mở trang Chính sách quyền riêng tư, **then** tôi thấy: dữ liệu thu qua form liên hệ, mục đích, nơi nhận (hộp thư email của Hội Thánh), thời gian giữ, cách yêu cầu xóa, và thông tin liên hệ.
- Trang ghi rõ website không dùng cookie quảng cáo hay theo dõi.
- Footer mọi trang có đường dẫn tới trang này.

### US7: Tìm thấy trên Google và chia sẻ đẹp (P2)

Là người tìm "Vision English Church" hoặc "Hội Thánh tiếng Anh" trên Google, hoặc nhận đường dẫn qua Zalo/Facebook, tôi muốn thấy đúng tên, mô tả và hình đại diện.

- Mỗi trang có tiêu đề và mô tả riêng theo ngôn ngữ.
- Mỗi trang có ảnh chia sẻ (Open Graph) dùng logo và màu thương hiệu; chia sẻ đường dẫn lên Facebook/Zalo hiện tiêu đề, mô tả, ảnh.
- Có sitemap liệt kê mọi trang công khai ở cả hai ngôn ngữ, kèm liên kết ngôn ngữ thay thế; có file robots.
- Trang chủ có dữ liệu có cấu trúc mô tả Hội Thánh (tên, địa chỉ, giờ nhóm) để Google hiểu.
- Favicon và biểu tượng màn hình chính đã có từ `001-foundation` (T015); feature này chỉ kiểm tra chúng hiển thị trên mọi trang mới.
- **Given** môi trường preview hoặc trang admin, **then** máy tìm kiếm được yêu cầu không lập chỉ mục (noindex). Chỉ production mới cho lập chỉ mục.

### US8: Nhận diện thương hiệu và chất lượng hiển thị (P1)

Là Hội Thánh, tôi muốn trang web trông thống nhất, nhanh và dễ dùng cho mọi người, kể cả người lớn tuổi.

- Màu, font, bo góc lấy từ bộ design token chung của `001-foundation`; không thêm mã màu riêng trong trang.
- Header của `001-foundation` được bổ sung **menu** tới các trang mới (thu gọn trên điện thoại). Footer được bổ sung địa chỉ, giờ nhóm ngắn, liên hệ, mạng xã hội và đường dẫn Chính sách quyền riêng tư.
- Trang dùng được hoàn toàn bằng bàn phím; ảnh có mô tả thay thế; tương phản màu đạt WCAG AA.
- Điểm Lighthouse (điện thoại) của mỗi trang: Accessibility ≥ 95, SEO ≥ 95, Performance ≥ 90 trên production.
- Trang 404 (đã có ở `001-foundation`) có đường dẫn về trang chủ và menu mới.

## Trường hợp biên

- **Thiếu bản dịch**: mọi nội dung của feature này phải có đủ hai ngôn ngữ. Kiểm tra bản dịch của `001-foundation` hiện chỉ **cảnh báo** khi thiếu chuỗi tiếng Việt; với nội dung trang công khai, thiếu bản dịch là **lỗi chặn PR** (đã chốt 2026-12-06). Nếu vẫn lọt một chuỗi, hiển thị bản tiếng Anh (cơ chế của `001-foundation`).
- **Gửi form liên hệ thất bại** (dịch vụ email lỗi, mất mạng): báo lỗi rõ, **giữ nguyên nội dung đã nhập**, gợi ý liên hệ trực tiếp qua email hoặc điện thoại.
- **Spam form liên hệ**: có bẫy chống bot và giới hạn số lần gửi từ cùng một nguồn trong một khoảng thời gian; vượt giới hạn thì báo "Bạn gửi quá nhiều lần, hãy thử lại sau". Không dùng dịch vụ captcha theo dõi người dùng.
- **Bấm Gửi hai lần liên tiếp**: chỉ gửi một email.
- **Nội dung form quá dài** hoặc chứa mã HTML: giới hạn độ dài từng trường; nội dung được gửi dưới dạng văn bản thuần, không thực thi mã.
- **Khách nhập thông tin nhạy cảm** (xin cầu nguyện kèm chuyện riêng): không lưu trong hệ thống; chỉ nằm trong hộp thư nhận. Chính sách quyền riêng tư nói rõ điều này.
- **Đổi số tài khoản hoặc thêm/bớt quỹ**: chỉ qua PR; test giải mã QR chạy lại và phải khớp.
- **Một quỹ tạm ngừng nhận**: bỏ khỏi danh sách trong mã; trang không còn hiển thị quỹ đó.
- **Không có JavaScript**: các trang nội dung vẫn đọc được; nút sao chép và form có thể không hoạt động nhưng số tài khoản, email, điện thoại vẫn hiển thị.
- **Ngôn ngữ không hỗ trợ trong URL** (ví dụ `/fr/give`): trang 404 (đã có ở `001-foundation`).

## Ngoài phạm vi

- Bài viết, bài giảng, sự kiện, thư viện ảnh và màn hình cho Ban Media sửa nội dung trang: `003-cms`. Trang chủ ở feature này chưa có mục "bài giảng mới" hay "sự kiện sắp tới".
- Đăng ký sự kiện công khai: `005-attendance-events`.
- Trang giới thiệu mục sư, lãnh đạo có ảnh và tên: chưa làm (là dữ liệu cá nhân; nếu cần sẽ thêm ở `003-cms` khi có sự đồng ý của từng người). Ngoại lệ duy nhất: tên người liên hệ cạnh số điện thoại (quyết định 2026-12-07).
- Lưu tin nhắn liên hệ trong admin, trả lời tự động cho khách.
- Thanh toán online qua cổng thanh toán; nối danh sách quỹ công khai với danh sách quỹ cấu hình của `006-finance`.
- Công cụ thống kê truy cập (analytics). Đưa vào backlog; nếu làm thì chọn loại không dùng cookie.
- Tên miền riêng.

## Quyết định đã chốt

- 2026-12-03: Nội dung các trang nằm trong mã nguồn, developer sửa qua PR. Ban Media tự sửa từ `003-cms`. Thông tin tài khoản dâng hiến luôn đi qua PR.
- 2026-12-03: Form liên hệ chỉ gửi email, không lưu trong hệ thống.
- 2026-12-03: Trang Dâng hiến có mỗi quỹ một mã VietQR riêng, điền sẵn nội dung chuyển khoản.
- 2026-12-06: Giữ VietQR mỗi quỹ. Trang chỉ hiển thị thông tin chuyển khoản, không thu tiền; dâng hiến trực tuyến qua cổng thanh toán vẫn ở backlog.
- 2026-12-06: Thiếu bản dịch tiếng Việt cho nội dung trang công khai là lỗi chặn PR (admin vẫn chỉ cảnh báo).
- 2026-12-06: Form liên hệ giữ ba chủ đề (Lần đầu đến thăm / Xin cầu nguyện / Câu hỏi khác); có thể bổ sung sau.
- 2026-12-06 (v1.1): Nội dung khải tượng, sứ mạng, giá trị cốt lõi, câu chuyện và đào tạo môn đồ lấy từ tài liệu định hướng phát triển (2022) của Hội Thánh; câu tuyên ngôn khải tượng chính thức thay câu tầm nhìn tạm của `001-foundation`. Không ghi tên người sáng lập, tên tổ chức truyền giáo đối tác hay Korean Church. Chi tiết giáo trình và các ghi chú nội bộ không đưa lên. Phần niềm tin cơ bản vẫn cần nội dung.
- 2026-12-07 (v1.2): Số điện thoại liên hệ của Hội Thánh là số di động của một người phụ trách, hiển thị kèm tên người đó; chính người đó cung cấp và đồng ý công khai. Đổi người liên hệ chỉ qua PR.
- 2026-12-06: Hộp thư nhận liên hệ là biến môi trường; trước khi có tên miền là hộp thư của người quản trị. Hộp thư sau khi có tên miền: chưa quyết.

## Việc cần trước khi ra mắt (không chặn plan)

1. **Hộp thư nhận liên hệ** sau khi có tên miền (chưa quyết; đổi bằng biến môi trường, không sửa code).
2. **Danh sách quỹ dâng hiến công khai**: tên quỹ (Anh/Việt), mô tả, nội dung chuyển khoản của từng quỹ; cùng một tài khoản hay mỗi quỹ một tài khoản; ngân hàng, số tài khoản, tên chủ tài khoản.
3. **Nội dung thật** cho các trang, bằng cả hai ngôn ngữ: câu chuyện Hội Thánh, niềm tin cơ bản, giờ nhóm, địa chỉ, phần "Lần đầu đến", email, số điện thoại, mạng xã hội. Ai viết và ai duyệt bản tiếng Anh. Trong lúc chờ, trang hiển thị chữ giữ chỗ `[Cần nội dung]`; không ra mắt khi còn chữ giữ chỗ.
