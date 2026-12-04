---
name: sdd-plan
description: Write the technical plan (specs/NNN-name/plan.md) for a feature whose spec is approved, in spec-driven development. Use when the user approves a spec and asks for the plan, or asks how a feature will be built.
---

# Write a feature plan

Process reference: `spec-drv-dev/vec-site/README.md`. Template: `spec-drv-dev/vec-site/templates/plan-template.md`. Review checklist: `spec-drv-dev/vec-site/checklists.md` (Plan section).

## Preconditions

- `specs/NNN-name/spec.md` has status **Đã duyệt**. If not, stop and ask the user to approve the spec (or run `/sdd-spec`).

## Steps

1. Read `CLAUDE.md`, the roadmap, this feature's spec, and the plans of earlier features (reuse their patterns: permission functions, `audit.log_change()`, i18n setup, fake-data conventions).
2. Read the existing code that this feature will extend, if any.
3. Create `specs/NNN-name/plan.md` from the template. Write it in Vietnamese, with identifiers in English. Status: `Bản nháp, chờ duyệt (<today>)`.
4. Content rules:
   - Decision table: every significant choice with its reason and the rejected alternatives.
   - Every new table: columns, constraints, RLS policies, and whether it gets the audit trigger.
   - New permissions: code, and which positions/responsibilities get them.
   - Permission checks both in the database (RLS) and on the server.
   - Fake data only in `fake-data/`.
   - A test strategy that covers every acceptance criterion.
   - Uncertain points become spikes with a fallback.
   - A mapping table from each user story to plan sections.
   - Do not pin library versions you have not checked; say "latest stable at implementation time".
5. If the plan needs a change to a project-wide rule, say so and update `CLAUDE.md` after approval.
6. Self-check against the Plan checklist.
7. Reply to the user: key decisions, spikes, external services the user must prepare (and when), and ask for approval. Do not ask the user to create accounts or tokens before a task needs them; prefer the narrowest credential that works.

## On approval

Set status to `**Đã duyệt** (<date>)`, then offer `/sdd-tasks`.
