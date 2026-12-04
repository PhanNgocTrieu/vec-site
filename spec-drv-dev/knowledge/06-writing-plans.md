# 6. Viết plan

Plan trả lời **"xây thế nào, và vì sao chọn cách đó"** cho một spec đã duyệt. Người đọc chính là người làm kỹ thuật và AI agent.

## 6.1 Cấu trúc một plan

| Phần | Nội dung |
|---|---|
| Liên kết spec | Plan dựa trên spec phiên bản nào |
| Quyết định kỹ thuật | Bảng: quyết định, lý do, phương án đã loại |
| Kiến trúc, cấu trúc thư mục | Chỉ phần feature này thêm hoặc sửa |
| Mô hình dữ liệu | Bảng, cột, ràng buộc, index, quan hệ |
| Giao diện lập trình (contracts) | API, server action, sự kiện, định dạng dữ liệu |
| Phân quyền và bảo mật | Kiểm tra ở đâu, chính sách nào |
| Luồng xử lý chính | Các bước, cách xử lý lỗi |
| Giao diện người dùng | Trang, component, trạng thái rỗng, lỗi |
| Chiến lược kiểm thử | Mỗi loại test kiểm chứng tiêu chí nào |
| Rủi ro và spike | Điểm chưa chắc chắn, cách kiểm chứng, phương án dự phòng |
| Đối chiếu với spec | Story nào được đáp ứng ở đâu |

Mẫu: [`templates/plan-template.md`](templates/plan-template.md).

## 6.2 Quyết định kỹ thuật

Đây là phần giá trị nhất của plan. Mỗi quyết định có:

| # | Quyết định | Lý do | Phương án đã loại |
|---|---|---|---|
| D1 | Chặn đăng ký quá sức chứa bằng ràng buộc trong database (khóa dòng sự kiện khi đếm) | Đảm bảo đúng cả khi hai yêu cầu đến cùng lúc (US1, trường hợp biên "chỗ cuối cùng") | Kiểm tra ở ứng dụng rồi mới ghi: có race condition |
| D2 | Email chuẩn hóa chữ thường, ràng buộc duy nhất (sự kiện, email) | Đáp ứng US1.3 ở tầng dữ liệu | Chỉ kiểm tra ở form: bị vượt qua khi gọi thẳng API |
| D3 | Gửi email xác nhận sau khi đã lưu, lỗi gửi không làm hỏng đăng ký | Trường hợp biên "dịch vụ email lỗi" | Gửi trong cùng giao dịch: email lỗi thì mất đăng ký |

Chú ý: mỗi lý do **trỏ về spec** (story, tiêu chí, trường hợp biên). Quyết định không trỏ về đâu có thể là thừa.

Quyết định lớn, ảnh hưởng nhiều feature (chọn database, cách xác thực…) nên tách thành **ADR** riêng.

## 6.3 ADR: Architecture Decision Record

ADR là tài liệu ngắn, **một quyết định một tệp**, không sửa sau khi chấp nhận (muốn đổi thì viết ADR mới "thay thế ADR-007"). Cấu trúc kinh điển (Michael Nygard):

- **Tiêu đề**: ADR-NNN: <quyết định>
- **Trạng thái**: Đề xuất / Chấp nhận / Thay thế bởi ADR-xxx
- **Bối cảnh**: vấn đề, ràng buộc, lực tác động
- **Quyết định**: chọn gì
- **Hệ quả**: cái được, cái mất, việc phải làm thêm

Mẫu: [`templates/adr-template.md`](templates/adr-template.md).

Với dự án nhỏ, bảng quyết định trong plan và mục "Quyết định đã chốt" trong roadmap thường đủ thay ADR.

## 6.4 Mô hình dữ liệu và contracts

Viết đủ để người khác dựng lại được: tên, kiểu, ràng buộc, giá trị mặc định, quan hệ, index cần thiết. Với API, ghi rõ đầu vào, đầu ra, mã lỗi. Đây là "hợp đồng" giữa các phần của hệ thống, nên càng chính xác càng ít hiểu lầm.

> **registration**: id, event_id (→ event), name (1–100 ký tự), email (chữ thường), status (`active` | `cancelled`), created_at. Duy nhất (event_id, email) khi status = `active`.

## 6.5 Spike: kiểm chứng sớm điểm chưa chắc chắn

**Spike** là một task nhỏ, giới hạn thời gian, nhằm **trả lời một câu hỏi kỹ thuật** chứ không nhằm tạo sản phẩm. Dùng khi:

- Chưa chắc thư viện/dịch vụ làm được điều cần (ví dụ: dịch vụ email có hỗ trợ tiếng Việt có dấu trong tiêu đề không).
- Chưa chắc hiệu năng đạt.
- Hai phương án ngang nhau, cần thử để chọn.

Mỗi rủi ro ghi theo dạng:

> **Điểm chưa chắc**: Khóa dòng có đủ chặn vượt sức chứa khi 50 yêu cầu đồng thời?
> **Cách kiểm chứng**: Spike T003: script gửi 50 yêu cầu song song cho sự kiện còn 1 chỗ.
> **Phương án dự phòng**: Dùng hàng đợi xử lý tuần tự đăng ký theo sự kiện.

Kết quả spike **ghi lại vào plan**, kể cả khi phải chuyển sang phương án dự phòng.

## 6.6 Chiến lược kiểm thử

Gắn mỗi loại test với cái nó kiểm chứng:

| Loại | Kiểm chứng |
|---|---|
| Test database / ràng buộc | D1, D2: không vượt sức chứa, không trùng email |
| Unit test | Hàm chuẩn hóa email, validate form |
| End-to-end | US1.1–US1.3, US2: hành vi người dùng |
| Kiểm tra tay | Email hiển thị đúng trên Gmail, điện thoại |

Mục tiêu: **mọi tiêu chí chấp nhận có ít nhất một test**.

## 6.7 Đối chiếu với spec (traceability)

| User story / tiêu chí | Đáp ứng bởi |
|---|---|
| US1.1 | Luồng 4.1, form 5.1, email D3 |
| US1.2 | D1, trang sự kiện 5.2 |
| US1.3 | D2 |
| Trường hợp biên "chỗ cuối" | D1, spike T003 |

Bảng này lộ ra ngay story nào bị **bỏ sót**.

## 6.8 Plan và constitution

Plan phải tuân theo constitution (stack, bảo mật, quy ước). Nếu plan **cần** vi phạm (ví dụ cần một thư viện ngoài stack), nêu rõ trong bảng quyết định và xin duyệt; nếu được chấp nhận và áp dụng chung thì sửa constitution. Không âm thầm "ngoại lệ".

## 6.9 Checklist tự duyệt plan

- [ ] Mỗi quyết định có lý do trỏ về spec và phương án đã loại.
- [ ] Mô hình dữ liệu đủ chi tiết để dựng lại.
- [ ] Phân quyền được kiểm tra ở cả tầng dữ liệu và server, không chỉ ẩn giao diện.
- [ ] Mọi tiêu chí chấp nhận có test trong chiến lược kiểm thử.
- [ ] Điểm chưa chắc thành spike, có phương án dự phòng.
- [ ] Bảng đối chiếu đầy đủ, không story nào bị bỏ sót.
- [ ] Phù hợp constitution, hoặc ngoại lệ được nêu rõ.

## Tự kiểm tra

1. Vì sao D1 chọn ràng buộc trong database thay vì kiểm tra ở ứng dụng?
2. Spike khác task bình thường ở điểm nào? Kết quả spike đi đâu?
3. Viết một ADR ngắn cho quyết định "Không bắt buộc tài khoản khi đăng ký".
4. Thiếu bảng đối chiếu thì rủi ro gì xảy ra?
