# Apply a change top-down

Process reference: `.claude/skills/sdd/process.md`, section "Quản lý thay đổi".

## Steps

1. Restate the change in one or two sentences. If it can be read more than one way, give your interpretation and ask before editing.
2. Find the highest document affected:
   - Goals, scope, feature order, project-wide decisions → `specs/000-roadmap.md` (and `CLAUDE.md` for project-wide rules).
   - User needs, acceptance criteria, roles, permissions → the feature's `spec.md`.
   - Technical approach → `plan.md` (add or update a row in the decision table).
   - Order or split of work → `tasks.md`.
3. Edit from that document downwards. Search all of `specs/`, `CLAUDE.md` and `.claude/skills/sdd/` for every mention of the changed concept so no stale wording remains.
4. Versioning: bump the version of each edited spec or roadmap and note the reason next to the status. If an approved document changed in substance, mark the affected part as awaiting approval.
5. If code already implements the old behaviour, add tasks to `tasks.md` to change it (or untick affected tasks) instead of editing code directly.
6. Reply with what changed in each document, any interpretation you made, and what needs the user's approval.
