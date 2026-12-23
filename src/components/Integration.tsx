import { useState } from "react";
import { ACTIONS, getAction, SITES } from "../data/catalog";
import { getUser, overallStatus, USERS } from "../data/users";
import { cents } from "../lib/format";
import { connectUrl, PRICE_CENTS } from "../lib/run";
import { buildSnippet, SNIPPETS, type SnippetKind } from "../lib/snippets";
import type { ConnectionStatus, Connections, Run, SiteId, UserId } from "../types";
import { CopyButton, Segmented, StatusTag } from "./shared";

interface Props {
  runs: Run[];
  connections: Connections;
  userId: UserId;
  onUser: (id: UserId) => void;
  actionId: string;
  onAction: (id: string) => void;
  onConnection: (user: UserId, site: SiteId, status: ConnectionStatus) => void;
}

export function Integration({ runs, connections, userId, onUser, actionId, onAction, onConnection }: Props) {
  const [kind, setKind] = useState<SnippetKind>("server");
  const user = getUser(userId);
  const rows = USERS.map((u) => {
    const own = runs.filter((r) => r.userId === u.id);
    const completed = u.earlier.completed + own.filter((r) => r.ok).length;
    const failed = u.earlier.failed + own.filter((r) => !r.ok).length;
    return { user: u, completed, failed, total: completed + failed };
  });
  const totals = rows.reduce((t, r) => ({ completed: t.completed + r.completed, failed: t.failed + r.failed }), { completed: 0, failed: 0 });
  const rate = (done: number, all: number) => (all ? `${((done / all) * 100).toFixed(1)}%` : "No runs");
  const code = buildSnippet(kind, getAction(actionId), userId);
  const snippet = SNIPPETS.find((s) => s.id === kind)!;

  return (
    <div className="sessions">
      <section>
        <h2>Users this month</h2>
        <p className="help">1 to 23 December 2026. Includes the runs on the Receipts tab plus earlier sample activity.</p>
        <div className="scroll" tabIndex={0} role="region" aria-label="Users this month">
          <table className="records users">
            <thead>
              <tr>
                <th scope="col">User</th><th scope="col">Session</th>
                <th scope="col" className="right">Actions</th><th scope="col" className="right">Success rate</th>
                <th scope="col" className="right">Billable</th><th scope="col" className="right">Failed, free</th><th scope="col" className="right">Billed</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.user.id} className={r.user.id === userId ? "selected" : undefined}>
                  <th scope="row">
                    <button type="button" className="link" aria-pressed={r.user.id === userId} onClick={() => onUser(r.user.id)}><code>{r.user.id}</code></button>
                    <span>{r.user.name}, {r.user.role.toLowerCase()}</span>
                  </th>
                  <td><StatusTag status={overallStatus(connections[r.user.id])} /></td>
                  <td className="right">{r.total}</td>
                  <td className="right">{rate(r.completed, r.total)}</td>
                  <td className="right">{r.completed}</td>
                  <td className="right">{r.failed}</td>
                  <td className="right">{cents(r.completed * PRICE_CENTS)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" colSpan={2}>One bill for all users</th>
                <td className="right">{totals.completed + totals.failed}</td>
                <td className="right">{rate(totals.completed, totals.completed + totals.failed)}</td>
                <td className="right">{totals.completed}</td>
                <td className="right">{totals.failed}</td>
                <td className="right">{cents(totals.completed * PRICE_CENTS)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <div className="setup">
        <section>
          <h2>{user.name}'s sites</h2>
          <p className="help">Each connection is this user's own session and cookies.</p>
          <ul className="site-list">
            {SITES.map((s) => {
              const status = connections[userId][s.id];
              return (
                <li key={s.id}>
                  <span>{s.name}</span>
                  <StatusTag status={status} />
                  <span className="site-action">
                    {status === "hosted_link_sent" && <CopyButton text={connectUrl(userId, s.id)} label="Copy link" />}
                    {status === "connected" ? (
                      <button type="button" className="button small" onClick={() => onConnection(userId, s.id, "needs_reauth")}>Expire</button>
                    ) : status === "not_connected" ? (
                      <button type="button" className="button small" onClick={() => onConnection(userId, s.id, "hosted_link_sent")}>Send link</button>
                    ) : (
                      <button type="button" className="button small" onClick={() => onConnection(userId, s.id, "connected")}>Sign in</button>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="help">These buttons only change the simulation. Run an action as {user.name} to see the effect.</p>
        </section>

        <section className="snippet">
          <h2>Integration code</h2>
          <div className="pickers">
            <label>User<select value={userId} onChange={(e) => onUser(e.target.value as UserId)}>{USERS.map((u) => <option key={u.id}>{u.id}</option>)}</select></label>
            <label>Action<select value={actionId} onChange={(e) => onAction(e.target.value)}>{ACTIONS.map((a) => <option key={a.id}>{a.id}</option>)}</select></label>
          </div>
          <div className="section-head">
            <Segmented label="Snippet" value={kind} options={SNIPPETS} onChange={setKind} />
            <CopyButton text={code} />
          </div>
          <pre className="code" tabIndex={0}>{highlight(code, [userId, actionId])}</pre>
          <p className="help">{snippet.note}</p>
        </section>
      </div>
    </div>
  );
}

/** Marks the values that follow the pickers and mutes comments. */
function highlight(code: string, values: string[]) {
  const pattern = new RegExp(`(${values.map((v) => v.replace(/\./g, "\\.")).join("|")}|^\\s*//.*$)`, "gm");
  return code.split(pattern).map((part, i) =>
    values.includes(part) ? <mark key={i}>{part}</mark> : /^\s*\/\//.test(part) ? <span key={i} className="comment">{part}</span> : part,
  );
}
