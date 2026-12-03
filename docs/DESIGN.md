# Design decisions

## Two different failure classes

Authorization asks whether a role may perform an action. Intent handling asks whether that action matches this request. Hiding `cases.resolve` from an operator does nothing to stop an accidental case creation in response to “do not open a case.” Both layers need tests.

| Decision | Benefit | Cost / limitation |
| --- | --- | --- |
| Different tool set per role | Smaller surface; direct forbidden calls fail at dispatch | More catalogs to test; production identity requires a trusted adapter |
| Strict role-specific schemas | Forbidden fields fail visibly instead of being silently discarded | Clients must refresh catalogs when contracts change |
| Narrow deterministic grammar | Reproducible examples and conservative refusals | Not general natural-language understanding |
| Whole-plan validation | A bad later call is caught before earlier writes | Runtime conflicts may still follow successful steps |
| Unambiguous result binding | No arbitrary first-record selection | Zero/multiple matches require clarification |
| Stop on first execution error | No continuation with failed dependencies | No rollback of earlier writes; not an atomic transaction |
| Signed, single-use confirmation challenges | A consequential tool cannot run on a hint, an unprompted answer, or a challenge for another action or caller; nothing is stored while a prompt is pending | Proves the host answered, not that a person read it; spent challenges are tracked in one process |
| In-memory store | Runs without infrastructure | No durability, tenancy, idempotency keys, or distributed concurrency |
| Real MCP clients in tests | Discovery, schemas, transport and results exercised together | Does not prove compatibility with every host UI |

## Visual language

The interface is one hue on near-black, in three schemes: amber, phosphor, and ice. The constraint has a purpose. When color cannot carry state, form has to, and form survives color blindness, a monochrome print, and a screenshot viewed in either GitHub theme.

| Meaning | Form |
| --- | --- |
| Completed | Solid bar |
| Blocked before execution | Dashed border with a diagonal hatch |
| Failed at runtime | Double rule |
| Changes or closes a record | Inverted label |
| Withheld from this role | Flat dashed outline |
| Read, write, or destructive tool | Block height in the catalog plate, low to tall |

| Decision | Benefit | Cost / limitation |
| --- | --- | --- |
| One hue, state by form | Nothing depends on telling two colors apart; every scheme reads the same way | Emphasis is limited to weight, inversion, and line style |
| Figures drawn from the permission matrix | The banner, catalog plate, and architecture figure change when `src/auth.ts` changes | Regenerating the README images needs a local browser |
| Fonts installed from npm and bundled | No request to another origin; works offline | Two development dependencies |
| Scenario cards over a blank prompt | The five behaviors worth seeing are one click each | The cards are fixed; free-form requests still use the narrow demo grammar |

Display type is Michroma and body type is IBM Plex Mono, both under the SIL Open Font License 1.1 and installed through Fontsource. No font file is committed. Tests hold the faintest text at 4.5:1 and the faintest control border at 3:1 against the ground in every scheme; `pnpm capture` checks that every control has a name and is at least 44px tall. The scanline background is static and is removed when the reader asks for more contrast. There is no light theme.

The look borrows from instrument panels, vector displays, and terminal phosphor. Everything here was drawn for this project in SVG and CSS. No existing mark, logo, or artwork is reproduced.

## Interpreting the evidence

Store tests establish domain behavior. Protocol tests include calls absent from the catalog. HTTP tests exercise the local transport. Golden fixtures compare behavior and post-state; inverted fixtures verify that the runner can fail.

No score here estimates LLM accuracy. Provider tests substitute responses. A live-model evaluation would separately record model/version, prompts, catalogs, repeated trials, costs, failures, and human-reviewed outcomes.

## Production work left out

An authenticated adapter must derive identity and scopes from verified credentials. Durable storage needs tenant/record-level authorization, concurrency control, idempotency, audit events, and recovery semantics. The confirmation gate needs a shared signing secret and a shared spent-challenge store before it can run on more than one instance. Rate limits, telemetry, and feedback-driven planning should follow explicit requirements.

The next useful extension is one complete adapter with those boundaries tested.
