# Changelog

Dated entries, newest first. Each claim here is backed by a command recorded in the [verification record](docs/VERIFICATION.md).

## Unreleased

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
