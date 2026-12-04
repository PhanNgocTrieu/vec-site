---
name: sdd-report
description: Write or update the daily work report (reports/YYYY-MM-DD.md, Vietnamese) summarizing what was done that day and the changes made. Use when the user asks for a report ("viết report", "báo cáo"), and after each task is ticked (sdd-implement step 5) to append it to today's report.
---

# Daily work report

One file per day: `reports/YYYY-MM-DD.md`, in Vietnamese. The day is the commit date in Vietnam time (`Asia/Ho_Chi_Minh`); work not yet committed goes into today's file. `reports/README.md` lists every day, newest first, with a one-line summary.

Reader: the project owner (church System admin), who wants to know what changed and what they must do, without reading code.

## Gather facts (do not write from memory)

- `git log --date=format-local:'%Y-%m-%d %H:%M' --pretty='%h|%ad|%s'` with `TZ=Asia/Ho_Chi_Minh`, filtered to the day; `git show --stat <hash>` for each commit.
- The task notes in `specs/NNN-*/tasks.md` and findings in `plan.md` (section 9) for those tasks.
- `git status` for work in progress that is not committed yet.
- Test counts: take them from a run done that day; if none was run, say so instead of guessing.

## File structure

```markdown
# Báo cáo ngày YYYY-MM-DD

## Tóm tắt
2–4 câu: đã xong gì, đang ở đâu trong roadmap, việc tiếp theo.

## Việc đã xong
| Task | Nội dung | Commit |
|---|---|---|
| TNNN | ... | [`abc1234`](https://github.com/PhanNgocTrieu/vec-site/commit/abc1234) |

## Thay đổi chi tiết
### TNNN: <tên task>
- Thay đổi chính (bằng lời thường), kết quả kiểm thử, quyết định hoặc phát hiện quan trọng.
- **File chính:**
    - `đường/dẫn/file`: đã thêm hoặc sửa gì (một dòng).
- **Commit:** [`abc1234`](https://github.com/PhanNgocTrieu/vec-site/commit/abc1234) (toàn bộ thay đổi)

## Kiểm thử cuối ngày
Số test unit / pgTAP / e2e đã chạy và kết quả.

## Quyết định và phát hiện
Những gì đã chốt hoặc phát hiện (kèm chỗ ghi lại: spec, plan mục ..., roadmap).

## Việc bạn cần làm
Chỉ khi có (tạo tài khoản dịch vụ, trả lời câu hỏi mở, duyệt spec). Không có thì ghi "Không có".

## Đang làm dở / tiếp theo
```

## Rules

- **File chính**: only the 3–6 files that carry the change (new pages, actions, migrations, key helpers, the main test files), each with one line on what changed in it. Skip generated or mechanical files (`database.types.ts`, lockfile, formatting-only edits, messages unless they are the point). Everything else is reached through the commit link.
- Link every commit to GitHub: `https://github.com/PhanNgocTrieu/vec-site/commit/<hash>` (private repo, the owner can open it). Work not yet committed: `**Commit:** chưa commit`; add the link when the commit exists.
- Facts only: every item traces to a commit, a task note or a test run. Mark uncommitted work as "chưa commit".
- Never include secrets, keys, real emails or real personal data (fake `@vision-fake.test` accounts are fine).
- Update the day's file if it exists instead of rewriting history of other days.
- Reports are docs: Prettier formats them (`pnpm format`).
- Do not commit unless the user asks; reports go in the same commit as the task they describe.
