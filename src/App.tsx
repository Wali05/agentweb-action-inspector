import { useEffect, useRef, useState } from "react";
import { Explorer } from "./components/Explorer";
import { Inspector } from "./components/Inspector";
import { Integration } from "./components/Integration";
import { ACTIONS, getAction } from "./data/catalog";
import { INITIAL_CONNECTIONS, SEEDED_RUNS, startTimeFor } from "./data/users";
import { buildRun } from "./lib/run";
import type { ConnectionStatus, Params, Run, SiteId, UserId } from "./types";

const TABS = [
  { id: "actions", label: "Actions" },
  { id: "receipts", label: "Receipts" },
  { id: "sessions", label: "Sessions and setup" },
] as const;
type TabId = (typeof TABS)[number]["id"];

const tabFromHash = (): TabId => TABS.find((t) => `#${t.id}` === window.location.hash)?.id ?? "actions";

export interface ActiveRun {
  run: Run;
  /** Steps finished so far; equals run.steps.length once the run is done. */
  done: number;
}

export function App() {
  const [tab, setTab] = useState<TabId>(tabFromHash);
  const [actionId, setActionId] = useState(ACTIONS[0]!.id);
  const [userId, setUserId] = useState<UserId>("usr_maya_01");
  const [drafts, setDrafts] = useState<Record<string, Params>>({});
  const [connections, setConnections] = useState(INITIAL_CONNECTIONS);
  const [runs, setRuns] = useState<Run[]>(SEEDED_RUNS);
  const [active, setActive] = useState<ActiveRun | null>(null);
  const [receiptId, setReceiptId] = useState(SEEDED_RUNS[0]!.receiptId);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const onHash = () => setTab(tabFromHash());
    window.addEventListener("hashchange", onHash);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.clearTimeout(timer.current);
    };
  }, []);

  const openTab = (id: TabId) => {
    window.history.pushState(null, "", `#${id}`);
    setTab(id);
    window.scrollTo(0, 0);
  };

  const setConnection = (user: UserId, site: SiteId, status: ConnectionStatus) =>
    setConnections((all) => ({ ...all, [user]: { ...all[user], [site]: status } }));

  const startRun = (params: Params) => {
    const action = getAction(actionId);
    const connection = connections[userId][action.siteId];
    const run = buildRun({ action, userId, connection, params, startedAt: startTimeFor(runs.length - SEEDED_RUNS.length) });

    const finish = () => {
      setRuns((all) => [run, ...all]);
      setReceiptId(run.receiptId);
      if (connection === "not_connected") setConnection(userId, action.siteId, "hosted_link_sent");
    };
    const advance = (done: number) => {
      setActive({ run, done });
      if (done === run.steps.length) return finish();
      const step = run.steps[done]!;
      // Long steps play faster than their recorded duration; skipped ones pass at once.
      const wait = step.status === "skipped" ? 60 : Math.min(900, 220 + step.durationMs / 6);
      timer.current = window.setTimeout(() => advance(done + 1), wait);
    };
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    advance(still ? run.steps.length : 0);
  };

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" /><path d="M8 17l5.5 5.5L24 10.5" /></svg>
          <h1>Action Map &amp; Receipt Inspector <span>for AgentWeb</span></h1>
        </div>
        <nav aria-label="Views">
          {TABS.map((t) => (
            <a
              key={t.id}
              href={`#${t.id}`}
              aria-current={tab === t.id ? "page" : undefined}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                e.preventDefault();
                openTab(t.id);
              }}
            >
              {t.label}
              {t.id === "receipts" && <span className="count">{runs.length}</span>}
            </a>
          ))}
        </nav>
        <p className="sample-note">Sample data, frozen at 23 Dec 2026</p>
      </header>

      <main>
        {tab === "actions" && (
          <Explorer
            actionId={actionId}
            onAction={setActionId}
            userId={userId}
            onUser={setUserId}
            params={drafts[actionId] ?? getAction(actionId).presets[0]!.params}
            onParams={(p) => setDrafts((all) => ({ ...all, [actionId]: p }))}
            connections={connections}
            onConnect={(site) => setConnection(userId, site, "connected")}
            active={active}
            onRun={startRun}
            onOpenReceipt={(id) => {
              setReceiptId(id);
              openTab("receipts");
            }}
          />
        )}
        {tab === "receipts" && <Inspector runs={runs} selectedId={receiptId} onSelect={setReceiptId} />}
        {tab === "sessions" && (
          <Integration
            runs={runs}
            connections={connections}
            userId={userId}
            onUser={setUserId}
            actionId={actionId}
            onAction={setActionId}
            onConnection={setConnection}
          />
        )}
      </main>

      <footer>
        Unofficial prototype. Every account, order, person, price and receipt here is fictional, and nothing on this page calls AgentWeb or the sites listed.
      </footer>
    </>
  );
}
