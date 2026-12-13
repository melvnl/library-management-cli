# Engineering Plan: Library Management CLI

Implements `product-requirement.md` (E-*, M-*) under the owner decisions in `ambigous.md` section 4 (A-*, P-*). If a decision changes, update this file in the same change.

## 1. Stack

| Concern | Choice | Reason |
|---|---|---|
| Language | TypeScript 5, `strict: true` | E-2 |
| Runtime | Node.js ≥ 18 (`engines.node: ">=18"`); compile target ES2022, ES modules. Development runs on Node 26. | A-15: grader must run on Node 18. No API newer than Node 18; AC-65 replays the transcript under Node 18. |
| Runtime dependencies | none | Only `node:readline` and `node:process` are needed. Smaller supply chain (SEC-6). |
| Dev dependencies | `typescript@~5.9`, `@types/node@~18.19` (rejects APIs newer than Node 18), `vitest@~3.2`, `vite@~6.4` | build and tests. `vite` is pinned because Vitest 3 otherwise resolves Vite 7, which requires Node ≥ 20.19 (seen as `EBADENGINE` in the Node 18 CI job). |
| Lockfile | `package-lock.json` committed; `start.sh` uses `npm ci` | reproducible install |
| Lint / format | `tsc --noEmit` as the type gate; Prettier optional | keep toolchain small |

## 2. Layout

```
start.sh                      install (stderr) → build (stderr) → exec node dist/main.js
package.json  tsconfig.json  tsconfig.build.json  vitest.config.ts
README.md                     structure, command syntax (A-5), design decisions (ambigous.md section 4), how to test (E-26)
src/
  main.ts                     wires stdin/stdout to the REPL; nothing else
  cli/
    repl.ts                   reads lines, skips blank and `#` lines (A-2), prints TTY-only prompt (A-1), writes output; stops after `exit` and destroys stdin so a TTY does not keep the process alive
    parser.ts                 line → Command | ParseError (outer-quote rule A-5, validation A-20)
    commands.ts               Command union: login | logout | add | list | borrow | return | waitlist | status | exit (A-19)
    command-handler.ts        input line → parse → Library call → output lines; holds the logged-in user and the auth checks (A-6, A-7, E-6)
    messages.ts               every output string (M-*, P-*) as a function; the only place text lives
  domain/
    library.ts                Library: catalog, book states, waitlists, users; enforces invariants (section 4)
    book.ts                   Book and BookState types
    outcomes.ts               result unions returned by Library methods (no strings)
test/
  unit/                       library, parser, command-handler (asserts every M-* / P-* string)
  integration/                spec transcript replayed through repl in-process
  e2e/                        spawns the built app (start.sh in T8)
  support/                    invariant checker, transcript loader
  fixtures/spec-transcript.txt  S1-6 verbatim
```

Dependency direction: `main → cli → domain`. `domain` imports nothing from `cli` and never formats text. Adding a command = one `Command` variant, one parser case, one handler case, its messages. `tsc` exhaustiveness checks (`never`) on the `Command` union make a missing case a compile error.

## 3. Data model

```ts
type BookState =
  | { kind: "available" }
  | { kind: "borrowed"; by: UserName }
  | { kind: "reserved"; for: UserName };   // returned to waitlist head, not yet claimed (E-16, E-17)

interface Book { title: string; state: BookState; waitlist: UserName[] }  // waitlist[0] = position 1

class Library {
  private readonly books = new Map<string, Book>();   // insertion order = catalog order (A-16)
  private readonly users = new Set<UserName>();
}
```

- `Map` and `Set`, never plain objects keyed by user input (SEC-4: `__proto__`, `constructor`).
- One source of truth: a user's borrowed books and waitlist positions are **derived** by scanning `books` in catalog order. No per-user lists to keep in sync (E-22).
- `ADMIN_USERNAME = "admin"` is a named constant in `domain`.

### Library operations

| Method | Outcome variants |
|---|---|
| `registerUser(name)` | `void` (idempotent) |
| `claimReserved(name)` | titles moved `reserved(for name)` → `borrowed(by name)`, catalog order (A-17) |
| `addBook(title)` | `added` \| `alreadyRegistered` |
| `listBooks()` | `{ title, available: boolean }[]`; `reserved` reports as not available (E-19) |
| `borrow(name, title)` | `borrowed` \| `notRegistered` \| `alreadyHeldByYou` \| `notAvailable` |
| `returnBook(name, title)` | `returned` \| `notRegistered` \| `notBorrowedByYou` |
| `joinWaitlist(name, title)` | `joined(position)` \| `borrowedBecauseAvailable` \| `notRegistered` \| `alreadyHeldByYou` \| `alreadyQueued(position)` |
| `statusOf(name)` | `{ borrowed: string[]; waitlists: { title, position }[] }` |

`joinWaitlist` on an `available` book lends it to the caller, as `borrow` does (A-12). INV-3 guarantees its waitlist is empty, so nobody is skipped.

`returnBook` on a book with a non-empty waitlist: `state = reserved(for waitlist.shift())`. The shift is what moves remaining positions up (E-18).

Authorization (admin-only `add`, logged-in checks) lives in `command-handler.ts`, not `Library`, because it depends on the session.

## 4. Invariants

Checked by unit tests after every operation (`testing-plan.md` T-INV).

| ID | Invariant |
|---|---|
| INV-1 | Titles in the catalog are unique. |
| INV-2 | Each book is in exactly one state: available, borrowed by one user, or reserved for one user. |
| INV-3 | `available` ⇒ the waitlist is empty. |
| INV-4 | A user appears at most once in a waitlist. |
| INV-5 | The holder or reservee of a book is not in that book's waitlist. |
| INV-6 | Every name in a book state or waitlist is a registered user. |
| INV-7 | A failed operation changes no state (E-14). |

INV-3 holds because a return with waiters goes to `reserved`, never `available`. INV-5 holds because `borrow` and `joinWaitlist` reject the holder, and the reservee was removed from the queue when the book was reserved.

## 5. Command flow

```
line ─► repl (skip blank/#) ─► parser ─► Command ─► command-handler ─► Library ─► Outcome
                                  │                       │
                              ParseError              messages.ts ─► output lines ─► stdout
```

`login name` when logged out:
1. `registerUser(name)`; set session.
2. `claimed = claimReserved(name)`.
3. If `claimed` is non-empty: one M-15 per title (no M-01, A-3). Else M-01.
4. If `name === ADMIN_USERNAME`: M-02 (A-9 a). Else the status block (M-09/M-06, then M-13 if any).

## 6. start.sh

```bash
#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
npm ci --ignore-scripts --no-audit --no-fund --loglevel=error </dev/null 1>&2
npm run build --silent </dev/null 1>&2
exec node dist/main.js
```

- Install and build output go to stderr; their stdin is `/dev/null` so they cannot consume piped input (A-21).
- `exec` hands stdin/stdout to the app so EOF and signals reach Node.
- No state is written; a fresh process starts empty (E-3). `dist/` and `node_modules/` are build output, not application state.
- File mode `755`, committed with the executable bit (`git update-index --chmod=+x start.sh`).

## 7. Task breakdown

Each task is done test-first and ends with `npm test` green.

| # | Task | Covers | Done when |
|---|---|---|---|
| T1 | Scaffold: `package.json`, tsconfigs, Vitest, `start.sh`, empty `main.ts`, `.gitignore` | E-1, E-2, A-15, A-21 | `./start.sh </dev/null` exits 0 with empty stdout |
| T2 | `domain/`: `Library` with all operations and outcome types | E-4…E-19, INV-* | unit tests T-LIB, T-INV green |
| T3 | `cli/parser.ts` | A-5, A-18, A-20 | T-PARSE green |
| T4 | `cli/messages.ts` | M-*, P-* | T-MSG green; strings match `product-requirement.md` section 4 byte for byte |
| T5 | `cli/command-handler.ts` | E-6, E-20, A-3, A-6, A-7, A-9 | T-CMD green |
| T6 | `cli/repl.ts`, `main.ts` | A-1, A-2, A-19, A-22 | T-REPL green |
| T7 | Spec transcript fixture and replay tests | E-21 | T-SPEC (in-process and spawned) green |
| T8 | E2E: `start.sh` run, fresh state across runs; `.github/workflows/ci.yml` running typecheck and `npm test` on Node 18, 20, 22, 24, 26 | E-3, A-15 | T-E2E green; AC-65 passes |
| T9 | README: structure, command syntax (A-5), design decisions from `ambigous.md` section 4, test commands | E-26 | reviewed |
| T10 | Submission: repo without the S1 PDF, executable bit on `start.sh`, final clean-clone run | E-27, E-28 | in a clean clone, `npm test` is green and T-E2E-1 passes against `./start.sh` |

## 8. Out of scope

Persistence, multiple copies per title, passwords, book removal, due dates, concurrency (one interactive session per process). Each needs a requirement first.
