<p align="center">
  <img src="docs/assets/hero.png" width="100%" alt="WayLucid Agent MCP. An isometric plate of fifteen tool blocks drawn for the operator role: eleven advertised tools as blocks whose height shows how consequential they are, and four withheld tools as flat dashed outlines. Beside it, three role rows: viewer with 7 tools, operator with 11, supervisor with 15.">
</p>

# WayLucid Agent MCP

**A permission-aware MCP server and agent harness. Each role sees only its own tools, the whole plan is validated before the first call runs, and any action that changes or closes a record waits for a signed confirmation.**

[![Verify reference](https://github.com/brendendearie/waylucid-agent-mcp/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/brendendearie/waylucid-agent-mcp/actions/workflows/ci.yml)
[![MCP SDK 2.4](https://img.shields.io/badge/MCP%20SDK-2.4-ffb23e?style=flat-square&labelColor=0a0806)](package.json)
[![MCP revision 2026-07-28](https://img.shields.io/badge/MCP%20revision-2026--07--28-ffb23e?style=flat-square&labelColor=0a0806)](docs/PROTOCOL.md)
[![Node.js 22 and 24](https://img.shields.io/badge/Node.js-22%20%7C%2024-ffb23e?style=flat-square&labelColor=0a0806)](.github/workflows/ci.yml)
[![TypeScript 7](https://img.shields.io/badge/TypeScript-7-ffb23e?style=flat-square&labelColor=0a0806)](tsconfig.json)
[![License: MIT](https://img.shields.io/badge/License-MIT-ffb23e?style=flat-square&labelColor=0a0806)](LICENSE)

Harborline is a fictional operations desk built to make agent boundaries visible. It combines a real MCP server, role-scoped tools, a deterministic agent harness, optional OpenAI and Anthropic planners, an interactive React playground, and repeatable regression evidence.

**[209 automated tests](docs/VERIFICATION.md) · 22/22 eval scenarios · 85/85 assertions · zero known vulnerabilities at the recorded audit · the test, eval, tool, and dependency counts on this page are compared with a fresh run by `pnpm check`**

Built by **[Brenden Dearie](https://www.linkedin.com/in/brendendearie/)** · [GitHub](https://github.com/brendendearie)

## See the boundary

The same request completes for an operator and stops before the first call for a viewer. Result bodies are omitted here:

```text
$ pnpm agent --role operator --demo
role=operator  planner=mock  outcome=completed
ok  contacts.list
ok  cases.create
ok  tasks.create

$ pnpm agent --role viewer --demo
role=viewer  planner=mock  outcome=blocked
denied (not advertised): cases.create, tasks.create
TOOL_NOT_ALLOWED: Dropped cases.create, tasks.create because role=viewer does not advertise them. No part of this workflow will execute.
```

A supervisor is allowed to resolve a case, and the plan still stops until it is approved:

```text
$ pnpm agent --role supervisor "resolve cs_webhook"
role=supervisor  planner=mock  outcome=blocked
confirmation required: cases.resolve
CONFIRMATION_REQUIRED: cases.resolve would change or close an existing record. Approve the plan to continue. No part of this workflow has executed.

$ pnpm agent --role supervisor --approve "resolve cs_webhook"
role=supervisor  planner=mock  outcome=completed
confirmed: Confirm cases.resolve as supervisor: {"case_id":"cs_webhook","resolution_code":"done","resolution_summary":"Resolved by explicit supervisor demo command."}
ok  cases.get
ok  cases.resolve
```

That behavior is enforced across discovery, input schemas, dispatch, result redaction, whole-plan validation, and confirmation. The enforcement lives in code at each boundary.

## The playground

`pnpm playground` opens the desk at http://127.0.0.1:43123. Five scenario cards each set a role, load a request, and run it against the live desk, so the main behaviors are one click away.

![The playground as operator after scenario S-01. Left: an isometric plate of the tool catalog with 11 of 15 tools advertised and a list of tool contracts tagged read, write, or destructive. Center: the agent harness with a solid outcome bar reading completed, 3 executed of 3 planned. Right: the desk snapshot with the new case and task.](docs/assets/playground-operator.png)

| Card | Role | Request | Result |
| --- | --- | --- | --- |
| S-01 Operator files the case | operator | Maya's webhook is failing. Open a P1 case and a follow-up task to confirm they are sending the current signing secret. | Completed in three calls: lookup, case, linked task |
| S-02 Viewer is refused | viewer | The same request | Blocked before the first call; the write tools are not advertised |
| S-03 Negation does not write | operator | Do not open a case for Maya | Blocked; a permitted write is still the wrong action |
| S-04 A read stays read-only | viewer | list follow-up tasks | Completed with one read, despite the phrase "follow-up" |
| S-05 Resolve waits for approval | supervisor | resolve cs_webhook | Stops and lists the plan; runs only after "Approve and run" |

![The playground as supervisor after scenario S-05. The outcome box is dashed and hatched and reads blocked, 0 executed of 2 planned, with the reason CONFIRMATION_REQUIRED. Below it a confirmation panel lists the two planned calls, marks cases.resolve for confirmation, and offers an Approve and run button.](docs/assets/playground-confirmation.png)

The interface uses one hue. State is carried by form, so nothing depends on telling two colors apart: a solid bar is completed, a dashed and hatched box is blocked, a double rule is failed, and a tool the role cannot see is a flat dashed outline. In the catalog plate, block height is consequence: reads are low, writes are taller, and tools that change or close a record are tallest. Three schemes ship with it, and each reads the same way.

![The playground header and scenario deck in three schemes: amber, phosphor green, and ice blue.](docs/assets/schemes.png)

The fonts are bundled with the app. The playground requests nothing from another origin, and it opens one listening socket, on loopback. The banner, the architecture figure, and the screenshots on this page are captured from the running playground by `pnpm capture`, which fails if the interface logs a warning, overflows at phone width, or reaches for another origin.

## What it demonstrates

| Control | Executable behavior | Evidence |
| --- | --- | --- |
| Role-scoped discovery | Viewer, operator, and supervisor receive different MCP tool catalogs (viewer 7, operator 11, supervisor 15) | Catalog and direct forbidden-call tests |
| Least-privilege inputs | Tool schemas remove fields a role cannot write; operator cannot submit supervisor-only tags | Schema rejection plus unchanged-state assertions |
| Whole-plan preflight | Every planned call is validated before any call executes | Malformed later steps prevent earlier writes |
| Safe result binding | A lookup must return exactly one record before a dependent write can use its ID | Missing and ambiguous lookup regressions |
| Data redaction | Internal note bodies are only returned to supervisors | Protocol and snapshot tests |
| Failure containment | Execution stops after the first runtime error and reports remaining skipped steps | Dependency and repeated-action fixtures |
| Confirmation for consequential actions | 5 of 15 tools wait for confirmation. Each answers with a signed challenge first and runs only when the same caller repeats the same call with that challenge and an accepted answer | Declined, forged, expired, replayed, and re-targeted challenge tests with unchanged-state assertions |
| Private catalogs on the stateless revision | On protocol 2026-07-28, role-scoped catalogs and resources are marked private with zero TTL and listed in a stable order | Protocol-revision tests over real round trips |
| Local transport guards | The playground binds one loopback socket and validates Host, Origin, role headers, and body size | Real HTTP and Streamable HTTP MCP tests, plus a test that starts the real process and probes its sockets |
| Auditable output | Human-readable transcripts, JSON traces, JUnit, and eval reports use explicit outcomes | CLI and CI artifact checks |
| Public-safety gate | Every publishable file is scanned for credential formats, personal contact details, and machine paths | Planted-sample tests plus a full-tree scan |
| Figures that cannot drift | Test, eval, tool, and dependency counts quoted here are compared with a fresh run | `pnpm figures`, part of `pnpm check` and CI |

## Architecture

![Request path in eight stages: request, plan, validate, bind, dispatch, confirm, store, trace. A role-scoped MCP catalog feeds the planner with advertised tools only and is checked again at dispatch. Invalid, forbidden, missing, or ambiguous plans end in a dashed and hatched box, blocked before execution. A runtime error ends in a double-ruled box, failed, with later calls skipped. A declined, forged, or expired confirmation ends in a dashed box, not confirmed, with the record unchanged. Store and trace end in a solid bar, completed.](docs/assets/architecture.png)

Authorization and intent are checked separately. A role may be allowed to create a case while a particular request, such as "Do not open a case for Maya," must still produce no write.

<details>
<summary>The same path as a Mermaid graph</summary>

```mermaid
flowchart LR
  U[User request] --> P[Deterministic or opt-in LLM planner]
  R[Viewer / Operator / Supervisor] --> C[Role-scoped MCP catalog]
  C --> P
  P --> V[Validate the complete plan]
  V --> B[Resolve exact-one bindings]
  B --> M[MCP dispatch + strict schemas]
  C --> M
  M --> S[In-memory ops store]
  M -->|changes or closes a record| Q[Signed confirmation challenge]
  Q -->|same call, accepted answer| S
  Q -->|declined, forged, or expired| H
  S --> T[Redacted result + execution trace]
  V -->|invalid or forbidden| H[Blocked before execution]
  B -->|missing or ambiguous| H
  M -->|runtime error| X[Stop remaining calls]
```

</details>

## Quick start

Requires **Node 22.12+ on the 22.x line, Node 24.x, or Node 26+**, plus **pnpm 11.19.0**. The default demo needs no database, account, or API key.

```sh
git clone https://github.com/brendendearie/waylucid-agent-mcp.git
cd waylucid-agent-mcp
pnpm install --frozen-lockfile
pnpm check
pnpm playground
```

Open **http://127.0.0.1:43123** and work through the scenario cards from S-01 to S-05, then run the eval panel.

The playground uses fictional data and a local role simulator. See the [security scope](docs/SECURITY.md) before adapting it to another system.

## Try the failure modes

```sh
# Successful three-call workflow with a machine-readable trace.
pnpm agent --role operator --demo --json

# Forbidden workflow; exits nonzero and performs no calls.
pnpm agent --role viewer --demo

# Read-only despite the phrase "follow-up".
pnpm agent --role viewer "list follow-up tasks"

# Conservative refusal; state remains unchanged.
pnpm agent "Do not open a case for Maya"

# Changes an existing record: stops before the first call until approved.
pnpm agent --role supervisor "resolve cs_webhook"
pnpm agent --role supervisor --approve "resolve cs_webhook"

# Inspect exactly what a role can discover.
pnpm tools --role viewer --json

# Run the deterministic behavioral suite.
pnpm eval
pnpm eval --json
```

Use `pnpm agent --help` for supported options. Unknown, duplicate, and conflicting options are rejected before planning. Blocked and failed JSON runs preserve nonzero exit codes for automation.

## Permission matrix

| Capability | Viewer | Operator | Supervisor |
| --- | :---: | :---: | :---: |
| Discover and call contact/case/task reads | ✓ | ✓ | ✓ |
| Create cases and tasks; complete tasks | ✗ | ✓ | ✓ |
| Update case title, description, and priority | ✗ | ✓ | ✓ |
| Update case tags | ✗ | ✗ | ✓ |
| Assign or resolve cases; add internal notes; change contact status | ✗ | ✗ | ✓ |
| Read internal note bodies | ✗ | ✗ | ✓ |
| Reset the demo desk | ✗ | ✗ | ✓ |

Five tools change or close an existing record: `cases.update`, `cases.assign`, `cases.resolve`, `tasks.complete`, and `contacts.update_status`. Every role that has one must also confirm each call. See [protocol revision notes](docs/PROTOCOL.md).

All demo data is shared within one playground process and disappears when it stops. Separate CLI runs start from the seed.

## Verification

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test       # includes real stdio and Streamable HTTP MCP round trips
pnpm eval       # deterministic planner and permission regressions
pnpm figures    # compares the numbers quoted in the docs with this run
pnpm build      # compiles the React playground
pnpm audit
```

`pnpm check` runs typecheck, test, eval, figures, and build in that order. The current local run, recorded in the [verification record](docs/VERIFICATION.md):

- **209 tests across 16 files**, including protocol, transport, permission, confirmation, CLI, state-invariance, protocol-revision, process-level socket, documentation, and public-safety checks.
- **22/22 deterministic eval scenarios and 85/85 assertions** covering catalogs, writes, denials, confirmation, redaction, ambiguity, negation, and runtime conflicts.
- **A frozen 165-package dependency graph** and zero known vulnerabilities at the recorded audit.
- **A scripted browser walkthrough** at desktop and 390px phone width, with no horizontal page overflow, console warnings, or requests to another origin.

Hosted CI runs the same gates on four targets for every push and pull request: Windows and Linux with Node 22 and 24. It uploads JUnit and JSON eval artifacts for each job. The verification record links the most recent hosted receipt, names the changes that have not had one yet, and lists what was not verified.

## Connect an MCP host

Run `pnpm mcp` as a stdio command from the repository directory. Set `WAYLUCID_ROLE` to `viewer`, `operator`, or `supervisor`; start with `viewer` for a read-only catalog. Protocol traffic stays on stdout and diagnostics go to stderr.

The five confirmed tools answer with an elicitation prompt. A host has to answer it for those tools to run; this was exercised with the SDK client, not with third-party host interfaces.

The playground also exposes Streamable HTTP at `/mcp`. Its `x-waylucid-role` header selects a demo role. Missing HTTP roles default to viewer and invalid roles are rejected.

## Optional live planning

The planner defaults to `mock`, even when provider keys exist in the environment. Live planning requires an explicit provider:

```sh
# Choose one provider and export its matching API key.
WAYLUCID_LLM=openai pnpm agent "list open cases"
WAYLUCID_LLM=anthropic pnpm agent "list open cases"
```

Model and environment options are documented in [`.env.example`](.env.example). Live providers receive the request and advertised tool catalog; their returned plan still passes through the same local validation and execution boundaries. The browser playground always uses the deterministic planner.

## Design scope

- The role selector demonstrates authorization after a role is chosen; it does not verify identity.
- The store is in memory and has no tenancy, durable audit log, rate limiting, or distributed concurrency.
- A later runtime failure stops subsequent calls but does not roll back earlier successful writes.
- The planner is one-shot. Deterministic evals establish the checked behaviors, not general model accuracy.
- Confirmation proves the host answered a server-issued prompt for one exact action. It cannot prove a person read it, and production actions still need scoped credentials.

## Documentation

| Read | For |
| --- | --- |
| [Design decisions](docs/DESIGN.md) | The tradeoff behind each control, the visual language, and the production work left out |
| [Security scope](docs/SECURITY.md) | Trust boundaries, what the local guards do and do not cover, and how to report a vulnerability |
| [Protocol revision notes](docs/PROTOCOL.md) | What is exercised on MCP 2026-07-28, how confirmation uses the multi round-trip pattern, and what is not implemented |
| [Demo walkthrough](docs/DEMO.md) | A five-minute path through the playground with the questions worth asking |
| [Verification record](docs/VERIFICATION.md) | Dated, command-by-command evidence and an explicit list of what was not verified |
| [Changelog](CHANGELOG.md) | Dated changes, newest first |
| [Contributing](CONTRIBUTING.md) | The rules for changing roles, schemas, and claims |

## Code map

| Start here | Why it matters |
| --- | --- |
| [`src/mcp/tools.ts`](src/mcp/tools.ts) | Role-specific tool registration, schemas, annotations, and redaction |
| [`src/mcp/confirm.ts`](src/mcp/confirm.ts) | Signed, single-use, action-bound confirmation challenges |
| [`src/auth.ts`](src/auth.ts) | Permission matrix and fictional principals |
| [`src/harness/validation.ts`](src/harness/validation.ts) | Whole-plan schema and dependency validation |
| [`src/harness/run.ts`](src/harness/run.ts) | Binding, execution, failure handling, and traces |
| [`src/eval/run.ts`](src/eval/run.ts) | Executable behavioral expectations |
| [`src/web/`](src/web/) | Loopback playground and HTTP boundary |
| [`playground/src/`](playground/src/) | The interface, the catalog plate, and the figures on this page |
| [`scripts/`](scripts/) | Figure checks and image capture |
| [`tests/`](tests/) | Protocol, permission, adversarial, CLI, and transport evidence |
