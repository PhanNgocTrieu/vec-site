# 003: Nội dung và tài liệu

> Trạng thái: Bản nháp v0.1, chờ duyệt (2026-12-10)
> Phase 4 trong [000-roadmap.md](../000-roadmap.md) (Mốc B, phần C: nội dung và tài liệu)

## Mục tiêu

Cho Ban Media tự cập nhật trang công khai mà không cần developer: bài viết, **bài giảng dạng văn bản**, sự kiện công khai, thư viện ảnh và các trang giới thiệu, ở cả tiếng Anh và tiếng Việt. Thêm **thư viện tài liệu** (bài giảng, tài liệu học, sách, tài liệu cuộc họp), mỗi tài liệu chọn **công khai** hay **nội bộ**. Từ đây, nội dung trang công khai không còn phải sửa qua PR như ở `002`.

## Khái niệm

| Khái niệm | Tiếng Anh | Định nghĩa |
|---|---|---|
| Bài viết | Post | Tin tức, thông báo, câu chuyện; có ảnh đại diện, ngày đăng |
| Bài giảng | Sermon | Văn bản bài giảng: tiêu đề, người giảng, ngày giảng, câu Kinh Thánh, loạt bài, nội dung |
| Loạt bài | Series | Nhóm các bài giảng cùng chủ đề |
| Sự kiện công khai | Public event | Sự kiện hiện trên trang công khai: tên, thời gian, địa điểm, mô tả, ảnh. Đăng ký tham dự thuộc `005` |
| Album ảnh | Album | Nhóm ảnh của một sự kiện hay một dịp |
| Trang nội dung | Page | Các trang giới thiệu (Giới thiệu, Niềm tin...) sửa được trong admin |
| Bản dịch | Translation | Mỗi nội dung có bản tiếng Anh và tiếng Việt; thiếu bản tiếng Việt thì trang `/vi` hiện bản tiếng Anh |
| Trạng thái nội dung | Status | Nháp, Đã lên lịch (đăng vào giờ định sẵn), Đã đăng, Đã gỡ |
| Tài liệu | Document | Một tệp (PDF, Word, slide...) hoặc văn bản trong thư viện, thuộc một loại: bài giảng, tài liệu học, sách, tài liệu cuộc họp |
| Phạm vi tài liệu | Visibility | **Công khai** (ai cũng tải được trên trang công khai) hoặc **nội bộ** (chỉ người dùng admin có quyền) |

## Quyền

Theo ma trận ở `001` (dòng "Nội dung trang công khai": Head Unit và Media quản lý; Core Team xem). Quyền mới (tên chốt ở plan): quản lý nội dung, quản lý thư viện tài liệu, xem tài liệu nội bộ.

| Việc | Ai |
|---|---|
| Tạo, sửa, đăng, gỡ bài viết, bài giảng, sự kiện công khai, album, trang nội dung | Media, Head Unit |
| Xem nội dung nháp trong admin | Media, Head Unit, Core Team Leader, Core Team |
| Quản lý thư viện tài liệu (tải lên, đổi phạm vi, lưu trữ) | Media, Head Unit; tài liệu cuộc họp: Thư ký (câu hỏi mở 2) |
| Xem, tải tài liệu nội bộ | Câu hỏi mở 2 (đề xuất: mọi người dùng admin, trừ tài liệu cuộc họp chỉ Ban quản trị) |
| Xem tài liệu công khai | Mọi người, trên trang công khai |

## User stories & tiêu chí chấp nhận

### US1: Bài viết (P1)

Là người trong Ban Media, tôi muốn đăng tin tức bằng hai ngôn ngữ.

- **Given** tôi soạn bài với tiêu đề, ảnh đại diện, tóm tắt và nội dung (trình soạn thảo đơn giản: đoạn, tiêu đề phụ, in đậm, nghiêng, danh sách, liên kết, ảnh, trích dẫn), **when** tôi lưu nháp, **then** bài chưa hiện trên trang công khai.
- **Given** tôi đăng bài, **then** bài hiện ở trang Tin tức (mới nhất trước) và có địa chỉ riêng dễ đọc; trang công khai cập nhật trong vòng vài phút mà không cần deploy.
- **Given** bài chỉ có bản tiếng Anh, **then** `/vi/...` hiện bản tiếng Anh kèm ghi chú "Chưa có bản tiếng Việt".
- **Given** tôi đặt giờ đăng trong tương lai, **then** bài tự hiện đúng giờ.
- **Given** tôi gỡ bài, **then** bài biến khỏi trang công khai (địa chỉ cũ trả trang "không tìm thấy"), vẫn còn trong admin.

### US2: Bài giảng văn bản (P1)

Là Media, tôi muốn đăng bài giảng để tín hữu đọc lại.

- **Given** bài giảng có tiêu đề, người giảng, ngày giảng, câu Kinh Thánh, loạt bài, nội dung, **then** trang Bài giảng liệt kê theo ngày, lọc theo loạt bài, người giảng, sách Kinh Thánh.
- **Given** một loạt bài, **then** có trang loạt bài với các bài theo thứ tự.
- Tìm kiếm bài giảng theo từ khóa trong tiêu đề và nội dung.

### US3: Sự kiện công khai (P1)

Là Media, tôi muốn đăng sự kiện sắp tới lên trang công khai.

- **Given** sự kiện có tên, thời gian bắt đầu và kết thúc, địa điểm, mô tả, ảnh, **then** trang Sự kiện hiện sự kiện sắp tới trước; sự kiện đã qua vào mục "Đã qua".
- Trang chủ hiện tối đa 3 sự kiện sắp tới.
- Đăng ký tham dự (nếu sự kiện có) là việc của `005`; ở feature này chỉ có chỗ để `005` gắn vào.

### US4: Thư viện ảnh (P2)

Là Media, tôi muốn đăng album ảnh của sự kiện.

- **Given** tôi tải nhiều ảnh lên một album (chú thích hai ngôn ngữ tùy chọn), **then** ảnh được thu nhỏ tự động cho web; trang công khai hiện lưới ảnh, bấm để xem lớn.
- **Given** tôi tải ảnh, **then** tôi phải đánh dấu "Người trong ảnh đã đồng ý đưa lên trang công khai" (dữ liệu cá nhân).
- Giới hạn dung lượng mỗi ảnh và tổng dung lượng (chốt ở plan theo gói Supabase).

### US5: Trang nội dung và nội dung chung (P1)

Là Media, tôi muốn sửa các trang giới thiệu, giờ nhóm và thông tin liên hệ mà không cần developer.

- **Given** các trang hiện có ở `002` (Giới thiệu, Niềm tin, Giờ nhóm, Liên hệ), **then** nội dung của chúng sửa được trong admin (câu hỏi mở 1: phần nào chuyển vào admin).
- **Thông tin tài khoản dâng hiến** vẫn **không** sửa được trong admin ở feature này (an toàn: tránh bị đổi số tài khoản); vẫn qua PR như `002`.
- **Given** tôi sửa và lưu, **then** có lịch sử phiên bản để xem lại và khôi phục bản trước.

### US6: Thư viện tài liệu (P1)

Là Media hoặc Head Unit, tôi muốn gom tài liệu của Hội Thánh vào một chỗ.

- **Given** tôi tải lên một tài liệu (tên hai ngôn ngữ, loại, mô tả, tệp), **when** tôi chọn **công khai**, **then** tài liệu hiện ở trang Tài liệu công khai và ai cũng tải được.
- **Given** tôi chọn **nội bộ**, **then** tài liệu chỉ hiện trong admin cho người có quyền; đường dẫn tải là đường dẫn có hạn, không đoán được, không chia sẻ được ra ngoài lâu dài.
- **Given** một tài liệu, **when** tôi đổi từ nội bộ sang công khai, **then** hệ thống hỏi xác nhận (dữ liệu có thể nhạy cảm) và ghi nhật ký.
- Lọc theo loại, tìm theo tên; tài liệu cũ được **lưu trữ** thay vì xóa.

### US7: Hướng dẫn cho Ban Media (P2)

Là người mới trong Ban Media, tôi muốn có hướng dẫn ngay trong admin.

- **Given** tôi mở trang soạn thảo, **then** có liên kết tới hướng dẫn ngắn (hai ngôn ngữ): cách đăng bài, đăng bài giảng, ảnh và quyền riêng tư, tài liệu công khai và nội bộ.

## Trường hợp biên

- Hai người sửa cùng một bài: người lưu sau được báo bài đã thay đổi; không ghi đè âm thầm.
- Ảnh quá lớn hoặc sai định dạng: báo lỗi rõ, không tải lên nửa chừng.
- Địa chỉ bài trùng: tự thêm hậu tố.
- Nội dung dán từ Word có định dạng lạ: chỉ giữ định dạng cho phép.
- Nội dung có mã độc (script) dán vào: bị loại bỏ khi lưu và khi hiển thị.
- Trang công khai không có bài nào: hiện lời chào và liên kết tới Giờ nhóm thay vì trang trống.
- Tài liệu nội bộ bị lưu trữ: không ai tải được nữa trừ người quản lý.

## Ngoài phạm vi

- Bài giảng video hoặc audio (ngoài phạm vi giai đoạn đầu, roadmap).
- Bình luận của khách trên bài viết.
- Bản tin email (newsletter): có thể thuộc `008` khi có tên miền.
- Đăng ký sự kiện, điểm danh: `005`.
- Sửa thông tin tài khoản dâng hiến trong admin.

## Quyết định đã chốt

- 2026-12-03: Bài giảng chỉ ở dạng văn bản; nội dung có bản cho từng ngôn ngữ, thiếu bản tiếng Việt thì hiện bản tiếng Anh.
- 2026-12-07: Thư viện tài liệu (bài giảng, tài liệu học, sách); từng tài liệu chọn công khai hay nội bộ.
- 2026-12-08: Thêm loại **tài liệu cuộc họp** vào thư viện; tệp trong Storage gắn với người, nhóm hoặc tài liệu, có phân quyền (hướng CRM).

## Câu hỏi mở

1. Những phần nào của trang công khai hiện có (`002`) chuyển sang sửa trong admin: trang Giới thiệu, Niềm tin, giờ nhóm, thông tin liên hệ? Giờ nhóm có nên là dữ liệu có cấu trúc (thứ, giờ, ngôn ngữ) thay vì văn bản tự do? (cần trước plan)
2. **Tài liệu nội bộ** ai xem được: mọi người dùng admin, hay chọn theo từng tài liệu (ví dụ chỉ Ban quản trị)? Tài liệu cuộc họp do ai quản lý? (cần trước plan)
3. Head Unit có cần **duyệt trước khi đăng** bài của Media không, hay Media đăng thẳng? (cần trước plan)
4. Thư viện ảnh: ước tính số ảnh mỗi năm, để chọn gói lưu trữ. (chốt ở plan)
