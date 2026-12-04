# 10. Sai lầm thường gặp

Mỗi anti-pattern: dấu hiệu nhận biết, vì sao có hại, cách sửa.

## 10.1 Spec quá dày (over-specification)

- **Dấu hiệu**: spec dài hàng chục trang cho một feature nhỏ; mô tả từng pixel; viết cho mọi trường hợp tưởng tượng.
- **Hại**: tốn thời gian, khó duyệt, không ai đọc hết, nhanh lỗi thời.
- **Sửa**: vừa đủ cho bước tiếp theo; độ dày tỉ lệ với rủi ro (chương 1.5).

## 10.2 Spec quá mỏng

- **Dấu hiệu**: "Làm chức năng đăng ký sự kiện" và hết.
- **Hại**: agent tự đoán; "xong" không xác định được.
- **Sửa**: ít nhất có story, tiêu chí kiểm chứng được, trường hợp biên, ngoài phạm vi.

## 10.3 Chi tiết kỹ thuật trong spec

- **Dấu hiệu**: tên bảng, endpoint, thư viện xuất hiện trong spec.
- **Hại**: người duyệt nghiệp vụ không phản biện được; khóa cứng giải pháp quá sớm.
- **Sửa**: chuyển sang plan.

## 10.4 Waterfall trá hình

- **Dấu hiệu**: viết spec cho toàn bộ hệ thống trước khi làm feature đầu tiên.
- **Hại**: phản hồi muộn; spec của feature sau dựa trên giả định chưa kiểm chứng.
- **Sửa**: roadmap sơ bộ cho cả dự án; spec chi tiết **từng feature**, ngay trước khi làm.

## 10.5 Duyệt hình thức (rubber-stamp)

- **Dấu hiệu**: "OK" sau 30 giây cho một spec 5 trang.
- **Hại**: cổng duyệt mất tác dụng; lỗi lọt xuống code.
- **Sửa**: duyệt bằng checklist; người viết nêu câu hỏi cụ thể; chia tài liệu nhỏ để duyệt được.

## 10.6 Lệch spec (spec drift)

- **Dấu hiệu**: "Đừng tin spec, xem code mới đúng."
- **Hại**: tài liệu mất giá trị, SDD sụp đổ.
- **Sửa**: chương 8.4.

## 10.7 Tiêu chí không kiểm chứng được

- **Dấu hiệu**: "thân thiện", "nhanh", "an toàn", "phù hợp".
- **Hại**: không viết được test, tranh cãi về "xong".
- **Sửa**: con số, hành vi quan sát được, danh sách cụ thể (chương 5.5).

## 10.8 Câu hỏi mở bị giấu

- **Dấu hiệu**: spec "Đã duyệt" nhưng người làm vẫn phải đoán nhiều chỗ.
- **Hại**: giả định sai thành code.
- **Sửa**: liệt kê công khai, ghi "cần trước bước nào"; không duyệt khi còn câu chặn.

## 10.9 Task khổng lồ

- **Dấu hiệu**: "T005: Làm toàn bộ trang quản trị."
- **Hại**: PR lớn không review được; khó biết tiến độ; lỗi phát hiện muộn.
- **Sửa**: chia theo INVEST, mỗi task một PR (chương 7).

## 10.10 Nhảy cóc task

- **Dấu hiệu**: làm T007 vì "dễ hơn" khi T004 chưa xong.
- **Hại**: phụ thuộc bị phá; trạng thái khó theo dõi; phiên sau không biết đang ở đâu.
- **Sửa**: làm theo thứ tự; nếu thứ tự sai thì sửa tasks.md trước.

## 10.11 Đánh dấu "xong" sớm

- **Dấu hiệu**: `[x]` khi test chưa chạy, hoặc "chạy được trên máy tôi".
- **Hại**: nợ ẩn; tiến độ ảo.
- **Sửa**: chỉ đánh dấu khi tiêu chí hoàn thành đạt và test qua.

## 10.12 Phạm vi phình to (scope creep)

- **Dấu hiệu**: "tiện thể thêm…"
- **Hại**: feature không bao giờ xong.
- **Sửa**: ý tưởng mới vào backlog; nếu thật sự cần thì đi qua quy trình thay đổi.

## 10.13 Lẫn khái niệm hiển thị với khái niệm nghiệp vụ

- **Dấu hiệu**: dùng một nhãn hiển thị (chức danh, tên nhóm) để quyết định quyền hay logic.
- **Hại**: đổi tên hiển thị làm thay đổi hành vi hệ thống; khó cấu hình.
- **Sửa**: tách riêng trong phần "Khái niệm" của spec. Ví dụ thật ở vec-site: chức danh chỉ để hiển thị, quyền đến từ chức vụ và nhiệm vụ ([lessons-learned](../vec-site/lessons-learned.md)).

## 10.14 Áp SDD cho mọi thứ

- **Dấu hiệu**: viết spec cho việc sửa một lỗi chính tả.
- **Hại**: quy trình thành gánh nặng, mọi người tìm cách lách.
- **Sửa**: quy định rõ loại việc nào cần spec đầy đủ, loại nào chỉ cần commit message.

## Tự kiểm tra

Đọc một spec hoặc tasks thật (của bạn hoặc trong `specs/` của vec-site) và tìm ít nhất hai anti-pattern ở trên, hoặc giải thích vì sao tài liệu đó tránh được chúng.
