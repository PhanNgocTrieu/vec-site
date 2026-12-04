# 1. Giới thiệu Spec-Driven Development

## 1.1 Định nghĩa

**Spec-Driven Development (SDD)** là cách phát triển phần mềm trong đó **đặc tả (specification, "spec") được viết, thảo luận và duyệt trước khi viết code**, và spec trở thành **nguồn sự thật** (source of truth) cho mọi bước sau: thiết kế, chia việc, lập trình, kiểm thử, thay đổi.

Nói gọn: *nghĩ rõ rồi mới làm, và ghi lại cái đã nghĩ ở dạng người và máy đều đọc được.*

Một spec tốt trả lời:

- **Cái gì**: hệ thống phải làm gì, cho ai.
- **Tại sao**: vấn đề nào được giải quyết, lợi ích gì.
- **Thế nào là xong**: tiêu chí chấp nhận kiểm chứng được.
- **Không làm gì**: ranh giới phạm vi.

Spec **không** trả lời "làm bằng công nghệ gì"; phần đó thuộc về plan (chương 6).

## 1.2 Vấn đề SDD giải quyết

| Vấn đề | Biểu hiện | SDD giúp thế nào |
|---|---|---|
| Hiểu sai yêu cầu | Làm xong mới biết không đúng ý người dùng | Duyệt spec trước khi code; sửa chữ rẻ hơn sửa code |
| "Xong" mơ hồ | Tranh cãi feature đã xong chưa | Tiêu chí chấp nhận kiểm chứng được |
| Phạm vi phình to | Mỗi tuần thêm một "tiện thể làm luôn" | Mục "Ngoài phạm vi" và backlog |
| Mất ngữ cảnh | Sau 3 tháng không ai nhớ vì sao chọn cách này | Quyết định ghi kèm lý do và phương án đã loại |
| Code lệch yêu cầu | Code đổi, tài liệu không đổi | Quy tắc thay đổi từ trên xuống (chương 8) |
| AI agent "sáng tác" | Agent tự đoán yêu cầu, viết code khác ý | Spec là ngữ cảnh rõ ràng, có cổng duyệt (chương 9) |

## 1.3 Ba mức độ áp dụng

Bài viết của Birgitta Böckeler trên martinfowler.com (2025) phân biệt ba mức, rất hữu ích để định vị mình đang ở đâu:

| Mức | Ý nghĩa | Spec sau khi code xong |
|---|---|---|
| **Spec-first** | Viết spec trước để định hướng, code xong thì spec có thể bỏ | Có thể cũ đi |
| **Spec-anchored** | Spec được **giữ và cập nhật** suốt vòng đời feature; thay đổi đi qua spec | Luôn khớp code |
| **Spec-as-source** | Spec là thứ con người sửa; code được **sinh ra** từ spec, người không sửa code trực tiếp | Code là sản phẩm phụ |

Phần lớn dự án thực tế (kể cả vec-site) nhắm mức **spec-anchored**: spec sống cùng code, nhưng con người (hoặc agent dưới sự giám sát) vẫn viết và đọc code. Spec-as-source còn mới và đòi hỏi công cụ đặc thù.

## 1.4 SDD khác gì "viết tài liệu kiểu cũ"?

SDD dễ bị nhầm với Waterfall (thác nước): viết tài liệu yêu cầu dày cộp rồi mới code. Khác biệt:

| Waterfall truyền thống | SDD hiện đại |
|---|---|
| Đặc tả toàn bộ hệ thống một lần | Đặc tả **từng feature**, vừa đủ cho bước tiếp theo |
| Tài liệu viết xong rồi để đó | Tài liệu **sống**, sửa trước khi sửa code |
| Chu kỳ tháng, năm | Chu kỳ ngày, tuần |
| Tài liệu cho con người | Tài liệu cho **cả con người và AI agent** |
| Tách người viết yêu cầu và người làm | Cùng một nhóm (thậm chí một người + agent) lặp nhanh |

SDD vẫn **agile**: feature nhỏ, phản hồi nhanh, thay đổi được chào đón. Điểm khác so với "agile chỉ có ticket" là mỗi thay đổi được ghi vào một tài liệu có cấu trúc thay vì nằm rải rác trong chat và commit.

## 1.5 Khi nào nên dùng, khi nào không

**Nên dùng** khi:

- Feature có nhiều quy tắc nghiệp vụ, phân quyền, dữ liệu nhạy cảm, tiền bạc.
- Nhiều người (hoặc người + AI agent) cùng làm, cần một nguồn sự thật chung.
- Dự án sống lâu, có người tiếp quản sau này.
- Làm việc với AI agent qua nhiều phiên: agent quên giữa các phiên, tài liệu thì không.

**Không cần đầy đủ** khi:

- Sửa lỗi nhỏ, đổi màu nút, sửa chính tả: ghi trong commit là đủ.
- Prototype vứt đi, thử nghiệm ý tưởng trong một buổi chiều.
- Script dùng một lần.

Quy tắc ngón tay cái: **độ dày của spec tỉ lệ với rủi ro và chi phí làm lại**, không tỉ lệ với số dòng code. Một thay đổi nhỏ về quyền xem dữ liệu cá nhân xứng đáng có spec; một trang giới thiệu tĩnh thì không cần nhiều.

## 1.6 Chi phí và lợi ích

- **Chi phí**: thời gian viết và duyệt tài liệu trước khi thấy code chạy; kỷ luật cập nhật tài liệu khi thay đổi.
- **Lợi ích**: ít làm lại; quyết định có lý do; người mới (và agent ở phiên sau) bắt nhịp nhanh; kiểm thử có căn cứ; phạm vi được kiểm soát.

Với AI agent, cán cân nghiêng mạnh về lợi ích: agent viết code rất nhanh, nên **nút thắt chuyển từ "gõ code" sang "biết chính xác cần gõ gì"**. Spec là thứ gỡ nút thắt đó.

## Tự kiểm tra

1. Spec trả lời những câu hỏi nào, và **không** trả lời câu hỏi nào?
2. Phân biệt spec-first, spec-anchored, spec-as-source. Dự án của bạn đang ở mức nào?
3. Nêu hai điểm khác giữa SDD và Waterfall.
4. Cho ví dụ một thay đổi **không** cần spec, và một thay đổi nhỏ nhưng **cần** spec. Vì sao?
