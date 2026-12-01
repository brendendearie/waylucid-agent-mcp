import { useEffect, useState } from "react";
import { TOOL_NAMES } from "../../src/auth.ts";
import { getJson, kindsOf, ROLES, type Catalog, type Role } from "./api.ts";
import { ToolPlate } from "./ToolPlate.tsx";

const SHOWN: Role = "operator";
const BLURB: Record<Role, string> = {
  viewer: "read only",
  operator: "opens work",
  supervisor: "assigns, resolves",
};

/**
 * The README banner, rendered by the playground from the live catalogs so its
 * counts cannot drift from the code. Open `/?view=hero` at 1280 by 640.
 */
export function Hero() {
  const [catalogs, setCatalogs] = useState<Record<Role, Catalog> | null>(null);

  useEffect(() => {
    void Promise.all(ROLES.map((role) => getJson<Catalog>(`/api/catalog?role=${role}`))).then((list) => {
      setCatalogs(Object.fromEntries(list.map((catalog) => [catalog.role, catalog])) as Record<Role, Catalog>);
    });
  }, []);

  if (!catalogs) return null;
  const kinds = kindsOf(catalogs[SHOWN]);
  const confirmed = [...kindsOf(catalogs.supervisor).values()].filter((kind) => kind === "destructive").length;
  const pad = (value: number) => String(value).padStart(2, "0");
  const stats: Array<[string, string]> = [
    [pad(TOOL_NAMES.length), "tools"],
    [pad(ROLES.length), "roles"],
    [pad(confirmed), "need confirmation"],
    ["2026-07-28", "MCP revision"],
  ];

  return (
    <main data-ready="true" className="flex h-[640px] w-[1280px] flex-col justify-between overflow-hidden bg-ground px-10 py-9">
      <div className="flex h-[34px] items-stretch justify-between text-xs tracking-[0.1em] uppercase">
        <div className="flex border border-ink">
          <span className="flex items-center px-3.5">Editing current role:</span>
          <span className="flex items-center bg-ink px-3.5 font-semibold text-ground">{SHOWN}</span>
        </div>
        <div className="flex gap-3">
          <span className="flex items-center border border-ink px-3.5">MCP server + agent harness</span>
          <span className="flex items-center border border-ink px-3.5">Harborline reference desk</span>
        </div>
      </div>

      <div className="flex h-[340px] items-center gap-10">
        <div className="relative w-[560px] shrink-0">
          <ToolPlate tools={TOOL_NAMES} advertised={kinds} role={SHOWN} />
          <p className="absolute top-0 right-2 m-0 text-right text-[10px] leading-4 tracking-[0.08em] uppercase">
            02_catalog/{SHOWN}
            <br />
            advertised_{pad(kinds.size)}
            <br />
            withheld_{pad(TOOL_NAMES.length - kinds.size)}
          </p>
          <p className="absolute bottom-0 left-0 m-0 text-[10px] leading-4 tracking-[0.08em] uppercase">
            height = consequence
            <br />
            read / write / destructive
          </p>
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <p className="m-0 text-[13px] leading-[18px] tracking-[0.42em] uppercase">WayLucid</p>
          <h1 className="glow mt-2 mb-0 font-display text-[66px] leading-none font-normal whitespace-nowrap">AGENT MCP</h1>
          <p className="mt-3.5 mb-0 text-[15px] leading-6">
            Permission-aware MCP server and agent harness. The whole plan is validated before the first call runs.
          </p>
          <div className="mt-[18px] flex flex-col gap-1.5 text-[13px] tracking-[0.08em] uppercase">
            {ROLES.map((role, index) => (
              <div key={role} className={`flex h-[38px] items-center border border-ink ${role === SHOWN ? "bg-ink font-semibold text-ground" : ""}`}>
                <span className={`flex h-full w-[38px] items-center justify-center border-r ${role === SHOWN ? "border-ground" : "border-ink"}`}>{pad(index + 1)}</span>
                <span className="flex-1 px-3.5">{role}</span>
                <span className="px-3.5">
                  {pad(catalogs[role].tools.length)} tools / {BLURB[role]}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-[22px]">
        <div aria-hidden="true" className="ruler" />
        <div className="flex items-end justify-between">
          <div className="flex gap-[18px]">
            {stats.map(([value, label]) => (
              <div key={label} className="relative h-14 w-[168px] border border-ink px-3 py-2">
                <span aria-hidden="true" className="absolute -top-[9px] -left-px h-2 w-14 border border-b-0 border-ink" />
                <p className="m-0 text-xl leading-[22px] font-semibold">{value}</p>
                <p className="m-0 text-[10px] leading-4 tracking-[0.1em] uppercase">{label}</p>
              </div>
            ))}
          </div>
          <p className="m-0 text-right text-[11px] leading-[18px] tracking-[0.14em] uppercase">
            Product interface / WayLucid lab
            <br />
            Built by Brenden Dearie / MIT / 2026
          </p>
        </div>
      </div>
    </main>
  );
}
