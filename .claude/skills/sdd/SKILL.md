---
name: sdd
description: Spec-driven development for this project, every step in one skill. spec (start a feature, write specs/NNN-name/spec.md), plan (spec approved, write plan.md), tasks (plan approved, write tasks.md), implement (start, continue or do the next task or a named task like T005, verify and tick it), change (the user changes a decision, adds or removes a requirement, renames a concept, or answers an open question affecting approved documents), report (write or update the daily report reports/YYYY-MM-DD.md, "viết report", "báo cáo", and after each ticked task). Use whenever work touches the roadmap, a feature's spec, plan or tasks, or the daily report.
---

# Spec-driven development (vec-site)

Write the spec first, then the plan, then the tasks, then code. Each step waits for the owner's approval of the one before.

## Pick the step

The first word of the arguments names the step (`/sdd plan`). Without arguments, choose from the request:

| Step | When | Instructions |
|---|---|---|
| `spec` | Start the next roadmap feature or a new one | [steps/spec.md](steps/spec.md) |
| `plan` | A spec is approved and the plan is asked for | [steps/plan.md](steps/plan.md) |
| `tasks` | A plan is approved and the task list is asked for | [steps/tasks.md](steps/tasks.md) |
| `implement` | Start, continue, or do the next or a named task | [steps/implement.md](steps/implement.md) |
| `change` | A requirement, decision or approach changes | [steps/change.md](steps/change.md) |
| `report` | Write or update today's report; also after each ticked task | [steps/report.md](steps/report.md) |

Read the step's file and follow it. Steps hand over to each other (implement ends with report; spec, plan and tasks end by offering the next step).

## Files in this skill

- [process.md](process.md): the process in Vietnamese: cycle, document statuses, what each document contains, working rules, change management, definition of done.
- [checklists.md](checklists.md): self-review before asking for approval (Spec, Plan, Tasks) and before ticking a task.
- [templates/](templates/): `spec-template.md`, `plan-template.md`, `tasks-template.md`.
- [lessons-learned.md](lessons-learned.md): lessons from earlier features. Add one when a feature ends or something worth remembering happens.

## Rules for every step

- Read `CLAUDE.md` and `specs/000-roadmap.md` first; then the current feature's documents. The current feature is the lowest-numbered `specs/NNN-*/tasks.md` with unchecked tasks.
- No code before the feature's `spec.md` and `plan.md` are **Đã duyệt**. Work through `tasks.md` in order; tick a task only when its criteria and tests pass.
- Changes go top-down: roadmap → spec → plan → tasks → code.
- If the spec or plan is wrong or incomplete, stop and raise it. Never diverge silently.
- When you read an answer one way among several, say it is your interpretation and ask.
- Ideas outside the current feature go to the roadmap backlog.
- Specs, plans, tasks and reports are written in Vietnamese; identifiers in English.
