import { advertisedTools, requiresConfirmation, ROLES, TOOL_NAMES } from "../../src/auth.ts";

const WIDTH = 1280;
const HEIGHT = 600;
const STAGE_WIDTH = 132;
const STAGE_GAP = (WIDTH - 80 - STAGE_WIDTH * 8) / 7;
const STAGE_TOP = 232;
const STAGE_HEIGHT = 104;
const OUTCOME_TOP = 420;
const OUTCOME_HEIGHT = 62;

const pad = (value: number) => String(value).padStart(2, "0");
const left = (index: number) => 40 + index * (STAGE_WIDTH + STAGE_GAP);
const middle = (index: number) => left(index) + STAGE_WIDTH / 2;

const STAGES: Array<{ title: string; lines: [string, string] }> = [
  { title: "REQUEST", lines: ["one utterance,", "one chosen role"] },
  { title: "PLAN", lines: ["deterministic or", "opt-in LLM planner"] },
  { title: "VALIDATE", lines: ["the whole plan,", "before any call"] },
  { title: "BIND", lines: ["a lookup returns", "exactly one record"] },
  { title: "DISPATCH", lines: ["MCP call against", "strict schemas"] },
  { title: "CONFIRM", lines: ["signed, single-use", "challenge"] },
  { title: "STORE", lines: ["in-memory", "ops desk"] },
  { title: "TRACE", lines: ["redacted result,", "every step recorded"] },
];

type Form = "blocked" | "failed" | "declined" | "completed";
const OUTCOMES: Array<{ from: number; to: number; form: Form; title: string; detail: string; cause: string }> = [
  { from: 2, to: 3, form: "blocked", title: "BLOCKED BEFORE EXECUTION", detail: "no call has run, state unchanged", cause: "invalid, forbidden, missing or ambiguous" },
  { from: 4, to: 4, form: "failed", title: "FAILED", detail: "later calls skipped", cause: "runtime error" },
  { from: 5, to: 5, form: "declined", title: "NOT CONFIRMED", detail: "record unchanged", cause: "declined, forged, expired" },
  { from: 6, to: 7, form: "completed", title: "COMPLETED", detail: "explicit outcome in every trace", cause: "" },
];

/**
 * The README architecture figure, drawn by the playground so it shares the
 * interface's type and form language. Counts come from the permission matrix
 * in `src/auth.ts`. Open `/?view=architecture` at 1280 by 600.
 */
export function Architecture() {
  const confirmed = TOOL_NAMES.filter((tool) => requiresConfirmation(tool)).length;
  const catalogLeft = left(1);
  const catalogRight = left(4) + STAGE_WIDTH;
  const counts = ROLES.map((role) => `${role}_${pad(advertisedTools(role).length)}`).join("  /  ");

  return (
    <main data-ready="true" className="bg-ground" style={{ width: WIDTH, height: HEIGHT }}>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        width={WIDTH}
        height={HEIGHT}
        role="img"
        aria-label={`Request path. A request is planned against a role-scoped catalog, the whole plan is validated, lookups are bound to exactly one record, calls are dispatched over MCP, ${confirmed} consequential tools wait for a signed confirmation, and the result is stored and traced. Invalid plans are blocked before execution, runtime errors stop the remaining calls, and unconfirmed actions leave the record unchanged.`}
        className="block fill-none stroke-ink font-mono"
      >
        <defs>
          <marker id="arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
            <path d="M0 0.5 L7 4 L0 7.5 Z" className="fill-ink stroke-none" />
          </marker>
          <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" strokeOpacity="0.3" />
          </pattern>
        </defs>

        {/* Header strip */}
        <rect x="40" y="36" width="292" height="34" />
        <text x="54" y="58" className="fill-ink stroke-none text-xs tracking-[0.1em]">
          03_ARCHITECTURE / REQUEST PATH
        </text>
        <text x={WIDTH - 40} y="58" textAnchor="end" className="fill-ink stroke-none text-xs tracking-[0.3em]">
          WAYLUCID / AGENT MCP
        </text>

        {/* Role-scoped catalog, feeding the planner and re-checked at dispatch */}
        <rect x={catalogLeft} y="112" width={catalogRight - catalogLeft} height="52" />
        <rect x={catalogLeft} y="112" width="150" height="52" className="fill-ink stroke-none" />
        <text x={catalogLeft + 14} y="134" className="fill-ground stroke-none text-[11px] font-semibold tracking-[0.1em]">
          ROLE-SCOPED
        </text>
        <text x={catalogLeft + 14} y="151" className="fill-ground stroke-none text-[11px] font-semibold tracking-[0.1em]">
          MCP CATALOG
        </text>
        <text x={catalogLeft + 170} y="143" className="fill-ink stroke-none text-xs tracking-[0.1em] uppercase">
          {counts}
        </text>
        <line x1={middle(1)} y1="164" x2={middle(1)} y2={STAGE_TOP - 4} markerEnd="url(#arrow)" />
        <text x={middle(1) + 10} y="203" className="fill-ink stroke-none text-[10px] tracking-[0.06em]">
          advertised tools only
        </text>
        <line x1={middle(4)} y1="164" x2={middle(4)} y2={STAGE_TOP - 4} markerEnd="url(#arrow)" />
        <text x={middle(4) - 10} y="203" textAnchor="end" className="fill-ink stroke-none text-[10px] tracking-[0.06em]">
          checked again at dispatch
        </text>

        {/* Request path */}
        {STAGES.map((stage, index) => (
          <g key={stage.title}>
            <rect x={left(index)} y={STAGE_TOP} width={STAGE_WIDTH} height={STAGE_HEIGHT} />
            <rect x={left(index)} y={STAGE_TOP} width="30" height="20" className="fill-ink stroke-none" />
            <text x={left(index) + 15} y={STAGE_TOP + 14} textAnchor="middle" className="fill-ground stroke-none text-[10px] font-semibold">
              {pad(index + 1)}
            </text>
            <text x={left(index) + 12} y={STAGE_TOP + 50} className="fill-ink stroke-none font-display text-[13px]">
              {stage.title}
            </text>
            {stage.lines.map((line, row) => (
              <text key={line} x={left(index) + 12} y={STAGE_TOP + 72 + row * 14} className="fill-ink stroke-none text-[9.5px]">
                {line}
              </text>
            ))}
            {index < STAGES.length - 1 ? (
              <line
                x1={left(index) + STAGE_WIDTH + 2}
                y1={STAGE_TOP + STAGE_HEIGHT / 2}
                x2={left(index + 1) - 4}
                y2={STAGE_TOP + STAGE_HEIGHT / 2}
                markerEnd="url(#arrow)"
              />
            ) : null}
          </g>
        ))}
        <text x={middle(5)} y={STAGE_TOP - 10} textAnchor="middle" className="fill-ink stroke-none text-[10px] tracking-[0.06em]">
          {pad(confirmed)} of {TOOL_NAMES.length} tools
        </text>

        {/* Where each path ends. State is carried by form, the same way the interface does it. */}
        {OUTCOMES.map((outcome) => {
          const x = left(outcome.from);
          const width = left(outcome.to) + STAGE_WIDTH - x;
          const inverted = outcome.form === "completed";
          return (
            <g key={outcome.title}>
              {Array.from({ length: outcome.to - outcome.from + 1 }, (_, offset) => (
                <line
                  key={offset}
                  x1={middle(outcome.from + offset)}
                  y1={STAGE_TOP + STAGE_HEIGHT + 2}
                  x2={middle(outcome.from + offset)}
                  y2={OUTCOME_TOP - 4}
                  markerEnd="url(#arrow)"
                  strokeDasharray={inverted ? undefined : "4 4"}
                />
              ))}
              {outcome.cause ? (
                <rect
                  x={x + width / 2 - (outcome.cause.length * 6.5 + 14) / 2}
                  y={OUTCOME_TOP - 47}
                  width={outcome.cause.length * 6.5 + 14}
                  height="18"
                  className="fill-ground stroke-none"
                />
              ) : null}
              {outcome.cause ? (
                <text x={x + width / 2} y={OUTCOME_TOP - 34} textAnchor="middle" className="fill-ink stroke-none text-[10px] tracking-[0.04em]">
                  {outcome.cause}
                </text>
              ) : null}
              {outcome.form === "blocked" ? <rect x={x} y={OUTCOME_TOP} width={width} height={OUTCOME_HEIGHT} fill="url(#hatch)" stroke="none" /> : null}
              <rect
                x={x}
                y={OUTCOME_TOP}
                width={width}
                height={OUTCOME_HEIGHT}
                className={inverted ? "fill-ink" : undefined}
                strokeDasharray={outcome.form === "blocked" || outcome.form === "declined" ? "6 4" : undefined}
              />
              {outcome.form === "failed" ? <rect x={x + 4} y={OUTCOME_TOP + 4} width={width - 8} height={OUTCOME_HEIGHT - 8} /> : null}
              <text x={x + 14} y={OUTCOME_TOP + 27} className={`stroke-none text-[11px] font-semibold tracking-[0.1em] ${inverted ? "fill-ground" : "fill-ink"}`}>
                {outcome.title}
              </text>
              <text x={x + 14} y={OUTCOME_TOP + 45} className={`stroke-none text-[9.5px] ${inverted ? "fill-ground" : "fill-ink"}`}>
                {outcome.detail}
              </text>
            </g>
          );
        })}

        {/* Footer */}
        <line x1="40" y1="528" x2={WIDTH - 40} y2="528" />
        {Array.from({ length: 31 }, (_, tick) => (
          <line key={tick} x1={40 + tick * 40} y1="528" x2={40 + tick * 40} y2="536" />
        ))}
        <text x="40" y="566" className="fill-ink stroke-none text-[10px] tracking-[0.1em]">
          FORM, NOT COLOR: SOLID = COMPLETED / DASHED + HATCH = BLOCKED / DOUBLE RULE = FAILED / DASHED = NOT CONFIRMED
        </text>
        <text x={WIDTH - 40} y="566" textAnchor="end" className="fill-ink stroke-none text-[10px] tracking-[0.1em]">
          AUTHORIZATION AND INTENT ARE CHECKED SEPARATELY
        </text>
      </svg>
    </main>
  );
}
