# 7. Chia tasks

Tasks biến plan thành **danh sách việc có thứ tự**, mỗi việc đủ nhỏ để làm xong, kiểm chứng và review trong một lần.

## 7.1 Một task tốt

```
- [ ] **T004: Lưu đăng ký và chặn vượt sức chứa**
  - Bảng registration, ràng buộc duy nhất (event, email), hàm đăng ký có khóa dòng sự kiện.
  - **Hoàn thành khi**: test database: đăng ký khi còn chỗ thành công; khi hết chỗ bị từ chối;
    trùng email bị từ chối; 50 yêu cầu song song cho 1 chỗ chỉ 1 thành công.
  - **Cần**: database local.
```

Bốn thành phần: **mã số**, **việc cần làm**, **tiêu chí hoàn thành kiểm chứng được**, **phụ thuộc bên ngoài** (nếu có).

## 7.2 Tiêu chuẩn INVEST

Ban đầu dành cho user story, nhưng áp dụng rất tốt cho task:

| Chữ | Nghĩa | Với task |
|---|---|---|
| **I**ndependent | Độc lập | Ít phụ thuộc task khác ngoài thứ tự đã ghi |
| **N**egotiable | Thương lượng được | Cách làm chi tiết còn linh hoạt trong khuôn khổ plan |
| **V**aluable | Có giá trị | Đóng góp vào ít nhất một story |
| **E**stimable | Ước lượng được | Đủ rõ để biết lớn cỡ nào |
| **S**mall | Nhỏ | Cỡ một PR, vài giờ đến một ngày |
| **T**estable | Kiểm chứng được | Có tiêu chí "đạt / không đạt" |

## 7.3 Lát cắt dọc và lát cắt ngang

- **Lát cắt ngang** (horizontal): T1 làm hết database, T2 làm hết API, T3 làm hết giao diện. Đến T3 mới thấy chạy được, phát hiện lỗi muộn.
- **Lát cắt dọc** (vertical): mỗi task đi xuyên các tầng cho một phần chức năng nhỏ ("đăng ký khi còn chỗ: database + action + form + test"). Thấy kết quả sớm.

Thực tế thường kết hợp: phần **nền tảng dùng chung** (khung dự án, xác thực, schema gốc) làm theo lớp trước; sau đó các chức năng làm theo lát cắt dọc.

## 7.4 Thứ tự hợp lý

1. **Khung** (scaffold): dự án chạy được, CI chạy được.
2. **Spike**: càng sớm càng tốt, ngay khi đủ điều kiện để thử; kết quả spike có thể đổi plan.
3. **Dữ liệu**: schema, ràng buộc, phân quyền, test database.
4. **Logic server**: hành động, xác thực đầu vào, kiểm tra quyền.
5. **Giao diện**: trang, form, trạng thái rỗng, lỗi.
6. **End-to-end**: test theo story.
7. **Triển khai**: staging, production, kiểm tra sau deploy.

Với ví dụ đăng ký sự kiện:

| Task | Việc | Story |
|---|---|---|
| T001 | Bảng sự kiện (nếu chưa có) + dữ liệu giả | nền |
| T002 | Spike: khóa dòng chống vượt sức chứa | US1, biên |
| T003 | Bảng đăng ký + ràng buộc + test database | US1 |
| T004 | Action đăng ký + validate + gửi email sau khi lưu | US1.1, US1.3 |
| T005 | Form đăng ký + trạng thái "Đã hết chỗ" | US1.1, US1.2 |
| T006 | Trang danh sách đăng ký cho quản trị viên + kiểm tra quyền | US2 |
| T007 | Test end-to-end US1, US2 | US1, US2 |
| T008 | Deploy và kiểm tra | |

## 7.5 Tiêu chí hoàn thành

Viết sao cho **người khác** đọc và kiểm được mà không cần hỏi:

| Kém | Tốt |
|---|---|
| "Form chạy được" | "E2E: gửi form hợp lệ → thấy xác nhận; email trùng → thấy lỗi; sự kiện đầy → nút vô hiệu" |
| "Có test" | "Test database cho 4 trường hợp: còn chỗ, hết chỗ, trùng email, đồng thời" |
| "Xong API" | "Action trả lỗi `FULL` khi hết chỗ; có unit test" |

Ngoài tiêu chí riêng, mọi task đều phải qua **checklist chung** của dự án (lint, typecheck, format, test liên quan, không lộ secret…).

## 7.6 Phụ thuộc bên ngoài theo thời điểm

Ghi rõ task nào cần dịch vụ gì (tài khoản email, domain, khóa API…) và lập bảng **"chuẩn bị dịch vụ theo thời điểm"**. Lợi ích: người chủ dự án không phải tạo mọi tài khoản ngay từ đầu, và chỉ cấp quyền hẹp nhất khi thật sự cần.

## 7.7 Làm việc với tasks

- Làm **task chưa xong đầu tiên**; không nhảy cóc. Nếu thứ tự sai, sửa tasks.md trước.
- Chỉ đánh dấu `[x]` khi tiêu chí hoàn thành đạt **và** test chạy qua.
- Phát hiện task quá lớn: chia nhỏ ngay trong tasks.md (T004a, T004b hoặc đánh số lại), rồi làm.
- Phát hiện spec/plan sai: dừng, quay về chương 8.
- Ghi nhật ký công việc (báo cáo ngày) sau mỗi task xong giúp theo dõi tiến độ và tiếp tục ở phiên sau.

## 7.8 Checklist tự duyệt tasks

- [ ] Thứ tự: khung → spike → dữ liệu → server → giao diện → e2e → deploy.
- [ ] Mỗi task cỡ một PR, có tiêu chí hoàn thành kiểm chứng được.
- [ ] Spike đặt sớm.
- [ ] Phụ thuộc bên ngoài được ghi; có bảng chuẩn bị theo thời điểm.
- [ ] Bảng đối chiếu story → task đầy đủ; không task nào "mồ côi".

## Tự kiểm tra

1. Lát cắt dọc có lợi gì so với lát cắt ngang? Khi nào nên làm theo lớp?
2. Viết tiêu chí hoàn thành cho T006 trong ví dụ.
3. Đang làm T005 thì phát hiện spec không nói gì về sự kiện đã qua ngày. Bạn làm gì?
