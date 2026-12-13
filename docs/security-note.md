# Security Note: Library Management CLI

Scope: a single-process, in-memory CLI started by `start.sh` on the grader's machine. No network listener, no files written, no secrets. The threats are input handling, the build/install step, and the confidentiality of the brief.

## 1. Assets and trust boundaries

| Asset | Where | Boundary |
|---|---|---|
| Library state (books, loans, waitlists, users) | process memory | stdin → parser |
| Grader's terminal | stdout | app output → terminal |
| Grader's machine during `npm ci` | `node_modules/`, install scripts | npm registry → local disk |
| The S1 brief | project root PDF | local disk → git remote |

## 2. Findings and controls

| ID | Risk | Control | Test |
|---|---|---|---|
| SEC-1 | **No authentication.** Anyone who types `login admin` is admin. | Accepted: S1-4 defines login by name only. README states it. Not "fixed" with passwords, which S1 does not ask for and which would break the S1-6 transcript. | — |
| SEC-2 | Privilege by spelling: `Admin`, ` admin `, `admin​` treated as admin. | Admin check is exact equality with `ADMIN_USERNAME` after trimming ASCII whitespace; names with control or zero-width characters are rejected (SEC-3). | AC-7, AC-56 |
| SEC-3 | Terminal escape injection: a title like `\x1b]0;pwned\x07` is echoed back in M-04, M-07 etc. and controls the grader's terminal. | Parser rejects names and titles containing any Unicode control (`\p{Cc}`) or format (`\p{Cf}`) character, and anything over 100 characters (P-12). Double quotes inside a title are allowed (A-5) and are printable, so they are not a risk. | AC-56 |
| SEC-4 | Prototype pollution / key collision: user `__proto__` or title `constructor` used as a plain-object key. | All keyed state uses `Map` / `Set` (`engineering-plan.md` section 3). No `Object` used as a dictionary. | AC-59 |
| SEC-5 | Data leaking between runs (S1-3). | No `fs` writes in `src/`. State lives only in the `Library` instance created in `main.ts`. | AC-60, AC-64 |
| SEC-6 | Supply chain during `start.sh`: `npm ci` runs install scripts from dev dependencies on the grader's machine. | Zero runtime dependencies; three dev dependencies (`typescript`, `@types/node`, `vitest`); lockfile committed; `npm ci` (never `npm install`) so the lockfile is not rewritten. `start.sh` runs `npm ci --ignore-scripts`: verified in T1 that `tsc` and Vitest work without esbuild's postinstall. | T1 check |
| SEC-7 | Code execution from input. | No `eval`, `Function`, `child_process` or shell in `src/`. Input is only split and compared. | code review |
| SEC-8 | Confidentiality: S1-9 forbids publishing the brief. A public GitHub repo with the PDF breaches it. | Add the PDF to `.gitignore` before the first commit. `docs/` paraphrases and quotes S1 (the S1-6 transcript fixture is a verbatim copy). **Owner decision needed:** submit via private repo shared with KMPlus, or .zip, or a public repo without `docs/` and the fixture. | pre-submission check |
| SEC-9 | Denial of service via huge input line. | Lines over 100 characters of argument are rejected before any lookup; readline buffers one line at a time. Process is single-user, so no further limits. | AC-56 |

## 3. Not applicable

Secrets management, transport security, persistence encryption, logging of personal data, multi-tenant isolation: the app has no secrets, no network, no storage and one user at a time.

## 4. Pre-submission checklist

- [ ] `git ls-files` does not include the S1 PDF.
- [ ] `grep -rnE "eval\(|new Function|child_process|writeFile|appendFile" src/` returns nothing.
- [ ] `npm ls --omit=dev` shows no packages.
- [ ] `package-lock.json` committed; `npm audit --omit=dev` clean.
- [ ] SEC-8 submission channel decided and recorded in `ambigous.md` section 4.
