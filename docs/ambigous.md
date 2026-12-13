# Ambiguities and Decisions

Issues found by the `prd-analysis` pass over S1 (the KMPlus brief). Each has options and a recommendation. All 22 were decided by the owner (the candidate) on 2026-12-13: section 4 records each recommendation next to the decision. **The build follows section 4.** The README lists these decisions under *Design decisions*.

Severity: **Blocking** = two readings produce different output on the grader's run. **Major** = rework or a failed hidden test if wrong. **Minor** = wording or consistency.

Questions marked ✉ were candidates for asking KMPlus; the owner decided them instead.

## 1. Issues

| ID | Severity | Source | Issue | Options | Recommendation |
|---|---|---|---|---|---|
| A-1 ✉ | Blocking | S1-6 | S1-6 shows `$ command` lines followed by output. Unclear whether the grader pipes stdin and compares stdout, or types into a terminal. If the app prints a `$ ` prompt when piped, stdout becomes `$ Hello, admin!`. | (a) Prompt only when stdin is a TTY; never echo input. (b) Always print prompt. (c) Echo `$ {line}` when piped so stdout reproduces the whole transcript. | (a). S1-6 calls only the non-`$` lines "the output the application is expected to produce". In a terminal, the typed command appears after the prompt, so the screen matches S1-6 too. |
| A-2 | Blocking | S1-6 | The transcript contains `# ----` comment lines and blank lines. If the grader pipes the file as-is, each becomes an input line. | (a) Ignore blank lines and lines starting with `#`, print nothing. (b) Treat them as unknown commands. | (a). Costs one check and protects against the most likely way the transcript is replayed. |
| A-3 | Major | S1-6 "Waitlist Claim Interception" | Emma's login prints `You got the book "1984" from your waitlist` **instead of** `Hello, Emma!`. Every other login prints the greeting. Possibly a typo in S1, but S1-6 says output must match. | (a) Claim lines replace the greeting. (b) Print greeting, then claim lines. | (a), matching S1-6 exactly. Note in README that this follows the transcript literally. |
| A-4 | Minor | S1-6 | M-03 `No books are registered`, M-15 `... from your waitlist` and M-16 `Sorry, you didn't borrow "..."` have no final period; all other messages do. | (a) Reproduce exactly. (b) Normalize punctuation. | (a). Exact match is the stated test. |
| A-5 | Major | S1-4, S1-6 | Book names are quoted in S1-6 (`add "1984"`), user names are not (`login David`). Not stated: unquoted titles, multi-word user names, titles containing `"`. | (a) Argument = text inside one pair of double quotes, or else the rest of the line, trimmed. Reject a title containing `"` or an unbalanced quote. (b) Require quotes for titles. | (a). Accepts every S1-6 form plus `borrow 1984` and `login "Mary Jane"`. |
| A-6 | Major | S1-4 `logout` | "Unauthenticated prompt" implies commands need a login, but S1 never says what `list`, `borrow`, `status` etc. do when logged out. | (a) Every command except `login` prints P-01. (b) Allow `list` while logged out. | (a). One rule, no exceptions. |
| A-7 | Major | S1-4 `login` | `login` while another user is logged in is not covered. | (a) Reject with P-02, session unchanged. (b) Implicitly log out the current user, then log in. | (a). Keeps M-05 tied to the explicit `logout` command and avoids silent session switches. |
| A-8 | Minor | S1-5.2, S1-6 | S1-6 shows M-10 for `borrow` and `waitlist` on unknown titles, not for `return`. | (a) `return` on an unknown title prints M-10. (b) Print M-16. | (a). Same rule for every title-taking command. |
| A-9 ✉ | Blocking | S1-4, S1-6 | S1 restricts only `add` to admin. Admin's login prints M-02 and no status block. Unstated: may admin `borrow`, `return`, `waitlist`, `status`? | (a) Admin may do everything a member does, plus `add`. Login prints M-01, M-02 and no status block. (b) Admin is management-only: circulation commands print `Sorry, admin cannot borrow books.` | (a). S1 restricts nothing else, so restricting admin further would be an invented rule. `status` still works for admin. |
| A-10 | Major | S1-4 | Case sensitivity is unstated for user names (`admin` vs `Admin`), titles (`1984` vs `the great gatsby`) and command words (`LOGIN`). | (a) All exact and case-sensitive; command words lowercase only. (b) Case-insensitive lookups that keep the stored spelling. | (a). Only `admin` (exactly) is admin, so `Admin` cannot gain privilege by spelling. Predictable and simple to test. |
| A-11 | Major | S1-4 `add`, S1-7.6 | `add` of an existing title is not covered; "library stock" could mean copies. `list` shows one status per title, so one copy per title. | (a) One copy per title; duplicate `add` prints P-04. (b) Track a copy count. | (a). S1-6 `list` format has no room for copies. |
| A-12 | Major | S1-4 `waitlist` | `waitlist` is defined for a book "currently borrowed by another user". Joining the waitlist of an `available` book is not covered. | (a) Reject with P-06. (b) Accept with position 1. | (a). The user should `borrow` it. |
| A-13 | Major | S1-7.6 "duplicate actions" | Joining the same waitlist twice, or the waitlist of a book you hold. | (a) Already queued: P-07 with current position, no change. Holding it: P-05. (b) Allow duplicates. | (a). A user appears at most once per queue (INV-4). |
| A-14 | Major | S1-7.6 | `borrow` of a book the user already holds. M-11 would be accurate but unhelpful. | (a) P-05. (b) M-11. | (a). |
| A-15 | Major | S1-3 | The grader's Node.js version is not given. | (a) Compile with `tsc` to ES2022 and use only APIs present in Node 18. (b) Assume the current LTS. | (a). Compiled JS has no runtime dependencies and runs on Node ≥ 18. |
| A-16 | Minor | S1-6 | Row order in the status block is unstated. S1-6 only shows cases where catalog order and acquisition order agree. | (a) Catalog order for both borrowed books and waitlists. (b) Acquisition / join order. | (a). Derived from the single catalog, no extra timestamps (E-22). |
| A-17 | Minor | S1-5.3 | A user can have several reserved books at login. | (a) One M-15 line per book, in catalog order, then the status block. | (a). |
| A-18 | Minor | S1-7.6 | Wording for unknown commands, missing arguments and extra arguments is unstated. | (a) P-09 unknown command; P-10 usage for missing or extra arguments. | (a). |
| A-19 | Minor | S1-2 | No exit command is listed. S1-6 ends with Fiona still logged in. | (a) End of input (Ctrl+D, or end of piped file) exits with code 0 and prints nothing. (b) Also add `exit`. | (a). `exit` is not in S1; add it only if the owner wants it. |
| A-20 | Minor | S1-7.6 | Empty names, whitespace-only names, control characters, very long input. | (a) Trim; reject empty with P-10; reject control characters or > 100 characters with P-12. | (a). See `security-note.md` SEC-3. |
| A-21 | Blocking | S1-3, S1-8.2 | `start.sh` installs and builds before running. If `npm ci` / `tsc` output reaches stdout, an output-comparing grader sees it before `Hello, admin!`. | (a) Send install and build output to stderr and read their stdin from `/dev/null`; only the app writes stdout. (b) Install quietly to stdout. | (a). Also stops `npm` from consuming piped transcript input. |
| A-22 | Minor | S1-4 `logout` | TTY prompt text is unstated. | (a) `$ ` when logged out, `{name}$ ` when logged in. (b) `$ ` always. | (b). Matches S1-6; A-1 makes it invisible to a piped grader either way. |

## 2. Contradictions

None found. A-3 is the closest: the claim login breaks the greeting pattern, but no other statement in S1 contradicts it.

## 3. Proposed messages

Used only where S1 gives no wording. Style follows S1: `Sorry, ...` for refusals, titles in double quotes.

| ID | Message | Used by |
|---|---|---|
| P-01 | `Please login first.` | any command except `login` while logged out (A-6), including `logout` |
| P-02 | `Sorry, you are already logged in as {name}. Please logout first.` | `login` while logged in (A-7) |
| P-03 | `Sorry, only admin can add books.` | `add` by a non-admin (E-6) |
| P-04 | `Sorry, "{title}" is already registered.` | duplicate `add` (A-11) |
| P-05 | `Sorry, you already borrowed "{title}".` | `borrow` or `waitlist` of a book the user holds (A-13, A-14) |
| P-06 | `"{title}" is available, so you borrowed it right away.` | `waitlist` on an available book: the user borrows it (A-12) |
| P-07 | `Sorry, you are already on the wait list of "{title}", your position is {n}.` | repeated `waitlist` (A-13) |
| P-09 | `Sorry, "{command}" is not a valid command.` | unknown command (A-18) |
| P-10 | `Usage: {command} {argument}` e.g. `Usage: borrow "<book_name>"`, `Usage: list` | missing or empty argument, unclosed opening quote, argument given to a command that takes none (A-5, A-18, A-20) |
| P-12 | `Sorry, names must be 1-100 characters without control characters.` | invalid name or title (A-20) |

## 4. Owner decisions

Decided by the candidate on 2026-12-13. "Same" means the decision is the recommendation. SEC-* rows are decisions on `security-note.md` findings.

| Issue | Recommendation | Decision |
|---|---|---|
| E-2 | TypeScript on Node.js | Same |
| A-1 | Prompt only when stdin is a TTY; never echo input | Same |
| A-2 | Ignore blank lines and `#` lines silently | Same |
| A-3 | Claim lines (M-15) replace the `Hello` greeting, as in S1-6 | Same |
| A-4 | Reproduce M-03, M-15, M-16 without a final period | Same |
| A-5 | Quoted text or rest of line; reject titles containing `"` | **Changed.** One rule for every argument: if it starts and ends with `"`, strip exactly that outer pair and keep inner quotes literally (`add "The Book of "Why""` → `The Book of "Why"`); otherwise take the rest of the line as typed. Trim whitespace. Empty, or an opening quote with no closing quote → P-10. Documented convention: titles quoted, user names bare. Recorded in README and `product-requirement.md` section 7. |
| A-6 | Every command except `login` needs a login (P-01) | Same |
| A-7 | `login` while logged in is rejected (P-02) | Same |
| A-8 | `return` on an unknown title prints M-10 | Same |
| A-9 | Admin may do everything a member does, plus `add`; login prints M-02, no status block | Same |
| A-10 | Names, titles and command words are exact and case-sensitive | Same |
| A-11 | One copy per title; duplicate `add` prints P-04 | Same |
| A-12 | Reject `waitlist` on an available book | **Changed.** The user borrows the book immediately and P-06 prints `"{title}" is available, so you borrowed it right away.` Safe because an available book always has an empty waitlist (INV-3), so no one is skipped. |
| A-13 | Reject duplicate queue entry (P-07) and queueing for a held book (P-05) | Same |
| A-14 | `borrow` of a book you hold prints P-05 | Same |
| A-15 | Compile to ES2022, Node 18 APIs only | **Refined.** Development runs on Node 26; the grader must be able to run on Node ≥ 18. `engines.node` is `>=18`, and CI runs the full suite on Node 18, 20, 22, 24 and 26 (AC-65). |
| A-16 | Status rows in catalog order | Same |
| A-17 | One M-15 line per claimed book, catalog order, then status block | Same |
| A-18 | P-09 for unknown commands, P-10 for usage errors | Same |
| A-19 | End of input exits with code 0, no `exit` command | **Changed (2026-12-13, after T9).** Keep end of input, and add an `exit` command for terminal users. `exit` works logged in or out, the one exception to A-6. Logged in: prints the logout farewell M-05 `Goodbye, {name}!`, then exits. Logged out: exits silently. Exit code 0 in both cases; input after `exit` is not read. `exit <anything>` → P-10 `Usage: exit`. No new message. |
| A-20 | Trim; 1-100 characters; reject control and format characters (P-12) | Same |
| A-21 | `start.sh` sends install/build output to stderr, stdin from `/dev/null` | Same |
| A-22 | TTY prompt is always `$ ` | Same |
| SEC-8 | Make the GitHub repo private before pushing, since `docs/` and `test/fixtures/spec-transcript.txt` quote S1 | **Changed.** Pushed to the public repo `github.com/melvnl/library-management-cli` as-is on 2026-12-13. The S1 PDF stays untracked (`.gitignore`). |
| SEC-10 | Keep Vitest 3 and accept its dev-only advisories, so tests keep running on Node 18 | Same (2026-12-13). |

## 5. Next step

None open. Implementation follows `engineering-plan.md` section 7 from T1.
