# Contributing

Keep this repo small enough that someone can read the MCP tool layer in one sitting.

Use fictional data only.

1. Install the pinned pnpm version and run `pnpm install --frozen-lockfile`.
2. Reproduce bugs with failing tests, or state new behavior explicitly.
3. For writes, assert final state as well as the returned result. For denials, assert unchanged state.
4. Run `pnpm check`. Review both successful and rejected paths.
5. Keep documentation claims aligned with executable evidence. `pnpm figures`, which `pnpm check` runs, fails when the README or the verification record quotes a count this checkout does not produce.
6. After an interface change, run `pnpm capture` to regenerate the README images. It drives a locally installed Chrome, or Edge with `--channel msedge`, and fails on a console warning, a request to another origin, horizontal overflow, or an unnamed or undersized control.

Do not commit credentials, real customer records, or invented performance claims. Public copy and interface strings use no em dashes; a test enforces it. Never fix a test by silently broadening a role. New dependencies require a reason; preserve the release-age policy and explicit build-script allowlist.

Changes to roles, schemas, redaction, transports, or plan execution should include a negative regression test. CI must run without model-provider secrets. Live-provider experiments need separate, clearly labeled results.
