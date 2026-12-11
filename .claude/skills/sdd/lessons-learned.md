# Bài học rút ra

Ghi lại những điều học được khi áp dụng SDD vào dự án này, để lần sau làm tốt hơn. Mỗi bài học: điều đã xảy ra hoặc nhận ra, và cách làm từ nay.

## 001-foundation

- **Hỏi trước những gì quyết định phạm vi** (quy mô, chức năng, stack, ai làm) rồi mới lập kế hoạch.
- **Tách khái niệm hiển thị khỏi khái niệm phân quyền.** Ví dụ chức danh (MSQN, Trưởng nhóm) chỉ để hiển thị; quyền đến từ chức vụ và nhiệm vụ được gán riêng.
- **Chỉ yêu cầu chuẩn bị dịch vụ khi thật sự cần**, và mặc định chọn quyền hẹp nhất (ví dụ không dùng access token cá nhân cho CI khi chuỗi kết nối database là đủ).
- **Ghi rõ diễn giải** khi câu trả lời của chủ dự án có thể hiểu nhiều cách.

## 004-members

- **Kiểm tra lỗi sau mỗi lần sửa code, ở cả hai ngôn ngữ và cả menu**, không chỉ phần nội dung trang vừa làm. Ngày 2026-12-08, chủ dự án thấy lỗi `MISSING_MESSAGE` ở menu (`Admin.nav.households`...) mà agent không thấy, vì `check:ui` khi đó chỉ đọc phần nội dung chính. Từ nay `check:ui` quét chuỗi chưa dịch trên toàn trang, và bước implement của skill `sdd` bắt chạy nó cho tài khoản tiếng Anh và tiếng Việt trước khi báo xong.
- **Không đi qua trạng thái cũ của `main` khi dev server đang chạy.** Lỗi trên xuất hiện khi agent chạy `git checkout main` (nhánh `main` trên máy đang cũ ba task) rồi mới `git pull`: trong vài giây, `pnpm dev` của chủ dự án đọc file menu mới cùng file messages cũ. Từ nay cập nhật `main` một bước: `git fetch && git switch -C main origin/main`.
