# Dữ liệu được lưu thế nào: code, database và ba môi trường

Tài liệu cho người không chuyên backend: hiểu vì sao đưa bản mới lên **không làm mất dữ liệu**, và lệnh nào thì **có** xóa dữ liệu.

## 1. Hai phần tách rời: code và database

Hệ thống gồm hai phần chạy ở hai nơi khác nhau:

- **Code** (các trang, nút, biểu mẫu): chạy trên **Vercel**. Mỗi lần đưa bản mới lên, Vercel **thay toàn bộ code** bằng bản mới. Code không chứa dữ liệu của Hội Thánh.
- **Database** (tín hữu, quỹ, chương trình, tài khoản…): nằm trên **Supabase**, một máy chủ riêng. Database **không bị thay** khi code thay; nó ở đó liên tục, code mới đọc và ghi vào cùng database đó.

Ví dụ dễ hình dung: code là **phần mềm kế toán**, database là **cuốn sổ**. Cài phiên bản phần mềm mới không làm mất cuốn sổ.

```
Bản mới (merge vào main)
   ├── Vercel: thay code cũ bằng code mới
   └── Supabase: chỉ chạy migration MỚI (thêm bảng, thêm cột), dữ liệu cũ giữ nguyên
```

## 2. Khi code mới cần chỗ lưu mới: migration

Có tính năng mới cần lưu thông tin mới (ví dụ "Cột mốc" của tín hữu). Không ai sửa database bằng tay; người phát triển viết một **migration**: một file trong `supabase/migrations/` mô tả thay đổi, ví dụ "tạo bảng `person_milestones`" hoặc "thêm cột `ethnicity` vào bảng `people`".

- Mỗi database tự nhớ **migration nào đã chạy**. Khi có bản mới, chỉ các migration **chưa chạy** được chạy, theo thứ tự thời gian. Migration cũ không chạy lại.
- Migration viết theo kiểu **thêm vào**: bảng mới, cột mới (dòng cũ để trống ở cột mới). Dữ liệu cũ không bị đụng tới.
- Muốn bỏ hẳn một tính năng (xóa bảng, xóa cột) thì làm có chủ đích, ở một bản riêng, sau khi chắc không còn dữ liệu cần giữ. Đây là trường hợp duy nhất một bản mới làm mất dữ liệu (dữ liệu của chính tính năng bị bỏ).

Chi tiết kỹ thuật: [deployment.md](deployment.md), mục "Database production được mở rộng".

## 3. Ba môi trường, ba database riêng

| Môi trường | Ai dùng | Dữ liệu | Có bản mới khi nào |
|---|---|---|---|
| **Local** (máy người phát triển) | người phát triển | dữ liệu giả, thêm danh sách thật nếu tự nhập để thử | khi người phát triển chạy lệnh |
| **Staging** | tester | **danh sách tín hữu thật** + những gì tester tạo (`[TEST]`) | tự động sau mỗi lần merge vào `main` |
| **Production** | Hội Thánh | **dữ liệu thật** | tự động sau mỗi lần merge vào `main` |

Ba database hoàn toàn tách nhau: xóa hay thử nghiệm ở local, staging không ảnh hưởng production. Staging dùng danh sách tín hữu thật (chủ dự án quyết định, 2026-12-26): tester đọc được, nên chỉ mời người được tin cậy ([staging-testing.md](staging-testing.md)).

## 4. Dữ liệu giả (seed)

`fake-data/seed/` là bộ dữ liệu giả (tín hữu, nhóm, quỹ, chương trình… tên có "(giả)" hoặc "Fake"). Nó **chỉ được nạp khi đặt lại** một database (local hoặc staging), **không bao giờ** lên production.

Hệ quả cần biết: một tính năng mới lên staging bằng migration sẽ có bảng mới **trống**. Tester tự tạo dữ liệu `[TEST]` để thử.

## 5. Lệnh nào giữ, lệnh nào xóa dữ liệu

| Việc | Lệnh / cách | Dữ liệu |
|---|---|---|
| Merge vào `main` | tự động (`supabase db push` lên staging và production) | **giữ**, chỉ thêm cấu trúc mới |
| Chuẩn bị tester trên staging | `pnpm staging:setup --testers <file>` | **giữ**, chỉ thêm/sửa tài khoản |
| Nhập danh sách tín hữu | `pnpm import:members <file> --apply` | **giữ**, chỉ thêm người mới |
| Đặt lại staging | `pnpm staging:setup --testers <file> --reset --no-fake-data` | **xóa hết** staging, để trống để nhập lại danh sách thật (hỏi trước) |
| Đặt lại local | `pnpm db:reset` | **xóa hết** local, nạp lại dữ liệu giả |
| Bỏ một tính năng | migration xóa bảng/cột (có chủ đích, ghi trong spec mục 9) | mất dữ liệu **của tính năng đó** |

Không lệnh nào ở trên xóa production. Các script từ chối chạy `--reset` hay `staging:setup` trên production.

## 6. Câu hỏi thường gặp

**Tester đang test dở, có bản mới thì sao?** Dữ liệu tester đã tạo vẫn còn; tải lại trang là thấy bản mới, test tiếp. Chỉ khi chủ dự án chạy `--reset` thì dữ liệu staging mới bị xóa, nên chỉ reset khi thật cần và báo tester trước.

**Đổi chức vụ cho tester có mất dữ liệu không?** Không. Sửa dòng của tester trong file rồi chạy lại `pnpm staging:setup --testers <file>`; chỉ tài khoản đó thay đổi.

**Production có bị đặt lại không?** Không có quy trình nào đặt lại production. Lệnh `db reset` không bao giờ được chạy với chuỗi kết nối production ([deployment.md](deployment.md)).
