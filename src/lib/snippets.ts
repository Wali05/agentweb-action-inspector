import { getSite } from "../data/catalog";
import type { ActionSpec, UserId } from "../types";

export type SnippetKind = "server" | "mcp" | "call" | "curl";

export const SNIPPETS: { id: SnippetKind; label: string; note: string }[] = [
  { id: "server", label: "server.ts", note: "Runs on your backend. The partner key never reaches the user or the browser." },
  { id: "mcp", label: "MCP config", note: "One server entry per user. The header decides whose sessions the agent can use." },
  { id: "call", label: "MCP tool call", note: "What the agent sends once the connector is configured." },
  { id: "curl", label: "curl", note: "The same REST call from a terminal." },
];

export function buildSnippet(kind: SnippetKind, action: ActionSpec, userId: UserId): string {
  const domain = getSite(action.siteId).domain;
  const params = action.presets[0]!.params;
  const body = { domain, action: action.id, params };
  const indent = (value: unknown, by: number) => JSON.stringify(value, null, 2).replace(/\n/g, `\n${" ".repeat(by)}`);
  const write = action.effect === "write";

  if (kind === "server") {
    const literal = indent(params, 4).replace(/"([a-z_]+)":/g, "$1:");
    return `const AW = "https://mcp.agentweb.us";

const headers = (userId: string) => ({
  Authorization: \`Bearer \${process.env.AGENTWEB_PARTNER_KEY}\`,
  "X-AgentWeb-User": userId,
  "Content-Type": "application/json",
});

const res = await fetch(\`\${AW}/api/execute\`, {
  method: "POST",
  headers: ${write ? `{
    ...headers("${userId}"),
    // Reuse this key when retrying, so the write can't happen twice.
    "Idempotency-Key": crypto.randomUUID(),
  }` : `headers("${userId}")`},
  body: JSON.stringify({
    domain: "${domain}",
    action: "${action.id}",
    params: ${literal},
  }),
});
const out = await res.json();

if (out.ok) {
  console.log(out.support_id, out.result.data);
} else if (out.error.code === "AUTH_REQUIRED") {
  // Not connected yet, or expired. Show this user the hosted link, then retry.
  console.log("Connect needed:", out.error.auth);
} else {
  // Failed actions are free.
  console.error(out.error.code, out.error.message);
}
`;
  }
  if (kind === "mcp") {
    return `${JSON.stringify(
      {
        mcpServers: {
          agentweb: {
            type: "http",
            url: "https://mcp.agentweb.us/mcp",
            headers: { Authorization: "Bearer ${AGENTWEB_PARTNER_KEY}", "X-AgentWeb-User": userId },
          },
        },
      },
      null,
      2,
    )}\n`;
  }
  if (kind === "call") {
    return `${JSON.stringify({ method: "tools/call", params: { name: "execute", arguments: body } }, null, 2)}\n`;
  }
  const payload = JSON.stringify(body, null, 2).replace(/'/g, "'\\''");
  return `curl https://mcp.agentweb.us/api/execute \\
  -H "Authorization: Bearer $AGENTWEB_PARTNER_KEY" \\
  -H "X-AgentWeb-User: ${userId}" \\
  -H "Content-Type: application/json" \\${write ? '\n  -H "Idempotency-Key: $(uuidgen)" \\' : ""}
  -d '${payload}'
`;
}
