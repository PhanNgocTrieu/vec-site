# Hướng dẫn test trang quản trị

Dành cho tester thử trang quản trị của Hội Thánh trên **staging** trước khi đưa cho mọi người dùng.

| File | Dùng để |
|---|---|
| [`dac-ta-chuc-nang.md`](dac-ta-chuc-nang.md) | Hiểu hệ thống làm gì: chức vụ và quyền, từng chức năng, quy tắc, phần không cần test |
| [`test-cases.xlsx`](test-cases.xlsx) | Bộ test case: mỗi chức năng một sheet, có cột ghi kết quả; sheet **Tổng hợp** tự đếm Đạt/Lỗi |

## 1. Chuẩn bị

1. **Đọc** [`dac-ta-chuc-nang.md`](dac-ta-chuc-nang.md), ít nhất mục 1–3 và mục 5 (ngoài phạm vi).
2. **Nhận link staging** từ chủ dự án (link Share của Vercel), dạng `https://vec-site-git-staging-….vercel.app`. Đây là bản thử nhưng **danh sách tín hữu là thật**: không chụp hay gửi thông tin của người thật ra ngoài, không sửa hoặc xóa hồ sơ có sẵn (tạo hồ sơ `[TEST]` để thử); **không test trên production** (`vec-site.vercel.app`).
3. **Gửi chủ dự án email Google** của bạn và cho biết bạn test với chức vụ nào. Bạn không tự đăng nhập được cho tới khi chủ dự án mời email đó (hệ thống không có đăng ký công khai); chủ dự án báo khi đã mời. Sau đó đăng nhập bằng nút **Đăng nhập bằng Google** với đúng email đó: test được ngay. Mục nào trong test case cần dữ liệu có sẵn thì tự tạo dữ liệu `[TEST]` trước.
4. **Tải** `test-cases.xlsx`, lưu thành bản của bạn (ví dụ `test-cases-<tên>-<ngày>.xlsx`), mở bằng Excel hoặc Google Sheets.
5. Đổi ngôn ngữ sang **VI** ở cuối menu bên trái (test case viết theo giao diện tiếng Việt).

## 2. Chạy test

- Làm theo thứ tự sheet (01 → 17): các sheet sau dùng dữ liệu tạo ở sheet trước (ví dụ hồ sơ [TEST] ở sheet 05 dùng lại ở sheet 06, 11).
- Trong mỗi sheet, chạy các test **Ưu tiên: Cao** trước.
- Cột **Chức vụ thực hiện** cho biết cần chức vụ nào. Cần đổi chức vụ thì nhờ chủ dự án (Cài đặt → Người dùng); thay đổi có hiệu lực khi bạn tải lại trang.
- Mọi thứ bạn tạo bắt đầu bằng **`[TEST]`**, để dễ nhận ra và dọn. Không nhập thông tin thật của người khác.
- Ghi cột **Trạng thái** đúng một trong các chữ: `Chưa test`, `Đạt`, `Lỗi`, `Bị chặn`, `Bỏ qua`.
  - **Lỗi**: kết quả khác cột "Kết quả mong đợi". Ghi điều bạn thấy vào **Kết quả thực tế**.
  - **Bị chặn**: không chạy được vì lỗi khác hoặc thiếu điều kiện (ví dụ không nhận được email trên staging).
  - **Bỏ qua**: không áp dụng (ghi lý do vào Ghi chú).
- Test trên cả **máy tính** và **điện thoại** nếu có thể; ghi thiết bị vào Ghi chú.

### Lưu ý về email trên staging

Dịch vụ gửi email của staging đang ở chế độ thử: chỉ hộp thư của chủ dự án nhận được. Các test cần nhận email (mã đăng nhập, đổi email) thường sẽ **Bị chặn** với tester; đăng nhập bằng Google thì không bị ảnh hưởng.

## 3. Báo lỗi

Mỗi lỗi gửi chủ dự án gồm:

1. **ID test case** (ví dụ `SQ-11`), hoặc mô tả nếu lỗi nằm ngoài bộ test.
2. **Các bước** để lặp lại lỗi, dữ liệu đã nhập.
3. **Kết quả mong đợi** và **kết quả thực tế**.
4. **Ảnh chụp màn hình** (không để lộ thông tin thật), trình duyệt, máy tính hay điện thoại, ngôn ngữ đang dùng, chức vụ đang dùng.

Không báo lỗi cho các phần ở mục 5 của [`dac-ta-chuc-nang.md`](dac-ta-chuc-nang.md) (trang công khai, chế độ sáng/tối, tốc độ…).

## 4. Khi có bản mới

Staging tự cập nhật sau mỗi lần chủ dự án đưa code mới vào `main`; dữ liệu bạn đã tạo vẫn còn. Chi tiết: [`docs/guides/staging-testing.md`](../guides/staging-testing.md). Khi tính năng thay đổi, tài liệu và bộ test case trong thư mục này được cập nhật theo; tải bản mới trước mỗi đợt test.
