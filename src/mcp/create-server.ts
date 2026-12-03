import { McpServer } from "@modelcontextprotocol/server";
import { parseRole } from "../auth.ts";
import type { Role } from "../ontology.ts";
import { desk, OpsStore } from "../store.ts";
import { verifyRequestState } from "./confirm.ts";
import { registerResources } from "./resources.ts";
import { registerTools } from "./tools.ts";

export const SERVER_NAME = "waylucid-ops";
export const SERVER_VERSION = "0.1.0";

export type CreateServerOptions = {
  role?: Role | string;
  store?: OpsStore;
};

/**
 * Catalogs, resource lists, and resource bodies differ by role, so a shared cache
 * must never hold them. These match the SDK defaults for protocol 2026-07-28;
 * stating them here, with a regression test, keeps a later caching change from
 * silently making a supervisor catalog shareable.
 */
export const ROLE_SCOPED_CACHE = { ttlMs: 0, cacheScope: "private" } as const;

export function createOpsServer(options: CreateServerOptions = {}): McpServer {
  const role = parseRole(options.role);
  const store = options.store ?? desk;
  const server = new McpServer(
    {
      name: SERVER_NAME,
      version: SERVER_VERSION,
      description: [
        `Harborline ops desk as ${role}.`,
        "Harborline is fictional seed data.",
        "Use only advertised tools. Do not invent ids. List or search first.",
        "Internal notes are supervisor-only and must never be paraphrased to a customer.",
      ].join(" "),
    },
    {
      maxToolInputElements: 256,
      cacheHints: {
        "tools/list": ROLE_SCOPED_CACHE,
        "resources/list": ROLE_SCOPED_CACHE,
        "resources/templates/list": ROLE_SCOPED_CACHE,
        "resources/read": ROLE_SCOPED_CACHE,
      },
      // Confirmation challenges are signed. Forged, expired, or foreign state is refused here.
      requestState: { verify: verifyRequestState },
    },
  );
  registerTools(server, store, role);
  registerResources(server, store, role);
  return server;
}

export function roleFromEnv(): Role {
  return parseRole(process.env.WAYLUCID_ROLE);
}
