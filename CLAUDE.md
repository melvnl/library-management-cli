# Library Management CLI (KMPlus technical test)

Interactive CLI library system in TypeScript on Node.js, started by `./start.sh`. Graded by replaying a fixed transcript and comparing output exactly.

## Source of truth

Read these before changing behavior. Code follows the docs; when they disagree, fix the doc first (or ask), then the code.

| File | Holds |
|---|---|
| `docs/product-requirement.md` | extracted requirements (E-*), domain model, **exact output strings (M-*)** |
| `docs/ambigous.md` | open questions (A-*), recommendations, proposed messages (P-*), owner decision log |
| `docs/engineering-plan.md` | stack, layout, data model, invariants (INV-*), `start.sh`, task list (T1…T10) |
| `docs/testing-plan.md` | test layers, spec-transcript test, acceptance criteria (AC-*) |
| `docs/security-note.md` | risks and controls (SEC-*), pre-submission checklist |

The brief itself is `Technical Test Library Management CLI - KMPlus Software Engineer 2026.pdf` (S1). It is confidential (S1-9): never commit it, quote it outside `docs/` and `test/fixtures/`, or send it to an external service.

Never invent a business rule or a message. If S1 and `docs/` are silent, add an A-* entry to `docs/ambigous.md` with options and a recommendation, and ask.

## Commands

```bash
./start.sh            # install (stderr) → build (stderr) → run; fresh in-memory state every time
npm test              # build, then all Vitest suites (unit, integration, e2e)
npm run test:unit     # unit tests only
npx tsc --noEmit      # type check
```

## Rules that are easy to break

- **Output is a contract.** Every string the user sees comes from `src/cli/messages.ts` and matches `docs/product-requirement.md` section 4 or `docs/ambigous.md` section 3 byte for byte. M-03, M-15, M-16 have no final period. Claim login (M-15) prints no `Hello` line.
- **stdout is only app output.** `start.sh` sends install/build output to stderr with stdin from `/dev/null`. The app prints a prompt only when stdin is a TTY, never echoes input, and ignores blank and `#` lines.
- **No persistence.** No `fs` writes in `src/`. State lives in one `Library` instance created in `main.ts`.
- **One source of truth for state.** Book state (`available` / `borrowed by` / `reserved for`) and per-book waitlists live in `Library`; a user's books and positions are derived, never stored twice.
- **Layering:** `main → cli → domain`. `domain/` returns outcome unions, never strings, and imports nothing from `cli/`. Authorization (logged in, admin-only `add`) lives in `cli/command-handler.ts`.
- **Keyed state uses `Map`/`Set`**, never plain objects (user `__proto__` must work).
- **Node ≥ 18 compatibility.** No runtime dependencies. Don't use APIs newer than Node 18: local development runs Node 26, so a passing local test does not prove Node 18 works (CI matrix, AC-65).
- **Argument parsing (A-5):** strip one outer pair of double quotes, keep inner quotes literally (`add "The Book of "Why""` → `The Book of "Why"`).
- **Decisions are final.** `docs/ambigous.md` section 4 records every owner decision; follow it, don't re-ask.

## Workflow

Installed plugins (project scope, `.claude/settings.json`): `spec-driven-engineering` (skills incl. `prd-analysis`, `acceptance-criteria-engineering`, `planning-and-task-breakdown`, `loop-engineering`, `quality-engineering`), `engineering-guardrails` (hooks), `backend-engineering` (`backend-engineer` agent).

1. Pick the next task from `docs/engineering-plan.md` section 7 in order.
2. Write the failing tests for its AC-* first, named by ID (`it("AC-34: ...")`), then implement.
3. `npm test` green and `npx tsc --noEmit` clean before the task is done.
4. If a decision in `docs/ambigous.md` section 4 changes, update the plan, tests and messages in the same change.
5. Before submission, run `docs/security-note.md` section 4 and T10.

## Code style

Names, types and small functions carry intent. Comments only for *why*, citing the requirement ID when it explains a non-obvious rule (e.g. `// A-3: claim login replaces the greeting, per S1-6`). Discriminated unions with exhaustive `switch` over `Command` and outcome types; no `any`, no casts to silence the compiler.
