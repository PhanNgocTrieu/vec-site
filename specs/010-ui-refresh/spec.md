# 010: Làm mới giao diện

> Trạng thái: **v1.1 (2026-12-16) đã duyệt 2026-12-16**: menu gọn (US7): ít phần hơn, phần thu gọn được, nút ẩn menu trên màn hình rộng (chủ dự án: "sidebar quá dài và phức tạp… tự sửa spec"). **Đã duyệt** v1.0 (2026-12-10; v1.0: chọn font Lora, chủ dự án yêu cầu viết plan; v0.2: chủ dự án trả lời câu hỏi 1–3; v0.4: đổi màu giao diện; v0.3: thêm hệ thống giao diện [`specs/ui-system/`](../ui-system/README.md))
> Phase 2b trong [000-roadmap.md](../000-roadmap.md): làm ngay sau `004-members`, trước `006-finance` (chủ dự án chọn 2026-12-10)

## Mục tiêu

Giao diện hiện tại đúng và dễ đọc nhưng nhìn đơn điệu: bảng thiếu sức sống, nút và thẻ phẳng, bố cục các trang chưa có nhịp. Feature này làm mới **hệ thống thiết kế** (màu, chữ, khoảng cách, bóng đổ, chuyển động), rồi áp dụng cho **khu quản trị** và **trang công khai**, để mọi feature sau (tài chính, nội dung, điểm danh...) dùng sẵn một bộ giao diện đẹp và nhất quán, không phải làm lại.

Nguyên tắc: đẹp hơn nhưng **không khó dùng hơn**. Người dùng chính là tình nguyện viên không rành công nghệ và người lớn tuổi, nên rõ ràng, chữ đủ lớn và dễ bấm vẫn đứng trước hiệu ứng. Chuyển động có nhưng **ít và nhẹ**.

## Khái niệm

| Khái niệm | Tiếng Anh | Định nghĩa |
|---|---|---|
| Hệ thống thiết kế | Design system | Bộ quy tắc chung: màu, kiểu chữ, khoảng cách, bo góc, bóng đổ, chuyển động, và các thành phần giao diện dùng chung (nút, ô nhập, bảng, thẻ, huy hiệu, thông báo...) |
| Thành phần dùng chung | Component | Một mảnh giao diện dùng lại ở nhiều trang, ví dụ bảng dữ liệu, thẻ thống kê, trạng thái trống |
| Trang mẫu giao diện | Style guide | Một trang trong khu quản trị trưng bày mọi thành phần với các trạng thái của chúng, để duyệt và kiểm tra |
| Độ cao | Elevation | Mức "nổi" của một mảng (phẳng, thẻ, menu xổ, hộp thoại), thể hiện bằng bóng đổ |

## Quyền

- Không có quyền mới. Mọi trang giữ nguyên quyền hiện có.
- **Trang mẫu giao diện**: chỉ Quản trị hệ thống (cùng nhóm với các trang Hệ thống).

## User stories & tiêu chí chấp nhận

### US1: Hệ thống thiết kế mới (P1)

Là người duy trì hệ thống, tôi muốn mọi màu, chữ, khoảng cách, bóng đổ và chuyển động nằm ở một chỗ, để đổi một lần là cả hệ thống đổi theo.

- **Given** bộ design token mới, **then** có thang màu cho thương hiệu (navy, vàng) và màu ngữ nghĩa (thành công, cảnh báo, lỗi, thông tin), mỗi màu có sắc nền nhạt và sắc chữ đủ tương phản (WCAG AA: chữ thường ≥ 4.5:1).
- **Given** thang chữ, **then** có cỡ chữ cho tiêu đề trang, tiêu đề mục, thân, chú thích, số liệu; font hiển thị đúng **mọi dấu tiếng Việt**.
- Có thang **bóng đổ** (ít nhất 4 mức: phẳng, thẻ, nổi khi rê chuột, hộp thoại) và thang **bo góc**.
- Có thang **chuyển động** (thời lượng ngắn, vừa; đường cong chuẩn). **Given** máy người dùng bật "giảm chuyển động", **then** mọi hiệu ứng chuyển động tắt hoặc chỉ còn đổi độ mờ.
- Không thành phần nào dùng mã màu thô; một kiểm tra tự động báo lỗi nếu có.

### US2: Bộ thành phần dùng chung (P1)

Là người làm các feature sau, tôi muốn có sẵn các thành phần đẹp và nhất quán, để trang mới không phải tự dựng lại.

- Có đủ: nút (chính, phụ, viền, nguy hiểm, chỉ chữ; cỡ nhỏ, vừa, lớn; đang xử lý), ô nhập, ô chọn, ô ngày, hộp kiểm, nút gạt, thẻ, **thẻ số liệu**, huy hiệu trạng thái, ảnh đại diện chữ cái đầu, thông báo (thành công, lỗi, cảnh báo), thông báo nổi ngắn (toast), hộp thoại, menu xổ, thanh tab, phân trang, khung đang tải (skeleton), **trạng thái trống** có hình minh họa nhẹ và một nút hành động.
- **Given** bất kỳ thành phần tương tác nào, **then** có trạng thái rê chuột, bấm, tập trung bàn phím (viền tập trung rõ), vô hiệu hóa; nút có phản hồi khi bấm (nhấn xuống nhẹ).
- **Given** một thao tác lưu thành công, **then** người dùng thấy phản hồi rõ (thông báo nổi hoặc trạng thái tại chỗ), không chỉ là trang tải lại.

### US3: Bảng dữ liệu có sức sống (P1)

Là người dùng khu quản trị, tôi muốn các bảng (tín hữu, người dùng, nhật ký, yêu cầu...) dễ nhìn, dễ quét mắt.

- **Given** một bảng, **then** dòng tiêu đề nổi bật và **dính trên cùng** khi cuộn; dòng đổi nền khi rê chuột; khoảng cách dòng thoáng; số liệu căn phải, dùng chữ số đều.
- Cột người có **ảnh đại diện chữ cái đầu** (màu theo tên, ổn định) cạnh họ tên; cột trạng thái dùng **huy hiệu màu** (ví dụ Đang sinh hoạt, Đã chuyển đi; Chờ duyệt, Đã duyệt, Từ chối).
- **Given** màn hình điện thoại, **then** bảng chuyển thành danh sách thẻ (như hiện nay) cùng phong cách mới; không có cuộn ngang trang.
- **Given** bảng trống hoặc lọc không ra kết quả, **then** hiện trạng thái trống có hình minh họa và lời hướng dẫn.
- **Given** bảng đang tải, **then** hiện khung đang tải đúng hình dạng bảng.

### US4: Khu quản trị (P1)

Là người dùng khu quản trị, tôi muốn khung trang (menu, đầu trang, nội dung) đẹp và có nhịp.

- Menu bên trái theo phần (như hiện nay) với biểu tượng cho từng mục, mục đang mở nổi bật, số chờ duyệt dạng huy hiệu; trên điện thoại menu trượt ra mượt.
- Đầu trang có tiêu đề trang, đường dẫn ngược (breadcrumb) khi ở trang con, và vùng nút hành động chính.
- **Trang Tổng quan** có các thẻ số liệu theo quyền của người xem (ví dụ số tín hữu đang sinh hoạt, yêu cầu chờ duyệt, nhóm của tôi), thay cho dòng chữ hiện nay.
- Trang hồ sơ, trang nhóm, form: chia mảng bằng thẻ có độ cao, tiêu đề mục rõ, khoảng cách đều.
- **Given** mọi trang admin đang có, **then** sau khi đổi giao diện, `check:ui` vẫn không báo lỗi ở cả hai ngôn ngữ, trên máy tính và điện thoại.

### US5: Trang công khai (P1)

Là khách lần đầu ghé trang, tôi muốn thấy một Hội Thánh ấm áp, chuyên nghiệp.

- Trang chủ có phần mở đầu (hero) nổi bật với tầm nhìn và nút hành động (giờ nhóm, liên hệ), các phần có nhịp (nền xen kẽ, thẻ), hình ảnh hoặc họa tiết lấy từ logo khi chưa có ảnh thật.
- Đầu trang và chân trang làm mới; trên điện thoại menu gọn, dễ bấm.
- Hiệu ứng xuất hiện nhẹ khi cuộn tới (tắt khi máy bật giảm chuyển động).
- **Given** trang công khai, **then** vẫn là trang tĩnh, tải nhanh (điểm hiệu năng Lighthouse trên điện thoại ≥ 90), không có lỗi truy cập nghiêm trọng.

### US6: Trang mẫu giao diện (P2)

Là chủ dự án, tôi muốn xem tất cả thành phần ở một chỗ để duyệt trước khi áp dụng rộng.

- **Given** Quản trị hệ thống mở trang mẫu giao diện, **then** thấy mọi thành phần của US2, US3 với các trạng thái, ở cả hai ngôn ngữ.
- Người khác mở trang này bị từ chối như các trang Hệ thống khác.

### US7: Menu gọn (P1, v1.1)

Là người dùng khu quản trị, tôi muốn menu ngắn và đơn giản, và cất được menu đi khi cần chỗ, để tìm nhanh và đọc trang rộng hơn.

- Menu có **ít phần hơn**: phần **Quản lý** và phần **Điểm danh và sự kiện** gộp thành một phần **Hội Thánh** (Church). Trong phần này vẫn có hai nhóm nhỏ có nhãn: **Phục vụ** (Nhóm nhỏ, Ban ngành) và **Điểm danh và sự kiện**. Các phần còn lại: **Tài chính**, **Cá nhân**, **Hệ thống**. Tổng quan và Sơ đồ tổ chức ở đầu, luôn hiện.
- Mỗi phần có tiêu đề là **nút mở/thu gọn** (kèm mũi tên). Phần thu gọn chỉ còn tiêu đề.
- **Given** tôi mở một trang, **then** phần chứa trang đó tự mở; các phần khác giữ như lần trước tôi để (lần đầu: thu gọn).
- **Given** tôi mở hay thu gọn một phần, **when** tôi sang trang khác hoặc mở lại trình duyệt, **then** menu vẫn giữ như vậy (lưu trên máy).
- Trên màn hình rộng (từ `lg`) có **nút ẩn menu** ở đầu thanh trên. Ẩn thì nội dung dùng hết bề rộng; nút đổi thành **hiện menu**. Lựa chọn được giữ khi sang trang khác và lần sau mở lại.
- Dưới `lg` vẫn là ngăn kéo như cũ, với cùng các phần thu gọn được.
- Bàn phím và trình đọc màn hình: nút phần và nút ẩn menu bấm được bằng Tab/Enter/Space, báo trạng thái mở/đóng (`aria-expanded`).
- Không đổi quyền: mục nào hiện vẫn theo quyền như trước; phần không còn mục nào thì ẩn.

## Trường hợp biên

- Tên rất dài (họ tên, tên nhóm, tiêu đề): xuống dòng hoặc cắt có dấu "…" kèm tên đầy đủ khi rê chuột; không làm vỡ bảng.
- Màn hình rất hẹp (320px) và phóng to chữ 200%: không cuộn ngang, không chữ bị che.
- Máy bật chế độ giảm chuyển động: không có trượt, nảy hay xuất hiện dần.
- Trình duyệt chậm hoặc mạng yếu: khung đang tải hiện ngay; thao tác không bị bấm hai lần (nút khóa khi đang xử lý).
- Người dùng chỉ dùng bàn phím: mọi thứ bấm được đều tới được và thấy được viền tập trung.
- In trang (ví dụ báo cáo sau này): bỏ menu, bóng đổ và nền màu.

## Ngoài phạm vi

- Chế độ tối (dark mode): đưa vào backlog. Token màu đặt sao cho thêm chế độ tối sau này không phải sửa từng trang.
- Đổi logo: logo, biểu tượng trang và ảnh tạo tự động giữ navy #1B2A4E và vàng #E0A326.
- Thêm tính năng mới cho các trang; feature này chỉ đổi cách trình bày.
- Ảnh chụp thật của Hội Thánh: chưa có; dùng họa tiết từ logo, thêm ảnh khi chủ dự án cung cấp (người trong ảnh đã đồng ý). Không tự lấy ảnh trên mạng.

## Quyết định đã chốt

- 2026-12-10: Có một mốc làm mới giao diện, **ngay sau `004-members`**, gồm hệ thống thiết kế, khu quản trị và trang công khai; thêm bố cục, nút bấm, bóng đổ, chuyển động (vừa phải); bảng cần có sức sống hơn.
- 2026-12-10: **Chưa làm chế độ tối**, chỉ giao diện sáng.
- 2026-12-10: **Phong cách tham khảo**: bộ mẫu Figma cộng đồng "Free Dark Admin Dashboards" (chủ dự án gửi link), **chuyển sang tông sáng** và dùng màu thương hiệu navy/vàng. Chỉ lấy cảm hứng về bố cục, thẻ, bảng, khoảng cách, bóng đổ; không sao chép nguyên mẫu.
- 2026-12-10: **Chưa có ảnh thật**: trang công khai dùng họa tiết và hình khối lấy từ logo.
- 2026-12-10: Chủ dự án gửi ảnh mẫu (`private/ui-design/`, không vào git). Màu, chữ, thành phần và bố cục được ghi trong [`specs/ui-system/`](../ui-system/README.md); feature này làm theo tài liệu đó.
- 2026-12-10: **Font tiêu đề: Lora** (chọn trên trang mẫu font); thân bài, nút, bảng, form giữ Inter.
- 2026-12-10: **Đổi màu giao diện** theo `colors.png`: navy `#23364D`, vàng dịu `#C2A477`, nền ngà (chi tiết ở [`ui-system/foundations.md`](../ui-system/foundations.md#màu)). Logo giữ màu cũ.
- 2026-12-16: **Menu gọn** (US7): gộp Quản lý và Điểm danh và sự kiện thành **Hội Thánh**; phần thu gọn được, phần của trang đang mở tự mở; nút ẩn/hiện menu trên màn hình rộng. Chủ dự án giao tự sửa spec và tự kiểm thử. Cách gộp phần là cách hiểu của người làm, chủ dự án đổi được.
