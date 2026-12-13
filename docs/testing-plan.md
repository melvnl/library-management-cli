# Testing Plan: Library Management CLI

Verifies `product-requirement.md` (E-*) under the decisions in `ambigous.md` (A-*). Mode: planning (no code yet). Covers S1-7.9 "automated tests covering the main scenarios".

## 1. Commands

| Command | Runs |
|---|---|
| `npm test` | all Vitest suites (builds first via `pretest`, so e2e tests run against fresh `dist/`) |
| `npm run test:unit` | `test/unit` only |
| `npx tsc --noEmit` | type gate |
| `./start.sh` | manual run |

## 2. Layers

| Layer | What it exercises | Speed | Where |
|---|---|---|---|
| Unit | `Library`, parser, messages, command-handler with a fresh `Library` | ms | `test/unit/` |
| Integration | full transcript through `repl` with in-memory input/output streams | ms | `test/integration/` |
| E2E | spawned `node dist/main.js`, and `./start.sh` in a temporary copy of the shipped files (`npm ci` in the working tree would delete the runner's `node_modules`) | seconds | `test/e2e/` |

## 3. Spec transcript (primary acceptance test)

`test/fixtures/spec-transcript.txt` holds S1-6 verbatim. A helper `parseTranscript(text)` returns:

- `input`: each `$ ` line with the `$ ` removed, in order.
- `expected`: every line that is not a `$ ` line, not a `#` line and not blank.

| ID | Test | Verifies |
|---|---|---|
| T-SPEC-1 | Feed `input` through `repl` in-process; stdout lines equal `expected` exactly. | E-21 and every S1-6 business rule |
| T-SPEC-2 | Same, but per S1-6 section: after each `$` command, output equals the lines up to the next `$`. Failure names the command. | diagnosis aid for T-SPEC-1 |
| T-SPEC-3 | Feed the **raw** fixture (with `#` and blank lines) through `repl`; output still equals `expected`. | A-2 |
| T-E2E-1 | Spawn `./start.sh`, pipe `input`, close stdin; stdout equals `expected`, exit code 0. stderr is ignored. | E-1, A-1, A-19, A-21 |

## 4. Acceptance criteria

Method: U = unit, I = integration, E = e2e. Each AC is one Vitest `it` named with its ID.

### Authentication and access (S1-7.1)

| ID | Given | When | Then | Verifies | Method |
|---|---|---|---|---|---|
| AC-1 | logged out, name unknown | `login David` | `Hello, David!`, `You don't have any books borrowed yet.`; David is registered | E-4, E-20 | U |
| AC-2 | logged out | `login admin` | `Hello, admin!`, `You have access to library management.`; no status block | E-20, A-9 | U |
| AC-3 | David logged in | `logout` | `Goodbye, David!`; session empty | E-12 | U |
| AC-4 | logged out | each of `list`, `borrow "x"`, `return "x"`, `waitlist "x"`, `status`, `add "x"`, `logout` | P-01; no state change | A-6, INV-7 | U |
| AC-5 | David logged in | `login Emma` | P-02 naming David; David still logged in | A-7 | U |
| AC-6 | David logged in | `add "Dune"` | P-03; catalog unchanged | E-6 | U |
| AC-7 | `Admin` (capital A) logged in | `add "Dune"` | P-03 | A-10, SEC-2 | U |
| AC-8 | David logged in earlier and borrowed a book | David logs out and in again | no new user record; status block lists the book | E-4 | U |

### Catalog and circulation (S1-7.2, S1-7.3)

| ID | Given | When | Then | Verifies | Method |
|---|---|---|---|---|---|
| AC-10 | empty catalog | `list` | `No books are registered` (no period) | M-03 | U |
| AC-11 | admin logged in | `add "1984"` | M-04; `list` row `1. 1984 (available)` | E-5, E-7 | U |
| AC-12 | `1984` registered | admin `add "1984"` | P-04; one `1984` in `list` | A-11, INV-1 | U |
| AC-13 | two books added A then B | `list` | rows numbered 1, 2 in add order | E-7 | U |
| AC-14 | `1984` available | David `borrow "1984"` | M-08; `list` shows `(borrowed)` | E-8, E-13 | U |
| AC-15 | `1984` borrowed by David | Emma `borrow "1984"` | M-11; holder still David | E-14 | U |
| AC-16 | `1984` borrowed by David | David `borrow "1984"` | P-05 | A-14 | U |
| AC-17 | `1985` not registered | `borrow`, `waitlist`, `return` on `"1985"` | M-10 each; no state change | E-14, A-8 | U |
| AC-18 | `1984` borrowed by David, no waitlist | David `return "1984"` | M-14; `list` shows `(available)` | E-9, E-13 | U |
| AC-19 | `Gatsby` borrowed by Emma | Fiona `return "The Great Gatsby"` | `Sorry, you didn't borrow "The Great Gatsby"` (no period); holder still Emma | M-16, E-14 | U |
| AC-20 | `Gatsby` available | David `return "The Great Gatsby"` | M-16 | E-14 | U |
| AC-21 | admin logged in, `1984` available | admin `borrow "1984"` | M-08 | A-9 a | U |

### Waitlist (S1-7.4)

| ID | Given | When | Then | Verifies | Method |
|---|---|---|---|---|---|
| AC-30 | `1984` borrowed by David | Emma `waitlist "1984"`, then Fiona | positions 1 and 2 (M-12) | E-10, E-15 | U |
| AC-31 | Emma at position 1 | Emma `waitlist "1984"` again | P-07 with position 1; queue length unchanged | A-13, INV-4 | U |
| AC-32 | `1984` borrowed by David | David `waitlist "1984"` | P-05 | A-13, INV-5 | U |
| AC-33 | `1984` available, waitlist empty | Emma `waitlist "1984"` | `"1984" is available, so you borrowed it right away.`; Emma holds `1984`; `list` shows `(borrowed)`; waitlist still empty | A-12, INV-3 | U |
| AC-34 | queue [Emma, Fiona] on `1984` | David `return "1984"` | M-14; `list` shows `(borrowed)`; `1984` reserved for Emma; Fiona now position 1 | E-16, E-18, E-19 | U |
| AC-35 | `1984` reserved for Emma | Fiona `borrow "1984"` | M-11 | E-16 | U |
| AC-36 | `1984` reserved for Emma, who holds `Gatsby` | `login Emma` | first line `You got the book "1984" from your waitlist`, no `Hello` line, then `Your borrowed books:` `1. The Great Gatsby` `2. 1984` | E-17, A-3, A-16 | U |
| AC-37 | Emma reserved two books | `login Emma` | two M-15 lines in catalog order, then status block | A-17 | U |
| AC-38 | `1984` reserved for Emma | Fiona `waitlist "1984"` (already queued) | P-07 position 1 | A-13 | U |
| AC-39 | `1984` reserved for Emma; George not queued | George `waitlist "1984"` | M-12 position 2 | E-15 | U |
| AC-40 | Fiona is only on waitlists | `status` | `You don't have any books borrowed yet.` then `Your wait lists:` rows | E-11, M-06, M-13 | U |
| AC-41 | David borrowed, no waitlists | `status` | M-09 rows; no `Your wait lists:` line | E-11 | U |

### Parsing and input handling (S1-7.6)

| ID | Given | When | Then | Verifies | Method |
|---|---|---|---|---|---|
| AC-50 | — | `add "The Great Gatsby"` / `add The Great Gatsby` | both parse to title `The Great Gatsby` | A-5 | U |
| AC-51 | — | `login "Mary Jane"` | name `Mary Jane` | A-5 | U |
| AC-52 | — | `borrow "1984` (opening quote, no closing quote) | P-10 | A-5 | U |
| AC-53 | — | `borrow`, `borrow ""`, `borrow    ` | P-10 | A-18, A-20 | U |
| AC-54 | — | `list extra`, `status now` | P-10 | A-18 | U |
| AC-55 | — | `fly`, `LOGIN admin` | P-09 | A-10, A-18 | U |
| AC-56 | — | name or title containing `\x1b` or other control character, or > 100 characters | P-12 | A-20, SEC-3 | U |
| AC-57 | — | blank line, `   `, `# comment` | no output | A-2 | I |
| AC-58 | — | `  login   David  ` | same as `login David` | A-20 | U |
| AC-59 | — | user named `__proto__` logs in, borrows, logs out | behaves like any user; no other user affected | SEC-4 | U |
| AC-66 | admin logged in | `add "The Book of "Why""` | `Book "The Book of "Why"" has been added to the library.`; `list` row `1. The Book of "Why" (available)`; `borrow "The Book of "Why""` and `borrow The Book of "Why"` both find it | A-5 | U |
| AC-67 | — | `add "A" "B"`, `add "  Dune  "` | titles `A" "B` and `Dune` | A-5 | U |

### Runtime and isolation (S1-7.7)

| ID | Given | When | Then | Verifies | Method |
|---|---|---|---|---|---|
| AC-60 | run 1: admin adds `Dune` | run 2 of `./start.sh`: `login admin`, `list` | `No books are registered` | E-3 | E |
| AC-61 | stdin is a pipe | app runs | no prompt characters on stdout | A-1 | E |
| AC-62 | stdin closes mid-session, user logged in | — | exit code 0, no extra output | A-19 | E |
| AC-63 | `./start.sh` run | install and build happen | stdout contains only app output | A-21 | E |
| AC-64 | the project directory after a full run | list files | no new data files outside `node_modules/` and `dist/` | E-3, SEC-5 | E |
| AC-68 | David logged in | `exit` | `Goodbye, David!`; the handler reports exit requested | A-19 | U |
| AC-69 | logged out | `exit` | no output; exit requested | A-19 | U |
| AC-70 | piped `login David`, `exit`, `login Emma` | app runs | stdout ends with `Goodbye, David!`; `login Emma` is not executed; exit code 0 | A-19 | I, E |
| AC-65 | Node 18 runtime | T-E2E-1 replay against `node dist/main.js` | output equals `expected`. Runs in the CI matrix (Node 18, 20, 22, 24, 26) and locally with `npx --yes -p node@18 -- node dist/main.js` | A-15 | E |

## 5. Invariant tests (T-INV)

`assertInvariants(library)` checks INV-1…INV-6 (`engineering-plan.md` section 4). Called after every operation in the `Library` unit tests, and by a seeded random-sequence test: 500 random commands from 5 users over 4 titles, invariants checked after each. INV-7 is covered by snapshotting state before each failing operation and comparing after.

## 6. Coverage map

| Evaluation aspect (S1-7) | Tests |
|---|---|
| 1 Authentication and user management | AC-1…AC-8 |
| 2 Business logic | AC-10…AC-21, T-SPEC-1 |
| 3 State management | AC-14, AC-18, AC-34, T-INV |
| 4 Queue management (FIFO) | AC-30…AC-41 |
| 5 Data consistency | T-INV, AC-12, AC-31 |
| 6 Edge cases and error handling | AC-4…AC-7, AC-15…AC-17, AC-19, AC-20, AC-50…AC-59, AC-66, AC-67 |
| 7 Session and data isolation | AC-60…AC-65, AC-68…AC-70 |
| 8 Code structure | not tested; reviewed against `engineering-plan.md` section 2 |
| 9 Testing | this plan |

## 7. Not automated

- TTY prompt appearance (A-22), and `exit` and Ctrl+D ending the process when stdin is a TTY (A-19): checked with `script -q /dev/null node dist/main.js`, since Vitest has no TTY.
- Running `start.sh` in the grader's image (Java + Node + Dart): not available. AC-65 covers the Node 18 minimum.
