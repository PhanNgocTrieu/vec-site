---
name: sdd-spec
description: Start a new feature in spec-driven development by writing specs/NNN-name/spec.md (what and why, user stories, acceptance criteria). Use when the user wants to begin the next feature from the roadmap or add a new feature.
---

# Write a feature spec

Process reference: `spec-drv-dev/vec-site/README.md`. Template: `spec-drv-dev/vec-site/templates/spec-template.md`. Review checklist: `spec-drv-dev/vec-site/checklists.md` (Spec section).

## Steps

1. Read `CLAUDE.md` and `specs/000-roadmap.md`. Identify the feature: the one the user named, or the next unstarted feature in the roadmap table. Use its number and folder name from the roadmap (`NNN-name`).
2. Check that earlier features this one depends on are approved. If a roadmap open question blocks this feature ("cần trước ..."), ask it before writing.
3. Read the specs of related earlier features, especially the role and permission model in `specs/001-foundation/spec.md`.
4. If key scope decisions are unknown, ask the user first with AskUserQuestion (at most 4 questions, recommended option first). Do not guess scope.
5. Create `specs/NNN-name/spec.md` from the template. Write it in Vietnamese. Status: `Bản nháp v0.1, chờ duyệt (<today>)`.
6. Content rules:
   - Every user story has a priority and Given/When/Then acceptance criteria that a test can check.
   - State permissions per role, consistent with the permission matrix; list any new permission.
   - No table names, libraries or code structure.
   - Include edge cases, out of scope, and open questions.
7. Self-check against the Spec checklist. Fix gaps.
8. Reply to the user: a short summary of the stories, any interpretation you made (say clearly it is your interpretation), and the open questions. Ask for approval. Do not write the plan yet.

## When the user answers or approves

- Fold answers into the spec, move them to "Quyết định đã chốt", bump the version.
- On approval, set status to `**Đã duyệt** vX.Y (<date>)` and remove the open questions section if empty.
- Record roadmap-level decisions in `specs/000-roadmap.md` too.
