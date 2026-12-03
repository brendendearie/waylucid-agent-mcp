import type { ToolKind } from "./ToolPlate.tsx";

export type Role = "viewer" | "operator" | "supervisor";

export type Tool = {
  name: string;
  title?: string;
  description?: string;
  annotations?: Record<string, unknown>;
  inputSchema?: unknown;
};

export type Catalog = {
  role: Role;
  principal: { id: string; name: string; email: string; role: Role };
  label: string;
  tools: Tool[];
};

export type Desk = {
  contacts: Array<{ id: string; name: string; company: string; status: string }>;
  cases: Array<{
    id: string;
    title: string;
    status: string;
    priority: string;
    contactId: string;
    hiddenInternalNoteCount?: number;
    internalNotes?: unknown[];
  }>;
  tasks: Array<{ id: string; title: string; status: string; caseId: string }>;
};

export type Trace = {
  utterance: string;
  role: Role;
  plan: { planner: string; rationale: string; calls: Array<{ tool: string; arguments: Record<string, unknown> }> };
  steps: Array<{ name: string; arguments: Record<string, unknown>; isError?: boolean; text: string }>;
  denied: string[];
  outcome: "completed" | "blocked" | "failed";
  issue?: { code: string; message: string };
  awaitingConfirmation?: Array<{ tool: string; arguments: Record<string, unknown> }>;
  confirmations?: Array<{ message: string; approved: boolean }>;
};

export type EvalReport = {
  passed: number;
  failed: number;
  results: Array<{ id: string; title: string; pass: boolean }>;
};

export const ROLES: Role[] = ["viewer", "operator", "supervisor"];

export async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path} failed (${response.status})`);
  return (await response.json()) as T;
}

export async function postJson<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${path} failed (${response.status})`);
  return (await response.json()) as T;
}

export function kindOf(annotations?: Record<string, unknown>): ToolKind {
  if (annotations?.destructiveHint === true) return "destructive";
  return annotations?.readOnlyHint === true ? "read" : "write";
}

export function kindsOf(catalog: Catalog | null): Map<string, ToolKind> {
  return new Map((catalog?.tools ?? []).map((tool) => [tool.name, kindOf(tool.annotations)]));
}
