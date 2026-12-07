# 004: Tín hữu và tổ chức

> Trạng thái: **Đã duyệt** v1.0 (2026-12-07); **v1.1 chờ duyệt** (2026-12-07): trả lời câu hỏi mở 1–3. Phần đổi: khái niệm Đồng ý, Ban ngành, Ban điều hành, Đức tin và Sinh hoạt (thay Trạng thái); US1, US2, US5, US6, US8, US9
> Phase 2 trong [000-roadmap.md](../000-roadmap.md) (feature A của phần quản trị, roadmap v0.6)

## Mục tiêu

Thay sổ sách và file Excel bằng một nơi duy nhất để quản lý **ai thuộc Hội Thánh**: hồ sơ tín hữu và thân hữu, gia đình, các cột mốc thuộc linh, ban ngành, nhóm nhỏ, và **sơ đồ tổ chức** (các ban điều hành, ai giữ vai trò gì, nhiệm kỳ nào). Thư ký và Quản trị hệ thống nhập và sửa; lãnh đạo xem theo đúng phạm vi của mình; Leader chăm sóc được nhóm mình phụ trách. Đây cũng là nền cho tài chính (`006`, tra tên người dâng) và điểm danh (`005`).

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
| Nhóm | Group | Gọi chung ban ngành và nhóm nhỏ. Mỗi người có thể ở **nhiều** nhóm. Trong mỗi nhóm, một người là **Trưởng**, **Phó** hoặc **Thành viên** |
| Nhóm phụ trách | Led groups | Các nhóm mà một người là Trưởng hoặc Phó. Quyết định phạm vi của chức vụ Leader (`001`) |
| Ban điều hành | Board | Một ban trong bộ máy Hội Thánh. Khởi tạo: **Ban lãnh đạo** (Mục sư quản nhiệm, Chấp sự, Trưởng các ban ngành và nhóm nhỏ) và **Ban nhân sự mở rộng** (Ban lãnh đạo cùng Phó các ban ngành và nhóm nhỏ). Danh sách cấu hình được (tên Anh/Việt) |
| Vai trò trong ban | Board role | Vị trí của một người trong một ban, ví dụ Mục sư quản nhiệm, Chấp sự. Danh sách cấu hình được cho từng ban |
| Nhiệm kỳ | Term | Khoảng thời gian một người giữ một vai trò trong một ban: ngày bắt đầu, ngày kết thúc (để trống nếu đang giữ) |
| Sơ đồ tổ chức | Org chart | Trang hiển thị các ban, vai trò và người đang giữ vai trò đó. **Chỉ để quản lý và hiển thị, không cấp quyền đăng nhập** (quyền vẫn theo chức vụ và nhiệm vụ của `001`) |
| Ghi chú thăm viếng | Pastoral note | Ghi chú riêng tư về việc thăm viếng, chăm sóc một người. Quyền xem hạn chế; nhật ký không lưu nội dung |
| Đồng ý | Consent | Hội Thánh chỉ ghi thông tin của người **đã đồng ý cung cấp** cho Hội Thánh. Mỗi hồ sơ có ngày đồng ý (hoặc "chưa xác nhận" khi người nhập chưa chắc). Không cần mẫu văn bản riêng: chỉ thu thông tin cơ bản, không có thông tin mật như CCCD |

## Quyền

Theo ma trận quyền của [001-foundation/spec.md](../001-foundation/spec.md#mô-hình-phân-quyền), chi tiết hóa:

| Khu vực | Pastoral Team | Deacon | Leader | Treasurer | Secretary | System admin | Media, Counter, Staff |
|---|---|---|---|---|---|---|---|
| Danh sách và hồ sơ người, gia đình, cột mốc | Xem | Xem | Xem **người trong nhóm mình phụ trách** | Tra tên (chỉ họ tên và gia đình) | Quản lý | Quản lý | Không |
| Ghi chú thăm viếng | Xem, thêm | Xem, thêm | Xem, thêm (người trong nhóm mình) | Không | **Không** | **Không** | Không |
| Ban ngành, nhóm nhỏ và thành viên nhóm | Xem | Xem | Xem nhóm mình phụ trách | Không | Quản lý | Quản lý | Không |
| Sơ đồ tổ chức (xem) | Xem | Xem | Xem | Xem | Xem | Xem | Xem |
| Sơ đồ tổ chức (sửa ban, vai trò, nhiệm kỳ) | Không | Không | Không | Không | Quản lý | Quản lý | Không |
| Danh sách loại cột mốc | Không | Không | Không | Không | Quản lý | Quản lý | Không |
| Import từ Excel | Không | Không | Không | Không | Có | Có | Không |
| Xuất, xóa hồ sơ theo yêu cầu của chủ hồ sơ | Không | Không | Không | Không | Không | Có | Không |

- "Quản lý" = thêm, sửa, lưu trữ. Hồ sơ tín hữu chỉ System admin và Secretary sửa (đã chốt ở `001`).
- Ghi chú thăm viếng: ai viết thì người đó sửa được ghi chú của mình; **không ai xóa** được.
- Leader: phạm vi là các nhóm mà **hồ sơ người** gắn với tài khoản của họ đang là Trưởng hoặc Phó. Tài khoản chưa gắn hồ sơ thì Leader không thấy ai.
- Sơ đồ tổ chức chỉ chứa họ tên và vai trò, nên mọi người dùng admin đang hoạt động đều xem được.
- **Quyền mới** (gán theo bảng trên): xem tín hữu, quản lý tín hữu, tra tên tín hữu, xem và thêm ghi chú thăm viếng, xem nhóm, quản lý nhóm, xem sơ đồ tổ chức, quản lý sơ đồ tổ chức, import tín hữu, xuất và xóa hồ sơ theo yêu cầu.
- Mọi quyền kiểm tra ở cơ sở dữ liệu và server, không chỉ ẩn trên giao diện (như `001`).

## User stories & tiêu chí chấp nhận

### US1: Danh sách và tìm kiếm (P1)

Là Thư ký, lãnh đạo hoặc Leader, tôi muốn xem danh sách người của Hội Thánh và tìm nhanh một người.

- **Given** tôi có quyền xem tín hữu, **when** tôi mở trang Tín hữu, **then** tôi thấy danh sách: họ tên, đức tin, gia đình, các nhóm, điện thoại; sắp xếp theo tên; phân trang.
- **Given** tôi gõ một phần họ tên **có hoặc không có dấu** (ví dụ "nguyen van" tìm được "Nguyễn Văn An"), hoặc một phần số điện thoại, hoặc email, **then** danh sách chỉ còn người khớp.
- Lọc được theo đức tin, sinh hoạt, nhóm (ban ngành hoặc nhóm nhỏ), giới tính, và "chưa xác nhận đồng ý". Mặc định ẩn người **không còn sinh hoạt**; có lựa chọn hiện cả họ.
- **Given** tôi là Leader, **then** danh sách chỉ có người thuộc nhóm tôi phụ trách, dù tôi gọi thẳng API.
- **Given** tôi là Thủ quỹ, **when** tôi tra tên, **then** tôi chỉ thấy họ tên và gia đình, không thấy liên lạc, ngày sinh hay cột mốc.
- **Given** tôi không có quyền nào ở trên, **when** tôi vào trang Tín hữu, **then** tôi thấy trang "Không có quyền truy cập".

### US2: Hồ sơ một người (P1)

Là Thư ký hoặc Quản trị hệ thống, tôi muốn thêm và cập nhật hồ sơ một người.

- Hồ sơ gồm: họ tên, tên gọi khác hoặc tên tiếng Anh, giới tính, ngày sinh, điện thoại, email, địa chỉ (nếu không lấy theo gia đình), đức tin, sinh hoạt, gia đình và quan hệ, các nhóm, cột mốc, ghi chú chung, ngày đồng ý (hoặc "chưa xác nhận").
- Chỉ **họ tên** và **đức tin** là bắt buộc (sinh hoạt mặc định là Đang sinh hoạt). Email và điện thoại kiểm tra định dạng nếu có.
- **Given** tôi lưu hồ sơ, **then** hồ sơ hiện trong danh sách, và nhật ký ghi ai, khi nào, giá trị trước và sau.
- **Given** tôi thêm một người có họ tên trùng, hoặc cùng số điện thoại hay email với người đã có, **then** hệ thống cảnh báo và hiện người có thể trùng; tôi chọn mở người đó hoặc vẫn tạo mới.
- **Given** một người chuyển đi hoặc qua đời, **when** tôi đổi mục sinh hoạt (kèm cột mốc tương ứng), **then** họ không còn trong danh sách mặc định nhưng hồ sơ vẫn còn. Hồ sơ **không xóa** được từ màn hình này (xem US8).
- Người có quyền xem (không có quyền sửa) mở được hồ sơ nhưng không thấy nút sửa, và server từ chối nếu họ gửi thay đổi.
- **Given** một người có tài khoản admin, **when** Quản trị hệ thống gắn tài khoản đó với hồ sơ người, **then** hồ sơ hiện "có tài khoản admin" và tài khoản hiện tên hồ sơ. Một tài khoản gắn với tối đa một hồ sơ.

### US3: Gia đình (P1)

Là Thư ký, tôi muốn nhóm các thành viên thành gia đình để biết ai là người nhà của ai và dùng chung địa chỉ.

- **Given** tôi tạo một gia đình với tên (ví dụ "Gia đình anh An") và địa chỉ, **when** tôi thêm người vào với quan hệ, **then** hồ sơ mỗi người hiện gia đình và các thành viên còn lại.
- Một người thuộc tối đa một gia đình; chuyển sang gia đình khác thì rời gia đình cũ.
- **Given** gia đình không còn ai, **then** gia đình bị lưu trữ, không hiện trong danh sách.

### US4: Cột mốc thuộc linh (P2)

Là Thư ký, tôi muốn ghi các cột mốc (tin Chúa, báp-têm, gia nhập, kết hôn, chuyển đến, chuyển đi, qua đời) để theo dõi hành trình đức tin.

- **Given** tôi thêm một cột mốc với loại và ngày (có thể chỉ biết năm, hoặc tháng và năm), **then** hồ sơ hiện dòng thời gian các cột mốc theo thứ tự.
- Danh sách lọc được theo "báp-têm trong khoảng thời gian" và "gia nhập trong khoảng thời gian".

### US5: Ban ngành và nhóm nhỏ (P1)

Là Thư ký, tôi muốn quản lý các ban ngành và nhóm nhỏ, và ai ở nhóm nào với vai trò gì.

- **Given** tôi tạo một nhóm với loại (ban ngành hoặc nhóm nhỏ), tên tiếng Anh và tiếng Việt, mô tả, **then** nhóm hiện trong danh sách nhóm. Khởi tạo năm ban ngành: Ban Truyền Thông (Media Team), Ban Thờ Phượng (Worship Team), Ban Chào Mừng (Welcome Team), Ban Thông Dịch (Translation Team), Ban Thủ Quỹ (Treasury Team). Là thành viên Ban Thủ Quỹ **không** cấp quyền tài chính; quyền đó vẫn là nhiệm vụ Treasurer ở trang Người dùng (`001`).
- **Given** tôi thêm người vào nhóm với vai trò Trưởng, Phó hoặc Thành viên, **then** trang nhóm hiện danh sách thành viên, và hồ sơ người hiện nhóm đó.
- Một nhóm có thể có nhiều Phó; nên có một Trưởng (cảnh báo nếu nhóm không có Trưởng).
- **Given** người là Trưởng hoặc Phó của một nhóm và hồ sơ đó gắn với tài khoản có chức vụ Leader, **then** từ lần tải trang tiếp theo họ thấy thành viên của nhóm đó. Khi họ không còn là Trưởng hoặc Phó, họ mất quyền này.
- Nhóm không còn hoạt động thì **lưu trữ**: không nhận thêm thành viên, vẫn xem được lịch sử. Không xóa nhóm còn thành viên.
- Lọc danh sách nhóm theo loại; xem số thành viên của từng nhóm.

### US6: Sơ đồ tổ chức (P1)

Là Thư ký hoặc Quản trị hệ thống, tôi muốn ghi lại bộ máy điều hành Hội Thánh; là bất kỳ người dùng admin nào, tôi muốn biết ai đang giữ vai trò gì.

- **Given** tôi tạo một ban (tên Anh/Việt, thứ tự hiển thị) và các vai trò trong ban (tên Anh/Việt, thứ tự), **when** tôi gán một người vào một vai trò với ngày bắt đầu, **then** trang Sơ đồ tổ chức hiện ban đó với người đang giữ từng vai trò.
- **Given** nhiệm kỳ của một người kết thúc, **when** tôi nhập ngày kết thúc, **then** người đó không còn hiện ở sơ đồ hiện tại nhưng vẫn có trong **lịch sử nhiệm kỳ** của ban.
- Một vai trò có thể có nhiều người cùng lúc (ví dụ nhiều Ủy viên).
- Sơ đồ hiện họ tên, vai trò, ngày bắt đầu; **không** hiện liên lạc hay thông tin cá nhân khác.
- **Thành viên tự động theo nhóm** (v1.1, chờ duyệt): một ban có thể đặt "gồm Trưởng các nhóm" và/hoặc "gồm Phó các nhóm", và "gồm mọi người của ban khác". Khi đó sơ đồ tự hiện những người này (kèm nhóm của họ, ví dụ "Trưởng Ban Thờ Phượng") theo vai trò hiện tại trong nhóm, không phải nhập lại; đổi Trưởng/Phó ở trang nhóm thì sơ đồ đổi theo. Lịch sử của phần tự động theo lịch sử vai trò trong nhóm.
- Khởi tạo: Ban lãnh đạo có vai trò Mục sư quản nhiệm và Chấp sự (gán tay) và gồm Trưởng các nhóm; Ban nhân sự mở rộng gồm mọi người của Ban lãnh đạo và Phó các nhóm. Một người xuất hiện nhiều lần (ví dụ vừa Chấp sự vừa Trưởng nhóm) thì hiện một lần với các vai trò.
- Vị trí trong sơ đồ **không** cấp hay đổi quyền đăng nhập. Ví dụ: thêm một người vào Ban chấp sự không làm tài khoản của họ có chức vụ Deacon; việc đó vẫn làm ở trang Người dùng (`001`).
- Sơ đồ hiển thị đúng ngôn ngữ người dùng đã chọn.

### US7: Ghi chú thăm viếng (P2)

Là Ban lãnh đạo, Chấp sự hoặc Leader, tôi muốn ghi lại các lần thăm viếng, chăm sóc để cùng theo dõi tình trạng của người được chăm sóc.

- **Given** tôi có quyền với người đó, **when** tôi thêm ghi chú (ngày, nội dung), **then** ghi chú hiện trong hồ sơ, mới nhất ở trên, kèm tên người viết.
- Tôi sửa được ghi chú do tôi viết; không ai xóa được ghi chú.
- **Given** tôi là Thư ký, Quản trị hệ thống, Thủ quỹ hoặc Leader của nhóm khác, **then** tôi không thấy ghi chú (kể cả số lượng), dù gọi thẳng API.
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

## Trường hợp biên

- **Danh sách trống** (chưa có ai, chưa có nhóm, chưa có ban): mỗi trang có hướng dẫn và nút thêm đầu tiên.
- **Trùng người**: cảnh báo khi thêm tay và khi import (họ tên giống nhau không dấu, hoặc trùng điện thoại, email); không tự gộp.
- **Hai người sửa cùng một hồ sơ cùng lúc**: người lưu sau được báo hồ sơ đã thay đổi và phải tải lại; không âm thầm ghi đè.
- **Leader vừa bị gỡ khỏi vai trò Trưởng/Phó** đang mở hồ sơ một thành viên: thao tác tiếp theo bị từ chối.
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
- Tự động đổi quyền đăng nhập theo vị trí trong sơ đồ tổ chức hoặc vai trò trong nhóm (ngoài phạm vi xem của Leader ở US5).
- CCCD, nghề nghiệp, thu nhập, quê quán: không thu.

## Quyết định đã chốt

- 2026-12-07: Hồ sơ lưu thông tin cơ bản: họ tên, tên gọi khác/tên tiếng Anh, giới tính, ngày sinh, điện thoại, email, địa chỉ, gia đình, cột mốc (tin Chúa, báp-têm, gia nhập...), nhóm, ghi chú chung. Không lưu CCCD, nghề nghiệp, thu nhập.
- 2026-12-07: Danh sách gồm cả thân hữu và tín hữu.
- 2026-12-07 (v1.1): Bỏ danh sách trạng thái cấu hình được. Thay bằng hai mục cố định: **đức tin** (Tín hữu/Believer, Thân hữu/Non-believer) và **sinh hoạt** (Đang sinh hoạt, Đã chuyển đi, Đã qua đời). "Tín hữu chính thức" xem qua cột mốc Báp-têm, Gia nhập.
- 2026-12-07: Có hai loại nhóm: ban ngành và nhóm nhỏ; danh sách cấu hình được trong admin. Dữ liệu liên kết với nhau: người ↔ gia đình ↔ nhóm ↔ ban điều hành ↔ tài khoản admin.
- 2026-12-07: Sơ đồ tổ chức (các ban điều hành, vai trò, nhiệm kỳ) cấu hình trong admin; chỉ quản lý và hiển thị, không cấp quyền.
- 2026-12-07: Spec được duyệt, gồm các diễn giải: Leader thấy thành viên nhóm mà hồ sơ gắn với tài khoản của họ là Trưởng/Phó; mọi người dùng admin xem được sơ đồ tổ chức; Thủ quỹ chỉ tra họ tên và gia đình; chỉ Quản trị hệ thống xuất và xóa hồ sơ theo yêu cầu.
- 2026-12-07 (v1.1): Không cần mẫu văn bản thu đồng ý. Hội Thánh chỉ ghi thông tin người đã đồng ý cung cấp (thông tin cơ bản, không có CCCD); danh sách hiện có được coi là đã đồng ý khi import.
- 2026-12-07 (v1.1): Ban điều hành khởi tạo: Ban lãnh đạo (Mục sư quản nhiệm, Chấp sự, Trưởng ban ngành và nhóm nhỏ); Ban nhân sự mở rộng (Ban lãnh đạo và Phó ban ngành, nhóm nhỏ).
- 2026-12-07 (v1.1): Năm ban ngành: Media Team (Ban Truyền Thông), Worship Team (Ban Thờ Phượng), Welcome Team (Ban Chào Mừng), Translation Team (Ban Thông Dịch), Ban Thủ Quỹ (tên tiếng Anh đề xuất: Treasury Team).
- 2026-12-07 (roadmap v0.6): Nhật ký: ghi chú thăm viếng không lưu nội dung; hồ sơ tín hữu lưu đủ trước/sau nhưng dòng nhật ký chỉ hiện với người có quyền xem tín hữu.

## Câu hỏi mở

1. **Các cột của file Excel hiện có** (chỉ tên cột, không gửi dữ liệu thật), để mẫu import khớp. Bạn gửi sau; cần trước task import.
