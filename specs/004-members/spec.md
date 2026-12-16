# 004: Tín hữu và tổ chức

> Trạng thái: **v1.7 (2026-12-16) đã duyệt 2026-12-16**: phần **Quản lý** và **Điểm danh và sự kiện** của menu gộp thành **Hội Thánh**, các phần thu gọn được (chi tiết ở `010` US7). **v1.6 (2026-12-11) đã duyệt 2026-12-11**: mỗi người chỉ ở **một nhóm nhỏ** và **tối đa hai ban ngành**; làm Trưởng hoặc Phó **tối đa một ban ngành**; ban ngành có **giờ sinh hoạt**, vào ban thứ hai trùng giờ thì cảnh báo (chủ dự án, 2026-12-11, khi bàn `005`). **v1.5 (2026-12-10) đã duyệt 2026-12-10**: menu quản trị chia nhóm (US13); sơ đồ tổ chức bỏ **mọi** đường nối, dùng màu, thêm mô tả công việc từng khối (US6); **mọi thay đổi hồ sơ người khác qua yêu cầu, Core Team giám sát duyệt**; Thư ký và Quản trị hệ thống không sửa hồ sơ (US2, US11); cột mốc do Head Unit và Core Team đánh dấu, mỗi người xem cột mốc của mình (US4, US14); mỗi người tự sửa thông tin của mình không cần duyệt (US14); "Nhóm của tôi" tách thành Nhóm nhỏ của tôi và Ban ngành của tôi (US10); **bỏ ghi chú thăm viếng của Trưởng nhóm** (thay bằng theo dõi thăm viếng ở feature Mục vụ, roadmap v1.1) (theo trả lời của chủ dự án; các phần đổi ghi "(v1.5)"). **v1.4 (2026-12-10) đã duyệt 2026-12-10**: ghi chú thăm viếng chỉ cho **Trưởng** nhóm (không cho Phó), với thành viên hiện tại của nhóm mình, ở "Nhóm của tôi"; Thư ký và Quản trị hệ thống đọc và viết bình luận mọi nhóm (theo trả lời của chủ dự án; các phần đổi ghi "(v1.4)"). **v1.3 (2026-12-09) đã duyệt**: Trưởng/Phó nhóm tra tên toàn Hội Thánh và xem các nhóm khác, chỉ xem (theo trả lời của chủ dự án; các phần đổi ghi "(v1.3)"). **Đã duyệt** v1.1 (2026-12-07); **v1.2 (2026-12-08) đã duyệt**: mô hình vai trò mới (Head Unit, Core Team Leader, Core Team, Trưởng/Phó nhóm), sơ đồ tổ chức có đường báo cáo và cấp phạm vi sửa cho Core Team, trang "Nhóm của tôi", duyệt yêu cầu sửa hồ sơ, ảnh sơ đồ trên điện thoại. Các phần đổi ở v1.2 có ghi "(v1.2)". v1.1: trả lời câu hỏi mở (đồng ý, ban điều hành tự động theo Trưởng/Phó nhóm, năm ban ngành, đức tin và sinh hoạt thay trạng thái)
> Phase 2 trong [000-roadmap.md](../000-roadmap.md) (feature A của phần quản trị, roadmap v0.6)

## Mục tiêu

Thay sổ sách và file Excel bằng một nơi duy nhất để quản lý **ai thuộc Hội Thánh**: hồ sơ tín hữu và thân hữu, gia đình, các cột mốc thuộc linh, ban ngành, nhóm nhỏ, và **sơ đồ tổ chức** (các ban điều hành, ai giữ vai trò gì, nhiệm kỳ nào). Thư ký và Quản trị hệ thống nhập và sửa; lãnh đạo xem theo đúng phạm vi của mình; Trưởng/Phó nhóm chăm sóc được nhóm mình phụ trách (v1.2: qua "Nhóm của tôi"). Đây cũng là nền cho tài chính (`006`, tra tên người dâng) và điểm danh (`005`).

Dữ liệu này là **dữ liệu cá nhân nhạy cảm** (liên quan tôn giáo). Feature chỉ thu thông tin thật sự cần, ghi nhận sự đồng ý, và không bao giờ đưa ra trang công khai.

## Khái niệm

| Khái niệm | Tiếng Anh | Định nghĩa |
|---|---|---|
| Người | Person | Một người trong danh sách của Hội Thánh, dù là tín hữu hay thân hữu, đang sinh hoạt hay không. Khác với **người dùng** (tài khoản đăng nhập admin, `001`) |
| Đức tin | Faith | **Tín hữu** (Believer): đã tin Chúa; **Thân hữu** (Non-believer): chưa tin Chúa. Danh sách cố định. Đã báp-têm hay đã gia nhập Hội Thánh thì xem ở cột mốc, không phải một trạng thái riêng |
| Sinh hoạt | Activity | **Đang sinh hoạt** (Active), **Đã chuyển đi** (Moved away), **Đã qua đời** (Deceased). Danh sách cố định. Hai mục sau là **không còn sinh hoạt** |
| Gia đình | Household | Một nhóm người sống chung hoặc là một gia đình, có địa chỉ chung. Mỗi người thuộc **tối đa một** gia đình, với quan hệ trong gia đình: Chủ hộ, Vợ/Chồng, Con, Cha/Mẹ, Khác |
| Cột mốc thuộc linh | Milestone | Sự kiện có ngày trong đời sống đức tin của một người: Tin Chúa, Báp-têm, Gia nhập Hội Thánh, Kết hôn, Chuyển đến, Chuyển đi, Qua đời |
| Ban ngành | Ministry | Nhóm phục vụ theo công việc. Khởi tạo: Ban Truyền Thông (Media Team), Ban Thờ Phượng (Worship Team), Ban Chào Mừng (Welcome Team), Ban Thông Dịch (Translation Team), Ban Thủ Quỹ (Treasury Team). Danh sách cấu hình được |
| Nhóm nhỏ | Small group | Nhóm sinh hoạt, chăm sóc nhau theo nơi ở hoặc độ tuổi. Danh sách cấu hình được |
| Nhóm | Group | Gọi chung ban ngành và nhóm nhỏ. ~~Mỗi người có thể ở **nhiều** nhóm.~~ (v1.6) Mỗi người ở **tối đa một nhóm nhỏ** và **tối đa hai ban ngành** cùng lúc, và là Trưởng hoặc Phó của **tối đa một ban ngành**. Trong mỗi nhóm, một người là **Trưởng**, **Phó** hoặc **Thành viên** |
| Nhóm phụ trách | Led groups | Các nhóm mà một người là Trưởng hoặc Phó. Quyết định phạm vi của chức vụ Trưởng/Phó nhóm (`001` v0.4; trước là Leader) |
| Ban điều hành nhóm (v1.2) | Staff Team | Tất cả Trưởng và Phó của các ban ngành và nhóm nhỏ. Mỗi nhóm thường có 1 Trưởng và 2 Phó (có thể nhiều hơn tùy bầu cử) |
| Hội chúng (v1.2) | Assembly | Tín hữu và thân hữu đã đồng ý sinh hoạt cùng Hội Thánh: mọi người trong danh sách đang sinh hoạt. Có thể tham gia nhóm nhỏ hoặc ban ngành |
| Đường báo cáo (v1.2) | Reporting line | Ai báo cáo cho ai trong sơ đồ: một **nhóm** báo cáo cho một người giữ vai trò trong Ban quản trị (ví dụ Worship Team → một người Core Team); một **người trong Ban quản trị** báo cáo cho người khác (Core Team → Core Team Leader → Head Unit). Đường báo cáo của nhóm quyết định **phạm vi sửa** của Core Team |
| Yêu cầu sửa hồ sơ (v1.2) | Change request | Trưởng nhóm đề nghị sửa thông tin một thành viên nhóm mình. Chỉ áp dụng vào hồ sơ chung khi **một** người trong Head Unit, Core Team Leader hoặc Quản trị hệ thống duyệt |
| Ban điều hành | Board | Một ban trong bộ máy Hội Thánh. Khởi tạo (v1.2): **Head Unit** (vai trò Mục sư quản nhiệm), **Core Team** (vai trò Core Team Leader và Core Team), **Ban điều hành nhóm** (tự gồm Trưởng và Phó các nhóm). Thay cho Ban lãnh đạo và Ban nhân sự mở rộng của v1.1. Danh sách cấu hình được (tên Anh/Việt) |
| Vai trò trong ban | Board role | Vị trí của một người trong một ban, ví dụ Mục sư quản nhiệm, Chấp sự. Danh sách cấu hình được cho từng ban |
| Nhiệm kỳ | Term | Khoảng thời gian một người giữ một vai trò trong một ban: ngày bắt đầu, ngày kết thúc (để trống nếu đang giữ) |
| Sơ đồ tổ chức | Org chart | Trang hiển thị bộ máy: Head Unit, Core Team, Ban điều hành nhóm, các ban ngành và nhóm nhỏ, Hội chúng, cùng các đường báo cáo. (v1.2) Loại quyền vẫn theo chức vụ và nhiệm vụ của `001`; sơ đồ chỉ quyết định **phạm vi**: Core Team sửa được những nhóm báo cáo cho mình |
| Ghi chú thăm viếng | Pastoral note | Ghi chú riêng tư về việc thăm viếng, chăm sóc một người. Quyền xem hạn chế; nhật ký không lưu nội dung |
| Đồng ý | Consent | Hội Thánh chỉ ghi thông tin của người **đã đồng ý cung cấp** cho Hội Thánh. Mỗi hồ sơ có ngày đồng ý (hoặc "chưa xác nhận" khi người nhập chưa chắc). Không cần mẫu văn bản riêng: chỉ thu thông tin cơ bản, không có thông tin mật như CCCD |

## Quyền

Theo ma trận quyền của [001-foundation/spec.md](../001-foundation/spec.md#mô-hình-phân-quyền), chi tiết hóa:

> v1.2 (2026-12-08): bảng theo mô hình vai trò mới của `001` v0.4. Bảng v1.1 thay bằng bảng này.

| Khu vực | Head Unit | Core Team Leader | Core Team (gồm Deacon) | Trưởng nhóm | Phó nhóm | Treasurer | Secretary | System admin | Media, Counter, Nhân sự |
|---|---|---|---|---|---|---|---|---|---|
| Khu quản trị (Tín hữu, Gia đình, Nhóm, Sơ đồ, Nhật ký) | Có | Có | Có | (v1.3) Tra tên; Nhóm (chỉ xem) | (v1.3) Tra tên; Nhóm (chỉ xem) | Tra tên | Có | Có | Không (trừ Sơ đồ) |
| Danh sách và hồ sơ người, gia đình | Xem; (v1.5) sửa = **gửi yêu cầu** (mọi người) | Xem; (v1.5) sửa = **gửi yêu cầu** (mọi người) | Xem; (v1.5) sửa = **gửi yêu cầu** (người trong các nhóm mình giám sát) | Qua "Nhóm của tôi": xem thành viên nhóm mình; sửa = **gửi yêu cầu** | Xem thành viên nhóm mình; (v1.5) sửa = **gửi yêu cầu** | Tra tên (họ tên và gia đình) | ~~Quản lý~~ (v1.5) Xem; thêm người mới; không sửa hồ sơ | ~~Quản lý~~ (v1.5) Xem; thêm người mới; không sửa hồ sơ | Không |
| (v1.5) Đánh dấu cột mốc cho tín hữu | Có | Có | Có (người mình xem được) | Không | Không | Không | Không | Không | Không |
| Duyệt yêu cầu sửa hồ sơ | Duyệt (mọi yêu cầu) | Duyệt (mọi yêu cầu) | (v1.5) **Duyệt** yêu cầu về người trong các nhóm mình giám sát | Gửi | (v1.5) Gửi | Không | Không | ~~Duyệt~~ (v1.5) Không | Không |
| Ban ngành, nhóm nhỏ và thành viên nhóm | Quản lý | Quản lý (mọi nhóm) | Xem mọi nhóm; **quản lý nhóm báo cáo cho mình** (trừ nhóm nhỏ) | Thêm, bớt thành viên nhóm mình | Xem, bình luận nhóm mình | Không | Quản lý | Quản lý | Không |
| Ghi chú thăm viếng | Xem, thêm | Xem, thêm | Xem, thêm | ~~(v1.4) Xem, thêm: thành viên hiện tại của nhóm mình~~ (v1.5) Không | (v1.4) Không | Không | Không | Không | Không |
| Sơ đồ tổ chức (xem) | Xem | Xem | Xem | Không | Không | Xem | Xem | Xem | Xem |
| Sơ đồ tổ chức (sửa ban, vai trò, nhiệm kỳ, đường báo cáo) | Quản lý | Quản lý | Không | Không | Không | Không | Quản lý | Quản lý | Không |
| Danh sách loại cột mốc (cấu hình) | Không | Không | Không | Không | Không | Không | ~~Quản lý~~ (v1.5) Không | Quản lý | Không |
| Import từ Excel | Không | Không | Không | Không | Không | Không | Có | Có | Không |
| Xuất, xóa hồ sơ theo yêu cầu của chủ hồ sơ | Không | Không | Không | Không | Không | Không | Không | Có | Không |

- "Quản lý" = thêm, sửa, lưu trữ. ~~(v1.2) Hồ sơ tín hữu do Secretary, System admin, Head Unit và Core Team Leader sửa; Trưởng nhóm chỉ gửi yêu cầu.~~ (v1.5) **Không ai sửa thẳng hồ sơ người khác**: người chịu trách nhiệm (Trưởng/Phó nhóm, Core Team, Core Team Leader, Head Unit) gửi yêu cầu, Core Team giám sát nhóm của người đó duyệt (US11). Thư ký và Quản trị hệ thống thêm người mới, import, (Quản trị hệ thống) xuất và xóa theo yêu cầu, nhưng không sửa hồ sơ.
- (v1.5) **Giám sát (Care)**: Core Team giám sát các nhóm có đường báo cáo tới mình; Core Team Leader và Head Unit giám sát mọi nhóm. **Đảm nhiệm (PIC)**: Trưởng/Phó của nhóm.
- Ghi chú thăm viếng: ai viết thì người đó sửa được ghi chú của mình; **không ai xóa** được.
- (v1.5) **Thông tin của chính mình**: mọi người dùng admin có tài khoản gắn với hồ sơ tự sửa thông tin cơ bản của mình (US14), không cần duyệt, có nhật ký. Sửa hồ sơ **người khác** vẫn theo bảng trên.
- Trưởng/Phó nhóm: phạm vi là các nhóm mà **hồ sơ người** gắn với tài khoản của họ đang là Trưởng hoặc Phó. Tài khoản chưa gắn hồ sơ thì không thấy nhóm nào.
- (v1.2) Core Team: phạm vi sửa là các nhóm có **đường báo cáo** tới người (hồ sơ gắn với tài khoản của họ) trong sơ đồ. Loại quyền vẫn từ chức vụ: có trong sơ đồ mà tài khoản không có chức vụ Core Team thì không sửa được gì.
- (v1.2) Core Team phụ trách Ban Thủ Quỹ: nhận báo cáo, bình luận, đối chiếu thu chi; **không sửa** sổ sách (việc của nhiệm vụ Treasurer, `006-finance`).
- Sơ đồ tổ chức chỉ chứa họ tên, vai trò và đường báo cáo, nên mọi người dùng vào được khu quản trị đều xem được.
- **Quyền mới** (gán theo bảng trên): xem tín hữu, quản lý tín hữu, tra tên tín hữu, xem và thêm ghi chú thăm viếng, xem nhóm, quản lý nhóm, xem sơ đồ tổ chức, quản lý sơ đồ tổ chức, import tín hữu, xuất và xóa hồ sơ theo yêu cầu; (v1.2) quản lý nhóm theo phạm vi báo cáo, quản lý nhóm mình (Trưởng nhóm), gửi và duyệt yêu cầu sửa hồ sơ, bình luận nhóm.
- Mọi quyền kiểm tra ở cơ sở dữ liệu và server, không chỉ ẩn trên giao diện (như `001`).

## User stories & tiêu chí chấp nhận

### US1: Danh sách và tìm kiếm (P1)

Là Thư ký hoặc người trong Ban quản trị (Head Unit, Core Team), tôi muốn xem danh sách người của Hội Thánh và tìm nhanh một người.

- **Given** tôi có quyền xem tín hữu, **when** tôi mở trang Tín hữu, **then** tôi thấy danh sách: họ tên, đức tin, gia đình, các nhóm, điện thoại; sắp xếp theo tên; phân trang.
- **Given** tôi gõ một phần họ tên **có hoặc không có dấu** (ví dụ "nguyen van" tìm được "Nguyễn Văn An"), hoặc một phần số điện thoại, hoặc email, **then** danh sách chỉ còn người khớp.
- Lọc được theo đức tin, sinh hoạt, nhóm (ban ngành hoặc nhóm nhỏ), giới tính, và "chưa xác nhận đồng ý". Mặc định ẩn người **không còn sinh hoạt**; có lựa chọn hiện cả họ.
- (v1.3) **Given** tôi là Trưởng hoặc Phó nhóm, **when** tôi mở trang Tín hữu, **then** tôi chỉ có ô tra tên như Thủ quỹ (họ tên và gia đình, cả người ngoài nhóm mình); không thấy danh sách, liên lạc, hồ sơ hay trang Gia đình, dù gọi thẳng API. Liên lạc của thành viên nhóm mình ở "Nhóm của tôi" (US10).
- **Given** tôi là Thủ quỹ, **when** tôi tra tên, **then** tôi chỉ thấy họ tên và gia đình, không thấy liên lạc, ngày sinh hay cột mốc.
- **Given** tôi không có quyền nào ở trên, **when** tôi vào trang Tín hữu, **then** tôi thấy trang "Không có quyền truy cập".

### US2: Hồ sơ một người (P1)

Là Thư ký hoặc Quản trị hệ thống, tôi muốn thêm và cập nhật hồ sơ một người. (v1.5) Thư ký và Quản trị hệ thống chỉ **thêm** người mới; **cập nhật** hồ sơ đi qua yêu cầu sửa (US11), form sửa hồ sơ thành form gửi yêu cầu.

- Hồ sơ gồm: họ tên, tên gọi khác hoặc tên tiếng Anh, giới tính, ngày sinh, điện thoại, email, địa chỉ (nếu không lấy theo gia đình), đức tin, sinh hoạt, gia đình và quan hệ, các nhóm, cột mốc, ghi chú chung, ngày đồng ý (hoặc "chưa xác nhận").
- Chỉ **họ tên** và **đức tin** là bắt buộc (sinh hoạt mặc định là Đang sinh hoạt). Email và điện thoại kiểm tra định dạng nếu có.
- **Given** tôi lưu hồ sơ, **then** hồ sơ hiện trong danh sách, và nhật ký ghi ai, khi nào, giá trị trước và sau.
- **Given** tôi thêm một người có họ tên trùng, hoặc cùng số điện thoại hay email với người đã có, **then** hệ thống cảnh báo và hiện người có thể trùng; tôi chọn mở người đó hoặc vẫn tạo mới.
- **Given** một người chuyển đi hoặc qua đời, **when** tôi đổi mục sinh hoạt (kèm cột mốc tương ứng), **then** họ không còn trong danh sách mặc định nhưng hồ sơ vẫn còn. Hồ sơ **không xóa** được từ màn hình này (xem US8).
- Người có quyền xem (không có quyền sửa) mở được hồ sơ nhưng không thấy nút sửa, và server từ chối nếu họ gửi thay đổi.
- **Given** một người có tài khoản admin, **when** Quản trị hệ thống gắn tài khoản đó với hồ sơ người, **then** hồ sơ hiện "có tài khoản admin" và tài khoản hiện tên hồ sơ. Một tài khoản gắn với tối đa một hồ sơ.

### US3: Gia đình (P1)

Là Thư ký ((v1.5) nay là người chịu trách nhiệm gửi yêu cầu, Core Team giám sát duyệt, như hồ sơ: US11), tôi muốn nhóm các thành viên thành gia đình để biết ai là người nhà của ai và dùng chung địa chỉ.

- **Given** tôi tạo một gia đình với tên (ví dụ "Gia đình anh An") và địa chỉ, **when** tôi thêm người vào với quan hệ, **then** hồ sơ mỗi người hiện gia đình và các thành viên còn lại.
- Một người thuộc tối đa một gia đình; chuyển sang gia đình khác thì rời gia đình cũ.
- **Given** gia đình không còn ai, **then** gia đình bị lưu trữ, không hiện trong danh sách.

### US4: Cột mốc thuộc linh (P2)

Là ~~Thư ký~~ (v1.5) Head Unit, Core Team Leader hoặc Core Team, tôi muốn ghi các cột mốc (tin Chúa, báp-têm, gia nhập, kết hôn, chuyển đến, chuyển đi, qua đời) để theo dõi hành trình đức tin.

- **Given** tôi thêm một cột mốc với loại và ngày (có thể chỉ biết năm, hoặc tháng và năm), **then** hồ sơ hiện dòng thời gian các cột mốc theo thứ tự.
- Danh sách lọc được theo "báp-têm trong khoảng thời gian" và "gia nhập trong khoảng thời gian".
- (v1.5) Đánh dấu cột mốc không cần duyệt (có nhật ký). Mỗi người dùng xem cột mốc của chính mình ở phần Cá nhân (US14). Danh sách **loại** cột mốc chỉ Quản trị hệ thống quản lý, ở phần Hệ thống của menu.

### US5: Ban ngành và nhóm nhỏ (P1)

Là Thư ký, tôi muốn quản lý các ban ngành và nhóm nhỏ, và ai ở nhóm nào với vai trò gì.

- **Given** tôi tạo một nhóm với loại (ban ngành hoặc nhóm nhỏ), tên tiếng Anh và tiếng Việt, mô tả, **then** nhóm hiện trong danh sách nhóm. Khởi tạo năm ban ngành: Ban Truyền Thông (Media Team), Ban Thờ Phượng (Worship Team), Ban Chào Mừng (Welcome Team), Ban Thông Dịch (Translation Team), Ban Thủ Quỹ (Treasury Team). Là thành viên Ban Thủ Quỹ **không** cấp quyền tài chính; quyền đó vẫn là nhiệm vụ Treasurer ở trang Người dùng (`001`).
- **Given** tôi thêm người vào nhóm với vai trò Trưởng, Phó hoặc Thành viên, **then** trang nhóm hiện danh sách thành viên, và hồ sơ người hiện nhóm đó.
- Một nhóm có thể có nhiều Phó; nên có một Trưởng (cảnh báo nếu nhóm không có Trưởng).
- (v1.6) **Given** một người đang ở một nhóm nhỏ, **when** thêm họ vào một nhóm nhỏ khác, **then** bị từ chối với thông báo "Người này đã ở nhóm nhỏ <tên>. Mỗi người chỉ ở một nhóm nhỏ; hãy rời nhóm cũ trước." Vai trò nào (Trưởng, Phó, Thành viên) cũng tính.
- (v1.6) **Given** một người đang ở hai ban ngành, **when** thêm họ vào ban ngành thứ ba, **then** bị từ chối với thông báo nêu tên hai ban ngành hiện tại. Gọi thẳng API cũng bị từ chối.
- (v1.6) **Given** một người đang là Trưởng hoặc Phó của một ban ngành, **when** giao cho họ vai trò Trưởng hoặc Phó ở ban ngành khác, **then** bị từ chối với thông báo nêu tên ban ngành họ đang phụ trách. Họ vẫn được làm Thành viên ở ban ngành thứ hai.
- (v1.6) Mỗi ban ngành có **giờ sinh hoạt** (thứ trong tuần, giờ bắt đầu, giờ kết thúc; có thể để trống), nhập ở trang sửa nhóm và hiện ở trang nhóm.
- (v1.6) **Given** một người đang ở một ban ngành, **when** thêm họ vào ban ngành thứ hai có giờ sinh hoạt trùng (cùng thứ, khoảng giờ chồng nhau), **then** hiện **cảnh báo** nêu tên ban kia và giờ trùng; người thêm vẫn chọn "Vẫn thêm" được. Ban chưa có giờ sinh hoạt thì không cảnh báo.
- (v1.6) Chuyển nhóm nhỏ = rời nhóm cũ (kết thúc vai trò) rồi vào nhóm mới; lịch sử nhóm cũ vẫn giữ. Đổi vai trò trong cùng một nhóm không bị giới hạn này chặn.
- **Given** người là Trưởng hoặc Phó của một nhóm và hồ sơ đó gắn với tài khoản có chức vụ Trưởng/Phó nhóm, **then** từ lần tải trang tiếp theo họ thấy thành viên của nhóm đó trong "Nhóm của tôi" (US10). Khi họ không còn là Trưởng hoặc Phó, họ mất quyền này.
- (v1.2) **Given** tôi là Core Team và một ban ngành báo cáo cho tôi trong sơ đồ, **then** tôi thêm, bớt, đổi vai trò thành viên và sửa thông tin của ban đó được. Với ban không báo cáo cho tôi và mọi nhóm nhỏ, tôi chỉ xem; gọi thẳng API cũng bị từ chối.
- (v1.2) Head Unit và Core Team Leader quản lý được mọi nhóm, như Thư ký.
- (v1.3) **Given** tôi là Trưởng hoặc Phó nhóm, **then** tôi xem được danh sách mọi ban ngành và nhóm nhỏ, và trong từng nhóm: ai là Trưởng, Phó, thành viên. Không thấy điện thoại, email của nhóm khác; không thêm, bớt hay sửa gì ở nhóm khác.
- Nhóm không còn hoạt động thì **lưu trữ**: không nhận thêm thành viên, vẫn xem được lịch sử. Không xóa nhóm còn thành viên.
- Lọc danh sách nhóm theo loại; xem số thành viên của từng nhóm.

### US6: Sơ đồ tổ chức (P1, v1.2)

Là Head Unit, Core Team Leader, Thư ký hoặc Quản trị hệ thống, tôi muốn ghi lại bộ máy Hội Thánh và ai báo cáo cho ai; là người dùng khu quản trị, tôi muốn xem bộ máy đó.

- Sơ đồ có các tầng, từ trên xuống: **Head Unit** (Mục sư quản nhiệm) → **Core Team** (Core Team Leader và các Core Team) → **Ban ngành** và **Nhóm nhỏ** (mỗi nhóm hiện Trưởng và Phó, tức Ban điều hành nhóm) → **Hội chúng** (dải dưới cùng, kèm **số người đang sinh hoạt**, chỉ con số).
- **Given** tôi tạo ban, vai trò, gán người với ngày bắt đầu, **then** sơ đồ hiện người đó ở đúng ban. Kết thúc nhiệm kỳ (ngày kết thúc) → không còn ở sơ đồ hiện tại, vẫn có trong **lịch sử nhiệm kỳ**. Một vai trò có thể có nhiều người cùng lúc.
- (v1.5) **Trang xem sơ đồ** chỉ gồm sơ đồ và **mô tả công việc của từng khối** (Head Unit, Core Team, Ban ngành, Nhóm nhỏ, Hội chúng, Quản trị hệ thống). Mỗi khối hiện họ tên người giữ vai trò; **không vẽ đường nối nào** (kể cả giữa người trong Ban quản trị); thay vào đó mỗi người trong Ban quản trị có một **màu**, và mỗi ban ngành, nhóm nhỏ có màu của người nó báo cáo cho. Không hiện ngày bắt đầu và lịch sử nhiệm kỳ (vẫn có ở trang quản lý). Khối **Quản trị hệ thống** đứng riêng một bên, hiện người có nhiệm vụ Quản trị hệ thống. Mô tả công việc có hai ngôn ngữ, sửa ở trang quản lý sơ đồ.
- **Given** tôi đặt cho một người trong Ban quản trị "báo cáo cho" một người khác (ví dụ Core Team → Core Team Leader → Head Unit), **then** ~~sơ đồ vẽ đường nối giữa hai người~~ (v1.5) dữ liệu được lưu (dùng cho phạm vi), sơ đồ không vẽ đường.
- **Given** tôi đặt cho một ban ngành hoặc nhóm nhỏ "báo cáo cho" một người trong Core Team, **then** sơ đồ ~~vẽ đường từ nhóm tới người đó~~ (v1.5) tô nhóm cùng màu với người đó, và người đó (nếu tài khoản có chức vụ Core Team) **sửa được nhóm đó** từ lần tải trang tiếp theo (US5). Nhóm nhỏ có thể cùng báo cáo cho một người (ví dụ cả khối nhóm nhỏ báo cáo cho Core Team Leader). Đổi đường báo cáo thì phạm vi đổi theo.
- Trưởng/Phó trong khung nhóm lấy theo trang Nhóm: đổi Trưởng/Phó ở trang nhóm thì sơ đồ đổi theo, không nhập lại.
- Sơ đồ hiện họ tên, vai trò, nhóm, ~~ngày bắt đầu~~ (v1.5: bỏ); **không** hiện liên lạc hay thông tin cá nhân khác.
- **Trên điện thoại**: hiện **ảnh sơ đồ**, bấm để xem lớn và phóng to. Ảnh được tạo từ dữ liệu hiện tại mỗi lần xem, nên sau khi đổi vai trò, đường báo cáo hay Trưởng/Phó, sơ đồ tự cập nhật, không cần ai "vẽ lại".
- Sơ đồ hiển thị đúng ngôn ngữ người dùng đã chọn.

### US7: Ghi chú thăm viếng (P2)

Là Head Unit, Core Team Leader hoặc Core Team (gồm Chấp sự), tôi muốn ghi lại các lần thăm viếng, chăm sóc để cùng theo dõi tình trạng của người được chăm sóc.

- **Given** tôi có quyền với người đó, **when** tôi thêm ghi chú (ngày, nội dung), **then** ghi chú hiện trong hồ sơ, mới nhất ở trên, kèm tên người viết.
- Tôi sửa được ghi chú do tôi viết; không ai xóa được ghi chú.
- ~~(v1.4) Trưởng nhóm xem và thêm ghi chú về thành viên hiện tại của nhóm mình.~~ (v1.5) Bỏ: Trưởng nhóm không có ghi chú thăm viếng. Việc thăm viếng được theo dõi bằng trạng thái (đã thăm, đang chờ, cần làm) ở phần Thăm viếng của feature Mục vụ (roadmap v1.1).
- **Given** tôi là Thư ký, Quản trị hệ thống, Thủ quỹ, **Phó nhóm** (v1.4) hoặc Trưởng của nhóm khác, (v1.5) hoặc **Trưởng nhóm**, **then** tôi không thấy ghi chú (kể cả số lượng), dù gọi thẳng API.
- Nhật ký thao tác ghi: ai, khi nào, thêm hay sửa, ghi chú nào, của người nào; **không lưu nội dung** ghi chú.

### US8: Đồng ý, xuất và xóa hồ sơ theo yêu cầu (P2)

Là Quản trị hệ thống, tôi muốn đáp ứng quyền của chủ hồ sơ theo pháp luật về dữ liệu cá nhân.

- Mỗi hồ sơ có ngày đồng ý hoặc "chưa xác nhận đồng ý". Khi thêm tay, ô "Người này đã đồng ý cung cấp thông tin" được đánh dấu sẵn và ngày đồng ý là ngày nhập; bỏ đánh dấu thì hồ sơ là chưa xác nhận. Danh sách lọc được những hồ sơ chưa xác nhận.
- **Given** chủ hồ sơ yêu cầu, **when** tôi bấm "Xuất hồ sơ", **then** tôi tải được một file chứa toàn bộ thông tin của người đó (trừ ghi chú thăm viếng).
- **Given** chủ hồ sơ yêu cầu xóa, **when** tôi xác nhận bằng cách gõ lại họ tên, **then** hồ sơ, cột mốc, thành viên nhóm, vị trí trong sơ đồ và ghi chú thăm viếng của người đó bị xóa hẳn; nhật ký chỉ còn dòng "đã xóa hồ sơ theo yêu cầu" (không còn thông tin cá nhân). Thao tác này không hoàn tác được.

### US9: Import từ Excel (P2)

Là Thư ký hoặc Quản trị hệ thống, tôi muốn đưa danh sách đang có trong Excel vào hệ thống mà không nhập tay từng người.

- **Given** tôi tải lên một file Excel theo mẫu (tải được mẫu từ trang import), **then** hệ thống hiện **bản xem trước**: từng dòng, dòng hợp lệ, dòng lỗi kèm lý do (ví dụ "Ngày sinh không đúng định dạng"), dòng có thể trùng với người đã có.
- Chưa có gì được ghi cho đến khi tôi bấm xác nhận. Tôi bỏ chọn được từng dòng, và chọn với dòng trùng: bỏ qua hoặc vẫn tạo mới.
- **Given** tôi xác nhận, **then** các dòng đã chọn được thêm cùng lúc (hoặc không dòng nào nếu có lỗi giữa chừng), mỗi hồ sơ có ngày đồng ý là ngày import nếu tôi đã đánh dấu "Những người trong file đã đồng ý cung cấp thông tin cho Hội Thánh" (đánh dấu sẵn), nếu không thì **chưa xác nhận đồng ý**; tôi thấy tổng kết: số đã thêm, đã bỏ qua.
- File tải lên không được lưu lại sau khi import xong.

### US10: Nhóm của tôi (P1, v1.2)

Là Trưởng hoặc Phó nhóm, tôi muốn quản lý nhóm mình mà không cần vào khu quản trị.

- **Given** tôi là Trưởng hoặc Phó của một hay nhiều nhóm, **when** tôi đăng nhập, **then** tôi có trang **"Nhóm của tôi"**: các nhóm mình, danh sách thành viên (họ tên, vai trò trong nhóm, điện thoại, email). (v1.3) Menu có thêm Tín hữu (chỉ tra tên) và Nhóm (chỉ xem, US5); không có Gia đình, Sơ đồ, Nhật ký; mở thẳng các trang đó → "Không có quyền truy cập".
- **Given** tôi là **Trưởng**, **then** tôi thêm thành viên (tìm theo tên trong danh sách chung của Hội Thánh, kể cả người chưa ở nhóm nào) và bớt thành viên khỏi nhóm mình. Đổi ai làm Trưởng/Phó vẫn do Thư ký, Head Unit, Core Team Leader hoặc Core Team phụ trách nhóm làm.
- **Given** tôi là **Phó**, **then** tôi xem được nhóm mình và **bình luận** (US12), không thêm, bớt hay sửa.
- (v1.5) "Nhóm của tôi" tách thành hai mục trong phần **Cá nhân** của menu (US13): **Nhóm nhỏ của tôi** (nhóm nhỏ tôi là Trưởng/Phó) và **Ban ngành của tôi** (ban ngành). Mỗi trang có hai phần: **Đảm nhiệm (PIC)**: nhóm tôi là Trưởng/Phó; **Giám sát (Care)**: nhóm báo cáo cho tôi (Core Team, Core Team Leader). Mỗi mục chỉ hiện khi có ít nhất một nhóm.

### US11: Yêu cầu sửa hồ sơ (P1, v1.2; v1.5 mở rộng)

Là Trưởng nhóm, tôi muốn cập nhật thông tin thành viên nhóm mình; vì hồ sơ là danh sách chung của Hội Thánh, thay đổi cần được duyệt.

- **Given** tôi là Trưởng nhóm, **when** tôi sửa thông tin cơ bản của một thành viên nhóm mình (điện thoại, email, địa chỉ...) và gửi, **then** hồ sơ chung **chưa đổi**; một yêu cầu "chờ duyệt" được tạo, ghi rõ trường nào đổi từ gì sang gì.
- **Given** tôi là Head Unit, Core Team Leader hoặc Quản trị hệ thống, **then** tôi thấy danh sách yêu cầu chờ duyệt; **một** người duyệt là đủ. Duyệt → hồ sơ đổi theo (có nhật ký, ghi cả người gửi và người duyệt). Từ chối → hồ sơ giữ nguyên, kèm lý do.
- Trưởng nhóm thấy trạng thái các yêu cầu mình gửi (chờ, đã duyệt, bị từ chối).
- Hồ sơ đã bị sửa sau khi yêu cầu được gửi: người duyệt được báo và thấy giá trị hiện tại trước khi duyệt.
- (v1.5) **Mọi** thay đổi hồ sơ người khác đi qua yêu cầu:
  - **Gửi**: Trưởng và Phó nhóm (thành viên hiện tại của nhóm mình); Core Team (người trong các nhóm mình giám sát); Core Team Leader và Head Unit (mọi người).
  - **Duyệt**: Core Team giám sát một nhóm mà người đó đang thuộc; Core Team Leader và Head Unit duyệt được mọi yêu cầu. **Không ai duyệt yêu cầu của chính mình.** Quản trị hệ thống không còn duyệt.
  - Yêu cầu gồm mọi trường của form hồ sơ (không chỉ thông tin cơ bản), kể cả gia đình và quan hệ; trừ cột mốc. Tạo gia đình mới, sửa tên, địa chỉ gia đình cũng qua yêu cầu.
  - Người không còn ai duyệt được (ví dụ người không thuộc nhóm nào có đường báo cáo): Core Team Leader và Head Unit duyệt.

### US12: Bình luận (P2, v1.2)

Phó nhóm và Core Team (với Ban Thủ Quỹ) "có quyền comment" (ghi chú của chủ dự án).

- Mỗi nhóm có một luồng **bình luận**: Trưởng, Phó nhóm đó, Core Team phụ trách nhóm, Head Unit, Core Team Leader, (v1.4) Thư ký và Quản trị hệ thống viết và đọc được. Ai viết thì sửa được bình luận của mình; không xóa, có nhật ký.
- Bình luận trên báo cáo tài chính (Core Team phụ trách Ban Thủ Quỹ) thuộc `006-finance`.

### US13: Menu quản trị theo nhóm (P1, v1.5)

Là người dùng khu quản trị, tôi muốn menu chia theo việc, để dễ tìm.

- Menu chia thành các phần (mỗi mục vẫn chỉ hiện khi tôi có quyền; phần không còn mục nào thì ẩn):
  - **Tổng quan** (Dashboard), **Sơ đồ tổ chức** (Org chart): ở đầu.
  - **Quản lý** (Management): **Yêu cầu sửa hồ sơ** (Change Requests), **Tín hữu** (Members; trang Gia đình nằm trong phần này), **Phục vụ** (Serving) gồm **Nhóm nhỏ** (Cell Groups) và **Ban ngành** (Departments).
  - **Mục vụ** (Ministries): thêm khi làm feature Mục vụ (roadmap v1.1), chưa có ở `004`.
  - **Cá nhân** (Self): **Thông tin cá nhân** (Personal Information, gộp trang Tài khoản và US14), **Cột mốc của tôi** (US4), **Nhóm nhỏ của tôi**, **Ban ngành của tôi** (US10); **Việc của tôi** (My Tasks) thêm ở feature Mục vụ.
  - **Hệ thống** (Database): **Chức danh** (Titles), **Người dùng** (Users), **Loại cột mốc**, **Nhật ký** (Audit log; người xem giữ như cũ).
- Trang Nhóm hiện có tách thành hai mục Nhóm nhỏ và Ban ngành (cùng chức năng, lọc theo loại).
- Trên điện thoại, menu kéo ra có cùng các phần.
- (v1.7) Phần **Quản lý** đổi thành **Hội Thánh** (Church) và nhận thêm các mục điểm danh, sự kiện, người mới (`005`) dưới nhãn **Điểm danh và sự kiện**; mỗi phần thu gọn được, và menu ẩn được trên màn hình rộng: xem `010` US7.

### US14: Thông tin cá nhân (P1, v1.5)

Là người dùng khu quản trị, tôi muốn tự cập nhật thông tin của mình mà không phải chờ duyệt.

- **Given** tài khoản của tôi gắn với một hồ sơ (T015), **when** tôi sửa thông tin cơ bản của mình (điện thoại, email, địa chỉ... như các trường của yêu cầu sửa hồ sơ, US11) ở trang Thông tin cá nhân, **then** hồ sơ đổi ngay, có nhật ký.
- Sửa thông tin của **người khác** vẫn theo bảng quyền: người không có quyền sửa hồ sơ (Trưởng nhóm) phải gửi yêu cầu (US11).
- Tài khoản chưa gắn hồ sơ: trang hiện lời nhắc liên hệ Quản trị hệ thống, không có form.
- Trang này cũng có các thiết lập tài khoản hiện có (tên hiển thị, ngôn ngữ).
- (v1.5) Phần Cá nhân có **Cột mốc của tôi**: dòng thời gian cột mốc của chính mình, chỉ xem.

## Trường hợp biên

- **Danh sách trống** (chưa có ai, chưa có nhóm, chưa có ban): mỗi trang có hướng dẫn và nút thêm đầu tiên.
- (v1.6) **Dữ liệu cũ vượt giới hạn** (có người đang ở hai nhóm nhỏ, ba ban ngành, hoặc làm Trưởng/Phó hai ban ngành từ trước v1.6): không tự gỡ; Thư ký thấy danh sách những người này để xử lý tay. Từ đó mọi lần thêm mới đều theo giới hạn.
- **Trùng người**: cảnh báo khi thêm tay và khi import (họ tên giống nhau không dấu, hoặc trùng điện thoại, email); không tự gộp.
- **Hai người sửa cùng một hồ sơ cùng lúc**: người lưu sau được báo hồ sơ đã thay đổi và phải tải lại; không âm thầm ghi đè.
- **Trưởng/Phó vừa bị gỡ khỏi vai trò** đang mở nhóm: thao tác tiếp theo bị từ chối. (v1.2) Tương tự Core Team khi nhóm không còn báo cáo cho mình.
- (v1.2) **Yêu cầu sửa hồ sơ của một người đã rời nhóm**: vẫn duyệt được (người duyệt có quyền sửa hồ sơ), nhưng Trưởng nhóm không gửi thêm được.
- (v1.2) **Nhóm chưa có đường báo cáo**: sơ đồ hiện nhóm ở tầng của nó, không có đường nối; trang quản lý nhắc gán.
- **Người không còn sinh hoạt** vẫn ở trong nhóm hoặc giữ vai trò trong ban: hệ thống nhắc gỡ khỏi nhóm và kết thúc nhiệm kỳ, không tự làm.
- **Lưu trữ một loại cột mốc, nhóm hay vai trò đang được dùng**: chỉ ẩn khỏi lựa chọn mới, không xóa; dữ liệu cũ giữ nguyên.
- **Ngày không đầy đủ** (chỉ biết năm báp-têm): cho phép nhập năm, hoặc tháng và năm.
- **File import sai**: không phải Excel, quá lớn (trên 2.000 dòng hoặc 5 MB), thiếu cột bắt buộc, sai mẫu: báo lỗi rõ, không ghi gì.
- **Mất mạng khi lưu**: báo lỗi, giữ nguyên dữ liệu đã nhập trên form.
- **Xóa hồ sơ của người đang gắn tài khoản admin**: chặn, yêu cầu gỡ gắn tài khoản trước.
- **Song ngữ**: giao diện theo ngôn ngữ người dùng chọn. Tên nhóm, ban, vai trò, đức tin, sinh hoạt có hai ngôn ngữ; thiếu một bản thì hiện bản còn lại. Họ tên, địa chỉ, ghi chú không dịch.
- **Nhật ký**: mọi thao tác thêm, sửa, lưu trữ, xóa trên hồ sơ, gia đình, cột mốc, nhóm, thành viên nhóm và sơ đồ tổ chức đều ghi vào nhật ký (ghi chú thăm viếng: không lưu nội dung).
- **Quyền không đủ** khi gọi thẳng API: bị từ chối ở cơ sở dữ liệu và server, có test chứng minh.

## Ngoài phạm vi

- Điểm danh, sự kiện, thống kê tham dự: `005-attendance-events`.
- Dâng hiến theo người, báo cáo tài chính: `006-finance` (feature này chỉ cung cấp tra tên).
- Tín hữu tự đăng nhập xem và sửa hồ sơ gia đình mình: `007-member-portal`.
- Sinh nhật, kỷ niệm, thông báo email, dashboard: `008-reports-polish`.
- Ảnh đại diện của tín hữu.
- Gộp hai hồ sơ trùng thành một (chỉ cảnh báo trùng).
- Sơ đồ tổ chức trên trang công khai.
- Tự động đổi **chức vụ** của tài khoản theo vị trí trong sơ đồ (chức vụ vẫn gán ở trang Người dùng). (v1.2) Sơ đồ chỉ quyết định phạm vi: nhóm nào Core Team sửa được, nhóm nào Trưởng/Phó thấy.
- CCCD, nghề nghiệp, thu nhập, quê quán: không thu.

## Quyết định đã chốt

- 2026-12-07: Hồ sơ lưu thông tin cơ bản: họ tên, tên gọi khác/tên tiếng Anh, giới tính, ngày sinh, điện thoại, email, địa chỉ, gia đình, cột mốc (tin Chúa, báp-têm, gia nhập...), nhóm, ghi chú chung. Không lưu CCCD, nghề nghiệp, thu nhập.
- 2026-12-07: Danh sách gồm cả thân hữu và tín hữu.
- 2026-12-07 (v1.1): Bỏ danh sách trạng thái cấu hình được. Thay bằng hai mục cố định: **đức tin** (Tín hữu/Believer, Thân hữu/Non-believer) và **sinh hoạt** (Đang sinh hoạt, Đã chuyển đi, Đã qua đời). "Tín hữu chính thức" xem qua cột mốc Báp-têm, Gia nhập.
- 2026-12-07: Có hai loại nhóm: ban ngành và nhóm nhỏ; danh sách cấu hình được trong admin. Dữ liệu liên kết với nhau: người ↔ gia đình ↔ nhóm ↔ ban điều hành ↔ tài khoản admin.
- 2026-12-07: Sơ đồ tổ chức (các ban điều hành, vai trò, nhiệm kỳ) cấu hình trong admin; ~~chỉ quản lý và hiển thị, không cấp quyền~~ (thay ngày 2026-12-08).
- 2026-12-07: Spec được duyệt, gồm các diễn giải: Leader thấy thành viên nhóm mà hồ sơ gắn với tài khoản của họ là Trưởng/Phó; mọi người dùng admin xem được sơ đồ tổ chức; Thủ quỹ chỉ tra họ tên và gia đình; chỉ Quản trị hệ thống xuất và xóa hồ sơ theo yêu cầu.
- 2026-12-07 (v1.1): Không cần mẫu văn bản thu đồng ý. Hội Thánh chỉ ghi thông tin người đã đồng ý cung cấp (thông tin cơ bản, không có CCCD); danh sách hiện có được coi là đã đồng ý khi import.
- 2026-12-07 (v1.1): Ban điều hành khởi tạo: Ban lãnh đạo (Mục sư quản nhiệm, Chấp sự, Trưởng ban ngành và nhóm nhỏ); Ban nhân sự mở rộng (Ban lãnh đạo và Phó ban ngành, nhóm nhỏ).
- 2026-12-07 (v1.1): Năm ban ngành: Media Team (Ban Truyền Thông), Worship Team (Ban Thờ Phượng), Welcome Team (Ban Chào Mừng), Translation Team (Ban Thông Dịch), Ban Thủ Quỹ (tên tiếng Anh đề xuất: Treasury Team).
- 2026-12-07 (roadmap v0.6): Nhật ký: ghi chú thăm viếng không lưu nội dung; hồ sơ tín hữu lưu đủ trước/sau nhưng dòng nhật ký chỉ hiện với người có quyền xem tín hữu.

- 2026-12-08 (v1.2, đã duyệt "theo đề xuất"): quản lý người dùng chỉ ở Quản trị hệ thống; dải Hội chúng kèm số người đang sinh hoạt; chức vụ Staff cũ đổi tên tiếng Anh thành Personnel; bình luận theo US12; mô hình vai trò Head Unit / Core Team Leader / Core Team (Deacon hiện có là Core Team) / Trưởng, Phó nhóm (Ban điều hành nhóm) / Hội chúng; đường báo cáo trong sơ đồ quyết định phạm vi sửa của Core Team (không gồm nhóm nhỏ); Trưởng nhóm chỉ có "Nhóm của tôi", sửa hồ sơ qua yêu cầu một người duyệt; Phó nhóm xem và bình luận; Core Team phụ trách Ban Thủ Quỹ chỉ bình luận và đối chiếu; sơ đồ trên điện thoại là ảnh, tự cập nhật.
- 2026-12-09 (v1.3, chủ dự án trả lời khi làm T023): danh sách Hội Thánh và thành viên nhóm là hai dữ liệu riêng, nối qua nhóm. Trưởng và Phó mọi nhóm (ban ngành và nhóm nhỏ) tra được tên toàn Hội Thánh (họ tên và gia đình, không liên lạc) và xem được các nhóm khác gồm những ai, vai trò gì (chỉ xem); chỉ thao tác trên nhóm mình.
- 2026-12-10 (v1.4): ghi chú thăm viếng chỉ cho Trưởng nhóm; Thư ký và Quản trị hệ thống vào luồng bình luận nhóm.
- 2026-12-10 (v1.5, chủ dự án đề xuất menu mới): menu chia phần Quản lý, Mục vụ, Cá nhân, Hệ thống; Người dùng chỉ ở phần Hệ thống (chỉ Quản trị hệ thống); sơ đồ giữ tên người, bỏ đường báo cáo của nhóm (màu thể hiện), thêm mô tả công việc từng khối; mỗi người tự sửa thông tin của mình không cần duyệt; thêm Ban ngành của tôi; bỏ ghi chú thăm viếng của Trưởng nhóm (bảng theo dõi thăm viếng ở feature Mục vụ thay thế). Trả lời thêm cùng ngày: sơ đồ bỏ mọi đường nối; trang nhóm của tôi có phần Đảm nhiệm (PIC) và Giám sát (Care); mọi thay đổi hồ sơ người khác qua yêu cầu, Trưởng/Phó và Core Team gửi theo phạm vi, Core Team giám sát duyệt, Thư ký và Quản trị hệ thống không sửa hồ sơ; cột mốc do Head Unit và Core Team đánh dấu, loại cột mốc ở phần Hệ thống (chỉ Quản trị hệ thống).

## Câu hỏi mở

1. **Các cột của file Excel hiện có** (chỉ tên cột, không gửi dữ liệu thật), để mẫu import khớp. Bạn gửi sau; cần trước task import.
2. ~~(v1.2) **Ghi chú thăm viếng** cho Trưởng/Phó nhóm~~: **đã chốt 2026-12-10** (v1.4): chỉ Trưởng nhóm; (v1.5, cùng ngày) **bỏ**: Trưởng/Phó nhóm không có ghi chú thăm viếng, thay bằng theo dõi thăm viếng ở feature Mục vụ.
3. ~~(v1.5) **Gia đình**~~: **đã chốt 2026-12-10**: tạo, sửa gia đình và chuyển người giữa các gia đình cũng **qua yêu cầu**, Core Team giám sát duyệt (như hồ sơ, US11).
