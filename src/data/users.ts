import { buildRun } from "../lib/run";
import type { Connections, ConnectionStatus, Params, Run, SampleUser, SiteId, UserId } from "../types";
import { getAction, SITES } from "./catalog";

export const USERS: SampleUser[] = [
  { id: "usr_maya_01", name: "Maya", role: "Operations lead", earlier: { completed: 402, failed: 9 } },
  { id: "usr_alex_02", name: "Alex", role: "Recruiter", earlier: { completed: 117, failed: 6 } },
  { id: "usr_priya_03", name: "Priya", role: "Acquisitions analyst", earlier: { completed: 0, failed: 0 } },
];

export function getUser(id: UserId): SampleUser {
  return USERS.find((u) => u.id === id)!;
}

const everywhere = (status: ConnectionStatus) =>
  Object.fromEntries(SITES.map((s) => [s.id, status])) as Record<SiteId, ConnectionStatus>;

export const INITIAL_CONNECTIONS: Connections = {
  usr_maya_01: everywhere("connected"),
  usr_alex_02: everywhere("needs_reauth"),
  usr_priya_03: { ...everywhere("not_connected"), county: "hosted_link_sent" },
};

/** One status per user: the most urgent thing across their sites. */
export function overallStatus(sites: Record<SiteId, ConnectionStatus>): ConnectionStatus {
  const all = Object.values(sites);
  const order: ConnectionStatus[] = ["needs_reauth", "hosted_link_sent", "connected"];
  return order.find((s) => all.includes(s)) ?? "not_connected";
}

const seed = (startedAt: string, userId: UserId, actionId: string, connection: ConnectionStatus, params: Params): Run =>
  buildRun({ action: getAction(actionId), userId, connection, params, startedAt });

/** Newest first. */
export const SEEDED_RUNS: Run[] = [
  seed("2026-12-23T16:41:08Z", "usr_alex_02", "linkedin.inmail.send_draft", "needs_reauth", getAction("linkedin.inmail.send_draft").presets[0]!.params),
  seed("2026-12-23T15:12:44Z", "usr_maya_01", "amazon.order.search_and_reorder", "connected", { query: "shipping labels", quantity: 12, max_total_usd: 300, ship_to: "Warehouse B" }),
  seed("2026-12-23T09:27:31Z", "usr_maya_01", "digikey.part.check_stock_and_leadtime", "connected", { part_number: "SMP-BLDC-4215", quantity: 250 }),
  seed("2026-12-22T18:05:19Z", "usr_alex_02", "linkedin.candidate.extract_profile", "connected", { profile_url: "https://www.linkedin.com/in/sample-ines-okafor" }),
];

/** The clock is frozen at 23 Dec 2026; each new run starts 41 seconds after the last. */
export const startTimeFor = (nth: number) =>
  new Date(Date.UTC(2026, 11, 23, 17, 30, 0) + nth * 41_000).toISOString().replace(".000", "");
