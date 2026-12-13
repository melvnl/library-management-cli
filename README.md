# Library Management CLI

[![CI](https://github.com/melvnl/library-management-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/melvnl/library-management-cli/actions/workflows/ci.yml)

An interactive command-line library: users log in by name, borrow and return books, and join a first-in-first-out waitlist for borrowed books. `admin` adds books. Written in TypeScript for Node.js ≥ 18, with no runtime dependencies. All state is in memory, so every run starts empty.

## Run

```bash
./start.sh
```

`start.sh` installs dev dependencies (`npm ci`), compiles TypeScript to `dist/`, and starts the app. Install and build output go to stderr, so stdout carries only the app's output. Requires Node.js 18 or later with npm. Leave with `exit`, Ctrl+D, or at the end of piped input.

```
$ login admin
Hello, admin!
You have access to library management.
$ add "1984"
Book "1984" has been added to the library.
$ logout
Goodbye, admin!
$ login David
Hello, David!
You don't have any books borrowed yet.
$ borrow "1984"
You borrowed "1984".
$ list
1. 1984 (borrowed)
```

## Commands

| Command | Who | Does |
|---|---|---|
| `login <name>` | logged out | Logs in, creating the user if the name is new. Prints the user's borrowed books and waitlist positions. |
| `logout` | logged in | Ends the session. |
| `add "<book_name>"` | `admin` | Adds a book (one copy per title). |
| `list` | logged in | Lists all books in the order they were added, each `available` or `borrowed`. |
| `borrow "<book_name>"` | logged in | Borrows an available book. |
| `return "<book_name>"` | logged in | Returns a book you borrowed. If others are waiting, it goes to waitlist position 1 instead of becoming available. |
| `waitlist "<book_name>"` | logged in | Joins the queue for a borrowed book and prints your position. If the book is available, you borrow it right away. |
| `status` | logged in | Shows your borrowed books and waitlist positions. |
| `exit` | anyone | Ends the program. If you are logged in, prints `Goodbye, <name>!` first. |

### Argument syntax

Book names are written in double quotes and user names without, as in the brief's examples. The parser applies one rule to every argument: if it starts and ends with `"`, exactly that outer pair is removed and any inner quotes are kept.

| Input | Argument |
|---|---|
| `add "The Great Gatsby"` or `add The Great Gatsby` | `The Great Gatsby` |
| `add "The Book of "Why""` | `The Book of "Why"` |
| `login David` or `login "Mary Jane"` | `David`, `Mary Jane` |
| `add "Why` (no closing quote), `add ""` | usage error |

Names and titles are case-sensitive, 1–100 characters, and may not contain control characters. Command words are lowercase.

## Design decisions

The brief leaves some behavior open. Each case was decided before implementation and recorded with its alternatives in [`docs/ambigous.md`](docs/ambigous.md) section 4. The ones that change visible behavior:

- **Output matches the brief byte for byte**, including the three messages without a final period (`No books are registered`, `You got the book "…" from your waitlist`, `Sorry, you didn't borrow "…"`).
- **A waitlisted book is handed over at the next login.** The returned book is `reserved` for position 1, `list` shows it as `borrowed`, and the remaining positions move up. At that user's next login, `You got the book "…" from your waitlist` replaces the `Hello` line, as in the brief.
- **The prompt `$ ` appears only in a terminal.** When input is piped, the app writes output lines only and skips blank lines and `#` lines, so the brief's transcript can be replayed as-is.
- **Every command except `login` and `exit` requires a login.** `login` while logged in is refused; log out first.
- **`exit` is an addition to the brief's commands**, for leaving a terminal session. It ends the program with code 0, saying `Goodbye, <name>!` if someone is logged in; anything typed after it is ignored.
- **`admin` is a regular user who can also `add`.** The brief restricts only `add`, so admin can borrow too. Only the exact name `admin` is admin.
- **Duplicate actions are refused with a message and change nothing:** adding an existing title, borrowing a book you hold, joining a queue twice, or queueing for your own book.

## Project structure

```
start.sh                  install → build → run (install/build output on stderr)
src/
  main.ts                 wires stdin/stdout to the REPL
  cli/                    input and output
    repl.ts               line reading, TTY-only prompt, skips blank and # lines
    parser.ts             line → Command, argument rule, input validation
    commands.ts           Command and ParseResult types
    command-handler.ts    session (who is logged in), access checks, calls the Library
    messages.ts           every user-visible string
  domain/                 library rules, no text and no I/O
    library.ts            catalog, borrow/return, waitlists, claims at login
    book.ts               Book and its state: available | borrowed | reserved
    outcomes.ts           result types returned by Library methods
test/
  unit/                   Library, parser, command handler
  integration/            brief's transcript replayed through the REPL in-process
  e2e/                    built app and start.sh run as real processes
  support/                invariant checker, transcript loader
  fixtures/               the brief's transcript, verbatim
docs/                     requirements, decisions, engineering plan, test plan, security note
```

Dependencies point one way: `main → cli → domain`. The domain returns typed outcomes (`{ kind: "notAvailable" }`), and `messages.ts` turns them into text, so wording changes never touch the rules. Commands are a discriminated union with exhaustive `switch` statements: adding a command without handling it is a compile error.

**One source of truth for state.** Each book holds its state and its waitlist. A user's borrowed books and positions are computed from the books, never stored a second time, so they cannot disagree. Seven invariants (`docs/engineering-plan.md` section 4) are checked after every operation in the tests, for example "an available book has an empty waitlist" and "a failed operation changes nothing".

User-supplied names are keys in `Map` and `Set`, never in plain objects, so a user called `__proto__` is an ordinary user.

## Tests

```bash
npm test             # builds, then runs all 123 tests
npm run test:unit    # unit tests only
npm run typecheck    # tsc --noEmit over src and test
```

| Layer | Files | Covers |
|---|---|---|
| Unit | `test/unit/*.test.ts` | Each acceptance criterion by ID (`AC-34: returning a book with a waitlist reserves it…`), every output string, parsing edge cases, and 5 seeded runs of 500 random operations with all invariants checked after each step |
| Integration | `test/integration/spec-transcript.test.ts` | The brief's transcript replayed whole, command by command, and with its `#` and blank lines |
| End-to-end | `test/e2e/*.test.ts` | `start.sh` in a temporary copy of the project: transcript output byte-identical on stdout, a second run starts empty, no data files written |

CI runs type checking and the full suite on Node 18, 20, 22, 24 and 26.

## Documentation

| File | Contents |
|---|---|
| [`docs/product-requirement.md`](docs/product-requirement.md) | Requirements extracted from the brief, domain model, exact output strings |
| [`docs/ambigous.md`](docs/ambigous.md) | Open questions, options, and the decision taken for each |
| [`docs/engineering-plan.md`](docs/engineering-plan.md) | Architecture, data model, invariants, task list |
| [`docs/testing-plan.md`](docs/testing-plan.md) | Acceptance criteria and test layers |
| [`docs/security-note.md`](docs/security-note.md) | Risks and controls, e.g. terminal escape injection, install scripts |

Login has no password: the brief defines login by name only, so anyone can type `login admin`.
