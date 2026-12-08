---
name: sdd-implement
description: Implement the next unchecked task from the current feature's tasks.md in spec-driven development, verify it against its completion criteria, and tick it. Use when the user says to start, continue, or do the next task (or a named task like T005).
---

# Implement the next task

Process reference: `spec-drv-dev/vec-site/README.md`. Checklist: `spec-drv-dev/vec-site/checklists.md` ("Trước khi đánh dấu một task là xong").

## Find the task

1. Read `CLAUDE.md` and `specs/000-roadmap.md`.
2. The current feature is the lowest-numbered `specs/NNN-*/tasks.md` that still has unchecked tasks. Read its `spec.md`, `plan.md` and `tasks.md`.
3. Take the task the user named, otherwise the first unchecked task. If the user named a later task while earlier ones are open, say which earlier tasks it depends on and confirm before skipping.

## Before coding

- Check the task's **Cần** line. If it needs an external service, ask the user whether it is ready. Never ask the user to paste secrets into the chat; tell them where to put them (`.env.local`, Vercel, Supabase dashboard, GitHub Secrets).
- Check prerequisites on the machine (for example Docker running for Supabase local).
- If the task as written conflicts with the spec, plan or the real code, stop and raise it. Update the documents only after the user agrees.

## While coding

- Follow `CLAUDE.md`: RLS on every table, server-side permission checks, no secrets client-side, fake data only in `fake-data/`, all UI strings through i18n in both `en.json` and `vi.json`, design tokens instead of raw colors, money as integer VND.
- Follow "Change discipline" in `CLAUDE.md`: touch only what this task needs, ask before removing anything unrelated or changing the agreed approach, no shortcuts around the existing architecture.
- Write the tests named in the completion criteria.
- Check UI as text with `pnpm check:ui` (skill `ui-check`), not by reading screenshots.
- For a spike: record the result and decision in section 9 of the plan, including when the fallback is chosen.

## Finish

1. **Check for errors** (CLAUDE.md "Change discipline"): `pnpm check:ui` on every page this task adds or changes plus one page that shares the admin layout and menu, signed in as an English account (`sysadmin`) and a Vietnamese one (`deacon`, `--mobile`). It must print "No problems found." for the pages this task touched; a problem found on an older page is reported to the user, not silently skipped. Run it again after the last edit, not only once.
2. Run the relevant checks: `pnpm format` then `pnpm format:check` (style rules: skill `code-style`), `pnpm lint`, `pnpm typecheck`, and the tests for this task (unit, `pnpm db:test`, e2e). Before T001 is done, these scripts may not exist yet: run what exists.
3. Tick the task `[x]` in `tasks.md` only if the criteria pass. If something fails, report it with the output; do not tick.
4. Update any affected docs (plan, README, `CLAUDE.md` Commands section).
5. Add the task to today's report `reports/YYYY-MM-DD.md` (skill `sdd-report`).
6. Do not commit or push unless the user asks.
7. Reply: what was done, how it was verified, anything the user must do, and the next task.
