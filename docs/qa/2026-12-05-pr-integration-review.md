# PR integration review — 2026-12-05

## Scope and source

The user authorized publishing QA evidence and using the existing GitHub bypass capability to merge PRs #94, #91 and #92 after fixing review findings. PR #89 is excluded and remains draft.

- #94: head `ab043ccbf62c5e56157863231de7f24cc9299fed`, merged as `3e9459d381340208bb209af48071b25cb8a05371`.
- #91: original head `b35fce8e08626510fffd268ca5d20e339cdfcd75`; integration commit `24c6134` updates main and preserves both status entries. Merged as `ed709f0cadc4c8c2932c2484e6e5e36307b08d5c`.
- #92: original head `1a2b1e95b26f356d1db566e68f5dace3d447af22`, integrated with main `ed709f0` and the regression patch accompanying this report.

## Findings addressed in #92

1. Successful Community/Tutor/live-Tutor/Practice/Demo registration fixtures used the old payload. They now explicitly send current Terms/Privacy versions imported from the existing legal constants. Missing/stale-consent rejection remains enforced and tested.
2. Direct SQL Community fixture accounts lacked the newly required username. Each now receives a unique synthetic handle without changing ordinary-user preservation assertions.
3. Identity restart assertions expected only the v1 placement after the suite also created v2. Restart verification now replays both submissions and requires exactly those two stored attempt IDs.

No application consent validation, migration, or learner behavior was weakened to accommodate old fixtures.

## Verification

Node 24 on Windows; PostgreSQL 17 and Mailpit ran in dedicated task-owned containers bound to loopback. Tests created and removed their own uniquely named databases. The configured presenter database and pre-existing containers were untouched.

| Check | Result |
| --- | --- |
| #94 local workspace typecheck and unit tests | Passed; 68 tests |
| #91 updated-main workspace typecheck and unit tests | Passed; 68 tests |
| #91 PR CI | Passed, run 47470792248 |
| #94 post-merge CI | Passed, run 47470706547 |
| #91 post-merge CI | Passed, run 47471006678 |
| Integrated #92 workspace typecheck, Prisma validation, backend build, unit tests and Android export | Passed; 84 unit tests |
| Identity HTTP/PostgreSQL | 151 checks passed; consent rejection, username/profile, placement v1/v2 replay and backend restart |
| Community HTTP/PostgreSQL/Mailpit | 174 checks passed; migration, ownership, concurrent wallet/poll/board operations, actual local SMTP, PostgreSQL/backend restart and persisted Mailpit inbox |
| Tutor HTTP/PostgreSQL | 146 checks passed; synthetic HTTP gateway, consent matrix, concurrent mutations, ownership, export and backend restart |
| Seed acceptance | 139 checks passed; fresh migrations, repeat seed and ordinary-user preservation |
| Practice mobile service with real HTTP/PostgreSQL | 56 checks passed |
| Seeded Demo integration | 83 checks passed |

The six HTTP suites total 749 successful checks. Practice and Demo ran against a separate seeded database with a local backend; only test-created accounts/data were used. Their test database was removed afterward.

The first Identity run exposed the outdated placement assertion. The first Community restart attempt exposed a test-environment problem: Docker reassigned automatically allocated host ports after restart. The test containers were recreated with explicit stable ports and Community then passed with actual container restarts. No readiness workaround or product change was retained for that setup failure.

## Remaining acceptance

- No new native-device or full-screen Figma acceptance was performed during this integration review. Issues #67/#74/#75 remain pending their scoped acceptance; technical merge is not visual sign-off.
- The live-Tutor fixture was updated and syntax checked; this review did not make a new external LLM inference. Tutor HTTP acceptance uses a controlled synthetic gateway.
- #89 remains draft with its existing schema/export/seed conflicts and acceptance work. It was not modified or merged.
- Raw logs, token-bearing output, environment files, generated bundles/APKs and database volumes are excluded from this report and commit.
