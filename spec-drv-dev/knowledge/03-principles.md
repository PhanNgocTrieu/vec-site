# 3. Nguyên tắc cốt lõi

Công cụ và mẫu tài liệu có thể khác nhau giữa các nhóm, nhưng SDD đúng nghĩa luôn giữ 8 nguyên tắc dưới đây. Khi gặp tình huống mà quy trình không nói tới, quay về các nguyên tắc này.

## 3.1 Spec là nguồn sự thật

Khi code và spec mâu thuẫn, **spec thắng** cho tới khi spec được sửa chính thức. Code được viết để thỏa spec, không phải spec được viết lại để mô tả code đã lỡ viết.

> Hệ quả: không ai (kể cả AI agent) được "tiện tay" làm khác spec. Thấy spec sai thì dừng, nêu vấn đề, sửa spec, rồi mới sửa code.

## 3.2 Tách "cái gì" khỏi "làm thế nào"

- **Spec**: nhu cầu, quy tắc nghiệp vụ, tiêu chí chấp nhận. Người không biết lập trình đọc được và duyệt được.
- **Plan**: công nghệ, cấu trúc dữ liệu, kiến trúc. Dành cho người làm kỹ thuật.

Tách ra để (1) người duyệt nghiệp vụ không bị ngợp chi tiết kỹ thuật, (2) đổi công nghệ không làm thay đổi yêu cầu, (3) có thể đánh giá nhiều phương án kỹ thuật cho cùng một nhu cầu.

## 3.3 Có cổng duyệt giữa các bước

Spec chưa duyệt thì chưa viết plan; plan chưa duyệt thì chưa chia tasks; tasks chưa duyệt thì chưa code. Mỗi cổng là một điểm **rẻ** để phát hiện sai lầm trước khi nó trở nên **đắt**.

Chi phí sửa một hiểu lầm tăng theo từng bước: sửa một câu trong spec mất vài phút; sửa sau khi đã có schema, code, test, dữ liệu thật có thể mất nhiều ngày.

## 3.4 Kiểm chứng được

Mọi tiêu chí chấp nhận phải trả lời được "đạt hay không" một cách khách quan. "Trang tải nhanh" không kiểm chứng được; "trang danh sách hiển thị trong dưới 2 giây với 300 bản ghi trên mạng 4G" thì được.

Mỗi tiêu chí nên có một test tương ứng (tự động nếu được, checklist kiểm tra tay nếu không).

## 3.5 Thay đổi đi từ trên xuống

Yêu cầu đổi → sửa tài liệu cao nhất bị ảnh hưởng trước (roadmap, rồi spec, rồi plan, rồi tasks), rồi mới sửa code. Không bao giờ sửa code trước rồi "cập nhật tài liệu sau" (vì "sau" thường là "không bao giờ"). Chi tiết ở chương 8.

## 3.6 Ghi lại quyết định kèm lý do

Mỗi quyết định quan trọng có: **nội dung**, **lý do**, **phương án đã cân nhắc và vì sao loại**, **ngày**. Người sau (và AI agent ở phiên sau) cần biết *vì sao*, không chỉ *cái gì*; nếu không, họ sẽ "sửa" một quyết định có chủ đích thành một lỗi.

## 3.7 Vừa đủ, và tăng dần

Viết đủ chi tiết cho bước tiếp theo, không hơn. Roadmap chỉ cần mô hình dữ liệu sơ bộ; chi tiết để dành cho plan của từng feature. Đặc tả mọi thứ từ đầu là quay lại Waterfall.

Đồng thời, **câu hỏi mở được ghi lại công khai** kèm "cần trả lời trước bước nào", thay vì giả vờ đã biết.

## 3.8 Truy vết được

Từ một user story, phải lần ra được: phần nào của plan đáp ứng nó, task nào làm nó, test nào kiểm chứng nó. Ngược lại, mọi task phải phục vụ ít nhất một story (nếu không, task đó đến từ đâu?).

Công cụ đơn giản nhất: một bảng "đối chiếu" ở cuối plan và tasks.

## Bảng tóm tắt

| # | Nguyên tắc | Câu hỏi tự kiểm |
|---|---|---|
| 1 | Spec là nguồn sự thật | Code của tôi có làm điều gì spec không nói? |
| 2 | Tách cái gì / làm thế nào | Spec có tên bảng, tên thư viện không? |
| 3 | Cổng duyệt | Tài liệu bước trước đã được duyệt chưa? |
| 4 | Kiểm chứng được | Tiêu chí này đo bằng gì? Test nào? |
| 5 | Từ trên xuống | Tôi đã sửa tài liệu trước khi sửa code chưa? |
| 6 | Quyết định có lý do | Người khác có hiểu vì sao chọn cách này không? |
| 7 | Vừa đủ, tăng dần | Chi tiết này có cần ngay bây giờ không? |
| 8 | Truy vết | Story này được làm ở task nào, test ở đâu? |

## Tự kiểm tra

1. Khi đang code, bạn phát hiện spec thiếu một trường hợp biên. Theo nguyên tắc nào, bạn làm gì?
2. Viết lại tiêu chí "form đăng ký phải dễ dùng" thành dạng kiểm chứng được.
3. Vì sao ghi "phương án đã loại" lại giúp tránh lỗi về sau?
