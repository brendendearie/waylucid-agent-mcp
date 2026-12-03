# Protocol revision notes

What this reference does on MCP revision [2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/changelog), and the evidence for each statement. Recorded December 1, 2026 against `@modelcontextprotocol/server` and `@modelcontextprotocol/client` 2.4.0.

That revision removed protocol-level sessions and the initialization handshake, so every request stands on its own. It also requires cache fields on list results. Both changes matter to a server whose catalog depends on who is asking.

## What is exercised

| Behavior | Where it lives | Evidence |
| --- | --- | --- |
| Client and server negotiate 2026-07-28 or later | `src/mcp/session.ts` | `tests/protocol-revision.test.ts` |
| The role is resolved on each request, from that request's auth info or `x-waylucid-role` header. No protocol session carries it | `src/mcp/session.ts`, `src/web/api.ts` | `tests/http.test.ts`, `tests/protocol-revision.test.ts` |
| Role-scoped `tools/list`, `resources/list`, and `resources/read` results carry `cacheScope: "private"` and `ttlMs: 0` | `src/mcp/create-server.ts` | `tests/protocol-revision.test.ts` |
| A role's catalog is returned in the same order on every call and every connection | `src/mcp/tools.ts` | `tests/protocol-revision.test.ts` |
| Concurrent callers sharing one store each receive only their own catalog | `src/mcp/session.ts` | `tests/protocol-revision.test.ts` |
| Five tools that change or close a record answer `input_required` with an elicitation prompt and a signed `requestState`, and run only on a matching retry with an accepted answer | `src/mcp/confirm.ts`, `src/mcp/tools.ts` | `tests/confirmation.test.ts` |

## Why the cache fields are pinned

A viewer and a supervisor ask the same `tools/list` question and must get different answers. If a list result were ever marked `public`, a shared intermediary would be allowed to hand one caller's catalog to another. The SDK already defaults to `private` with a zero TTL. This reference states those values explicitly and tests them, so a later caching change cannot loosen them unnoticed.

## How confirmation uses the multi round-trip pattern

The server keeps nothing while a prompt is pending. The challenge it returns in `requestState` is signed with a per-process key and carries a single-use identifier, the tool, the role, and a hash of the arguments. It is bound to the method and the caller, and expires after five minutes. On the retry the server verifies the signature before any handler runs, checks that the tool, role, and argument hash still match, reads the answer, and spends the identifier.

| Attempt | Result |
| --- | --- |
| Answer sent with no challenge | A new prompt; nothing changes |
| Challenge altered or invented | Protocol error `-32602`; nothing changes |
| Valid challenge, different arguments or tool | A new prompt; nothing changes |
| Valid challenge, different caller | Protocol error `-32602`; nothing changes |
| Valid challenge after five minutes | Protocol error `-32602`; nothing changes |
| Valid challenge, declined or cancelled | `CONFIRMATION_DECLINED`; nothing changes |
| Valid challenge, accepted | The action runs once |
| The same challenge again | A new prompt; nothing changes |

The harness adds one step in front of this. A plan containing any of the five tools does not start without approval, so an unapproved workflow cannot run its earlier steps and then stop.

## Not implemented

- OAuth authorization, including Client ID Metadata Documents. The role selector is a local simulator.
- `subscriptions/listen` change notifications.
- The tasks extension.
- OpenTelemetry trace context in `_meta`.

Passing tests establish only the behaviors listed under "What is exercised".
