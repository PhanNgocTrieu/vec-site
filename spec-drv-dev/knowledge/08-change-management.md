# 8. Quản lý thay đổi

Yêu cầu **sẽ** thay đổi. SDD không chống thay đổi; nó đảm bảo thay đổi được ghi lại, lan truyền đúng chỗ, và code không lệch khỏi tài liệu.

## 8.1 Quy tắc vàng: từ trên xuống

```
Roadmap  →  Spec  →  Plan  →  Tasks  →  Code / test
```

1. Xác định **tài liệu cao nhất** bị ảnh hưởng.
2. Sửa nó (tăng phiên bản, ghi lý do), xin duyệt phần bị sửa.
3. Lan xuống từng tài liệu bên dưới.
4. Cuối cùng mới sửa code và test.

| Thay đổi | Sửa trước | Sau đó |
|---|---|---|
| Mục tiêu, phạm vi, thứ tự feature | Roadmap | Spec các feature bị ảnh hưởng |
| Nhu cầu người dùng, tiêu chí chấp nhận | Spec | Plan, tasks, code |
| Cách làm kỹ thuật | Plan (bảng quyết định) | Tasks, code |
| Thứ tự hoặc cách chia việc | Tasks | Code |
| Quy tắc chung (stack, bảo mật) | Constitution | Mọi tài liệu nhắc tới |

## 8.2 Ví dụ

> Chủ dự án: "Cho khách tự hủy đăng ký luôn nhé."

1. **Roadmap**: thuộc phạm vi feature này hay feature sau? Giả sử chấp nhận đưa vào feature hiện tại.
2. **Spec** v1.0 → v1.1: thêm US3 "Khách hủy đăng ký" + tiêu chí; sửa "Ngoài phạm vi"; thêm câu hỏi mở "Hủy đến khi nào?". Phần US3 chuyển "chờ duyệt".
3. **Plan**: thêm quyết định cách xác thực người hủy (link có token trong email); sửa mô hình dữ liệu nếu cần; thêm test.
4. **Tasks**: thêm T009, T010; cập nhật bảng đối chiếu.
5. **Code**.

## 8.3 Phiên bản và lịch sử

- Tăng phiên bản khi sửa **nội dung** (không phải sửa chính tả): v1.0 → v1.1 (bổ sung), v2.0 (thay đổi lớn).
- Ghi một dòng lý do cạnh trạng thái, hoặc một mục "Lịch sử thay đổi" cuối tài liệu.
- Git là lịch sử chi tiết; dòng lý do trong tài liệu là lịch sử **đọc được nhanh**.

## 8.4 "Lệch spec" (spec drift)

Spec drift là khi code và spec dần khác nhau. Đây là kẻ thù số một của spec-anchored SDD: khi tài liệu không còn đáng tin, mọi người (và agent) bỏ đọc nó, và SDD sụp đổ.

Nguyên nhân thường gặp và cách chống:

| Nguyên nhân | Cách chống |
|---|---|
| Sửa "nhanh" thẳng vào code | Quy tắc từ trên xuống; review PR hỏi "tài liệu nào đổi?" |
| Kết quả spike không ghi lại | Bắt buộc ghi kết quả spike vào plan |
| AI agent làm khác spec khi gặp khó | Constitution ghi rõ: dừng và nêu vấn đề, không âm thầm làm khác |
| Tên khái niệm đổi ở code nhưng không đổi ở tài liệu | Khi đổi tên khái niệm, tìm toàn bộ tài liệu để sửa |
| Thiếu test cho tiêu chí | Truy vết tiêu chí → test |

## 8.5 Phát hiện spec sai khi đang làm

Đây là chuyện bình thường, không phải thất bại. Cách xử lý:

1. **Dừng** task hiện tại.
2. **Nêu rõ**: tài liệu nào, mục nào, vấn đề gì, đề xuất sửa thế nào (kèm phương án).
3. Chờ **đồng ý**.
4. Sửa tài liệu từ trên xuống.
5. Làm tiếp.

Với AI agent, bước 1–3 đặc biệt quan trọng: agent có xu hướng "tự giải quyết cho xong". Một câu hỏi ngắn tốn vài phút; một giả định sai tốn nhiều giờ.

## 8.6 Diễn giải và mơ hồ

Khi câu trả lời của người duyệt có thể hiểu nhiều cách, **ghi rõ đó là diễn giải** để được xác nhận:

> "Anh nói 'quản trị viên xem được danh sách'. Em hiểu là chỉ **xem**, không sửa, không xuất file. Đúng không ạ?"

## 8.7 Ý tưởng mới không thuộc feature hiện tại

Ghi vào **backlog** của roadmap, không chen vào feature đang làm. Điều này giữ phạm vi ổn định và vẫn không đánh mất ý tưởng.

## Tự kiểm tra

1. Chủ dự án muốn đổi công nghệ gửi email. Tài liệu nào sửa đầu tiên?
2. Nêu ba nguyên nhân gây spec drift và cách chống từng cái.
3. Vì sao "ghi rõ diễn giải" lại quan trọng hơn khi làm việc với AI agent?
