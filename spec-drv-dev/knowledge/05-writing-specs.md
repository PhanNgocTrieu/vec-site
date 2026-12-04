# 5. Viết spec

Spec là tài liệu quan trọng nhất: mọi thứ sau đều dựa vào nó. Chương này đi qua từng phần của một spec, kèm ví dụ xuyên suốt **"Đăng ký tham dự sự kiện"**.

## 5.1 Cấu trúc một spec

| Phần | Mục đích |
|---|---|
| Trạng thái, phiên bản | Biết có được dùng làm căn cứ chưa |
| Mục tiêu | Vấn đề gì, cho ai (2–4 câu) |
| Khái niệm | Định nghĩa thuật ngữ nghiệp vụ |
| Vai trò và quyền | Ai được làm gì |
| User stories + tiêu chí chấp nhận | Nhu cầu và cách kiểm chứng |
| Yêu cầu phi chức năng | Hiệu năng, bảo mật, khả năng truy cập… |
| Trường hợp biên | Tình huống bất thường |
| Ngoài phạm vi | Ranh giới |
| Quyết định đã chốt, câu hỏi mở | Lịch sử và việc còn treo |

Mẫu: [`templates/spec-template.md`](templates/spec-template.md).

## 5.2 Mục tiêu

Viết ngắn, nêu **vấn đề** trước giải pháp.

> **Kém**: "Thêm form đăng ký sự kiện."
>
> **Tốt**: "Hiện câu lạc bộ nhận đăng ký sự kiện qua tin nhắn, dễ sót và không biết còn bao nhiêu chỗ. Feature này cho khách tự đăng ký trên website, tự động chặn khi hết chỗ, và cho quản trị viên xem danh sách người đăng ký."

## 5.3 Khái niệm (ngôn ngữ chung)

Định nghĩa mọi thuật ngữ nghiệp vụ có thể hiểu nhiều cách. Đây là "ngôn ngữ chung" (ubiquitous language, khái niệm từ Domain-Driven Design) mà spec, code, giao diện và người dùng cùng dùng.

| Khái niệm | Định nghĩa |
|---|---|
| Sự kiện | Hoạt động có thời gian bắt đầu, địa điểm, **sức chứa** (số chỗ tối đa, có thể không giới hạn) |
| Đăng ký | Một người (tên + email) giữ một chỗ trong một sự kiện |
| Hết chỗ | Số đăng ký **còn hiệu lực** bằng sức chứa |

Chú ý chữ "còn hiệu lực": nó buộc ta trả lời "đăng ký đã hủy có tính không?". Định nghĩa tốt **lộ ra câu hỏi ẩn**.

## 5.4 User story

Mẫu: **Là** <vai trò>, **tôi muốn** <nhu cầu> **để** <lợi ích>.

> **US1 (P1)**: Là khách, tôi muốn đăng ký tham dự sự kiện bằng tên và email để giữ chỗ mà không cần tạo tài khoản.

Quy tắc:

- **Một story, một nhu cầu.** "Đăng ký và hủy và nhận nhắc lịch" là ba story.
- **Vai trò cụ thể.** "Người dùng" quá chung; "khách", "quản trị viên", "thủ quỹ" rõ hơn.
- **Có lợi ích.** Phần "để…" giúp người làm đưa ra quyết định đúng khi spec không nói tới.
- **Có ưu tiên**: P1 (bắt buộc cho bản đầu), P2 (nên có), P3 (có thì tốt). Hoặc MoSCoW: Must, Should, Could, Won't.
- **Độc lập khi có thể**: làm xong P1 đã có giá trị dùng được, không cần chờ P2.

## 5.5 Tiêu chí chấp nhận

Mỗi story có nhiều tiêu chí, mỗi tiêu chí **kiểm chứng được**. Hai cách viết phổ biến.

### Given / When / Then (BDD)

```
Given <bối cảnh ban đầu>
When  <hành động>
Then  <kết quả quan sát được>
```

> **US1.1** Given sự kiện còn chỗ, when khách gửi tên và email hợp lệ, then đăng ký được lưu, khách thấy thông báo xác nhận và nhận email xác nhận.
>
> **US1.2** Given sự kiện đã hết chỗ, when khách mở trang sự kiện, then nút đăng ký bị vô hiệu và hiện "Đã hết chỗ".
>
> **US1.3** Given email đã đăng ký sự kiện này, when khách đăng ký lại bằng email đó, then không tạo đăng ký mới và khách thấy "Email này đã đăng ký".

Ưu điểm: dễ chuyển thành test end-to-end, người không kỹ thuật đọc được.

### EARS (Easy Approach to Requirements Syntax)

EARS dùng 5 mẫu câu để giảm mơ hồ. Kiro dùng EARS cho `requirements.md`.

| Mẫu | Cấu trúc | Ví dụ |
|---|---|---|
| Luôn đúng (ubiquitous) | The system shall … | Hệ thống phải lưu email ở dạng chữ thường. |
| Theo sự kiện (event-driven) | **When** <sự kiện>, the system shall … | Khi khách gửi form hợp lệ, hệ thống phải gửi email xác nhận. |
| Theo trạng thái (state-driven) | **While** <trạng thái>, the system shall … | Trong khi sự kiện đã hết chỗ, hệ thống phải vô hiệu nút đăng ký. |
| Hành vi không mong muốn | **If** <điều kiện>, **then** the system shall … | Nếu gửi email thất bại, thì hệ thống phải vẫn giữ đăng ký và ghi lỗi để gửi lại. |
| Tính năng tùy chọn | **Where** <tính năng có bật>, the system shall … | Nơi sự kiện bật "cần duyệt", hệ thống phải đặt đăng ký ở trạng thái chờ duyệt. |

Chọn **một** cách trong dự án để nhất quán. Given/When/Then hợp với hành vi người dùng; EARS hợp với quy tắc hệ thống. Kết hợp được: story dùng Given/When/Then, yêu cầu phi chức năng dùng EARS.

### Dấu hiệu tiêu chí kém

| Kém | Vì sao | Tốt hơn |
|---|---|---|
| "Form dễ dùng" | Không đo được | "Mọi ô có nhãn; lỗi hiện cạnh ô bị lỗi; gửi được bằng bàn phím" |
| "Xử lý lỗi phù hợp" | "Phù hợp" là gì? | Liệt kê từng lỗi và phản hồi tương ứng |
| "Nhanh" | Không có ngưỡng | "Phản hồi dưới 1 giây với 95% yêu cầu" |
| "Hệ thống dùng bảng `registrations`" | Chi tiết kỹ thuật lọt vào spec | Bỏ; để cho plan |
| "Có thể hủy đăng ký" | Ai? Bằng cách nào? Đến khi nào? | Viết thành story riêng có Given/When/Then |

## 5.6 Specification by Example

Khi quy tắc phức tạp, một **bảng ví dụ** rõ hơn nhiều đoạn văn:

| Sức chứa | Đăng ký còn hiệu lực | Đăng ký đã hủy | Còn đăng ký được? |
|---|---|---|---|
| 50 | 49 | 0 | Có |
| 50 | 50 | 0 | Không |
| 50 | 49 | 3 | Có (đã hủy không tính) |
| Không giới hạn | 1000 | 0 | Có |

Mỗi dòng trở thành một test case.

## 5.7 Yêu cầu phi chức năng

Những gì không phải "tính năng" nhưng vẫn phải đạt: bảo mật, quyền riêng tư, hiệu năng, khả năng truy cập, đa ngôn ngữ, thiết bị di động, nhật ký. Viết **cụ thể cho feature này**; quy tắc chung thì để ở constitution.

> - Danh sách người đăng ký (tên, email) chỉ quản trị viên xem được; không bao giờ hiện trên trang công khai.
> - Form dùng được trên màn hình rộng 360px.

## 5.8 Trường hợp biên

Danh sách gợi ý để rà:

- **Dữ liệu**: trống, quá dài, ký tự đặc biệt, trùng lặp, sai định dạng.
- **Quyền**: người chưa đăng nhập, không đủ quyền, quyền bị thu hồi giữa chừng.
- **Đồng thời**: hai người cùng lấy chỗ cuối cùng; hai quản trị viên cùng sửa.
- **Thời gian**: sự kiện đã qua, múi giờ, đăng ký sát giờ đóng.
- **Lỗi bên ngoài**: mất mạng, dịch vụ email lỗi, timeout.
- **Vòng đời**: sự kiện bị hủy, bị sửa sức chứa xuống thấp hơn số đã đăng ký.

> Hai khách cùng gửi đăng ký cho chỗ cuối cùng: chỉ một người thành công; người kia thấy "Đã hết chỗ".

Trường hợp biên thường là nơi **phát hiện câu hỏi mở** ("giảm sức chứa xuống dưới số đã đăng ký thì sao?").

## 5.9 Ngoài phạm vi

Nói rõ những gì feature **không** làm, và feature nào (nếu có) sẽ làm:

> - Thanh toán phí tham dự (để feature sau).
> - Khách tự hủy đăng ký (P2 của bản sau).
> - Điểm danh tại sự kiện.

Mục này ngăn phạm vi phình to và giúp AI agent không "tiện tay" làm thêm.

## 5.10 Quyết định đã chốt và câu hỏi mở

- **Quyết định**: ngày + nội dung + (lý do ngắn). Ví dụ: "2026-03-01: Không bắt buộc tài khoản để đăng ký, vì đa số khách chỉ đến một lần."
- **Câu hỏi mở**: câu hỏi + **cần trả lời trước bước nào**. Ví dụ: "Có cần duyệt đăng ký thủ công không? (trước plan)".

Spec chỉ chuyển sang "Đã duyệt" khi không còn câu hỏi **chặn** bước tiếp theo.

## 5.11 Những gì KHÔNG đưa vào spec

- Tên bảng, cột, API, thư viện, framework.
- Cấu trúc thư mục, tên component.
- Thuật toán, trừ khi chính thuật toán là yêu cầu nghiệp vụ (ví dụ cách tính tiền).

Phép thử: **người duyệt nghiệp vụ không biết lập trình có hiểu và phản biện được mọi câu không?**

## 5.12 Checklist tự duyệt spec

- [ ] Mục tiêu nêu vấn đề, cho ai.
- [ ] Mọi thuật ngữ dễ hiểu nhầm đã được định nghĩa.
- [ ] Mỗi story có vai trò, nhu cầu, lợi ích, ưu tiên.
- [ ] Mỗi tiêu chí kiểm chứng được (có thể viết test).
- [ ] Đã rà trường hợp biên theo danh sách 5.8.
- [ ] Có yêu cầu phi chức năng liên quan (đặc biệt bảo mật, dữ liệu cá nhân).
- [ ] Có mục Ngoài phạm vi.
- [ ] Không có chi tiết kỹ thuật.
- [ ] Câu hỏi mở có "cần trước bước nào"; không còn câu chặn.

## Tự kiểm tra

1. Viết US2 cho ví dụ: "Quản trị viên xem danh sách người đăng ký", kèm 3 tiêu chí Given/When/Then.
2. Viết lại US1.2 theo mẫu EARS "While…".
3. Tìm thêm 2 trường hợp biên cho ví dụ đăng ký sự kiện mà chương chưa nêu.
4. Câu "Đăng ký được lưu vào bảng `registrations` với trạng thái `active`" sai ở đâu khi nằm trong spec?
