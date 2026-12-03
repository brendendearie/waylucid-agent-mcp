import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  acceptedContent,
  createRequestStateCodec,
  inputRequired,
  type InputRequiredResult,
  type ServerContext,
} from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { requiresConfirmation, type ToolName } from "../auth.ts";
import type { Role } from "../ontology.ts";
import { fail } from "./result.ts";

/** Key under which the confirmation prompt and its answer travel. */
export const CONFIRMATION_KEY = "confirm";

/** How long an issued challenge can be redeemed. */
export const CONFIRMATION_TTL_SECONDS = 300;

// Elicitation schemas are a restricted JSON Schema subset, so this is a plain object rather than a strict one.
const answerSchema = z.object({ confirm: z.boolean().describe("true to run the action, false to leave everything unchanged") });

type Challenge = {
  /** Single-use identifier. Spent the moment the action is allowed to proceed. */
  nonce: string;
  tool: ToolName;
  role: Role;
  /** Hash of the exact tool, role, and arguments the prompt described. */
  digest: string;
};

/**
 * One signing key per process. A challenge minted here can only be redeemed here,
 * which is the right scope for a local single-process reference. A deployment with
 * several instances would load one shared secret instead.
 */
const codec = createRequestStateCodec<Challenge>({
  key: randomBytes(32),
  ttlSeconds: CONFIRMATION_TTL_SECONDS,
  // A challenge issued to one caller for one method is useless to another.
  bind: (ctx) => `${ctx.mcpReq.method}\0${ctx.http?.authInfo?.clientId ?? ""}`,
});

/** Drop into `ServerOptions.requestState.verify`: forged, expired, or foreign state is refused before any handler runs. */
export const verifyRequestState = codec.verify;

/** Spent nonces, kept only until their challenge would have expired anyway. */
const spent = new Map<string, number>();

function spend(nonce: string): boolean {
  const now = Date.now();
  for (const [seen, expires] of spent) {
    if (expires <= now) spent.delete(seen);
  }
  if (spent.has(nonce)) return false;
  spent.set(nonce, now + CONFIRMATION_TTL_SECONDS * 1000);
  return true;
}

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, item]) => item !== undefined)
        .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
        .map(([key, item]) => [key, canonical(item)]),
    );
  }
  return value;
}

export function actionDigest(tool: ToolName, role: Role, args: Record<string, unknown>): string {
  return createHash("sha256").update(JSON.stringify(canonical({ tool, role, args }))).digest("hex");
}

/** The sentence a person is asked to approve. It states the tool, the caller, and every argument. */
export function confirmationMessage(tool: ToolName, role: Role, args: Record<string, unknown>): string {
  return `Confirm ${tool} as ${role}: ${JSON.stringify(canonical(args))}`;
}

type Decision = "confirmed" | InputRequiredResult | ReturnType<typeof fail>;

/**
 * Application-enforced confirmation for consequential tools, on the multi round-trip
 * pattern of MCP revision 2026-07-28.
 *
 * The first call returns `input_required` with a prompt and a signed challenge. The
 * action runs only when the same caller repeats the same tool and arguments with that
 * challenge and an accepted answer. An answer sent without a challenge is ignored, a
 * challenge for a different action or caller does not apply, and a spent challenge
 * cannot be reused.
 *
 * This proves the host answered a server-issued prompt for this exact action. It
 * cannot prove a person read it: surfacing the prompt to a human is the host's job.
 */
export async function requireConfirmation(
  tool: ToolName,
  role: Role,
  args: Record<string, unknown>,
  ctx: ServerContext,
): Promise<Decision> {
  if (!requiresConfirmation(tool)) return "confirmed";

  const digest = actionDigest(tool, role, args);
  const challenge = ctx.mcpReq.requestState<Challenge>();
  const matches = challenge !== undefined && challenge.tool === tool && challenge.role === role && challenge.digest === digest;
  const answered = matches && ctx.mcpReq.inputResponses !== undefined && Object.hasOwn(ctx.mcpReq.inputResponses, CONFIRMATION_KEY);

  if (matches && answered) {
    const answer = acceptedContent(ctx.mcpReq.inputResponses, CONFIRMATION_KEY, answerSchema);
    if (answer?.confirm !== true) {
      return fail("CONFIRMATION_DECLINED", `${tool} was not confirmed. Nothing was changed.`);
    }
    if (spend(challenge.nonce)) return "confirmed";
    // A replayed challenge falls through to a fresh prompt.
  }

  return inputRequired({
    inputRequests: {
      [CONFIRMATION_KEY]: inputRequired.elicit({
        message: confirmationMessage(tool, role, args),
        requestedSchema: answerSchema,
      }),
    },
    requestState: await codec.mint({ nonce: randomUUID(), tool, role, digest }, ctx),
  });
}
