import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { ToolKind } from "./ToolPlate.tsx";

/** A bordered panel with a boxed header strip: title on the left, a short code on the right. */
export function Panel({ title, code, children }: { title: string; code: string; children: ReactNode }) {
  return (
    <section className="min-w-0 border border-ink">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-ink px-3 py-2 text-[11px] tracking-[0.14em] uppercase">
        <h2 className="m-0 text-[11px] font-semibold">{title}</h2>
        <span className="text-ink/75">{code}</span>
      </div>
      <div className="p-3">{children}</div>
    </section>
  );
}

const TAG: Record<ToolKind | "withheld", string> = {
  read: "border-ink/50 text-ink/75",
  write: "border-ink",
  destructive: "border-ink bg-ink text-ground font-semibold",
  withheld: "border-dashed border-ink text-ink/75",
};

/** Kind is told apart by form: thin outline, solid outline, inverted. */
export function Tag({ kind, children }: { kind: ToolKind | "withheld"; children: ReactNode }) {
  return <span className={`shrink-0 border px-1.5 py-0.5 text-[10px] tracking-[0.12em] uppercase ${TAG[kind]}`}>{children}</span>;
}

export function Button({
  variant = "outline",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "solid" | "outline" }) {
  const look = variant === "solid" ? "bg-ink text-ground font-semibold" : "text-ink hover:bg-ink/10";
  return (
    <button
      type="button"
      {...props}
      className={`min-h-11 cursor-pointer border border-ink px-3 py-2 text-xs tracking-[0.1em] uppercase disabled:cursor-not-allowed disabled:opacity-50 ${look} ${className}`}
    />
  );
}

export function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="mt-3 border border-dashed border-ink/60 px-3 py-3">
      <p className="m-0 text-xs font-semibold tracking-[0.1em] uppercase">{title}</p>
      <p className="mt-1 mb-0 text-xs leading-5 text-ink/75">{body}</p>
    </div>
  );
}

/** A dashed rule with a label on each side, used above grouped controls. */
export function Leader({ left, right }: { left: string; right: string }) {
  return (
    <div className="mb-3 flex items-center gap-3 text-[11px] tracking-[0.14em] uppercase">
      <span className="font-semibold">{left}</span>
      <span aria-hidden="true" className="flex-1 border-t border-dashed border-ink/60" />
      <span className="text-ink/75">{right}</span>
    </div>
  );
}
