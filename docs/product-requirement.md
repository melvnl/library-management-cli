# Product Requirements: Library Management CLI

| Field | Value |
|---|---|
| Source (S1) | `Technical Test Library Management CLI - KMPlus Software Engineer 2026.pdf` (project root, not to be committed: see `security-note.md` SEC-8) |
| Issued / deadline | 2026-12-11 / Monday 2026-12-14 14:00 WIB |
| Analyzed | 2026-12-13, with the `prd-analysis` skill |
| Status | Extracted. All ambiguities decided 2026-12-13 (`ambigous.md` section 4); those decisions are binding. |

This file states what S1 says, plus the command syntax decided in A-5 (section 7) and the `exit` command decided in A-19 (not in S1). Every other rule S1 does not state is in `ambigous.md`.

## 1. Inventory

References to the brief use `S1-<section>`: `S1-6` is section 6 of the PDF, `S1-8.2` is item 2 of section 8. References to these docs use `<file> section <n>`.

| Ref | Section | Notes |
|---|---|---|
| S1-1 | Purpose | Evaluation intent: requirements → working app, business rules, edge cases, structure, tests |
| S1-2 | Problem statement | Interactive CLI, `start.sh` in project root |
| S1-3 | Execution environment | Java / Node.js / Dart, internet access, fresh state per run |
| S1-4 | Functional requirements | 8 commands (table) |
| S1-5 | Business rules | S1-5.1 auth/RBAC, S1-5.2 state/inventory, S1-5.3 waitlist |
| S1-6 | Expected output | Integration transcript, 4 users. Output must match exactly. |
| S1-7 | Evaluation criteria | 9 aspects (table) |
| S1-8 | Submission | Language choice, `start.sh`, README, GitHub link or .zip |
| S1-9 | Confidentiality | Do not distribute or publish the document |

## 2. Extracted statements

Types:

- **FR** (functional requirement): something the user can do, a command and what it produces. Becomes a command handler and a happy-path test.
- **BR** (business rule): a rule that decides the outcome of an action, such as ordering, permission or a state change. Enforced in `domain/`; gets the edge-case tests.
- **NFR** (non-functional requirement): a quality of the whole system rather than a feature, such as isolation between runs or exact output. Becomes design rules, invariants and end-to-end tests.
- **C** (constraint): a limit on how the project is built or delivered, such as language, `start.sh`, README or confidentiality. Shapes the toolchain and submission; usually not unit-tested.

An FR says a command exists; a BR says what rule governs it. Statements S1 does not make are not listed here: they are in `ambigous.md`.

| ID | Type | Statement | Source |
|---|---|---|---|
| E-1 | C | The submission includes an executable `start.sh` in the project root that installs dependencies, builds and starts an interactive CLI. | S1-2, S1-8.2 |
| E-2 | C | Language is one of Java, JavaScript/TypeScript on Node.js, or Dart. **Chosen: TypeScript on Node.js.** | S1-3, S1-8.1 |
| E-3 | NFR | Every run of `start.sh` starts with no users, no books and no changes from earlier runs. Nothing is persisted. | S1-3, S1-7.7 |
| E-4 | FR | `login [name]` logs in as `name`; an unknown name is registered within the session. | S1-4, S1-5.1 |
| E-5 | FR | `add [book_name]` adds a book to the library stock. | S1-4 |
| E-6 | BR | Only the user `admin` may run `add`. | S1-4, S1-5.1 |
| E-7 | FR | `list` shows an indexed list of all registered books with status `available` or `borrowed`. | S1-4 |
| E-8 | FR | `borrow [book_name]` lends the book to the logged-in user; it then shows as `borrowed` in `list`. | S1-4 |
| E-9 | FR | `return [book_name]` returns a borrowed book; it becomes available, or goes to the first user on its waitlist. | S1-4 |
| E-10 | FR | `waitlist [book_name]` adds the logged-in user to the chronological waitlist of a book borrowed by another user. | S1-4 |
| E-11 | FR | `status` shows the logged-in user's borrowed books and, if any, their waitlist positions. | S1-4 |
| E-12 | FR | `logout` logs out the current user and returns to an unauthenticated prompt. | S1-4 |
| E-13 | BR | A book's status switches between `available` and `borrowed` immediately on borrow and return. | S1-5.2 |
| E-14 | BR | Illegal operations (unregistered title, borrowing a borrowed book) print a message and change no state. | S1-5.2 |
| E-15 | BR | Waitlist positions are FIFO: position 1, 2, ... in join order. | S1-5.3 |
| E-16 | BR | Returning a book that has a waitlist does not make it available: it is assigned to waitlist position 1. | S1-5.3 |
| E-17 | BR | The assigned user receives the book on their next login. | S1-5.3, S1-6 |
| E-18 | BR | When position 1 is assigned, every remaining waitlist position moves up by one. | S1-5.3, S1-6 |
| E-19 | BR | A book assigned from the waitlist but not yet received shows as `borrowed` in `list`. | S1-6 ("Returning & Dynamic Resolution") |
| E-20 | FR | `login` prints the user's status after the greeting (`admin` gets the management line instead). | S1-6 |
| E-21 | NFR | Output must match the S1-6 transcript character for character. | S1-6 |
| E-22 | NFR | No conflicting or duplicated state between books, users and waitlists. | S1-7.5 |
| E-23 | NFR | Invalid commands, unregistered titles, duplicate actions and unauthorised access are handled. | S1-7.6 |
| E-24 | NFR | Clear separation of responsibilities, readability, ease of extension. | S1-7.8 |
| E-25 | NFR | Automated tests cover the main scenarios. | S1-7.9 |
| E-26 | C | A README explains project structure, design decisions and how to run the tests. | S1-8.3 |
| E-27 | C | Submitted as a GitHub link or .zip before the deadline; the work is the candidate's own and may be discussed in a follow-up. | S1-8.4 to S1-8.6 |
| E-28 | C | The brief is confidential and must not be published. | S1-9 |

## 3. Domain model

**Actors**

| Actor | Capabilities |
|---|---|
| Anonymous (logged out) | `login` and `exit`; every other command prints P-01 (A-6, A-19) |
| Member (any logged-in name except `admin`) | `list`, `borrow`, `return`, `waitlist`, `status`, `logout` |
| Admin (exactly `admin`, A-10) | everything a member can do, plus `add` (A-9) |

**Entities**

| Entity | Identity | Lifecycle |
|---|---|---|
| User | name, case-sensitive (A-10) | registered on first `login`; lives until the process exits |
| Book | title, unique in catalog (A-11) | `available` → `borrowed(by U)` → `available`, or → `reserved(for W)` → `borrowed(by W)` on W's next login |
| Waitlist | one FIFO queue per book | user joins at the tail; head leaves when the book is returned to it |

`reserved` is internal. `list` prints it as `borrowed` (E-19).

**Glossary**

| Term | Meaning |
|---|---|
| Catalog order | order in which `admin` added the books; drives `list` numbering |
| Reserved | returned book assigned to waitlist position 1, not yet received |
| Claim | moving a reserved book to `borrowed` at the reservee's login |

## 4. Output contract (exact strings from S1-6)

`{title}` and `{name}` are inserted verbatim. Trailing punctuation is part of the contract: M-03, M-15 and M-16 have **no** final period in S1.

| ID | Output | When |
|---|---|---|
| M-01 | `Hello, {name}!` | login (not printed when M-15 is printed: A-3) |
| M-02 | `You have access to library management.` | login as `admin` |
| M-03 | `No books are registered` | `list` with empty catalog |
| M-04 | `Book "{title}" has been added to the library.` | `add` success |
| M-05 | `Goodbye, {name}!` | `logout`; `exit` while logged in (A-19) |
| M-06 | `You don't have any books borrowed yet.` | status block, no borrowed books |
| M-07 | `{i}. {title} (available)` / `{i}. {title} (borrowed)` | `list` row, i from 1 in catalog order |
| M-08 | `You borrowed "{title}".` | `borrow` success |
| M-09 | `Your borrowed books:` then `{i}. {title}` rows | status block, ≥1 borrowed book |
| M-10 | `Sorry, "{title}" is not registered.` | `borrow` / `waitlist` (and `return`, A-8) on unknown title |
| M-11 | `Sorry, "{title}" is currently not available.` | `borrow` on a borrowed or reserved book |
| M-12 | `You are added to the wait list of "{title}", your position is {n}.` | `waitlist` success |
| M-13 | `Your wait lists:` then `{i}. {title} - position {n}` rows | status block, ≥1 waitlist entry |
| M-14 | `You returned "{title}".` | `return` success |
| M-15 | `You got the book "{title}" from your waitlist` | login, one line per claimed book |
| M-16 | `Sorry, you didn't borrow "{title}"` | `return` of a registered book the user does not hold |

**Status block** (printed by `status`, and by `login` for non-admin users):

1. M-09 with rows, or M-06 if no borrowed books.
2. M-13 with rows, only if the user is on at least one waitlist.

Messages for cases S1 does not cover are proposed in `ambigous.md` section 3.

## 5. Acceptance transcript

The S1-6 transcript is the primary acceptance test. It is stored verbatim as `test/fixtures/spec-transcript.txt` and replayed by the integration and end-to-end tests (`testing-plan.md` section 3). Lines starting with `$ ` are input; lines starting with `#` and blank lines are section markers; every other line is expected output.

## 6. NFR coverage

| Category | Status | Note |
|---|---|---|
| Performance | n.a. | single user, in-memory, tens of books |
| Availability | n.a. | local process |
| Scalability | n.a. | |
| Security | present, partial | admin restriction (E-6). Login has no password by design: `security-note.md` SEC-1 |
| Privacy | n.a. | user names only, in memory, gone at exit |
| Auditability | missing, accepted | no requirement to log actions |
| Observability | n.a. | stdout is the product |
| Data integrity | present | E-14, E-22; invariants in `engineering-plan.md` section 4 |
| Compatibility | present | must run on the grader's Java/Node/Dart environment; Node version unknown (A-15) |
| Internationalization | n.a. | English output fixed by S1-6 |
| Accessibility | n.a. | plain text CLI |

## 7. Command syntax (decision A-5)

S1-6 writes book names in double quotes (`add "1984"`) and user names without (`login David`). That is the documented convention. The parser applies one rule to every argument:

1. Take the text after the command word and trim whitespace.
2. If it starts **and** ends with `"`, remove exactly that outer pair and trim again. Quotes inside stay literal.
3. Otherwise use the text as typed.
4. Empty result, or a leading `"` with no closing `"` → P-10. Control characters or more than 100 characters → P-12 (A-20).

| Input | Argument |
|---|---|
| `add "The Great Gatsby"` | `The Great Gatsby` |
| `add The Great Gatsby` | `The Great Gatsby` |
| `add "The Book of "Why""` | `The Book of "Why"` |
| `add "  Dune  "` | `Dune` |
| `add "A" "B"` | `A" "B` (commands take one argument, so this is one literal title) |
| `add "Why` | P-10 |
| `login David` / `login "Mary Jane"` | `David` / `Mary Jane` |

Output wraps titles in quotes (M-04: `Book "The Book of "Why"" has been added to the library.`), so a title copied from output, quotes included, can be typed back into `borrow`.
