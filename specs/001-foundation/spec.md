# 001: Nền tảng (Foundation)

> Trạng thái: **Đã duyệt** v0.3 (2026-12-03). v0.8 (2026-12-10, **đã duyệt 2026-12-10** cùng `006` spec v1.0): tài chính chia hai mức xem: **toàn bộ** (từng bút toán, tên người dâng, xuất file) cho Thủ quỹ, Core Team Leader, Core Team, Head Unit; **tổng** (tổng thu chi, số dư theo quỹ) cho mọi người dùng admin khác, kể cả Quản trị hệ thống. Mọi người dùng admin gửi được đề nghị chi; Core Team, Core Team Leader, Head Unit duyệt. Chi tiết ở `006` spec. v0.4 (2026-12-08, **đã duyệt**): **mô hình vai trò mới**, mục "Thay đổi 2026-12-08" bên dưới; phần còn lại giữ nguyên. v0.5 (2026-12-09, **đã duyệt**): Trưởng/Phó nhóm được tra tên và xem các nhóm khác (dòng Trưởng/Phó nhóm, theo trả lời của chủ dự án). v0.7 (2026-12-10, **đã duyệt 2026-12-10**): bỏ ghi chú thăm viếng của Trưởng nhóm; **mọi thay đổi hồ sơ người khác qua yêu cầu**, Trưởng/Phó nhóm và Core Team gửi theo phạm vi, Core Team giám sát duyệt; Thư ký và Quản trị hệ thống không sửa hồ sơ (vẫn thêm người mới, import); cột mốc do Head Unit và Core Team đánh dấu; mọi người dùng admin tự sửa thông tin cơ bản của chính mình, không cần duyệt (chi tiết `004` spec v1.5). v0.6 (2026-12-10, **đã duyệt 2026-12-10**): ghi chú thăm viếng chỉ cho Trưởng nhóm (thành viên hiện tại của nhóm mình, kể cả chính mình), không cho Phó; Thư ký và Quản trị hệ thống đọc và viết bình luận nhóm (chi tiết `004` spec v1.4)
> Phase 0 trong [000-roadmap.md](../000-roadmap.md)

## Mục tiêu

Dựng khung hệ thống để mọi feature sau xây lên an toàn: đăng nhập, phân quyền, nhật ký thao tác, khung giao diện admin và trang công khai song ngữ, môi trường dev và deploy.

Sau feature này **chưa có chức năng nghiệp vụ nào** (chưa có tín hữu, tài chính, bài viết). Chỉ có những thứ mà các feature sau cần dùng chung.

## Mô hình phân quyền

Chỉ người được phân quyền (lãnh đạo hoặc nhân sự) mới vào được trang quản lý. Mỗi người có ba thông tin tách biệt:

1. **Chức danh** (title): danh xưng dùng trong công việc, ví dụ MSQN, Truyền đạo, Trưởng nhóm. **Chỉ để hiển thị và tra cứu, không cấp quyền.** Một người có thể có nhiều chức danh.
2. **Chức vụ** (position): nhóm quyền theo vị trí trong bộ máy Hội Thánh. Mỗi người có **một** chức vụ.
3. **Nhiệm vụ** (responsibility): công việc cụ thể được giao thêm. Một người có thể có **nhiều** nhiệm vụ, và một nhiệm vụ có thể giao cho **nhiều** người.

Quyền thực tế của một người = quyền của chức vụ **cộng** quyền của tất cả nhiệm vụ được giao. Tách chức danh khỏi quyền giúp đổi danh xưng (ví dụ khi sáp nhập vào hệ phái) mà không phải phân quyền lại.

### Chức danh

Danh sách là **dữ liệu cấu hình** (thêm, sửa, ẩn được, có tên tiếng Anh và tiếng Việt). Tên tiếng Anh là đề xuất, cần xác nhận.

| Chức danh | Tiếng Anh (đề xuất) |
|---|---|
| Mục sư Quản nhiệm (MSQN) | Senior Pastor |
| Mục sư Nhiệm chức (MSNC) | Ordained Pastor |
| Mục sư Phụ tá | Associate Pastor |
| Truyền đạo | Evangelist |
| Chấp sự | Deacon |
| Nhân sự trọn thời gian | Full-time Staff |
| Trưởng ban ngành | Ministry Leader |
| Phó ban ngành | Assistant Ministry Leader |
| Trưởng nhóm | Small Group Leader |
| Phó nhóm | Assistant Small Group Leader |

**Chức danh không quyết định chức vụ.** Chức vụ được duyệt và gán riêng cho từng người. Ví dụ: một mục sư không nhất thiết thuộc Ban lãnh đạo; người có chức danh Chấp sự cũng chỉ có quyền của chức vụ Deacon khi được gán chức vụ đó.

Chức danh Trưởng/Phó nhóm và Trưởng/Phó ban sẽ gắn với nhóm hoặc ban cụ thể khi có feature `004-members`.

### Thay đổi 2026-12-08: mô hình vai trò theo bộ máy Hội Thánh (đã duyệt)

Thay các chức vụ ở bảng "Chức vụ" bên dưới (bảng cũ giữ lại để đối chiếu cho đến khi làm xong). Các **nhiệm vụ** (Thủ quỹ, Thư ký, Media, Người kiểm đếm, Quản trị hệ thống) giữ nguyên.

| Chức vụ mới | Thay cho | Là ai | Công việc trong hệ thống |
|---|---|---|---|
| **Head Unit** | Pastoral Team | Mục sư quản nhiệm. Không phải Quản trị hệ thống (không cần hiểu công nghệ) | Xem và giám sát hầu hết thông tin Hội Thánh: tín hữu, nhóm, sơ đồ, sinh hoạt, tài chính, nhật ký. **Không** quản lý người dùng (việc của Quản trị hệ thống). Sửa thông tin quản trị: hồ sơ, nhóm, sơ đồ tổ chức; **duyệt yêu cầu sửa hồ sơ**. **Không** sửa cấu hình hệ thống (chức danh, các danh sách cấu hình chung, database). Thông tin mật về vận hành website (nếu sau này có) bị ẩn |
| **Core Team Leader** | (mới) | Người đứng đầu Core Team, báo cáo cho Head Unit | Xem mọi thông tin quản trị. Cập nhật và giám sát mọi hoạt động: hồ sơ, mọi nhóm (kể cả nhóm nhỏ), sơ đồ tổ chức; **duyệt yêu cầu sửa hồ sơ**. Nhận báo cáo của các Core Team |
| **Core Team** | Deacon | Thành viên Core Team, báo cáo cho Core Team Leader. Chức vụ Deacon hiện có được xem là Core Team (hiển thị "Deacon / Core Team") | Xem mọi thông tin quản trị. **Chỉ sửa các nhóm báo cáo cho mình** trong sơ đồ tổ chức (ví dụ một người phụ trách Worship, Welcome, Thủ Quỹ; người khác phụ trách Media, Translation). Không sửa nhóm nhỏ. Với Ban Thủ Quỹ: nhận báo cáo, **bình luận**, đối chiếu chéo thu chi, **không sửa** sổ sách |
| **Trưởng/Phó nhóm** (Ban điều hành nhóm, Staff Team) | Leader | Trưởng và Phó của các ban ngành và nhóm nhỏ. Mỗi nhóm thường có 1 Trưởng và 2 Phó (có thể nhiều hơn) | Đăng nhập, có trang **"Nhóm của tôi"**. (v0.5) Danh sách Hội Thánh và thành viên nhóm là hai dữ liệu riêng: tra tên toàn Hội Thánh (họ tên và gia đình, không liên lạc), xem các nhóm khác gồm những ai và vai trò gì (chỉ xem); điện thoại, email chỉ của thành viên nhóm mình; không vào các trang quản trị khác. **Trưởng**: xem danh sách nhóm mình, thêm và bớt thành viên, **gửi yêu cầu sửa thông tin thành viên** (chờ một người trong Head Unit, Core Team Leader hoặc Quản trị hệ thống duyệt). **Phó**: xem và **bình luận**, không sửa. ~~(v0.6) Ghi chú thăm viếng: chỉ **Trưởng**~~ (v0.7) Không có ghi chú thăm viếng (cả Trưởng và Phó) |
| **Nhân sự** (tiếng Anh đổi thành **Personnel**) | Staff | Nhân sự trọn thời gian, tình nguyện viên phục vụ | Như cũ: không có quyền mặc định, làm theo nhiệm vụ được giao. Đổi tên để không trùng với "Staff Team" |

**Hội chúng** (Assembly): tín hữu và thân hữu đã đồng ý sinh hoạt cùng Hội Thánh. Không vào admin; xem trang công khai (cổng tín hữu ở phase 6).

**Phạm vi theo sơ đồ tổ chức**: phạm vi sửa của Core Team và phạm vi của Trưởng/Phó nhóm lấy từ dữ liệu của `004-members` (đường báo cáo của nhóm, vai trò trong nhóm). Đây là chỗ duy nhất vị trí trong sơ đồ quyết định quyền; chức danh vẫn chỉ để hiển thị.

**(v0.7) Thông tin của chính mình**: mọi người dùng admin có tài khoản gắn với hồ sơ tự sửa thông tin cơ bản của mình (điện thoại, email, địa chỉ...) mà không cần duyệt, có nhật ký. Sửa hồ sơ người khác: **luôn qua yêu cầu** do người chịu trách nhiệm gửi (Trưởng/Phó nhóm, Core Team theo nhóm mình giám sát, Core Team Leader, Head Unit), Core Team giám sát nhóm đó duyệt; không ai duyệt yêu cầu của chính mình. Điều này thay quy tắc "hồ sơ tín hữu chỉ System admin và Secretary sửa" (chi tiết `004` spec v1.5).

### Chức vụ

| Chức vụ | Tiếng Anh | Là ai | Công việc trong hệ thống |
|---|---|---|---|
| Ban lãnh đạo | Pastoral Team | Những người được duyệt vào ban lãnh đạo Hội Thánh, không phụ thuộc chức danh | Xem dữ liệu tín hữu, ban ngành, sinh hoạt, tài chính. Xem và ghi chú thăm viếng. Duyệt các việc quan trọng (ví dụ duyệt chi, khi đã có quy trình). Quản lý người dùng và phân quyền. **Không sửa hồ sơ tín hữu**, trừ khi được giao nhiệm vụ Secretary |
| Chấp sự | Deacon | Thành viên Ban chấp sự được gán chức vụ này | Giám sát chung: xem dữ liệu tín hữu, ban ngành, sinh hoạt, báo cáo tài chính. Xem và ghi chú thăm viếng. **Không sửa hồ sơ tín hữu**, không ghi sổ quỹ, trừ khi được giao nhiệm vụ tương ứng |
| Lãnh đạo nhóm / ban | Leader | Trưởng, phó nhóm nhỏ; trưởng, phó ban ngành | Làm việc **trong phạm vi nhóm/ban mình phụ trách**: xem danh sách và liên lạc thành viên, xem và ghi chú thăm viếng thành viên nhóm mình, điểm danh, quản lý sự kiện của ban. Không xem dữ liệu nhóm khác |
| Nhân sự | Staff | Nhân sự trọn thời gian, tình nguyện viên phục vụ (ví dụ Ban Media) | Không có quyền mặc định. Chỉ làm được việc theo nhiệm vụ được giao |

### Nhiệm vụ

| Nhiệm vụ | Tiếng Anh | Thường giao cho | Công việc trong hệ thống |
|---|---|---|---|
| Thủ quỹ | Treasurer | Một Leader | Ghi nhận dâng hiến, thu chi theo từng quỹ, ghi sổ các biên bản kiểm đếm đã đủ xác nhận, khóa sổ tháng, lập báo cáo tài chính |
| Thư ký | Secretary | Người được Quản trị hệ thống **ủy quyền** quản lý dữ liệu tín hữu (ví dụ một mục sư) | Quản lý hồ sơ tín hữu và gia đình, ban ngành và nhóm nhỏ, import dữ liệu từ Excel, xem toàn bộ điểm danh |
| Biên tập / Media | Media | Staff (Ban Media) | Quản lý nội dung trang công khai: bài viết, bài giảng, sự kiện công khai, hình ảnh, các trang giới thiệu |
| Người kiểm đếm | Offering counter | Nhiều người, luân phiên | Nhập biên bản kiểm đếm dâng hiến của một buổi nhóm, hoặc **kiểm tra lại và xác nhận** biên bản do người khác nhập. Mỗi người dùng tài khoản riêng để hệ thống chứng minh được có 2 người khác nhau. Không xem được sổ quỹ và báo cáo |
| Quản trị hệ thống | System admin | Người phụ trách hệ thống (hiện là người xây dựng hệ thống) | Mời người dùng, gán chức danh, chức vụ và nhiệm vụ, vô hiệu hóa tài khoản, quản lý danh sách chức danh, xem nhật ký thao tác. **Quản lý hồ sơ tín hữu** (người duy nhất sửa được, cùng những ai được giao nhiệm vụ Secretary). Không xem ghi chú thăm viếng; tài chính chỉ xem phần tổng (v0.8) |

Vai trò **Tín hữu (Member)** cho cổng tín hữu để dành cho phase 5.

### Ma trận quyền dự kiến

> Bảng dưới là bản v0.3. Theo mô hình 2026-12-08 (đã duyệt): cột Pastoral Team → Head Unit (thêm quyền sửa hồ sơ, nhóm, sơ đồ; không quản lý chức danh); cột Deacon → Core Team (sửa nhóm báo cáo cho mình); thêm cột Core Team Leader (như Head Unit trong phần tín hữu, nhóm, sơ đồ); cột Leader → Trưởng/Phó nhóm ("Nhóm của tôi"; (v0.5) thêm tra tên và xem nhóm, chỉ xem). Bảng chi tiết sẽ chốt trong spec `004-members` v1.2 và cập nhật ở đây khi được duyệt. Đã chốt 2026-12-08: **quản lý người dùng** (mời, gán chức vụ, nhiệm vụ) chỉ còn ở Quản trị hệ thống; Head Unit không quản lý người dùng.

Dùng để định hướng. Mỗi feature sau sẽ chốt chi tiết quyền trong spec của mình.

| Khu vực | Pastoral Team | Deacon | Leader | Treasurer | Secretary | Media | Counter | System admin |
|---|---|---|---|---|---|---|---|---|
| Người dùng & phân quyền | Quản lý | | | | | | | Quản lý |
| Danh sách chức danh | | | | | | | | Quản lý |
| Nhật ký thao tác | Xem | Xem | | | | | | Xem |
| Tín hữu & gia đình | Xem | Xem | Xem (nhóm mình) | Tra tên | Quản lý | | | Quản lý |
| Ghi chú thăm viếng | Xem, thêm | Xem, thêm | Xem, thêm (nhóm mình) | | | | | |
| Ban ngành, nhóm nhỏ | Xem | Xem | Xem (nhóm mình) | | Quản lý | | | Quản lý |
| Điểm danh, sự kiện | Xem | Xem | Quản lý (nhóm mình) | | Quản lý | Sự kiện công khai | | |
| Biên bản kiểm đếm | Xem | Xem | | Ghi sổ | | | Nhập, xác nhận | |
| Sổ quỹ, báo cáo tài chính | Xem, duyệt | Xem | | Quản lý | | | | |

(v0.8) Dòng tài chính theo `006` spec v1.0: Head Unit, Core Team Leader, Core Team xem toàn bộ và duyệt đề nghị chi; mọi người dùng admin khác xem tổng và gửi đề nghị chi; Quản trị hệ thống không còn "không xem tài chính" ở phần tổng.
| Nội dung trang công khai | Quản lý | Xem | | | | Quản lý | | |

Ghi chú thăm viếng: ai viết thì người đó sửa được ghi chú của mình; không ai xóa được. Chi tiết chốt ở `004-members`.

## User stories & tiêu chí chấp nhận

### US1: Đăng nhập trang quản lý (P1)

Là người được phân quyền, tôi muốn đăng nhập bằng email hoặc tài khoản Google mà không cần nhớ mật khẩu.

- **Given** email đã được mời, **when** tôi nhập email ở `/admin/login`, **then** tôi nhận được email có mã đăng nhập và đường dẫn đăng nhập.
- **Given** mã đúng và còn hạn, **when** tôi nhập mã, **then** tôi vào được trang tổng quan admin.
- **Given** email Google của tôi trùng email đã được mời, **when** tôi bấm "Đăng nhập bằng Google", **then** tôi vào được admin và vẫn là **cùng một tài khoản** với khi đăng nhập bằng email.
- **Given** email (nhập tay hoặc từ Google) **chưa** được mời, **when** tôi đăng nhập, **then** tôi không vào được và không có tài khoản nào được tạo. Khi nhập email, thông báo hiển thị giống hệt email hợp lệ (không tiết lộ email có trong hệ thống hay không).
- Không có trang đăng ký công khai.
- **Given** tôi đã đăng nhập, **when** tôi bấm Đăng xuất, **then** phiên kết thúc và tôi quay về trang đăng nhập.

### US2: Mời người dùng, gán chức danh, chức vụ và nhiệm vụ (P1)

Là Ban lãnh đạo hoặc Quản trị hệ thống, tôi muốn mời người vào hệ thống và giao chức danh, chức vụ, nhiệm vụ cho họ.

- **Given** tôi có quyền quản lý người dùng, **when** tôi nhập họ tên, email, chọn **không hoặc nhiều chức danh**, **một chức vụ** và **không hoặc nhiều nhiệm vụ**, **then** người đó nhận được email mời và xuất hiện trong danh sách với trạng thái "Đã mời".
- Chức vụ luôn do người quản lý chọn trực tiếp; hệ thống **không** tự suy ra chức vụ từ chức danh.
- **Given** tôi có quyền quản lý người dùng, **when** tôi thay đổi chức danh, chức vụ hoặc nhiệm vụ của một người, **then** quyền mới có hiệu lực từ lần tải trang tiếp theo của họ.
- **Given** tôi có quyền quản lý người dùng, **when** tôi vô hiệu hóa một người, **then** họ không đăng nhập được nữa và phiên đang mở bị chấm dứt.
- **Given** tôi là người **duy nhất** còn quyền quản lý người dùng, **when** tôi tự gỡ quyền đó hoặc tự vô hiệu hóa, **then** hệ thống chặn lại và giải thích lý do.
- Danh sách người dùng hiển thị chức danh và lọc được theo chức danh, chức vụ, nhiệm vụ.
- **Given** tôi là Quản trị hệ thống, **when** tôi thêm, sửa tên (Anh/Việt) hoặc ẩn một chức danh, **then** thay đổi áp dụng ngay. Chức danh đang gán cho người dùng thì chỉ ẩn được, không xóa được.
- Phạm vi "nhóm mình phụ trách" của Leader sẽ được gán khi có ban ngành và nhóm nhỏ (feature `004-members`). Feature này chỉ cần chuẩn bị cơ chế phân quyền theo phạm vi.

### US3: Phân quyền (P1)

Là lãnh đạo Hội Thánh, tôi muốn mỗi người chỉ thấy và làm được những việc thuộc chức vụ và nhiệm vụ của mình.

- Menu admin chỉ hiển thị mục mà người dùng có quyền.
- **Given** tôi không có quyền vào một trang, **when** tôi gõ thẳng URL, **then** tôi thấy trang "Không có quyền truy cập" (không lộ dữ liệu).
- **Given** tôi đăng nhập được nhưng chức vụ là Staff và chưa có nhiệm vụ nào, **when** tôi vào admin, **then** tôi thấy thông báo "Tài khoản chưa được giao nhiệm vụ, hãy liên hệ người quản trị".
- Quyền được kiểm tra ở **cơ sở dữ liệu (RLS)** và **server**, không chỉ ẩn trên giao diện. Có test chứng minh người không đủ quyền không đọc hoặc ghi được dữ liệu dù gọi thẳng API.

### US4: Nhật ký thao tác (P1)

Là Ban lãnh đạo hoặc Quản trị hệ thống, tôi muốn biết ai đã làm gì và khi nào với dữ liệu quan trọng.

- Mọi thao tác quản lý người dùng (mời, đổi chức danh, chức vụ, nhiệm vụ, vô hiệu hóa) và thay đổi danh sách chức danh được ghi vào nhật ký: thời điểm, người thực hiện, hành động, đối tượng, giá trị trước và sau.
- Cơ chế ghi nhật ký dùng chung được để các feature sau (tín hữu, tài chính) gắn vào bảng của mình mà không phải viết lại.
- Người có quyền xem nhật ký lọc được theo người thực hiện, loại hành động và khoảng thời gian.
- Không ai sửa hoặc xóa được nhật ký qua ứng dụng.

### US5: Khung giao diện admin song ngữ (P1)

Là người phục vụ, kể cả người nước ngoài trong vai trò lãnh đạo hoặc cộng tác, tôi muốn dùng trang quản lý bằng ngôn ngữ của mình, trên cả điện thoại.

- Giao diện admin có **tiếng Anh và tiếng Việt**. Mỗi người chọn ngôn ngữ trong phần cá nhân; lựa chọn được lưu theo tài khoản và áp dụng trên mọi thiết bị.
- Ngôn ngữ mặc định cho người mới là **tiếng Anh**. Trang đăng nhập có nút chuyển ngôn ngữ.
- Email hệ thống (mời, mã đăng nhập) gửi theo ngôn ngữ của người nhận; người chưa có lựa chọn nhận tiếng Anh.
- Tên chức vụ, nhiệm vụ, thông báo lỗi, ngày giờ và số tiền hiển thị đúng định dạng theo ngôn ngữ.
- Bố cục gồm thanh điều hướng (thu gọn thành menu trên điện thoại), tên người dùng, nút chuyển ngôn ngữ, nút đăng xuất và trang tổng quan trống chờ các feature sau.
- Dùng logo đã chọn (phương án B) và design token màu navy và vàng.

### US6: Khung trang công khai song ngữ (P1)

Là khách, tôi muốn xem trang web bằng tiếng Anh hoặc tiếng Việt.

- `/` hiển thị tiếng Anh; `/vi` hiển thị tiếng Việt.
- Có nút chuyển ngôn ngữ, chuyển sang **cùng trang** ở ngôn ngữ kia.
- Có bố cục chung (header có logo, footer) và một trang chủ tạm (tên Hội Thánh và câu tầm nhìn). Nội dung thật thuộc `002-public-site`.
- Thẻ `<html lang>`, `hreflang` và tiêu đề trang đúng theo ngôn ngữ.

### US7: Môi trường phát triển & deploy (P1)

Là developer, tôi muốn chạy dự án ở máy, kiểm tra tự động và deploy an toàn.

- Chạy được toàn bộ hệ thống ở máy (Next.js và Supabase local) bằng vài lệnh, có hướng dẫn trong README.
- **Toàn bộ dữ liệu giả nằm trong một thư mục duy nhất `fake-data/`**: seed SQL, tài khoản thử, dữ liệu dùng trong test, file Excel mẫu để thử import. Không có dữ liệu giả rải rác ở nơi khác. Có README ngắn trong thư mục mô tả từng file.
- Dữ liệu giả có một tài khoản cho mỗi chức vụ và mỗi nhiệm vụ để thử phân quyền.
- Dữ liệu giả **không bao giờ** được nạp vào production; có kiểm tra tự động để chặn việc này.
- Mỗi PR tự chạy lint, typecheck và test. PR không qua thì không merge.
- Có 2 môi trường: **preview** (mỗi PR) và **production** (nhánh `main`) trên `*.vercel.app`, mỗi môi trường dùng một Supabase project riêng. Dữ liệu thật chỉ ở production.
- Secrets nằm trong biến môi trường, không có trong repo.

## Trường hợp biên

- Mã đăng nhập hết hạn hoặc đã dùng: báo lỗi rõ, cho gửi lại mã (có giới hạn số lần gửi để chống spam).
- Người bị vô hiệu hóa đang mở trang: thao tác tiếp theo bị từ chối và chuyển về trang đăng nhập.
- Người bị vô hiệu hóa thử đăng nhập bằng Google: bị từ chối như đăng nhập bằng email.
- Mời một email đã tồn tại: báo trùng, không tạo bản ghi mới.
- Đổi chức vụ của một người (ví dụ Leader thành Deacon): các nhiệm vụ đang giao vẫn giữ nguyên, trừ khi người quản lý gỡ.
- Ngôn ngữ không hỗ trợ trong URL (ví dụ `/fr`): trả về trang 404.
- Bản dịch thiếu một chuỗi giao diện: hiển thị bản tiếng Anh, không hiển thị mã khóa.

## Ngoài phạm vi

- Mọi chức năng nghiệp vụ: tín hữu, điểm danh, tài chính, CMS (các feature 002–008).
- Gán phạm vi nhóm cho Leader (làm ở `004-members` khi có ban ngành và nhóm nhỏ).
- Đăng nhập cho tín hữu và cổng tín hữu (phase 5).
- Xác thực hai lớp (đưa vào backlog; có thể bật sau mà không phải thiết kế lại).
- Tên miền riêng.

## Quyết định đã chốt

- Ghi chú thăm viếng: Ban lãnh đạo, Chấp sự và Leader (trong nhóm mình) đều xem và thêm được. (v0.6: chỉ Trưởng nhóm, không Phó; xem dòng Trưởng/Phó nhóm ở mục "Thay đổi 2026-12-08".)
- Hồ sơ tín hữu: chỉ Quản trị hệ thống sửa, trừ khi ủy quyền cho người khác qua nhiệm vụ Secretary. Ban lãnh đạo và Chấp sự chỉ xem.
- Chức danh (MSQN, MSNC, MS Phụ tá, Truyền đạo, Chấp sự, Nhân sự trọn thời gian, Trưởng/Phó nhóm, Trưởng/Phó ban ngành) tách riêng khỏi quyền.
- Chức vụ được duyệt và gán theo từng người, không suy ra từ chức danh.
- Tên chức vụ "Ban lãnh đạo / Pastoral Team" và tên tiếng Anh của các chức danh giữ như đề xuất (có thể đổi sau).
