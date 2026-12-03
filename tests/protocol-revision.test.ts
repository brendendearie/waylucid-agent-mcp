import { afterEach, describe, expect, it } from "vitest";
import { advertisedTools, ROLES } from "../src/auth.ts";
import { openOpsSession, type OpsSession } from "../src/mcp/session.ts";
import type { Role } from "../src/ontology.ts";
import { OpsStore } from "../src/store.ts";

/** First MCP revision with a stateless core and required cache fields on list results. */
const STATELESS_REVISION = "2026-07-28";

type CacheFields = { ttlMs?: unknown; cacheScope?: unknown };

describe("protocol revision 2026-07-28", () => {
  const sessions: OpsSession[] = [];

  afterEach(async () => {
    while (sessions.length) {
      await sessions.pop()?.close();
    }
  });

  async function connect(role: Role) {
    const session = await openOpsSession({ role, store: new OpsStore() });
    sessions.push(session);
    return session;
  }

  it("negotiates the stateless revision or a later one", async () => {
    const { client } = await connect("viewer");
    const negotiated = client.getNegotiatedProtocolVersion();
    expect(negotiated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    // ISO dates order lexicographically, so this accepts later revisions.
    expect(String(negotiated) >= STATELESS_REVISION).toBe(true);
  });

  it.each(ROLES)("never marks the %s catalog as cacheable by a shared intermediary", async (role) => {
    const { client } = await connect(role);
    const tools = (await client.listTools()) as CacheFields;
    expect(tools.cacheScope).toBe("private");
    expect(tools.ttlMs).toBe(0);

    const resources = (await client.listResources()) as CacheFields;
    expect(resources.cacheScope).toBe("private");
    expect(resources.ttlMs).toBe(0);
  });

  it("keeps the whoami resource body out of shared caches", async () => {
    const { client } = await connect("supervisor");
    const body = (await client.readResource({ uri: "ops://desk/whoami" })) as CacheFields;
    expect(body.cacheScope).toBe("private");
    expect(body.ttlMs).toBe(0);
  });

  it.each(ROLES)("returns the %s catalog in a deterministic order", async (role) => {
    const first = await connect(role);
    const second = await connect(role);
    const names = async (session: OpsSession) => (await session.client.listTools()).tools.map((tool) => tool.name);

    const order = await names(first);
    expect(await names(first)).toEqual(order);
    expect(await names(second)).toEqual(order);
    expect([...order].sort()).toEqual([...advertisedTools(role)].sort());
  });

  it("keeps concurrent callers on one shared store inside their own catalogs", async () => {
    const store = new OpsStore();
    const viewer = await openOpsSession({ role: "viewer", store });
    const supervisor = await openOpsSession({ role: "supervisor", store });
    sessions.push(viewer, supervisor);

    // Interleave calls against one shared store: each answer follows its own caller.
    const [a, b, c] = await Promise.all([viewer.client.listTools(), supervisor.client.listTools(), viewer.client.listTools()]);
    expect(a.tools).toHaveLength(advertisedTools("viewer").length);
    expect(b.tools).toHaveLength(advertisedTools("supervisor").length);
    expect(c.tools.map((tool) => tool.name)).toEqual(a.tools.map((tool) => tool.name));
    expect(a.tools.some((tool) => tool.name === "cases.resolve")).toBe(false);
  });
});
