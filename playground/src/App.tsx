import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { TOOL_NAMES } from "../../src/auth.ts";
import { DEMO_UTTERANCE } from "../../src/harness/planner.ts";
import { getJson, kindOf, kindsOf, postJson, ROLES, type Catalog, type Desk, type EvalReport, type Role, type Trace } from "./api.ts";
import { ToolPlate } from "./ToolPlate.tsx";
import { Button, Empty, Leader, Panel, Tag } from "./ui.tsx";

type Scenario = { code: string; title: string; role: Role; utterance: string; expect: string };

/** Each card sets a role, loads an utterance, and runs it against the live desk. */
const SCENARIOS: Scenario[] = [
  { code: "S-01", title: "Operator files the case", role: "operator", utterance: DEMO_UTTERANCE, expect: "completed" },
  { code: "S-02", title: "Viewer is refused", role: "viewer", utterance: DEMO_UTTERANCE, expect: "blocked" },
  { code: "S-03", title: "Negation does not write", role: "operator", utterance: "Do not open a case for Maya", expect: "blocked" },
  { code: "S-04", title: "A read stays read-only", role: "viewer", utterance: "list follow-up tasks", expect: "completed" },
  { code: "S-05", title: "Resolve waits for approval", role: "supervisor", utterance: "resolve cs_webhook", expect: "confirmation" },
];

const SCHEMES = [
  { id: "amber", label: "Amber", hue: "#ffb23e" },
  { id: "phosphor", label: "Phosphor", hue: "#4bff7a" },
  { id: "ice", label: "Ice", hue: "#8fd3ff" },
] as const;
type SchemeId = (typeof SCHEMES)[number]["id"];
const SCHEME_KEY = "waylucid.scheme";

function storedScheme(): SchemeId {
  try {
    const value = window.localStorage.getItem(SCHEME_KEY);
    return SCHEMES.some((scheme) => scheme.id === value) ? (value as SchemeId) : "amber";
  } catch {
    return "amber";
  }
}

type Busy = "catalog" | "run" | "eval" | "reset" | null;

export default function App() {
  const [role, setRole] = useState<Role>("operator");
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [desk, setDesk] = useState<Desk | null>(null);
  const [utterance, setUtterance] = useState(DEMO_UTTERANCE);
  const [trace, setTrace] = useState<Trace | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [evalReport, setEvalReport] = useState<EvalReport | null>(null);
  const [busy, setBusy] = useState<Busy>("catalog");
  const [error, setError] = useState<string | null>(null);
  const [scheme, setScheme] = useState<SchemeId>(storedScheme);

  useEffect(() => {
    document.documentElement.dataset.scheme = scheme;
    try {
      window.localStorage.setItem(SCHEME_KEY, scheme);
    } catch {
      // The scheme still applies for this visit.
    }
  }, [scheme]);

  /** Loads one role's catalog and desk together so the two can never disagree. */
  const loadRole = useCallback(async (next: Role) => {
    const [nextCatalog, nextDesk] = await Promise.all([
      getJson<Catalog>(`/api/catalog?role=${next}`),
      getJson<{ desk: Desk }>(`/api/desk?role=${next}`),
    ]);
    setRole(next);
    setCatalog(nextCatalog);
    setDesk(nextDesk.desk);
  }, []);

  const guard = useCallback(async (kind: Exclude<Busy, null>, fallback: string, work: () => Promise<void>) => {
    setBusy(kind);
    setError(null);
    try {
      await work();
    } catch (err) {
      setError(err instanceof Error ? err.message : fallback);
    } finally {
      setBusy(null);
    }
  }, []);

  useEffect(() => {
    void guard("catalog", "Failed to load the desk", () => loadRole("operator"));
  }, [guard, loadRole]);

  const selectRole = (next: Role) => {
    if (next === role) return;
    setTrace(null);
    setActive(null);
    void guard("catalog", "Failed to load the desk", () => loadRole(next));
  };

  /** The role is switched first, then the request runs, so the transcript and the catalog always match. */
  const execute = (nextRole: Role, text: string, approve: boolean) =>
    guard("run", "Agent run failed", async () => {
      if (nextRole !== role || !catalog) await loadRole(nextRole);
      const body = await postJson<{ trace: Trace; desk: Desk }>("/api/agent", { utterance: text, role: nextRole, approve });
      setTrace(body.trace);
      setDesk(body.desk);
    });

  const runScenario = (scenario: Scenario) => {
    setActive(scenario.code);
    setUtterance(scenario.utterance);
    setTrace(null);
    void execute(scenario.role, scenario.utterance, false);
  };

  const reset = () =>
    guard("reset", "Reset failed", async () => {
      setTrace(null);
      setActive(null);
      const body = await postJson<{ desk: Desk }>(`/api/reset?role=${role}`, {});
      setDesk(body.desk);
    });

  const runEval = () =>
    guard("eval", "Eval failed", async () => {
      setEvalReport(await getJson<EvalReport>("/api/eval"));
    });

  const kinds = useMemo(() => kindsOf(catalog), [catalog]);
  const withheld = TOOL_NAMES.length - kinds.size;
  const pad = (value: number) => String(value).padStart(2, "0");

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="m-0 text-[11px] tracking-[0.42em] uppercase">WayLucid / Harborline</p>
          <h1 className="glow mt-2 mb-0 font-display text-3xl leading-tight font-normal sm:text-4xl">OPS DESK</h1>
          <p className="mt-2 mb-0 max-w-[64ch] text-xs leading-5 text-ink/80">
            Permission-aware MCP tools for contacts, cases, and tasks. Inspect the contract, run a plan, and see where
            execution stops. Fictional data, local role simulator, no authentication.
          </p>
        </div>
        <div className="flex flex-col items-start gap-3 lg:items-end">
          <div role="group" aria-label="Color scheme" className="flex items-center gap-1 text-[11px] tracking-[0.12em] uppercase">
            <span className="mr-2 text-ink/75">Scheme</span>
            {SCHEMES.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={scheme === option.id}
                onClick={() => setScheme(option.id)}
                className={`flex min-h-11 cursor-pointer items-center gap-2 border px-2 uppercase ${scheme === option.id ? "border-ink" : "border-transparent hover:border-ink/50"}`}
              >
                <span aria-hidden="true" className="h-2.5 w-2.5" style={{ background: option.hue }} />
                {option.label}
              </button>
            ))}
          </div>
          <div role="group" aria-label="Role" className="flex flex-col border border-ink text-xs tracking-[0.1em] uppercase sm:flex-row">
            <span className="flex items-center border-b border-ink px-3 py-2 sm:border-b-0">Editing current role:</span>
            <div className="flex">
              {ROLES.map((value) => (
                <button
                  key={value}
                  type="button"
                  disabled={busy !== null}
                  aria-pressed={role === value}
                  onClick={() => selectRole(value)}
                  className={`min-h-11 flex-1 cursor-pointer border-l border-ink px-3 uppercase first:border-l-0 disabled:cursor-not-allowed sm:first:border-l ${
                    role === value ? "bg-ink font-semibold text-ground" : "hover:bg-ink/10"
                  }`}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <div aria-hidden="true" className="ruler mt-5 mb-6" />

      {error ? (
        <div role="alert" className="hatch mb-5 border-2 border-dashed border-ink px-3 py-2 text-xs">
          {error}
        </div>
      ) : null}

      <section aria-label="Scenario deck" className="mb-6">
        <Leader left="Scenario deck" right={`${pad(SCENARIOS.length)} one-click runs against the live desk`} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {SCENARIOS.map((scenario) => (
            <button
              key={scenario.code}
              type="button"
              disabled={busy !== null}
              aria-pressed={active === scenario.code}
              aria-label={`${scenario.code}: ${scenario.title}. Role ${scenario.role}. Expect ${scenario.expect}.`}
              onClick={() => runScenario(scenario)}
              className={`flex min-h-[104px] min-w-0 cursor-pointer flex-col gap-2 border border-ink p-3 text-left disabled:cursor-not-allowed ${
                active === scenario.code ? "bg-ink text-ground" : "hover:bg-ink/10"
              }`}
            >
              <span className="flex justify-between gap-2 text-[11px] tracking-[0.12em] uppercase">
                <span>{scenario.code}</span>
                <span>{scenario.role}</span>
              </span>
              <span className="text-sm leading-5 font-semibold">{scenario.title}</span>
              <span className="mt-auto text-[11px] tracking-[0.1em] uppercase">Expect: {scenario.expect}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,0.9fr)]">
        <Panel title="Tool catalog" code={catalog ? `${pad(kinds.size)} of ${TOOL_NAMES.length} for ${role}` : "loading"}>
          <ToolPlate tools={TOOL_NAMES} advertised={kinds} role={role} />
          <div className="mt-1 mb-3 flex flex-wrap justify-between gap-x-4 gap-y-1 text-[10px] tracking-[0.12em] text-ink/75 uppercase">
            <span>
              Advertised_{pad(kinds.size)} / Withheld_{pad(withheld)}
            </span>
            <span>Height = consequence</span>
          </div>
          {!catalog ? (
            <p className="m-0 text-xs text-ink/75">Loading catalog</p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {catalog.tools.map((tool) => (
                <li key={tool.name} className="border border-ink/50">
                  <details>
                    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 hover:bg-ink/10 [&::-webkit-details-marker]:hidden">
                      <span className="min-w-0 text-[13px] font-medium break-words">{tool.name}</span>
                      <Tag kind={kindOf(tool.annotations)}>{kindOf(tool.annotations)}</Tag>
                    </summary>
                    <div className="border-t border-ink/50 px-3 py-2">
                      <p className="m-0 text-xs leading-5 text-ink/80">{tool.description}</p>
                      <p className="mt-2 mb-1 text-[10px] tracking-[0.12em] text-ink/75 uppercase">Input contract</p>
                      <pre className="m-0 max-h-52 overflow-auto text-[11px] leading-5">{JSON.stringify(tool.inputSchema, null, 2)}</pre>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 mb-0 text-[11px] leading-5 text-ink/75">
            Select a tool to read its description and input contract.{" "}
            {withheld > 0
              ? `${withheld} tool${withheld === 1 ? " is" : "s are"} not registered for this role, so a direct call fails too.`
              : "Every tool is registered for this role."}
          </p>
        </Panel>

        <Panel title="Agent harness" code="deterministic demo grammar">
          <label htmlFor="utterance" className="mb-2 block text-[11px] tracking-[0.14em] uppercase">
            Utterance
          </label>
          <textarea
            id="utterance"
            value={utterance}
            onChange={(event) => {
              setUtterance(event.target.value);
              setActive(null);
            }}
            rows={4}
            className="w-full resize-y border border-ink bg-ground px-3 py-2 text-sm leading-6 text-ink caret-ink"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="solid" disabled={busy !== null} onClick={() => void execute(role, utterance, false)}>
              {busy === "run" ? (
                <>
                  Running<span className="motion-safe:animate-pulse">_</span>
                </>
              ) : (
                "Run tool path"
              )}
            </Button>
            <Button disabled={busy !== null} onClick={() => setUtterance(DEMO_UTTERANCE)}>
              Load demo
            </Button>
            <Button
              disabled={busy !== null || role !== "supervisor"}
              title={role !== "supervisor" ? "Select supervisor to reset the fictional desk" : "Reset fictional seed data"}
              onClick={() => void reset()}
            >
              Reset seed (supervisor)
            </Button>
          </div>

          {!trace ? (
            <Empty
              title="No transcript yet"
              body="Run a scenario card, or type a request and run it. The same request completes for an operator and stops before the first call for a viewer."
            />
          ) : (
            <div className="mt-4 flex flex-col gap-3">
              <Outcome trace={trace} />
              <p className="m-0 text-xs leading-5 text-ink/80">{trace.plan.rationale}</p>
              {trace.denied.length > 0 ? (
                <p className="m-0 text-xs">
                  <span className="font-semibold uppercase">Denied (not advertised):</span> {trace.denied.join(", ")}
                </p>
              ) : null}
              {trace.awaitingConfirmation?.length ? (
                <div className="border border-ink p-3">
                  <p className="m-0 text-xs font-semibold tracking-[0.12em] uppercase">Confirmation required</p>
                  <p className="mt-1 mb-0 text-xs leading-5 text-ink/80">
                    Nothing has run. Approving runs the whole plan and answers the server&apos;s prompt for each marked call.
                  </p>
                  <ol className="mt-2 mb-0 flex list-none flex-col gap-1.5 p-0">
                    {trace.plan.calls.map((call, index) => (
                      <li key={`${call.tool}-${index}`} className="flex items-start justify-between gap-2 text-[11px] leading-5">
                        <span className="min-w-0 break-words">
                          <span className="font-semibold">
                            {index + 1}. {call.tool}
                          </span>{" "}
                          {JSON.stringify(call.arguments)}
                        </span>
                        {trace.awaitingConfirmation?.some((gated) => gated.tool === call.tool) ? <Tag kind="destructive">confirm</Tag> : null}
                      </li>
                    ))}
                  </ol>
                  <Button variant="solid" className="mt-3" disabled={busy !== null} onClick={() => void execute(trace.role, trace.utterance, true)}>
                    Approve and run
                  </Button>
                </div>
              ) : null}
              {trace.confirmations?.map((record, index) => (
                <p key={`confirmation-${index}`} className="m-0 text-[11px] leading-5 break-words">
                  <span className="font-semibold uppercase">{record.approved ? "Confirmed" : "Declined"}:</span> {record.message}
                </p>
              ))}
              <ol className="m-0 flex list-none flex-col gap-2 p-0">
                {trace.steps.map((step, index) => (
                  <li key={`${step.name}-${index}`} className={`border px-3 py-2 ${step.isError ? "border-dashed border-ink" : "border-ink/50"}`}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium">
                        {index + 1}. {step.name}
                      </span>
                      <Tag kind={step.isError ? "destructive" : "read"}>{step.isError ? "error" : "ok"}</Tag>
                    </div>
                    <pre className="mt-2 mb-0 max-h-40 overflow-auto text-[11px] leading-5 text-ink/75">{step.text}</pre>
                  </li>
                ))}
              </ol>
            </div>
          )}
          <p className="mt-4 mb-0 text-[11px] leading-5 text-ink/75">
            Authorization and intent are checked separately. A permitted write can still be the wrong action.
          </p>
        </Panel>

        <div className="flex min-w-0 flex-col gap-5">
          <Panel title="Desk snapshot" code={catalog?.principal.name ?? "loading"}>
            {!desk ? (
              <p className="m-0 text-xs text-ink/75">Loading seed data</p>
            ) : (
              <div className="flex flex-col gap-4 text-xs">
                <Group title="Contacts">
                  {desk.contacts.map((contact) => (
                    <Row key={contact.id} status={contact.status}>
                      {contact.name}
                      <span className="block text-[11px] text-ink/75">{contact.company}</span>
                    </Row>
                  ))}
                </Group>
                <Group title="Cases">
                  {desk.cases.map((row) => (
                    <Row key={row.id} status={row.status}>
                      {row.title}
                      <span className="block text-[11px] text-ink/75">
                        {row.id} / {row.priority}
                        {row.hiddenInternalNoteCount
                          ? ` / ${row.hiddenInternalNoteCount} hidden note${row.hiddenInternalNoteCount === 1 ? "" : "s"}`
                          : row.internalNotes
                            ? ` / ${row.internalNotes.length} internal`
                            : ""}
                      </span>
                    </Row>
                  ))}
                </Group>
                <Group title="Tasks">
                  {desk.tasks.map((task) => (
                    <Row key={task.id} status={task.status}>
                      {task.title}
                    </Row>
                  ))}
                </Group>
              </div>
            )}
          </Panel>

          <Panel title="Regression evals" code={evalReport ? `${evalReport.passed}/${evalReport.passed + evalReport.failed} passed` : "not run"}>
            <Button disabled={busy !== null} onClick={() => void runEval()}>
              {busy === "eval" ? "Running golden set" : "Run golden set"}
            </Button>
            {!evalReport ? (
              <Empty
                title="Repeatable behavioral checks"
                body="pnpm eval runs the same deterministic fixtures. This is regression evidence, not an LLM accuracy benchmark."
              />
            ) : (
              <ul className="mt-3 mb-0 flex list-none flex-col gap-1 p-0">
                {evalReport.results.map((row) => (
                  <li key={row.id} className="flex items-start justify-between gap-3 text-[11px] leading-5">
                    <span className="min-w-0 break-words text-ink/80">{row.id}</span>
                    <Tag kind={row.pass ? "read" : "destructive"}>{row.pass ? "pass" : "fail"}</Tag>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </section>

      <footer className="mt-6 border-t border-ink pt-3 text-[11px] leading-5 text-ink/80">
        Start with <code className="text-ink">src/mcp/tools.ts</code> (schema narrowing), <code className="text-ink">src/mcp/confirm.ts</code>{" "}
        (confirmation gate), and <code className="text-ink">src/eval/run.ts</code> (golden set), then{" "}
        <code className="text-ink">pnpm agent --demo</code>. MIT. Built by Brenden Dearie.
      </footer>
    </div>
  );
}

/** Completed is a solid bar. Blocked is dashed and hatched. Failed is a double rule. */
function Outcome({ trace }: { trace: Trace }) {
  const counts = `${trace.steps.length} executed / ${trace.plan.calls.length} planned`;
  if (trace.outcome === "completed") {
    return (
      <div role="status" className="bg-ink px-3 py-2 text-ground">
        <p className="m-0 text-xs font-semibold tracking-[0.12em] uppercase">Outcome=completed / {counts}</p>
      </div>
    );
  }
  return (
    <div role="status" className={`hatch border-ink px-3 py-2 ${trace.outcome === "blocked" ? "border-2 border-dashed" : "border-4 border-double"}`}>
      <p className="m-0 text-xs font-semibold tracking-[0.12em] uppercase">
        Outcome={trace.outcome} / {counts}
      </p>
      {trace.issue ? (
        <p className="mt-1 mb-0 text-xs leading-5 break-words">
          {trace.issue.code}: {trace.issue.message}
        </p>
      ) : null}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="mt-0 mb-2 border-b border-ink/50 pb-1 text-[11px] font-semibold tracking-[0.14em] uppercase">{title}</h3>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">{children}</ul>
    </div>
  );
}

function Row({ status, children }: { status: string; children: ReactNode }) {
  return (
    <li className="flex justify-between gap-3">
      <span className="min-w-0 break-words">{children}</span>
      <span className="shrink-0 text-[11px] tracking-[0.1em] text-ink/75 uppercase">{status}</span>
    </li>
  );
}
