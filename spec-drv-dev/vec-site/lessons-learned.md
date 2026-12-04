# Bài học rút ra

Ghi lại những điều học được khi áp dụng SDD vào dự án này, để lần sau làm tốt hơn. Mỗi bài học: điều đã xảy ra hoặc nhận ra, và cách làm từ nay. Kiến thức chung tương ứng nằm ở [`../knowledge/`](../knowledge/README.md).

## 001-foundation

- **Hỏi trước những gì quyết định phạm vi** (quy mô, chức năng, stack, ai làm) rồi mới lập kế hoạch.
- **Tách khái niệm hiển thị khỏi khái niệm phân quyền.** Ví dụ chức danh (MSQN, Trưởng nhóm) chỉ để hiển thị; quyền đến từ chức vụ và nhiệm vụ được gán riêng.
- **Chỉ yêu cầu chuẩn bị dịch vụ khi thật sự cần**, và mặc định chọn quyền hẹp nhất (ví dụ không dùng access token cá nhân cho CI khi chuỗi kết nối database là đủ).
- **Ghi rõ diễn giải** khi câu trả lời của chủ dự án có thể hiểu nhiều cách.
