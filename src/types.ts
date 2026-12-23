export type SiteId = "amazon" | "linkedin" | "digikey" | "county" | "netsuite";
export type Vertical = "Recruiting" | "Real estate" | "Robotics labs" | "Operations" | "Back office";
export type UserId = "usr_maya_01" | "usr_alex_02" | "usr_priya_03";

export type ConnectionStatus = "connected" | "needs_reauth" | "hosted_link_sent" | "not_connected";
export type Connections = Record<UserId, Record<SiteId, ConnectionStatus>>;

/** AgentWeb's execute endpoint takes flat params, so every value is a scalar once validated. */
export type Params = Record<string, unknown>;
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
export type JsonObject = { [key: string]: Json };

export interface ParamSpec {
  name: string;
  type: "string" | "integer" | "number";
  required: boolean;
  description: string;
  options?: string[];
  pattern?: RegExp;
  patternHint?: string;
  min?: number;
  max?: number;
  maxLength?: number;
  multiline?: boolean;
}

export type FieldType = "string" | "integer" | "number" | "boolean" | "array" | "object";

export interface AssertionSpec {
  id: string;
  text: string;
  /** Message returned to the caller when this check fails. */
  failure: string;
}

export type ErrorCode = "AUTH_REQUIRED" | "PARAM_UNRESOLVED" | "INVALID_PARAMS" | "UPSTREAM_APP_ERROR";

export type SiteResponse =
  | { kind: "data"; data: JsonObject; checks: Record<string, boolean> }
  | { kind: "error"; code: ErrorCode; message: string; failedCheck?: string };

export interface ActionSpec {
  id: string;
  siteId: SiteId;
  title: string;
  summary: string;
  effect: "read" | "write";
  params: ParamSpec[];
  returns: Record<string, FieldType>;
  assertions: AssertionSpec[];
  presets: { label: string; params: Params }[];
  medianMs: number;
  p90Ms: number;
  mapVersion: string;
  callLabel: string;
  respond: (params: Params, seed: string) => SiteResponse;
}

export interface Site {
  id: SiteId;
  name: string;
  domain: string;
  verticals: Vertical[];
}

export interface SampleUser {
  id: UserId;
  name: string;
  role: string;
  /** December activity older than the receipts loaded in the inspector. */
  earlier: { completed: number; failed: number };
}

export type StepStatus = "passed" | "failed" | "skipped";

export interface TraceStep {
  id: "session" | "call" | "schema" | "receipt";
  label: string;
  detail: string;
  status: StepStatus;
  durationMs: number;
}

export interface AssertionResult {
  id: string;
  text: string;
  status: StepStatus;
}

export interface Run {
  receiptId: string;
  actionId: string;
  siteId: SiteId;
  userId: UserId;
  params: Params;
  startedAt: string;
  durationMs: number;
  ok: boolean;
  error: { code: ErrorCode; message: string; connectUrl?: string } | null;
  steps: TraceStep[];
  assertions: AssertionResult[];
  chargedCents: number;
  output: JsonObject;
  proofHash: string;
}
