# Security scope

This is a local, single-user, fictional-data simulator. The public role selector demonstrates enforcement **after a role is chosen**; it does not establish who the caller is.

## Regression coverage

- Direct calls to tools absent from a role's catalog.
- Fields outside a role's schema and internal-note leakage.
- Malformed plans, unsafe placeholder dependencies, ambiguous lookups.
- Invalid roles, malformed JSON, excessive bodies, invalid Host and cross-origin requests.
- Requests whose wording must not accidentally turn a read into a write.
- Role-scoped catalogs, resource lists, and resource bodies marked `cacheScope: "private"` with `ttlMs: 0` on protocol revision 2026-07-28, so a shared intermediary is never told it may cache one role's view for another.
- Confirmation challenges that are declined, missing, forged, expired, replayed, or presented for a different tool, argument set, or caller.
- Credentials, personal contact details, and machine paths in any file that would be published.
- The real playground process: it must open no hot-reload socket beside its loopback listener, and must refuse a hot-reload connection from a browser origin without the page token or addressed to another host name.
- Interface source that references another origin, so the playground stays usable offline and tells no third party it was opened.

## Reporting a vulnerability

Report it privately through this repository's Security tab using GitHub private vulnerability reporting. Please do not open a public issue for an undisclosed vulnerability. Include the affected file or command, the role involved, and the smallest reproduction you have.

## Trust boundaries

The playground uses loopback binding and Host/Origin validation. These reduce accidental network exposure and browser-origin attacks. They do not prevent another process/user on the same machine selecting supervisor. Do not tunnel, reverse-proxy, or deploy this development server.

The playground process opens one listening socket, on loopback. Hot reload shares that socket. Until the December 2026 update it did not: with Vite 8.4 in middleware mode, the hot-reload WebSocket listened on port 24678 on every interface even with `hmr: false`. The fix attaches hot reload to the loopback listener, and `tests/server.test.ts` starts the real process and fails if the second socket comes back. A browser page needs Vite's per-page token and an allowed host name to connect to the hot-reload channel. A local process that sends no `Origin` header can connect without the token; that is Vite's design, it is the same local trust the paragraph above describes, and the channel carries file-change notices, not desk data.

The interface bundles its fonts and requests nothing from another origin.

MCP schemas and server registration enforce the chosen role. Annotations such as `destructiveHint` are only hints, so the five tools that carry one are also gated in code. Each answers with a prompt and a signed challenge, and runs only when the same caller repeats the same tool and arguments with that challenge and an accepted answer. An answer sent without a challenge is ignored, and a challenge can be redeemed once within five minutes.

That proves the host answered a server-issued prompt for one exact action. It does not prove a person read the prompt: a production host must put it in front of one. The signing key and the list of spent challenges live in one process, so several instances would need a shared secret and a shared store. Plan validation cannot prove that an arbitrary live-model action faithfully reflects user intent; production hosts must add scoped authority as appropriate.

Provider calls are opt-in and use environment credentials. Never put secrets in prompts, fixtures, screenshots, or logs. Do not use customer data.

No verified identity, tenant isolation, durable audit log, transaction rollback, rate limiting, public hosting, or general prompt-injection defense is provided. Passing tests establish only the exercised behaviors.

For real deployments, follow the [MCP security guidance](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices) and design authentication/resource authorization for the actual system. [Protocol revision notes](PROTOCOL.md) list what this reference does and does not implement from the 2026-07-28 revision.

## Keeping the repository public-safe

`tests/public-safety.test.ts` scans every publishable file for credential formats, non-fictional email addresses, phone numbers, street addresses, tax identifiers, and machine paths. It reports the file, line, and rule, never the matched text, because CI logs are public too. Seed data uses the reserved `.example` domain.

Names that are sensitive because of who they are, such as clients or internal systems, must not be listed in a public file. Put them in an untracked `.public-denylist.local` file, one term per line. The same test then checks for them locally and is skipped in CI, where the file does not exist.
