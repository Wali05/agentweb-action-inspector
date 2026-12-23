import { useMemo, useRef, useState } from "react";
import type { ActiveRun } from "../App";
import { ACTIONS, getAction, getSite, SITES, VERTICALS } from "../data/catalog";
import { getUser, USERS } from "../data/users";
import { cents, ms } from "../lib/format";
import { connectUrl, PRICE_CENTS } from "../lib/run";
import { validateParams } from "../lib/validate";
import type { ConnectionStatus, Connections, Params, SiteId, UserId, Vertical } from "../types";
import { PayloadEditor } from "./PayloadEditor";
import { CopyButton, Id, StatusTag, StepList } from "./shared";

interface Props {
  actionId: string;
  onAction: (id: string) => void;
  userId: UserId;
  onUser: (id: UserId) => void;
  params: Params;
  onParams: (params: Params) => void;
  connections: Connections;
  onConnect: (site: SiteId) => void;
  active: ActiveRun | null;
  onRun: (params: Params) => void;
  onOpenReceipt: (id: string) => void;
}

export function Explorer(props: Props) {
  const { actionId, userId, params, connections, active } = props;
  const [query, setQuery] = useState("");
  const [vertical, setVertical] = useState<Vertical | "all">("all");
  const [jsonBroken, setJsonBroken] = useState(false);
  const detail = useRef<HTMLElement>(null);

  const action = getAction(actionId);
  const site = getSite(action.siteId);
  const errors = useMemo(() => validateParams(action.params, params), [action, params]);
  const invalid = jsonBroken || Object.keys(errors).length > 0;
  const running = active !== null && active.done < active.run.steps.length;

  const groups = useMemo(() => {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    return SITES.filter((s) => vertical === "all" || s.verticals.includes(vertical))
      .map((s) => ({
        site: s,
        actions: ACTIONS.filter((a) => {
          const text = `${s.name} ${s.domain} ${a.id} ${a.title} ${s.verticals.join(" ")}`.toLowerCase();
          return a.siteId === s.id && terms.every((t) => text.includes(t));
        }),
      }))
      .filter((g) => g.actions.length > 0);
  }, [query, vertical]);

  const pick = (id: string) => {
    setJsonBroken(false);
    props.onAction(id);
    if (window.matchMedia("(max-width: 759px)").matches) {
      requestAnimationFrame(() => detail.current?.scrollIntoView({ block: "start" }));
    }
  };

  return (
    <div className="explorer">
      <aside className="catalog" aria-label="Mapped actions">
        <div className="filters">
          <input type="search" aria-label="Search sites and actions" placeholder="Search sites and actions" value={query} onChange={(e) => setQuery(e.target.value)} />
          <select aria-label="Vertical" value={vertical} onChange={(e) => setVertical(e.target.value as Vertical | "all")}>
            <option value="all">All verticals</option>
            {VERTICALS.map((v) => <option key={v}>{v}</option>)}
          </select>
        </div>
        {groups.map(({ site: s, actions }) => (
          <section key={s.id}>
            <h2>{s.name}</h2>
            <p className="verticals">{s.verticals.join(", ")}</p>
            <ul>
              {actions.map((a) => (
                <li key={a.id}>
                  <button type="button" aria-current={a.id === actionId ? "true" : undefined} onClick={() => pick(a.id)}>
                    <span>{a.title}</span>
                    <Id>{a.id}</Id>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {groups.length === 0 && (
          <div className="empty">
            <p>None of the five sample sites match.</p>
            <button type="button" className="button small" onClick={() => { setQuery(""); setVertical("all"); }}>Clear filters</button>
          </div>
        )}
      </aside>

      <section className="detail" ref={detail} aria-label="Selected action">
        <header>
          <h2>{action.title}</h2>
          <p className="action-id"><Id>{action.id}</Id></p>
          <p className="lede">{action.summary}</p>
          <dl className="facts">
            <div><dt>Site</dt><dd>{site.domain}</dd></div>
            <div><dt>Effect</dt><dd>{action.effect === "write" ? "Changes the account" : "Read only"}</dd></div>
            <div><dt>Median</dt><dd>{ms(action.medianMs)}</dd></div>
            <div><dt>p90</dt><dd>{ms(action.p90Ms)}</dd></div>
            <div><dt>Map version</dt><dd>{action.mapVersion}</dd></div>
          </dl>
        </header>

        <PayloadEditor key={action.id} action={action} params={params} errors={errors} onChange={props.onParams} onBroken={setJsonBroken} />
      </section>

      <aside className="runner" aria-label="Run">
        <fieldset>
          <legend>Run as</legend>
          {USERS.map((u) => (
            <label key={u.id} className="user-option">
              <input type="radio" name="user" value={u.id} checked={u.id === userId} onChange={() => props.onUser(u.id)} />
              <span className="user-name"><code>{u.id}</code><span>{u.name}, {u.role.toLowerCase()}</span></span>
              <StatusTag status={connections[u.id][site.id]} />
            </label>
          ))}
        </fieldset>
        <p className="header-line"><code>X-AgentWeb-User: <b>{userId}</b></code></p>
        <button type="button" className="button primary" disabled={running || invalid} onClick={() => props.onRun(params)}>
          {running ? "Running" : "Run action"}
        </button>
        <p className="under-button">
          {invalid ? "Fix the payload to run this action." : `${cents(PRICE_CENTS)} if it completes, $0.00 if it fails.`}
        </p>

        <RunResult {...props} status={connections[userId][site.id]} running={running} siteId={site.id} />
      </aside>

      <div className="split reference">
        <section>
          <h3>Checks before it counts as done</h3>
          <ul className="plain">{action.assertions.map((a) => <li key={a.id}>{a.text}</li>)}</ul>
        </section>
        <section>
          <h3>Returns</h3>
          <dl className="returns">
            {Object.entries(action.returns).map(([name, type]) => (
              <div key={name}><dt><Id>{name}</Id></dt><dd>{type}</dd></div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}

function RunResult({ active, actionId, userId, siteId, status, running, onConnect, onOpenReceipt }: Props & {
  status: ConnectionStatus;
  running: boolean;
  siteId: SiteId;
}) {
  const site = getSite(siteId);
  const user = getUser(userId);
  if (!active || active.run.actionId !== actionId || active.run.userId !== userId) {
    return (
      <p className="idle">
        {status === "connected" && `${user.name} is connected to ${site.name}, so this run should go through.`}
        {status === "needs_reauth" && `${user.name}'s ${site.name} session has expired. Run it to see the free failure and the reconnect link.`}
        {(status === "not_connected" || status === "hosted_link_sent") && `${user.name} hasn't connected ${site.name}. Run it to get the hosted connect link.`}
      </p>
    );
  }
  const { run, done } = active;
  const needsLink = run.error?.code === "AUTH_REQUIRED";
  return (
    <div className="result">
      <StepList steps={run.steps} done={done} />
      <div aria-live="polite">
        {!running && (
          <div className={`outcome ${run.ok ? "good" : "bad"}`}>
            <p className="outcome-title">
              <strong>{run.ok ? "Completed and verified" : needsLink ? "Sign-in needed" : "Not completed"}</strong>
              {run.ok && <span className="num">{cents(run.chargedCents)}</span>}
            </p>
            {run.ok ? <p>Finished in {ms(run.durationMs)}.</p> : (
              <>
                <p>{run.error!.message}</p>
                <p className="free">$0.00: failed actions are free.</p>
              </>
            )}
          </div>
        )}
      </div>
      {!running && needsLink && (
        <div className="connect">
          {status === "connected" ? (
            <p><strong>{user.name} is connected now.</strong> Run the action again.</p>
          ) : (
            <>
              <h3>{status === "needs_reauth" ? "Reconnect link" : "Hosted connect link"}</h3>
              <p>Show this to {user.name}. They sign in to {site.name} there, and their session stays separate from other users'.</p>
              <div className="link-row"><code>{connectUrl(userId, siteId)}</code><CopyButton text={connectUrl(userId, siteId)} /></div>
              <button type="button" className="button" onClick={() => onConnect(siteId)}>Simulate {user.name} signing in</button>
            </>
          )}
        </div>
      )}
      {!running && <button type="button" className="button" onClick={() => onOpenReceipt(run.receiptId)}>Open receipt</button>}
    </div>
  );
}
