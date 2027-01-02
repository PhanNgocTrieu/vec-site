# Đặc tả chức năng trang quản trị (dành cho tester)

> Tài liệu này mô tả **hệ thống đang làm gì** để tester hiểu và kiểm thử trên staging. Nguồn quyết định vẫn là [`docs/specs/spec-structure.md`](../specs/spec-structure.md); khi hai tài liệu khác nhau, `spec-structure.md` đúng. Test case chi tiết: [`test-cases.xlsx`](test-cases.xlsx); cách test: [`README.md`](README.md).
>
> Cập nhật: 2026-12-22, theo code trên nhánh `develop`.

## 1. Hệ thống là gì

Website và hệ thống quản trị của Hội Thánh Vision English Church (dưới 300 tín hữu). Có hai phần:

| Phần | Trạng thái | Có test không |
|---|---|---|
| **Trang quản trị** (`/admin`): quản lý tín hữu, nhóm, kế hoạch, báo cáo tài chính, đề nghị chi, tài liệu, nội dung | Đang hoàn thiện, **là phần cần test** | Có |
| **Trang công khai** (`/`, `/vi`) | Tạm dừng, sau này thành trang "Coming soon" | **Không**: không ghi lỗi trang công khai |

Người dùng trang quản trị phần lớn là tình nguyện viên không rành máy tính, có cả người nước ngoài. Vì vậy hệ thống cần: chữ rõ ràng, có hỏi lại trước khi xoá, báo lỗi dễ hiểu, dùng được trên điện thoại, đủ hai ngôn ngữ Anh và Việt.

### Những điều luôn đúng (áp dụng cho mọi màn hình)

- **Chỉ người được mời** mới vào được. Không có trang đăng ký.
- **Hai ngôn ngữ**: tiếng Anh (mặc định) và tiếng Việt. Mỗi người chọn ngôn ngữ của mình; mọi chữ trên màn hình phải đúng ngôn ngữ đã chọn, không lẫn tiếng Anh trong giao diện tiếng Việt và ngược lại.
- **Giờ Việt Nam** (Asia/Ho_Chi_Minh) cho mọi ngày giờ.
- **Tiền** là số nguyên đồng (VND), không có số lẻ. Nhập được `1.500.000` hoặc `1500000`.
- **Quyền được kiểm tra ở máy chủ**: không có quyền thì gõ thẳng địa chỉ trang cũng chỉ thấy trang "Không có quyền truy cập".
- **Thao tác xoá hoặc huỷ** luôn có hộp thoại hỏi lại.
- **Mọi thay đổi trên dữ liệu tín hữu và tài chính được ghi nhật ký** (ai làm, lúc nào). Nhật ký chưa có màn hình xem; tester không test trực tiếp phần này.
- **Không xoá tiền**: bút toán chỉ "huỷ" kèm lý do, vẫn còn trong sổ và báo cáo.

## 2. Chức vụ và quyền

Quyền của một người = **một chức vụ** + **nhiệm vụ** (Quản trị hệ thống hoặc Quản trị viên phụ). Chức vụ và nhiệm vụ do hai nhiệm vụ này đặt ở **Cài đặt → Người dùng**.

| Chức vụ (tên trên màn hình) | Nhóm quyền |
|---|---|
| Head Unit | Ban lãnh đạo |
| Core Team Leader | Ban lãnh đạo |
| Chấp sự / Core Team | Ban lãnh đạo |
| Trưởng/Phó nhóm | Nhân sự |
| Nhân sự | Nhân sự |
| + nhiệm vụ **Quản trị hệ thống** (gắn thêm cho bất kỳ chức vụ nào) | Toàn quyền, kể cả Người dùng |
| + nhiệm vụ **Quản trị viên phụ** (Sub-admin; gắn thêm cho bất kỳ chức vụ nào) | Như Quản trị hệ thống (cột "Quản trị hệ thống" bên dưới), **trừ** giao, gỡ, sửa, xoá Quản trị hệ thống |

### Ma trận quyền

Ký hiệu: **Đủ** = xem, thêm, sửa, xoá; **Xem** = chỉ xem; **—** = không thấy trong menu, gõ địa chỉ thì bị chặn.

| Mục | Ban lãnh đạo | Nhân sự | Quản trị hệ thống |
|---|---|---|---|
| Tổng quan (Dashboard) | Xem (có nút "Thêm người") | Xem (không có nút "Thêm người") | Xem (có thêm nút "Mời người dùng") |
| Tín hữu | Đủ | Xem | Đủ + gắn tài khoản admin vào hồ sơ |
| Ban lãnh đạo | Đủ | Xem | Đủ |
| Tài chính (file báo cáo theo tháng) | Đủ (tải lên, sửa, xoá) | Xem, tải về | Đủ |
| Mục vụ (ban ngành, nhóm nhỏ) | Đủ | Xem | Đủ |
| Kế hoạch (Plans) | Đủ | Xem | Đủ |
| Tài liệu | Đủ | Xem, tải về | Đủ |
| Bài viết, Bài viết mục vụ, Tài nguyên | Đủ | **Đủ** | Đủ |
| Lịch | Xem | Xem | Xem |
| Đề nghị chi | Gửi, duyệt/từ chối (không tự duyệt đề nghị của mình), chi | Gửi, huỷ đề nghị của mình, xem | Tất cả |
| Vai trò | Đủ | Xem | Đủ |
| Cài đặt → Người dùng | — | — | Đủ |
| Thông tin cá nhân (của chính mình) | Đủ | Đủ | Đủ |

Đổi chức vụ hoặc nhiệm vụ của một người có hiệu lực **ở lần tải trang tiếp theo** của người đó (không cần đăng nhập lại).

## 3. Khung trang quản trị

- **Menu bên trái** chia nhóm: Tổng quan; **Quản lý**; **Vận hành**; **Đề nghị chi**; **Chức năng**; **Cài đặt** (Quản trị hệ thống, Quản trị viên phụ). Nhóm gập/mở được, nhớ trạng thái; nhóm chứa trang đang mở luôn mở. Mục không có quyền thì không hiện.
- Trên màn hình rộng có nút **Ẩn menu / Hiện menu**. Trên điện thoại, menu là ngăn kéo mở bằng nút "Mở menu".
- **Cuối menu**: ảnh đại diện + họ tên người đang đăng nhập (bấm vào mở Thông tin cá nhân) và nút đổi ngôn ngữ **EN / VI**.
- **Thanh trên cùng**: đường dẫn (breadcrumb), tên và ảnh, nút **chế độ sáng/tối** (nhớ lựa chọn) và nút **Đăng xuất**.
- **Cuối menu** còn có dòng **Phiên bản** của hệ thống. Màu giao diện theo logo (xanh navy + vàng); mọi ô chọn (dropdown) dùng chung một kiểu.
- Khi chuyển trang: thanh tiến trình mảnh ở trên cùng, mục menu được bấm sáng lên ngay.
- Địa chỉ không tồn tại: trang "Không tìm thấy trang". Trang không có quyền: "Không có quyền truy cập". Chưa đăng nhập: chuyển về trang đăng nhập.
- Sau khi lưu: thông báo nhỏ (ví dụ "Đã lưu.") tự ẩn.

## 4. Chức năng

### 4.1 Đăng nhập, đăng xuất

- Trang `/admin/login`: nhập email → **Gửi mã đăng nhập** → nhập **mã 6 số** (hiệu lực 10 phút) → **Đăng nhập**. Email cũng có đường link đăng nhập thay cho mã. Hoặc **Đăng nhập bằng Google**.
- Email chưa được mời: màn hình báo giống hệt email đã mời (để không lộ ai có tài khoản), nhưng không có email nào được gửi và không vào được.
- Mã sai hoặc hết hạn: "Mã không đúng hoặc đã hết hạn…". Có **Gửi mã mới**, **Dùng email khác**.
- Lần đăng nhập đầu tiên chuyển người dùng từ "Đã mời" sang "Đang hoạt động".
- Trang đăng nhập có nút đổi ngôn ngữ.
- **Đăng xuất** ở thanh trên cùng; sau đó mọi trang admin đòi đăng nhập lại.
- Người bị xoá khỏi danh sách người dùng: bị đăng xuất ở lần tải trang tiếp theo và không đăng nhập lại được.

> Trên staging, email chỉ gửi tới được hộp thư chủ dự án (dịch vụ email đang ở chế độ thử). Tester **đăng nhập bằng Google** với đúng email được mời; các test cần nhận email đánh dấu "Bị chặn" nếu không nhận được email.

### 4.2 Tổng quan (Dashboard)

- Lời chào theo buổi (sáng/chiều/tối) kèm tên.
- Thẻ số liệu: **Tín hữu** (đang sinh hoạt), **Ban ngành**, **Nhóm nhỏ**, **Kế hoạch đang diễn ra** (30 ngày tới).
- **Thao tác nhanh**: Thêm người (ai sửa được tín hữu), Mời người dùng (Quản trị hệ thống, Quản trị viên phụ), Thông tin cá nhân (mọi người).
- **Chờ duyệt**: số đề nghị chi đang chờ, link tới Đề nghị chi.
- **Kế hoạch sắp tới**: các kế hoạch đang diễn ra hoặc bắt đầu trong **2 tháng tới** (không hiện công việc), gần nhất trước, kèm trạng thái; cuộn được khi nhiều; bấm để mở kế hoạch.

### 4.3 Thông tin cá nhân (`/admin/account`)

Mọi người dùng, mở bằng tên ở cuối menu hoặc thao tác nhanh trên Dashboard.

- **Thông tin của tôi**: mỗi tài khoản có một hồ sơ trong Tín hữu; tự sửa thông tin cơ bản của mình ở đây: **Họ tên** (ít nhất 2 ký tự; cũng là tên hiện khắp trang quản trị), điện thoại, địa chỉ…
- **Ảnh của tôi**: chọn ảnh JPEG/PNG (cắt vuông ở giữa), đổi ảnh, xoá ảnh (có hỏi lại). Ảnh hiện ở thanh trên cùng và cuối menu; không có ảnh thì hiện chữ cái đầu của tên.
- **Thiết lập tài khoản**: **Ngôn ngữ** (dùng cho trang quản trị và email, trên mọi thiết bị). Xem chức vụ, nhiệm vụ (chỉ Quản trị hệ thống và Quản trị viên phụ đổi được).
- **Đổi email**: nhập email mới → mã 6 số gửi tới email mới → nhập mã → email đổi. Email đã có người dùng hoặc trùng email cũ thì báo lỗi; xin mã liên tục thì phải chờ một phút.

### 4.4 Tín hữu (Quản lý)

- Danh sách: Họ tên, Điện thoại, Email, Nhóm, **Trung tín** (Có / Không / —), **Đồng ý** (Đã xác nhận / Chưa xác nhận). **Tìm** theo tên, số điện thoại, email; **gõ không dấu cũng tìm được**. **Lọc**, chọn là áp dụng ngay: Nhóm, Đức tin (Tín hữu/Thân hữu), Sinh hoạt (Đang sinh hoạt/Đã chuyển đi/Đã qua đời), Giới tính, Đồng ý. Máy tính: tìm và lọc trên một dòng. **Sắp xếp**: bấm tiêu đề cột, bấm lần nữa để đảo chiều; ô trống ở cuối. Phân trang.
- **Sửa nhanh** (người sửa được tín hữu): bút chì ở mỗi dòng mở popup sửa Họ tên, Điện thoại, Email, Đức tin, Sinh hoạt, Trung tín, đồng ý. Nút **…** cuối dòng: Mở hồ sơ, Xác nhận đồng ý, Xóa.
- **Xác nhận đồng ý** trong nút … của dòng chưa xác nhận (người sửa được tín hữu); bỏ xác nhận ở popup Sửa nhanh hoặc trang Sửa.
- **Thêm người**: Họ tên (bắt buộc, ít nhất 2 ký tự), Tên gọi khác, Đức tin (bắt buộc), Sinh hoạt, Giới tính, Ngày sinh (không ở tương lai), Điện thoại (ít nhất 8 chữ số), Email, Địa chỉ, Ghi chú, ô xác nhận đồng ý cung cấp thông tin.
- **Bố cục form** (2026-12-22): cùng 6 nhóm với hồ sơ: Thông tin cá nhân, Liên hệ, Địa chỉ, Đời sống hội thánh, Học vấn và công việc, Khác.
- **Thông tin chi tiết** (thêm 2026-12-21, đều không bắt buộc): Dân tộc, Báp-têm (Đã/Chưa), Trung tín, Ngày tham gia Vision, Hội thánh trước đây, Hôn nhân (Độc thân/Đã kết hôn) và Ngày kết hôn, Thôn, Xã, Huyện, Tỉnh, Chuyên ngành, Trường, Nghề nghiệp. Ô chưa điền hiện dấu "-" trong hồ sơ.
- **Cột mốc** (trong hồ sơ, thẻ "Cột mốc"): danh sách theo ngày mới nhất trước. Nút **+** mở cửa sổ thêm (nội dung tự gõ, bắt buộc, tối đa 300 ký tự; ngày không bắt buộc, không ở tương lai); nút bút chì sửa, nút Xóa có hỏi lại. Người có quyền xem hồ sơ chỉ xem, không có nút.
- **Nhập danh sách Excel** (người triển khai, không có màn hình): `pnpm import:members <file> --apply` (hướng dẫn: `docs/guides/nhap-danh-sach-tin-huu.md`); mặc định chỉ chạy thử và báo cáo; người đã có (cùng tên và ngày sinh, hoặc cùng điện thoại) được bỏ qua.
- **Cảnh báo trùng**: tên, điện thoại hoặc email giống một hồ sơ có sẵn thì hiện danh sách có thể trùng; chọn **Vẫn tạo mới** hoặc mở hồ sơ cũ.
- **Hồ sơ**: khung **Thông tin** chia nhóm: Thông tin cá nhân, Liên hệ, Địa chỉ, Đời sống hội thánh, Học vấn và công việc, Khác (ghi chú, ngày đồng ý, tài khoản admin); rồi Cột mốc, các nhóm đang tham gia. **Sửa** thông tin.
- Hai người cùng sửa một hồ sơ: người lưu sau được báo "Có người khác đã sửa hồ sơ này…", nội dung đã nhập vẫn còn.
- Quản trị hệ thống: mục **Tài khoản admin** trong hồ sơ để gắn/gỡ một tài khoản admin vào người này. Gắn xong tài khoản lấy tên của người này; hồ sơ tạm tạo từ tài khoản (chỉ tên và email) mất đi. Gỡ thì tài khoản có lại một hồ sơ tạm.
- **Xuất Excel** (người sửa được tín hữu): tải toàn bộ danh sách, không theo bộ lọc, cả người đã chuyển đi hay đã qua đời; không có ghi chú riêng. Người chỉ xem không có nút này.
- **Xóa hồ sơ** (người sửa được tín hữu, mọi hồ sơ): mục **Xóa** trong nút … ở mỗi dòng danh sách hoặc nút **Xóa** trong hồ sơ, có hỏi lại. Mất theo: cột mốc, tên trong nhóm và Ban lãnh đạo, PIC của công việc. Hồ sơ đang gắn **tài khoản admin** thì không xóa được, có hướng dẫn.
- **Cảnh báo chung email** (người quản lý): khi hai tín hữu trở lên có cùng email, đầu trang Tín hữu và trang hồ sơ của họ hiện khung vàng ghi email và tên từng người (bấm để mở) để xem có bị trùng không. Chỉ nhắc, không tự gộp hay xóa.

### 4.5 Ban lãnh đạo (Quản lý)

- Trang là **sơ đồ tổ chức có tên người**: Head Unit, Core Team, Ban nhân sự (mọi mục vụ đang hoạt động), Hội chúng, Quản trị hệ thống. Tên nằm dưới từng chức vụ; khối và ô vẫn hiện khi chưa có ai. Mục vụ mới tạo tự hiện; các ô tự chia hàng và canh giữa. Nút **Tải ảnh** (PNG, có tên).
- Nút **+** ở Head Unit, Core Team, từng mục vụ để thêm người (chọn trong danh sách tín hữu thả xuống hoặc gõ để tìm, nhận cả người ngoài danh sách), chọn vai trò nếu khối có nhiều vai trò, chức danh, từ ngày. **Bấm vào tên** để sửa, **Xóa** (có hỏi lại; hồ sơ tín hữu vẫn còn), **Chuyển sang đơn vị khác**, **Mở hồ sơ**.
- **Trưởng**: ở mục vụ đánh dấu ô "Là trưởng của …" trong popup, có ngôi sao, đứng đầu, có thể nhiều người; Core Team chỉ một Trưởng, đặt bằng vai trò. Head Unit không đặt trưởng.
- **Thứ tự** (mũi tên trong popup) và **người phụ trách** mục vụ (đổi màu ô): chỉ Head Unit, Core Team Leader, System admin, Sub-admin. Core Team thêm, sửa, xóa người. Leader, Personnel chỉ xem.
- Thêm chức vụ vào một khối: nút **Vai trò của từng khối** → Thêm vai trò → chọn **Khối trên sơ đồ**.
- Ban lãnh đạo chỉ là thông tin tổ chức, **không cho quyền** vào trang quản trị.

### 4.6 Tài chính (Quản lý)

Nơi **lưu file báo cáo tài chính theo tháng** (Quản lý → Tài chính). Hệ thống không ghi thu chi, không có quỹ.

- Một danh sách chung, xếp theo **năm** rồi theo **tháng**, mới nhất ở trên. Chỉ hiện tháng đã có file.
- Mỗi file: tiêu đề, ghi chú, loại và dung lượng, người tải lên, ngày giờ. Một tháng có thể có nhiều file.
- **Tải lên** (nút **+**; Ban lãnh đạo, Quản trị hệ thống, Quản trị viên phụ): File (**PDF hoặc Excel**, tối đa 20 MB), Tháng, Năm, Tiêu đề (bắt buộc, lấy sẵn tên file), Ghi chú. File đổi đuôi (nội dung không phải PDF/Excel) bị từ chối.
- **Tải về**: mọi người dùng admin; file giữ tên gốc.
- **Sửa** (bút chì): tháng, năm, tiêu đề, ghi chú; không đổi được file.
- **Xoá**: có hỏi lại; mất cả file, không lấy lại được.

### 4.7 Mục vụ: ban ngành và nhóm nhỏ (Quản lý)

- Ban ngành và nhóm nhỏ chung một danh sách, mỗi mục vụ có nhãn loại; lọc **Tất cả / Ban ngành / Nhóm nhỏ**. **Thêm mục vụ**: loại, tên Việt/Anh (cần ít nhất một tên), mô tả, giờ sinh hoạt.
- **Xoá** ở trang của mục vụ: chỉ khi chưa từng có thành viên, sự kiện hay đề nghị chi; nếu không thì lưu trữ.
- Trang một nhóm/ban: thông tin, số thành viên, Trưởng nhóm, **giờ sinh hoạt** hằng tuần (thứ, giờ bắt đầu, kết thúc; để trống cả ba nếu không cố định; kết thúc phải sau bắt đầu).
- **Danh sách** là bảng, **mỗi mục vụ một cột**: tên, nhãn loại, số thành viên, "Chưa có Trưởng" nếu thiếu, rồi tên từng thành viên (Trưởng, Phó đứng trước). Người quản lý thêm thành viên ngay ở ô cuối mỗi cột. Điện thoại: mỗi nhóm một khối.
- **Thành viên**: thêm ngay ở dòng cuối danh sách (bấm vào ô, chọn người trong danh sách thả xuống hoặc gõ để tìm, chọn vai trò Trưởng/Phó/Thành viên, bấm **Thêm vào nhóm**; người đã ở trong nhóm thì đổi vai trò), **Gỡ** khỏi nhóm (có hỏi lại; lưu vào "Thành viên trước đây"). Một người ở bao nhiêu nhóm cũng được. Nhóm chưa có Trưởng có cảnh báo.
- **Lưu trữ nhóm**: chỉ khi đã gỡ hết thành viên; nhóm lưu trữ không nhận thêm người, ẩn khỏi danh sách (xem ở bộ lọc "Đã lưu trữ"), **Dùng lại** được.

### 4.8 Chương trình (Programs, trước đây gọi là Kế hoạch; Quản lý)

Từ 2026-12-22 mọi chữ "Kế hoạch / Plan" trên giao diện đổi thành "Chương trình / Program" (đường dẫn vẫn là `/admin/plans`).

Trang có hai tab: **Tổng quan** và **Danh sách**.

- **Tổng quan** (timing chart): mỗi dòng một kế hoạch, cột là các ngày từ 1/1 đến 31/12 của năm (đổi năm bằng nút Năm trước / Năm sau), **cuộn ngang** để xem; trang mở sẵn ở ngày hôm nay (có vạch). Thời lượng là **thanh mũi tên** từ ngày bắt đầu đến kết thúc, tô theo trạng thái (xám Chưa làm, vàng Đang làm, xanh Xong). Dòng chỉ ghi tên kế hoạch (một dòng; dài thì "..."). Bấm tên để mở cửa sổ: ngày giờ bắt đầu/kết thúc, loại, PIC, đối tượng, địa chỉ và **các công việc** của kế hoạch; nút "Mở kế hoạch"; đóng bằng X hoặc Esc.
- **Danh sách**: bảng kế hoạch (tên và loại, bắt đầu, kết thúc, PIC, trạng thái) và nút **Sửa / Xóa** (người có quyền quản lý). Lọc theo **loại** và **trạng thái**, sắp theo **hạn (kết thúc)**, **bắt đầu** hoặc **tên**; nút Áp dụng / Bỏ lọc.
- **Thêm / sửa kế hoạch**: Tên (bắt buộc), Mô tả, Bắt đầu và Kết thúc (bắt buộc, kết thúc không trước bắt đầu; kế hoạch một ngày thì cùng ngày, giờ khác nhau), Địa chỉ, Đối tượng (gõ tay), Loại (chọn), PIC (chọn, không bắt buộc). **Không có trường trạng thái** trong form.
- **Trạng thái** (Chưa làm / Đang làm / Xong): người quản lý chọn ngay ở danh sách hoặc ở trang chương trình, lưu liền, không phụ thuộc công việc. **Xong thì khóa**: không sửa được thông tin, khung chương trình, công việc và việc nhỏ (kể cả PIC). Đổi về trạng thái khác thì sửa lại được. Vẫn xóa được.
- **Loại kế hoạch** thêm/sửa/xóa ở **Chức năng → Loại kế hoạch**; loại đang có kế hoạch dùng thì không xóa được.
- **Thực trạng và Mục tiêu**: hai ô chữ trong form thêm/sửa; hiện thành hai khung ở **đầu trang** chương trình ("-" khi trống).
- **Khung chương trình** (trang chương trình, dưới phần thông tin): một chương trình có nhiều khung (ví dụ mỗi ngày một khung). Nút **+** thêm ngay một khung "Ngày n" (đổi tên được) với một dòng trống, không mở cửa sổ. Các cột Thời gian (bắt đầu, kết thúc), Tiết mục, Chi tiết, PIC, Ghi chú **sửa trực tiếp**, ô trống hiện "-", rời ô là lưu; giờ kết thúc trước giờ bắt đầu thì báo lỗi và không lưu. PIC chọn trong danh sách thả xuống gồm ban ngành, nhóm nhỏ và tín hữu đang sinh hoạt, gõ để tìm; tên khác giữ nguyên (khách mời). Cuối mỗi dòng có nút **…**: Đưa dòng lên/xuống, Đưa dòng phụ lên/xuống, Thêm dòng phụ (chung khung giờ), Xóa. **Chi tiết** viết được nhiều dòng. Nút **+** trên thanh tiêu đề khung thêm dòng cuối khung, nút thùng rác ở đó xóa cả khung (có hỏi lại), mũi tên thu gọn khung. Người chỉ có quyền xem không thấy ô nhập và nút.
- **Bản chương trình**: nút **Xem chương trình** ở góc phải khung chương trình (mọi người xem được chương trình) mở cửa sổ trình bày gọn: tên Hội Thánh, tên chương trình, **Thời gian**, **Người phụ trách (PIC)**, **Địa điểm**, **Mục tiêu**, **Trình tự chương trình**: bảng khổ ngang 5 cột (mỗi khung một bảng) Thời gian, Tiết mục, **Chi tiết**, **PIC**, **Ghi chú** ("-" khi trống; trên điện thoại mỗi phần xếp dọc, có nhãn) và **Liên hệ khi cần**: PIC của chương trình (ô PIC trong form thêm/sửa chương trình), kèm điện thoại và email nếu tài khoản PIC đã gắn với hồ sơ tín hữu. Nút **Tải ảnh** (file PNG) và **In / PDF** (mở trang in ở tab mới, khổ A4 ngang; chọn "Lưu thành PDF" trong cửa sổ in). Ảnh cũng khổ ngang.
- **Trang kế hoạch**: thông tin, trạng thái và **bảng công việc** sửa trực tiếp: Công việc, Hạn, PIC (gõ như khung chương trình), Trạng thái, Việc nhỏ, Ghi chú, nút xóa. Ô trống hiện "-", rời ô là lưu. Nút **+** thêm ngay một dòng trống; không còn trang chi tiết công việc. Nút **Xóa kế hoạch** nằm ngay cạnh nút **Sửa** ở đầu trang.
- Việc nhỏ: thêm ngay dưới công việc; có thể giao cho bất kỳ tín hữu đang sinh hoạt (không cần tài khoản). Công việc và việc nhỏ cùng ba trạng thái Chưa làm / Đang làm / Xong; trạng thái công việc không phụ thuộc việc nhỏ. Người được giao không cập nhật; **PIC cập nhật**.
- Ai có quyền xem thì xem được; Head Unit, Core Team Leader, Core Team thêm/sửa/xóa kế hoạch và công việc; PIC của công việc (tín hữu có tài khoản) sửa trạng thái, ghi chú và việc nhỏ của công việc mình. Xóa có hỏi lại.

### 4.9 Tài liệu (Quản lý)

- Hai phần: **Văn bản Hội Thánh** và **Bản ghi**. Các loại ban đầu: Chương trình, Thư kêu gọi, Thư, Báo cáo, Khác (văn bản); Biên bản họp, Ghi chép ban ngành, Ghi chép nhóm nhỏ, Khác (bản ghi). Loại thêm/sửa/xóa ở **Chức năng → Loại tài liệu**. Lọc theo phần và loại.
- **Tải tài liệu lên**: File (**chỉ PDF**, tối đa 20 MB; chưa xem trước trong trang), Phần, Loại, Tiêu đề (bắt buộc), Ngày, Liên quan đến (ban/nhóm), Ghi chú. Chỉ tải file, không soạn nội dung trong trang.
- Trang tài liệu: **Tải về**, sửa thông tin, **Xoá** (xoá cả file, có hỏi lại).
- **Chức năng → Loại tài liệu** (Ban lãnh đạo, Quản trị hệ thống thêm/sửa/xóa; mọi admin xem): mỗi loại thuộc một phần, có tên tiếng Việt/Anh và thứ tự. Loại đang có tài liệu dùng thì **không xóa được**.

### 4.10 Bài viết, Bài viết mục vụ, Tài nguyên (Vận hành)

Nội dung cho trang công khai sau này. Hiện **chỉ trang quản trị thấy**. Mọi chức vụ đều thêm/sửa/xoá được.

- Chung: nội dung **song ngữ** (cần ít nhất tiêu đề/tên ở một ngôn ngữ); **Trang công khai**: Bản nháp / Đăng ngay / Hẹn giờ đăng (ngày giờ Việt Nam); trạng thái Bản nháp / Đã hẹn giờ / Đã đăng; xoá có hỏi lại và xoá cả ảnh/file.
- **Bài viết**: Loại (Thông báo, Poster, Bài giảng, Nhạc), Tiêu đề, Nội dung, **Ảnh bìa** (JPEG/PNG/WebP, tối đa 10 MB). Danh sách: bản nháp ở trên, rồi theo thời gian đăng.
- **Bài viết mục vụ**: Tên, Mô tả, Ban ngành phụ trách , Thứ tự trong danh sách (0–9999), Ảnh.
- **Tài nguyên**: hai thẻ **Bài giảng** (Tiêu đề, Tóm tắt, Người giảng, Ngày giảng, Liên kết video/âm thanh phải bắt đầu bằng `https://`) và **Sách** (Tên sách, Tác giả, Mô tả, Liên kết đọc/mua, Tệp PDF tối đa 20 MB).

### 4.10b Trang công khai và Sự kiện (Vận hành)

Năm mục để quản lý nội dung cho trang công khai: **Trang chủ**, **Giới thiệu**, **Đến thăm**, **Liên hệ** và **Sự kiện**. Trang công khai hiện vẫn là "Sắp ra mắt"; nội dung ở đây chưa hiện ra ngoài (sẽ làm sau, như Bài viết và Mục vụ).

- **Quyền**: mọi người dùng trang quản trị đều xem được; thêm, sửa, xóa dành cho mọi chức vụ (như Bài viết).
- **Khối nội dung** (Trang chủ, Giới thiệu, Đến thăm, Liên hệ): mỗi trang là một danh sách khối. Nút **+** ở góc phải khung "Khối nội dung" mở cửa sổ **Thêm khối**: Tiêu đề và Nội dung (tiếng Việt và tiếng Anh, cần ít nhất một trong bốn ô), **Thứ tự** (số từ 0 đến 9999, nhỏ hiện trước) và ô **Hiện khối này trên trang**. Mỗi dòng có nút bút chì **Sửa khối** (mở cửa sổ) và nút **Xóa** (có hỏi lại). Khối đang ẩn có nhãn "Đang ẩn".
- **Đến thăm** có thêm khung **Thông tin Hội Thánh** phía trên: Địa chỉ, Giờ nhóm (Việt và Anh), Điện thoại, Email, link Bản đồ, Facebook, YouTube (link phải bắt đầu bằng `https://`; email phải đúng dạng). Bấm **Lưu**. Đây là một bộ thông tin duy nhất, dùng cho trang Đến thăm, trang Liên hệ và chân trang của trang công khai.
- **Sự kiện**: nút **+** mở cửa sổ **Thêm sự kiện**: Tên và Mô tả (hai ngôn ngữ, cần tên ở ít nhất một), Địa điểm, Bắt đầu, Kết thúc (kết thúc không trước bắt đầu), ô **Cho sự kiện này nổi bật ở trang chủ**, và lịch đăng (Bản nháp / Đăng ngay / Hẹn giờ, giờ Việt Nam). Danh sách xếp mới nhất trước, có nhãn Bản nháp / Đã hẹn / Đã đăng và nhãn **Nổi bật**.
- Sự kiện ở đây **không phải Kế hoạch**: không hiện trong Kế hoạch và không hiện trên Lịch. Không có đăng ký tham dự.
- Chưa có ảnh trong khối và ảnh bìa sự kiện (làm sau).

### 4.11 Lịch (Vận hành)

- Lịch tháng gồm **kế hoạch** (hiện ở mọi ngày nó kéo dài) và **giờ nhóm hằng tuần** của ban ngành và nhóm nhỏ, phân biệt bằng loại. Tháng trước / Tháng sau / Tháng này; hôm nay được đánh dấu.
- **Bấm một lần**: xem chi tiết mục. **Bấm đúp**: mở trang của mục đó (kế hoạch, ban ngành, nhóm nhỏ) để sửa ở đó. Không sửa trên lịch.

### 4.12 Đề nghị chi (Invoice)

Luồng: **Gửi** → **Duyệt** hoặc **Từ chối** → **Đánh dấu đã chi**.

- **Gửi đề nghị**: Số tiền dùng vào việc gì (bắt buộc), Số tiền dự kiến, Ban ngành/nhóm (không bắt buộc), Báo giá/hoá đơn (PDF/JPG/PNG, tối đa 10 MB).
- Trang Đề nghị chi chia khu: **Chờ bạn duyệt** (người duyệt), **Đã duyệt, chờ chi** (Ban lãnh đạo, Quản trị hệ thống, Quản trị viên phụ), **Đề nghị của tôi**, **Tất cả đề nghị**.
- Người gửi **huỷ** được đề nghị của mình khi còn chờ duyệt.
- Người duyệt: **Duyệt**, hoặc **Từ chối** kèm lý do (người gửi thấy lý do). **Không ai duyệt đề nghị của chính mình.**
- **Đánh dấu đã chi**: số tiền đã chi (điền sẵn số dự kiến), ngày chi (điền sẵn hôm nay); đề nghị thành **Đã chi**, trang đề nghị hiện số tiền, ngày chi và người ghi. Không nối với quỹ nào.
- Trạng thái: Chờ duyệt, Đã duyệt chờ chi, Bị từ chối, Đã huỷ, Đã chi.

### 4.13 Chức năng

- **Vai trò**: danh mục vai trò dùng cho Ban lãnh đạo (tên Việt/Anh, mô tả, thứ tự, **khối trên sơ đồ**). Thêm, sửa; **xoá chỉ khi chưa ai giữ** vai trò đó. Không liên quan quyền vào trang quản trị.

### 4.14 Cài đặt → Người dùng (Quản trị hệ thống, Quản trị viên phụ)

- Danh sách: Họ tên, Email, Chức vụ, Nhiệm vụ, Trạng thái (Đã mời / Đang hoạt động). Lọc theo chức vụ, nhiệm vụ, trạng thái.
- **Mời người dùng**: Họ tên (bắt buộc), Email, Ngôn ngữ, **Chức vụ** (bắt buộc, chọn tay), Nhiệm vụ. Email đã có tài khoản (kể cả khác chữ hoa/thường) bị từ chối. Có tín hữu trùng email thì tài khoản gắn với người đó và lấy tên của họ; chưa có thì người này tự được thêm vào Tín hữu.
- **Sửa người dùng**: chức vụ, nhiệm vụ (hiệu lực ở lần tải trang tiếp theo của người đó). Tên sửa ở hồ sơ tín hữu, có đường dẫn trên trang.
- **Xoá người dùng** (có hỏi lại): người đó không đăng nhập được nữa, phiên đang mở kết thúc; dữ liệu họ đã ghi vẫn còn. Không tự xoá chính mình. Không được bỏ Quản trị hệ thống cuối cùng (Quản trị viên phụ không tính).
- **Quản trị viên phụ** mời, sửa, xoá người dùng khác và giao được nhiệm vụ Quản trị viên phụ, nhưng không thấy ô "Quản trị hệ thống", và mở trang của một Quản trị hệ thống thì chỉ thấy lời báo, không sửa hay xoá được.

## 5. Ngoài phạm vi test

Không ghi lỗi cho các phần sau:

- Trang công khai (chỉ còn trang "Coming soon" và trang quyền riêng tư).
- Tốc độ tải trang (tối ưu sau), trừ khi một trang không mở được.
- Các tính năng cũ đã bỏ: điểm danh, kế hoạch cũ theo từng nhóm (nay là Plans ở mục 4.8), thăm viếng, gia đình, cột mốc, sơ đồ tổ chức, ghi chú mục vụ, bình luận nhóm, đăng ký tham dự sự kiện, khoá sổ, kiểm đếm tiền dâng, member portal.

## Lịch phân công (Quản lý → Schedule)

Xem theo tháng tại `/admin/schedule`, mỗi Chúa Nhật một dòng, ngày tự sinh. Bảng **Phân công** (Responsibility): Chúa Nhật, Cầu nguyện khai lễ, Dẫn thờ phượng, Người giảng, Thông dịch, Chào đón. Nút tháng trước, tháng này, tháng sau. Head Unit, Core Team Leader, Core Team, System admin và Sub-admin gõ thẳng vào ô, rời ô là lưu; các ô tên gõ tự do, ghi được nhiều tên (cách nhau bằng dấu phẩy), có danh sách người trong Ban lãnh đạo thả xuống. Leader và Staff chỉ xem.

**Hậu cần** (ngay dưới bảng): 12 tháng của năm, mỗi tháng một nhóm nhỏ phụ trách, chọn từ danh sách nhóm nhỏ, chọn là lưu; có nút chuyển năm.

**Thông báo** (dưới Hậu cần): mỗi Chúa Nhật của tháng một cột, mỗi thông báo một thẻ. Bấm thẻ để xem tiêu đề, ngày giờ, địa điểm, nội dung (giữ nguyên xuống dòng, tối đa 5000 ký tự) và ảnh. Người điền được lịch bấm **+** ở đầu cột để thêm (chỉ tiêu đề là bắt buộc), bấm **…** trên thẻ để sửa, chép, chuyển sang Chúa Nhật khác (kể cả Chúa Nhật đầu tháng sau) hoặc xoá, hoặc kéo thẻ sang cột khác bằng chuột. Bản chép là thẻ riêng. Leader và Staff chỉ xem. Không lên trang công khai.
