# Changelog

Dated entries, newest first. Each claim here is backed by a command recorded in the [verification record](docs/VERIFICATION.md).

## Unreleased

### 2026-12-03: test timeout for subprocess tests

- README and verification figures updated to 210 tests across 16 files after the tool input bound and its boundary test (#7) merged to `main`. `pnpm figures` reported the stale counts.
- Raised the Vitest timeout from the 5 second default to 30 seconds. Two tests that start a CLI subprocess timed out once on the Windows, Node 24 runner at 5.3 and 5.5 seconds; the same code had passed there at 1.3 and 2.2 seconds the day before. No test was changed, skipped, or removed.

### 2026-12-02: hosted receipts

- The verification record links the hosted CI runs for the December changes: all four targets passed on each of the three pull-request heads.

### 2026-12-01: interface, figures, and self-checking docs

Added

- A restyled playground: one hue on near-black in three schemes, with state carried by form. A solid bar is completed, a dashed and hatched box is blocked, a double rule is failed.
- A scenario deck of five one-click runs, and an isometric catalog plate drawn from the permission matrix: block height is consequence, and a tool withheld from the role is a flat dashed outline.
- A README banner, architecture figure, and screenshots captured from the running playground by `pnpm capture`. The script fails on a console warning, a page error, a request to another origin, horizontal overflow, or a control that is unnamed or shorter than 44px.
- `pnpm figures`, part of `pnpm check` and CI. It fails when the README or the verification record quotes a test, eval, tool, or dependency count this checkout does not produce.
- `tests/docs.test.ts`: 8 tests for relative links, figure sizes, contrast in every scheme, and interface source that references another origin.

Security

- Fonts are installed from npm and bundled. The interface no longer loads a stylesheet or font from another origin.

Changed

- The confirmation panel lists the whole plan and marks the calls that need confirmation.
- Public copy and interface strings use no em dashes, and a test enforces it. The demo sentence now reads as two sentences; the planner accepts a period, colon, comma, semicolon, hyphen, or dash between them.
- The read-only probe button is now scenario card S-04.
- `pnpm check` writes `test-results.xml` and runs `pnpm figures` before the build.
- Three development dependencies: `@fontsource/michroma`, `@fontsource/ibm-plex-mono`, and `playwright-core`, which drives an installed browser and downloads none.
- README figures updated to 209 tests across 16 files and a 165-package lockfile.

### 2026-12-01: loopback-only playground

Security

- The playground process now opens one listening socket, on loopback. With Vite 8.4 in middleware mode, the hot-reload WebSocket had been listening on port 24678 on every interface even with `hmr: false`. Hot reload is now attached to the loopback listener.
- Added `tests/server.test.ts`: 4 tests that start the real playground process, check that no second socket is opened, and check that a hot-reload connection is refused from a browser origin without the page token or for another host name.
- README figures updated to 192 tests across 15 files.

### 2026-12-01: confirmation gate

Added

- Application-enforced confirmation for the five tools that change or close an existing record: `cases.update`, `cases.assign`, `cases.resolve`, `tasks.complete`, and `contacts.update_status`. Each answers `input_required` with a prompt and a signed, single-use challenge, on the multi round-trip pattern of MCP revision 2026-07-28. The server stores nothing while a prompt is pending.
- `tests/confirmation.test.ts`: 34 tests. A declined, missing, forged, expired, replayed, or re-targeted challenge leaves the desk unchanged, and the set of confirmed tools must equal the set advertised as destructive.
- Four eval scenarios, for 22 in total and 85 assertions.
- `pnpm agent --approve`, an `approve` field on the playground API, and an "Approve and run" step in the playground.

Changed

- A plan that contains a confirmed tool no longer starts without approval. It stops before its first call, including its reads, and reports `CONFIRMATION_REQUIRED`.
- Sessions decline every prompt unless given an explicit policy, so existing tests and fixtures that run a confirmed tool now approve explicitly.
- README figures updated to 188 tests across 14 files.

### 2026-12-01: public safety and currency

Security

- Cleared every advisory `pnpm audit` reported against the September lockfile: 22 in total, including 1 critical and 7 high. MCP SDK 2.0.0 to 2.4.0, vite 8.3.0 to 8.4.0, vitest 5.0.0 to 5.1.2, zod 4.6.5 to 4.6.7, and the transitive `fast-uri` and `source-map-js`. The audit now reports no known vulnerabilities.
- Added `tests/public-safety.test.ts`. It scans every publishable file for credential formats, non-fictional email addresses, phone numbers, street addresses, tax identifiers, and machine paths, and reports the location without echoing the match. Sixteen planted samples prove each rule fires.
- Added an optional, untracked `.public-denylist.local` for names that must never appear in public files and must not be listed in a public file either.
- Documented a private vulnerability reporting path.

Protocol

- Role-scoped catalogs, resource lists, and resource bodies now state `cacheScope: "private"` and `ttlMs: 0` explicitly for MCP revision 2026-07-28.
- Added `tests/protocol-revision.test.ts`: negotiated revision, private cache fields for every role, stable catalog order, and isolation of concurrent callers on one store.
- Added [protocol revision notes](docs/PROTOCOL.md), including what is not implemented.

Changed

- Default planner models are now `gpt-6.2-sol` and `claude-sonnet-5-5`. The OpenAI request sends `max_completion_tokens` and no longer sends `temperature`. Not exercised against a live key.
- Security guidance link points at the 2026-07-28 documentation.
- README figures updated to 152 tests across 13 files and a 162-package lockfile at that commit.

## 0.1.0: 2026-09-16

- First public release: permission-aware MCP server, role-scoped tools, whole-plan validation, deterministic harness, optional OpenAI and Anthropic planners, React playground, 125 tests, and 18 eval scenarios.
- Hardened permission boundaries and added reproducible verification with hosted CI on Windows and Linux, Node 22 and 24.
