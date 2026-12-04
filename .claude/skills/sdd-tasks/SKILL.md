---
name: sdd-tasks
description: Break an approved plan into an ordered, testable task list (specs/NNN-name/tasks.md) in spec-driven development. Use when the user approves a plan and asks for tasks.
---

# Write the task list

Process reference: `spec-drv-dev/vec-site/README.md`. Template: `spec-drv-dev/vec-site/templates/tasks-template.md`. Review checklist: `spec-drv-dev/vec-site/checklists.md` (Tasks section).

## Preconditions

- Both `spec.md` and `plan.md` of the feature have status **Đã duyệt**. If not, stop and say which one is missing.

## Steps

1. Read the spec and plan of the feature, and `CLAUDE.md`.
2. Create `specs/NNN-name/tasks.md` from the template, in Vietnamese. Number tasks continuing within the feature (`T001`...).
3. Order: scaffolding → spikes (as early as they can run) → database → application → CI and deploy → documentation.
4. Each task:
   - Small enough for one PR.
   - Concrete work items, naming files or tables from the plan.
   - **Hoàn thành khi**: a verifiable criterion, usually specific tests.
   - **Cần**: external services, only if needed.
5. Add the "Chuẩn bị dịch vụ theo thời điểm" table so the user prepares each service only when its first task begins.
6. Add the mapping table from user stories to tasks; every story must be covered.
7. Self-check against the Tasks checklist.
8. Reply with a short overview by group, the first tasks, and what the user needs to prepare first. Offer to start with `/sdd-implement`.
