import { afterEach, describe, expect, it, vi } from "vitest";
import { advertisedTools, requiresConfirmation, ROLES, TOOL_NAMES, type ToolName } from "../src/auth.ts";
import { formatTrace, runAgent } from "../src/harness/run.ts";
import { CONFIRMATION_KEY, CONFIRMATION_TTL_SECONDS } from "../src/mcp/confirm.ts";
import { callTool, listToolCatalog, openOpsSession, type ConfirmationPolicy, type OpsSession } from "../src/mcp/session.ts";
import type { Role } from "../src/ontology.ts";
import { OpsStore } from "../src/store.ts";

/** A valid call for every tool that changes or closes an existing record. */
const CONFIRMED: Array<[ToolName, Role, Record<string, unknown>]> = [
  ["contacts.update_status", "supervisor", { contact_id: "ct_maya", status: "paused" }],
  ["cases.update", "operator", { case_id: "cs_webhook", title: "Changed title" }],
  ["cases.update", "supervisor", { case_id: "cs_webhook", tags: ["escalated"] }],
  ["cases.assign", "supervisor", { case_id: "cs_webhook", assignee_id: "pr_supervisor" }],
  ["cases.resolve", "supervisor", { case_id: "cs_webhook", resolution_code: "fixed", resolution_summary: "A valid resolution" }],
  ["tasks.complete", "operator", { task_id: "tk_retries" }],
];

const RESOLVE = { case_id: "cs_webhook", resolution_code: "fixed", resolution_summary: "A valid resolution" };
const ACCEPT = { [CONFIRMATION_KEY]: { action: "accept", content: { confirm: true } } };
const INVALID_PARAMS = -32602;

/** The neutral shape of a tool call when the caller drives the rounds itself. */
type Round = {
  resultType?: string;
  inputRequests?: Record<string, { method: string; params: { message: string } }>;
  requestState?: string;
  isError?: boolean;
  structuredContent?: { ok: boolean; error?: { code: string } };
};

describe("confirmation gate", () => {
  const sessions: OpsSession[] = [];

  afterEach(async () => {
    vi.restoreAllMocks();
    while (sessions.length) {
      await sessions.pop()?.close();
    }
  });

  async function connect(role: Role, store = new OpsStore(), confirm?: ConfirmationPolicy) {
    const session = await openOpsSession({ role, store, confirm });
    sessions.push(session);
    return { session, store };
  }

  /** One round with no automatic answering: the caller sees the challenge and decides what to send back. */
  async function round(
    session: OpsSession,
    name: ToolName,
    args: Record<string, unknown>,
    retry: { inputResponses?: Record<string, unknown>; requestState?: string } = {},
  ): Promise<Round> {
    const result = await session.client.callTool({ name, arguments: args, ...retry }, { allowInputRequired: true });
    return result as unknown as Round;
  }

  it.each(ROLES)("requires confirmation for exactly the tools %s sees marked destructive", async (role) => {
    const { session } = await connect(role);
    const catalog = await listToolCatalog(session.client);
    expect(catalog.map((tool) => tool.name).sort()).toEqual([...advertisedTools(role)].sort());
    for (const tool of catalog) {
      const name = tool.name as ToolName;
      expect(tool.annotations?.destructiveHint === true, name).toBe(requiresConfirmation(name));
      expect(/requires confirmation/i.test(tool.description ?? ""), name).toBe(requiresConfirmation(name));
    }
  });

  it("covers every confirmed tool in the cases below", () => {
    expect([...new Set(CONFIRMED.map(([tool]) => tool))].sort()).toEqual(TOOL_NAMES.filter(requiresConfirmation).sort());
  });

  it.each(CONFIRMED)("declines %s for %s by default and changes nothing", async (tool, role, args) => {
    const { session, store } = await connect(role);
    const before = store.snapshot("supervisor");

    const result = await callTool(session.client, tool, args);

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({ ok: false, error: { code: "CONFIRMATION_DECLINED" } });
    expect(session.confirmations).toHaveLength(1);
    expect(session.confirmations[0]).toMatchObject({ approved: false });
    expect(session.confirmations[0]!.message).toContain(tool);
    expect(store.snapshot("supervisor")).toEqual(before);
  });

  it.each(CONFIRMED)("runs %s for %s once the prompt is approved", async (tool, role, args) => {
    const { session, store } = await connect(role, new OpsStore(), () => true);
    const before = store.snapshot("supervisor");

    const result = await callTool(session.client, tool, args);

    expect(result.isError).toBe(false);
    expect(session.confirmations).toEqual([{ message: expect.stringContaining(tool), approved: true }]);
    expect(store.snapshot("supervisor")).not.toEqual(before);
  });

  it("shows the approver the tool, the caller, and every argument", async () => {
    const seen: string[] = [];
    const { session } = await connect("supervisor", new OpsStore(), ({ message }) => {
      seen.push(message);
      return false;
    });
    await callTool(session.client, "cases.resolve", RESOLVE);
    expect(seen).toHaveLength(1);
    for (const fragment of ["cases.resolve", "supervisor", "cs_webhook", "fixed", "A valid resolution"]) {
      expect(seen[0]).toContain(fragment);
    }
  });

  it("does not ask before writes that only add a record", async () => {
    const { session, store } = await connect("operator");
    const created = await callTool(session.client, "cases.create", {
      contact_id: "ct_maya", title: "New case", description: "Additive write", priority: "p2",
    });
    expect(created.isError).toBe(false);
    expect(session.confirmations).toEqual([]);
    expect(store.listCases()).toHaveLength(4);
  });

  it("ignores an answer that arrives without a challenge", async () => {
    const { session, store } = await connect("supervisor");
    const before = store.snapshot("supervisor");

    const result = await round(session, "cases.resolve", RESOLVE, { inputResponses: ACCEPT });

    expect(result.resultType).toBe("input_required");
    expect(result.inputRequests?.[CONFIRMATION_KEY]?.method).toBe("elicitation/create");
    expect(typeof result.requestState).toBe("string");
    expect(store.snapshot("supervisor")).toEqual(before);
  });

  it("rejects a tampered challenge at the protocol layer", async () => {
    const { session, store } = await connect("supervisor");
    const before = store.snapshot("supervisor");
    const challenge = await round(session, "cases.resolve", RESOLVE);
    const forged = `${challenge.requestState!.slice(0, -4)}AAAA`;

    await expect(round(session, "cases.resolve", RESOLVE, { inputResponses: ACCEPT, requestState: forged }))
      .rejects.toMatchObject({ code: INVALID_PARAMS });
    await expect(round(session, "cases.resolve", RESOLVE, { inputResponses: ACCEPT, requestState: "not-a-challenge" }))
      .rejects.toMatchObject({ code: INVALID_PARAMS });
    expect(store.snapshot("supervisor")).toEqual(before);
  });

  it("binds a challenge to the exact arguments it described", async () => {
    const { session, store } = await connect("supervisor");
    const before = store.snapshot("supervisor");
    const challenge = await round(session, "cases.resolve", RESOLVE);

    const other = await round(session, "cases.resolve", { ...RESOLVE, case_id: "cs_invoice" }, {
      inputResponses: ACCEPT, requestState: challenge.requestState,
    });
    const reworded = await round(session, "cases.resolve", { ...RESOLVE, resolution_summary: "A different summary" }, {
      inputResponses: ACCEPT, requestState: challenge.requestState,
    });

    expect(other.resultType).toBe("input_required");
    expect(reworded.resultType).toBe("input_required");
    expect(store.snapshot("supervisor")).toEqual(before);
  });

  it("binds a challenge to the tool it was issued for", async () => {
    const { session, store } = await connect("supervisor");
    const before = store.snapshot("supervisor");
    const challenge = await round(session, "cases.assign", { case_id: "cs_webhook", assignee_id: "pr_supervisor" });

    const result = await round(session, "cases.resolve", RESOLVE, { inputResponses: ACCEPT, requestState: challenge.requestState });

    expect(result.resultType).toBe("input_required");
    expect(store.snapshot("supervisor")).toEqual(before);
  });

  it("binds a challenge to the caller it was issued to", async () => {
    const store = new OpsStore();
    const { session: operator } = await connect("operator", store);
    const { session: supervisor } = await connect("supervisor", store);
    const before = store.snapshot("supervisor");
    const args = { task_id: "tk_retries" };
    const challenge = await round(operator, "tasks.complete", args);

    await expect(round(supervisor, "tasks.complete", args, { inputResponses: ACCEPT, requestState: challenge.requestState }))
      .rejects.toMatchObject({ code: INVALID_PARAMS });
    expect(store.snapshot("supervisor")).toEqual(before);
  });

  it("runs an approved action once and refuses to reuse its challenge", async () => {
    const { session, store } = await connect("operator");
    const args = { case_id: "cs_webhook", title: "Confirmed title" };
    const challenge = await round(session, "cases.update", args);
    const retry = { inputResponses: ACCEPT, requestState: challenge.requestState };

    const first = await round(session, "cases.update", args, retry);
    expect(first.resultType).toBeUndefined();
    expect(first.structuredContent?.ok).toBe(true);
    expect(store.getCase("cs_webhook").title).toBe("Confirmed title");

    store.updateCase("cs_webhook", { title: "Edited afterwards" });
    const replay = await round(session, "cases.update", args, retry);
    expect(replay.resultType).toBe("input_required");
    expect(store.getCase("cs_webhook").title).toBe("Edited afterwards");
  });

  it.each([
    ["an explicit no", { action: "accept", content: { confirm: false } }],
    ["a decline", { action: "decline" }],
    ["a cancel", { action: "cancel" }],
    ["an answer of the wrong type", { action: "accept", content: { confirm: "yes" } }],
  ])("treats %s as not confirmed", async (_label, answer) => {
    const { session, store } = await connect("supervisor");
    const before = store.snapshot("supervisor");
    const challenge = await round(session, "cases.resolve", RESOLVE);

    const result = await round(session, "cases.resolve", RESOLVE, {
      inputResponses: { [CONFIRMATION_KEY]: answer }, requestState: challenge.requestState,
    });

    expect(result.isError).toBe(true);
    expect(result.structuredContent?.error?.code).toBe("CONFIRMATION_DECLINED");
    expect(store.snapshot("supervisor")).toEqual(before);
  });

  it("re-issues the prompt when a valid challenge comes back without an answer", async () => {
    const { session, store } = await connect("supervisor");
    const before = store.snapshot("supervisor");
    const challenge = await round(session, "cases.resolve", RESOLVE);

    const result = await round(session, "cases.resolve", RESOLVE, { requestState: challenge.requestState });

    expect(result.resultType).toBe("input_required");
    expect(store.snapshot("supervisor")).toEqual(before);
  });

  it("rejects a challenge after it expires", async () => {
    const { session, store } = await connect("supervisor");
    const before = store.snapshot("supervisor");
    const challenge = await round(session, "cases.resolve", RESOLVE);
    const later = Date.now() + (CONFIRMATION_TTL_SECONDS + 1) * 1000;
    vi.spyOn(Date, "now").mockReturnValue(later);

    await expect(round(session, "cases.resolve", RESOLVE, { inputResponses: ACCEPT, requestState: challenge.requestState }))
      .rejects.toMatchObject({ code: INVALID_PARAMS });
    expect(store.snapshot("supervisor")).toEqual(before);
  });
});

describe("confirmation in the agent harness", () => {
  it("stops an unapproved plan before its first call, including its reads", async () => {
    const store = new OpsStore();
    const before = store.snapshot("supervisor");

    const trace = await runAgent({ utterance: "assign cs_invoice to pr_operator and resolve it", role: "supervisor", store, planner: "mock" });

    expect(trace.outcome).toBe("blocked");
    expect(trace.issue?.code).toBe("CONFIRMATION_REQUIRED");
    expect(trace.steps).toEqual([]);
    expect(trace.awaitingConfirmation?.map((call) => call.tool)).toEqual(["cases.assign", "cases.resolve"]);
    expect(trace.confirmations).toBeUndefined();
    expect(store.snapshot("supervisor")).toEqual(before);
    expect(formatTrace(trace)).toContain("confirmation required: cases.assign, cases.resolve");
  });

  it("records one approved prompt per consequential call", async () => {
    const store = new OpsStore();

    const trace = await runAgent({ utterance: "assign cs_invoice to pr_operator and resolve it", role: "supervisor", store, planner: "mock", approve: true });

    expect(trace.outcome).toBe("completed");
    expect(trace.awaitingConfirmation).toBeUndefined();
    expect(trace.confirmations?.map((record) => record.approved)).toEqual([true, true]);
    expect(trace.confirmations?.[0]?.message).toContain("cases.assign");
    expect(trace.confirmations?.[1]?.message).toContain("cases.resolve");
    expect(store.getCase("cs_invoice").status).toBe("resolved");
    expect(formatTrace(trace)).toContain("confirmed: Confirm cases.assign as supervisor");
  });

  it("leaves additive workflows unprompted", async () => {
    const trace = await runAgent({
      utterance: "open a case for Maya and add a follow-up task", role: "operator", store: new OpsStore(), planner: "mock",
    });
    expect(trace.outcome).toBe("completed");
    expect(trace.awaitingConfirmation).toBeUndefined();
    expect(trace.confirmations).toBeUndefined();
  });

  it("cannot be approved into a tool the role does not have", async () => {
    const store = new OpsStore();
    const before = store.snapshot("supervisor");

    const trace = await runAgent({ utterance: "resolve cs_webhook", role: "operator", store, planner: "mock", approve: true });

    expect(trace.outcome).toBe("blocked");
    expect(trace.issue?.code).toBe("TOOL_NOT_ALLOWED");
    expect(store.snapshot("supervisor")).toEqual(before);
  });
});
