export type ToolKind = "read" | "write" | "destructive";

type Point = [number, number];

const COLUMNS = 5;
const HALF_WIDTH = 50;
const HALF_HEIGHT = 25;
const INSET = 0.76;
const ORIGIN_X = 230;
const ORIGIN_Y = 100;
/** Taller blocks are more consequential. */
const HEIGHT: Record<ToolKind, number> = { read: 22, write: 48, destructive: 76 };
const TOP_TINT: Record<ToolKind, number> = { read: 0, write: 0.22, destructive: 0.5 };

const points = (list: Point[]) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

/**
 * An isometric plate with one cell per tool. A tool the current role can call is a
 * block; a tool it cannot see is a flat dashed outline. Names of withheld tools are
 * never rendered, only their count.
 */
export function ToolPlate({ tools, advertised, role }: { tools: readonly string[]; advertised: Map<string, ToolKind>; role: string }) {
  const cells = tools
    .map((name, index) => ({ name, column: index % COLUMNS, row: Math.floor(index / COLUMNS) }))
    .sort((left, right) => left.column + left.row - (right.column + right.row));
  const withheld = tools.length - advertised.size;

  return (
    <svg
      viewBox="70 14 420 300"
      role="img"
      aria-label={`${advertised.size} of ${tools.length} tools are advertised to ${role}. ${withheld} are withheld. Taller blocks are more consequential.`}
      className="block h-auto w-full"
    >
      <g fill="none" stroke="currentColor" strokeWidth="1" strokeOpacity="0.34" strokeDasharray="2 4">
        {cells.map(({ name, column, row }) => {
          const x = ORIGIN_X + (column - row) * HALF_WIDTH;
          const y = ORIGIN_Y + (column + row) * HALF_HEIGHT;
          return <polygon key={name} points={points([[x, y], [x + HALF_WIDTH, y + HALF_HEIGHT], [x, y + 2 * HALF_HEIGHT], [x - HALF_WIDTH, y + HALF_HEIGHT]])} />;
        })}
      </g>
      {cells.map(({ name, column, row }) => {
        const cx = ORIGIN_X + (column - row) * HALF_WIDTH;
        const cy = ORIGIN_Y + (column + row) * HALF_HEIGHT + HALF_HEIGHT;
        const a = HALF_WIDTH * INSET;
        const b = HALF_HEIGHT * INSET;
        const top: Point = [cx, cy - b];
        const right: Point = [cx + a, cy];
        const bottom: Point = [cx, cy + b];
        const left: Point = [cx - a, cy];
        const kind = advertised.get(name);
        if (!kind) {
          return (
            <g key={name} fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="5 4">
              <polygon points={points([top, right, bottom, left])} />
              <line x1={cx - 7} y1={cy} x2={cx + 7} y2={cy} />
            </g>
          );
        }
        const lift = HEIGHT[kind];
        const up = ([x, y]: Point): Point => [x, y - lift];
        const roof = points([up(top), up(right), up(bottom), up(left)]);
        return (
          <g key={name} stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" fill="var(--ground)">
            <title>{`${name} (${kind})`}</title>
            <polygon points={points([left, bottom, up(bottom), up(left)])} />
            <polygon points={points([bottom, right, up(right), up(bottom)])} />
            <polygon points={roof} />
            {TOP_TINT[kind] > 0 ? <polygon points={roof} fill="currentColor" fillOpacity={TOP_TINT[kind]} stroke="none" /> : null}
          </g>
        );
      })}
    </svg>
  );
}
