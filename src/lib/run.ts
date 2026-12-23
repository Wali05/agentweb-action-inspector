import { getSite } from "../data/catalog";
import type { ActionSpec, AssertionResult, ConnectionStatus, Json, JsonObject, Params, Run, SiteId, TraceStep, UserId } from "../types";
import { canonical, sha256 } from "./sha256";

/** Published price per completed action: $0.10. */
export const PRICE_CENTS = 10;

/** `.example` is a reserved domain, so a sample link can never resolve. */
export const connectUrl = (userId: UserId, siteId: SiteId) =>
  `https://connect.agentweb.example/${siteId}?t=smp_${sha256(`${userId}:${siteId}`).slice(0, 10)}`;

interface RunInput {
  action: ActionSpec;
  userId: UserId;
  connection: ConnectionStatus;
  params: Params;
  startedAt: string;
}

/** Same input, same receipt. Nothing here reads the clock or a random source. */
export function buildRun({ action, userId, connection, params, startedAt }: RunInput): Run {
  const site = getSite(action.siteId);
  const seed = canonical({ action: action.id, userId, params, startedAt });
  const spread = parseInt(sha256(seed).slice(0, 6), 16) / 0xffffff;
  const total = Math.round(action.medianMs * 0.88 + (action.p90Ms - action.medianMs * 0.88) * spread);
  const sessionMs = 40 + Math.round(spread * 50);
  const schemaMs = 6 + Math.round(spread * 9);
  const receiptMs = 60 + Math.round(spread * 60);
  const callMs = total - sessionMs - schemaMs - receiptMs;

  const skipped = (id: TraceStep["id"], label: string): TraceStep => ({ id, label, detail: "Not reached", status: "skipped", durationMs: 0 });
  const steps: TraceStep[] = [];
  let error: Run["error"] = null;
  let assertions: AssertionResult[] = action.assertions.map(({ id, text }) => ({ id, text, status: "skipped" }));
  let data: JsonObject | null = null;

  if (connection !== "connected") {
    const expired = connection === "needs_reauth";
    error = {
      code: "AUTH_REQUIRED",
      message: expired
        ? `The ${site.name} session for ${userId} has expired. Show the user the connect link, then retry.`
        : `${userId} hasn't connected ${site.name}. Show the user the connect link, then retry.`,
      connectUrl: connectUrl(userId, site.id),
    };
    steps.push(
      { id: "session", label: "Session check", detail: expired ? "Session cookie has expired" : "No session for this user and site", status: "failed", durationMs: sessionMs },
      skipped("call", "Direct action call"),
      skipped("schema", "Schema validation"),
    );
  } else {
    steps.push({ id: "session", label: "Session check", detail: `${userId}'s own ${site.name} cookies are valid`, status: "passed", durationMs: sessionMs });
    const response = action.respond(params, seed);

    if (response.kind === "error") {
      error = { code: response.code, message: response.message };
      const failedAt = action.assertions.findIndex((a) => a.id === response.failedCheck);
      assertions = assertions.map((a, i) => ({ ...a, status: i === failedAt ? "failed" : i < failedAt ? "passed" : "skipped" }));
      steps.push(
        { id: "call", label: "Direct action call", detail: "Stopped before completing", status: "failed", durationMs: callMs },
        skipped("schema", "Schema validation"),
      );
    } else {
      const fields = Object.entries(action.returns);
      const valid = fields.filter(([name, type]) => matchesType(response.data[name], type)).length;
      assertions = assertions.map((a) => ({ ...a, status: response.checks[a.id] ? "passed" : "failed" }));
      const failed = action.assertions.find((a) => !response.checks[a.id]);
      if (valid < fields.length) error = { code: "UPSTREAM_APP_ERROR", message: "The result doesn't match the action's output schema." };
      else if (failed) error = { code: "UPSTREAM_APP_ERROR", message: failed.failure };
      else data = response.data;
      steps.push(
        { id: "call", label: "Direct action call", detail: `${action.callLabel}, no browser`, status: "passed", durationMs: callMs },
        { id: "schema", label: "Schema validation", detail: `${valid} of ${fields.length} output fields match`, status: valid === fields.length ? "passed" : "failed", durationMs: schemaMs },
      );
    }
  }

  const ok = data !== null;
  const passed = assertions.filter((a) => a.status === "passed").length;
  const verificationFailed = !ok && steps.every((s) => s.status === "passed");
  steps.push({
    id: "receipt",
    label: "Verification receipt",
    detail: ok || verificationFailed ? `${passed} of ${assertions.length} assertions passed` : "Failure recorded, nothing charged",
    status: verificationFailed ? "failed" : "passed",
    durationMs: receiptMs,
  });

  const receiptId = `awr_${sha256(`receipt:${seed}`).slice(0, 24)}`;
  const durationMs = steps.reduce((t, s) => t + s.durationMs, 0);
  const chargedCents = ok ? PRICE_CENTS : 0;
  const output: JsonObject = ok
    ? {
        ok: true,
        result: { domain: site.domain, action: action.id, data, duration_ms: durationMs, map_version: action.mapVersion },
        charge_unit: "cent",
        charged: chargedCents,
        billing_terms: "monthly_invoice",
        support_id: receiptId,
      }
    : {
        ok: false,
        error: {
          code: error!.code,
          message: error!.message,
          ...(error!.connectUrl ? { auth: { provider: site.id, connect_url: error!.connectUrl } } : {}),
        },
        support_id: receiptId,
      };

  const run: Omit<Run, "proofHash"> = {
    receiptId, actionId: action.id, siteId: site.id, userId, params, startedAt, durationMs, ok, error, steps, assertions, chargedCents, output,
  };
  return { ...run, proofHash: proofOf(run) };
}

/** What the proof hash covers: who ran what, with which input, the output, and each assertion's result. */
export const proofOf = (run: Omit<Run, "proofHash">) =>
  sha256(
    canonical({
      action: run.actionId,
      user: run.userId,
      params: run.params,
      output: run.output,
      assertions: run.assertions.map((a) => [a.id, a.status]),
    }),
  );

function matchesType(value: Json | undefined, type: string): boolean {
  if (type === "array") return Array.isArray(value);
  if (type === "object") return typeof value === "object" && value !== null && !Array.isArray(value);
  if (type === "integer") return Number.isInteger(value);
  return typeof value === type;
}
