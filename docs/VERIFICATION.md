# Local verification record

Recorded December 1, 2026, America/Phoenix. Environment: Linux, Node 22.23.5, pnpm 11.19.0, MCP SDK 2.4.0, and Chrome for Testing 158 driven by playwright-core 1.65.1 for the browser rows. The table records a local run on Linux. Windows and Node 24 were covered by hosted CI the next day; see the hosted receipt below. The test totals were measured again on December 3, 2026, after a bound on tool input size and its boundary test merged to `main`.

| Gate | Observed result |
| --- | --- |
| `pnpm install --frozen-lockfile` | Passed; 165 lockfile packages |
| `pnpm audit` | No known vulnerabilities found |
| `pnpm typecheck` | Passed |
| `pnpm test` | 210 tests across 16 files passed; 1 skipped |
| `pnpm eval` | 22/22 fixtures, 85/85 assertions passed |
| `pnpm eval --json` | Standalone JSON parsed successfully |
| `pnpm figures` | Every count quoted in the README and in this record matched the run. With stale numbers in place it failed and named each one |
| `pnpm build` | Playground production assets compiled |
| JUnit reporter used by CI | 211 test cases reported, XML report emitted |
| `pnpm agent --role supervisor "resolve cs_webhook"` | Blocked with `CONFIRMATION_REQUIRED`, no calls, nonzero exit |
| The same command with `--approve` | Completed; transcript records the approved prompt |
| `pnpm capture` | Six README images written from the running playground. No console warnings, page errors, requests to another origin, unnamed or undersized controls, or horizontal overflow at 1440px, 1200px, or 390px |
| Listening sockets of the playground process | One, on 127.0.0.1. Before the fix the same check showed a second socket on port 24678 on every interface |
| Hot-reload upgrade probes | 400 for a browser origin without the page token and for another host name; 101 for a local process that sends no `Origin` header |
| Keyboard pass, one-off script | 27 controls on the desk, each with a name; Tab reaches the scheme, role, and scenario controls in order with a 2px focus outline; a scenario card runs from Enter |
| Contrast, computed from the scheme colors | Faintest text 6.5:1 amber, 8.6:1 phosphor, 7.1:1 ice. Faintest control border 3.4:1, 4.3:1, 3.7:1 |
| Mutation checks | The contrast, offline, and process-socket tests each failed when the thing they guard was broken on purpose, and passed again once it was restored |
| Planted credential in `docs/` | `tests/public-safety.test.ts` failed, then passed once the file was removed |
| Planted term in `.public-denylist.local` | The local-denylist check failed and named the denylist entry, not the term |

The skipped test is the local-denylist check. It runs only when the untracked `.public-denylist.local` file exists, so it is skipped in CI by design.

Before this update, `pnpm audit` reported 22 advisories against the September lockfile: 1 critical, 7 high, 11 moderate, and 3 low. Updating the MCP SDK from 2.0.0 to 2.4.0 left 15. Updating vite, vitest, zod, and the transitive `fast-uri` and `source-map-js` cleared the rest.

New in this record: the protocol-revision tests negotiate MCP 2026-07-28 over real client and server round trips and assert private, zero-TTL cache fields and a stable catalog order for every role. The confirmation tests drive the multi round-trip flow by hand and show that a declined, missing, forged, expired, replayed, or re-targeted challenge leaves the desk unchanged. See [protocol revision notes](PROTOCOL.md).

Also new: the README images are captured from the running playground by `pnpm capture`, which doubles as a browser smoke check. `tests/server.test.ts` starts the real playground process and probes its sockets. `tests/docs.test.ts` checks every relative link, the size of each committed figure, text and border contrast in all three schemes, and that the interface source references no other origin. `pnpm figures` compares the counts quoted in the README and in this record with the JUnit report, a fresh eval run, the permission matrix, and the lockfile.

Key negative checks: forbidden tools and fields leave state unchanged; malformed or schema-invalid later calls prevent earlier writes; ambiguous lookups do not choose the first record; conditional/unsupported mutation commands refuse execution; failed runtime dependencies stop subsequent calls; a transport failure cannot masquerade as a permission denial. The CLI rejects unknown, duplicate, and conflicting flags before planning; JSON traces preserve completed/blocked exit statuses. The public-copy and public-safety regressions cover every publishable file.

## Hosted CI receipt

The December update passed all four hosted configurations, Windows and Linux with Node 22 and 24, on each of its three pull-request heads on December 2, 2026:

| Commit | Change | Pull-request run |
| --- | --- | --- |
| `a3a634f` | Dependency audit fixes, private cache scope, public-safety scan | [46968506235](https://github.com/brendendearie/waylucid-agent-mcp/actions/runs/46968506235) |
| `52b87d6` | Confirmation gate | [46968510086](https://github.com/brendendearie/waylucid-agent-mcp/actions/runs/46968510086) |
| `4b49c24` | Loopback fix, interface, captured figures, self-checking docs | [46968516497](https://github.com/brendendearie/waylucid-agent-mcp/actions/runs/46968516497) |

Each job ran frozen install, typecheck, tests, evals, and build. The run for `4b49c24` also ran `pnpm figures` on every target, the first time that step ran on Windows. The commit that added this table changed only documentation and is not listed in it.

The September receipt is for commit `6239570`, which passed all four hosted configurations in both its [branch run](https://github.com/brendendearie/waylucid-agent-mcp/actions/runs/35126556408) and [pull-request run](https://github.com/brendendearie/waylucid-agent-mcp/actions/runs/35126561682): Windows and Linux with Node 22 and 24. Each ran frozen install, typecheck, tests, evals, and build, then uploaded verification reports.

## Not verified

Live paid-provider behavior, third-party host GUIs, production security, load/scalability, durable recovery, and customer outcomes were not established by these checks. The confirmation prompt was exercised with the SDK client only, not with a third-party host interface.

The default provider models changed in the December update, and the OpenAI request now sends `max_completion_tokens` and no `temperature`. Those requests were not exercised against a live key.

The restyled interface was exercised in Chrome only. Firefox, Safari, and screen readers were not tested, and `pnpm capture` was not run on Windows or with Edge. The README badges are served by shields.io and were not rendered during this run.

The current reference retains earlier successful writes after a later runtime failure. It does not claim transactional rollback. Schema validation is not a general test of user intent for a live model.

## Earlier record: September 16, 2026

Environment: Windows, Node 22.14.0, pnpm 11.19.0, MCP SDK 2.0.0. A local run, not a hosted CI result.

| Gate | Observed result |
| --- | --- |
| `pnpm install --frozen-lockfile` | Passed; 173 lockfile entries passed configured supply-chain policies |
| `pnpm audit` | No known vulnerabilities found after updating Ajv to 8.18.0 |
| `pnpm typecheck` | Passed |
| `pnpm test` | 125 tests across 11 files passed |
| `pnpm eval` | 18/18 fixtures, 66/66 assertions passed |
| `pnpm eval --json` | Standalone JSON parsed successfully |
| `pnpm build` | Playground production assets compiled |
| JUnit reporter used by CI | 125 tests passed and XML report emitted |
| Browser walkthrough | Operator three-step creation, viewer denial, read-only task probe, supervisor reset, 18/18 eval panel |
| Responsive check | 390px viewport has no horizontal page overflow after layout fix |
| Final desktop browser console | No warnings or errors |

The screenshot in README is from the actual local playground with fictional records. It is not a design mockup. Browser walkthroughs were interactive verification, not a committed automated UI test suite.
