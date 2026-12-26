# Nhập và cập nhật danh sách tín hữu từ Excel

Hướng dẫn cho người triển khai (có quyền chạy lệnh trong thư mục dự án). Danh sách tín hữu là **dữ liệu cá nhân nhạy cảm** (tôn giáo): làm đúng các bước dưới đây, không gửi file qua chat, email hay ticket.

## 1. Lệnh này làm gì, không làm gì

`pnpm import:members` đọc một file Excel và **thêm** người vào bảng `people` (trang Members).

- **Chỉ thêm, không sửa, không xóa.** Người đã có trong database được **bỏ qua**, kể cả khi file ghi thông tin mới hơn. Muốn sửa thông tin người đã có: sửa trên trang **Members → hồ sơ → Sửa**.
- "Đã có" nghĩa là trùng **họ tên (không phân biệt dấu, hoa thường) và ngày sinh**, hoặc trùng **số điện thoại**. Vì vậy chạy lại nhiều lần không tạo người trùng.
- **Mặc định chỉ chạy thử**: đọc file, báo cáo, không ghi gì. Phải thêm `--apply` mới ghi.
- Báo cáo chỉ ghi **số dòng Excel**, không in tên, để log không chứa dữ liệu cá nhân.
- **Tài khoản admin**: người trong file có email trùng với một tài khoản admin thì tài khoản tự gắn với người đó và lấy tên trong file. Hồ sơ tạm đã tạo từ tài khoản (chỉ có tên, email) mất đi, không thành người trùng. Dòng `of which have the email of an admin account` cho biết số người này.
- Không nhập **cột mốc**, nhóm, ban ngành, tài khoản admin: làm trên giao diện sau khi nhập.

## 2. Chuẩn bị file

- Để file **ngoài git**: `docs/private/` (đã có trong `.gitignore`) hoặc một thư mục ngoài dự án. Không bao giờ commit file này.
- Sheet mặc định tên **`member_list`** (đổi bằng `--sheet <tên>`).
- Dòng tiêu đề là dòng có ô **"Họ và tên"**; các cột được nhận theo **chữ đầu của tiêu đề** (không phân biệt dấu), thứ tự cột không quan trọng. Chỉ cột "Họ và tên" là bắt buộc; dòng không có tên bị bỏ qua.

| Tiêu đề cột (bắt đầu bằng) | Trường trong hồ sơ | Cách đọc |
|---|---|---|
| Họ và tên | Họ tên | bắt buộc, 2–120 ký tự |
| Giới tính | Giới tính | `Nam` / `Nữ` |
| Ngày sinh | Ngày sinh | ô ngày của Excel, hoặc chữ `ngày/tháng/năm`, `ngày-tháng-năm` |
| Dân tộc | Dân tộc | cách viết khác nhau chỉ ở dấu, hoa thường, khoảng trắng được gộp về cách viết phổ biến nhất |
| Số điện thoại | Điện thoại | bỏ khoảng trắng, dấu chấm; số 9 chữ số bị Excel mất số 0 đầu được thêm lại |
| Địa chỉ email | Email | ô không có `@` (ví dụ "không có") được để trống, không báo lỗi |
| Báp-têm | Báp-têm | `Rồi` = đã báp-têm, `Chưa` = chưa |
| Trung tín | Trung tín | `x` = **hiện chưa trung tín**; ô trống = trung tín |
| TT Hôn nhân / Tình trạng hôn nhân | Hôn nhân, Ngày kết hôn | chữ bắt đầu bằng `Kết hôn` = đã kết hôn; ngày phía sau (nếu có) thành ngày kết hôn; `Độc thân` = độc thân |
| Thôn | Thôn (làng, xóm) | |
| Xã | Xã (phường) | |
| Huyện | Huyện (quận) | |
| Tỉnh | Tỉnh (thành phố) | gộp cách viết như cột Dân tộc |
| Chuyên ngành | Chuyên ngành | |
| Trường | Trường | |
| Nghề nghiệp | Nghề nghiệp | |
| Vision | Ngày tham gia Vision | ô ngày |
| Từng là thành viên | Hội thánh trước đây | |

Các giá trị luôn được đặt khi nhập: **Đức tin = Tín hữu**, **Sinh hoạt = Đang sinh hoạt**, **Đồng ý cung cấp thông tin = chưa xác nhận** (xác nhận sau trên hồ sơ). Địa chỉ được ghép từ Thôn, Xã, Huyện, Tỉnh.

Ô trống hoặc không đọc được thì **để trống trong database** và hiện **"-"** trên hồ sơ. Không gõ "-" vào file: gõ vào ô email, điện thoại hay ngày sẽ bị báo là không đọc được.

## 3. Các bước

Làm trên **Supabase local trước**, xem kết quả trên trang Members, rồi mới làm với staging hoặc production.

### 3.1 Chạy thử

```bash
pnpm import:members docs/private/member_list_2026.xlsx
```

Đọc báo cáo:

- `Rows read`: số người đọc được.
- `To add`: số người sẽ thêm.
- `Skipped, already in the database`: số người đã có (kèm số dòng Excel).
- `Left blank`: số ô để trống theo từng trường.
- `Values that could not be read`: ô sai định dạng (số dòng Excel và tên cột). Sửa trong file rồi chạy thử lại, hoặc chấp nhận để trống và sửa trên giao diện sau.

### 3.2 Ghi thật

```bash
pnpm import:members docs/private/member_list_2026.xlsx --apply
```

### 3.3 Staging hoặc production

Thêm `--env-file` với file môi trường của nơi đó (git-ignored, xem [deployment.md](deployment.md) mục 2):

```bash
# chạy thử trên production
pnpm import:members docs/private/member_list_2026.xlsx --env-file .env.production.local
# ghi thật: lệnh hỏi gõ lại tên host trước khi ghi
pnpm import:members docs/private/member_list_2026.xlsx --env-file .env.production.local --apply
```

- Dòng đầu tiên của lệnh luôn in **Target**: kiểm tra đúng nơi (local / hosted, tên host) trước khi gõ xác nhận.
- Migration phải lên nơi đó trước (bảng `people` có các cột mới). Production nhận migration khi merge vào `main`.
- **Staging**: không nhập danh sách thật (chủ dự án quyết định, 2026-12-26). Tester tự thêm dữ liệu, hoặc dùng file mẫu giả trong `fake-data/`.

### 3.4 Kiểm tra sau khi nhập

- Trang **Members**: tổng số người tăng đúng `To add`; mở vài hồ sơ xem các trường (Dân tộc, Báp-têm, Trung tín, Nơi ở...).
- Bộ lọc **"chỉ người chưa xác nhận đồng ý"**: toàn bộ người vừa nhập nằm ở đây cho tới khi được xác nhận.

## 4. Cập nhật danh sách về sau

- **Có người mới**: thêm dòng vào file (hoặc file mới chỉ gồm người mới) và chạy lại: người cũ được bỏ qua, chỉ người mới được thêm.
- **Sửa thông tin người đã có**: sửa trên giao diện (Members → hồ sơ → Sửa). Lệnh nhập không ghi đè, để không làm mất những gì Ban Thư ký đã sửa trên web.
- **Người đổi số điện thoại hoặc sửa ngày sinh trong file**: có thể không còn khớp với hồ sơ cũ và bị thêm thành người mới. Xem báo cáo chạy thử trước; nếu `To add` có người đáng lẽ đã có, sửa hồ sơ trên web cho khớp rồi mới `--apply`. Nếu lỡ tạo trùng, báo người có quyền quản trị kỹ thuật để gỡ (giao diện không xóa hồ sơ).
- **Người ngừng sinh hoạt, chuyển đi**: đổi **Sinh hoạt** trên hồ sơ; xóa dòng trong file không xóa người trong database.

## 5. Xuất ra Excel

Trang **Members → Xuất Excel** (người sửa được tín hữu) tải file `tin-huu-<ngày>.xlsx`: toàn bộ danh sách, sheet `member_list`, cùng tiêu đề cột với bảng ở mục 2 nên lệnh nhập đọc lại được. Các cột Tên khác, Địa chỉ, Đức tin, Sinh hoạt, Ngày đồng ý chỉ để xem, lệnh nhập không đọc. Ghi chú riêng và cột mốc không có trong file.

File chứa dữ liệu cá nhân của cả Hội Thánh: chỉ xuất khi cần, giữ theo mục 6.

## 6. An toàn dữ liệu

- File chỉ nằm trên máy người triển khai, ngoài git; xóa hoặc chuyển ra ngoài dự án khi nhập xong.
- Không chụp màn hình, không dán tên hay báo cáo có tên vào chat, ticket, commit.
- Trước khi nhập lên production lần đầu, nên có bản sao lưu dữ liệu (Supabase → Database → Backups, hoặc `pnpm exec supabase db dump --db-url "<chuỗi kết nối>" --data-only -f <file ngoài dự án>`). File sao lưu cũng là dữ liệu nhạy cảm.
- Mỗi người được thêm có trong nhật ký thay đổi (`audit.log`) với người thực hiện để trống (lệnh dùng khóa bí mật, không phải tài khoản đăng nhập).
