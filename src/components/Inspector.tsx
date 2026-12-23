import { useRef, useState } from "react";
import { getAction, getSite } from "../data/catalog";
import { cents, ms, stamp } from "../lib/format";
import { PRICE_CENTS, proofOf } from "../lib/run";
import type { JsonObject, Run } from "../types";
import { AssertionList, CopyButton, Id, JsonView, Segmented, StepList } from "./shared";
import { SummaryView } from "./SummaryView";

type Filter = "all" | "completed" | "failed";

export function Inspector({ runs, selectedId, onSelect }: { runs: Run[]; selectedId: string; onSelect: (id: string) => void }) {
  const [filter, setFilter] = useState<Filter>("all");
  const detail = useRef<HTMLDivElement>(null);
  const shown = runs.filter((r) => filter === "all" || r.ok === (filter === "completed"));
  const run = shown.find((r) => r.receiptId === selectedId) ?? shown[0];

  return (
    <div className="inspector">
      <aside className="runs" aria-label="Runs">
        <Segmented
          label="Filter runs"
          value={filter}
          options={[{ id: "all", label: "All" }, { id: "completed", label: "Completed" }, { id: "failed", label: "Failed, free" }]}
          onChange={setFilter}
        />
        <ul>
          {shown.map((r) => (
            <li key={r.receiptId}>
              <button
                type="button"
                aria-current={r === run ? "true" : undefined}
                onClick={() => {
                  onSelect(r.receiptId);
                  if (window.matchMedia("(max-width: 899px)").matches) requestAnimationFrame(() => detail.current?.scrollIntoView({ block: "start" }));
                }}
              >
                <span className="run-top"><strong>{getAction(r.actionId).title}</strong><span className="num">{cents(r.chargedCents)}</span></span>
                <span className="run-meta">
                  <span className={r.ok ? "text-good" : "text-bad"}>{r.ok ? "Completed" : r.error!.code}</span>
                  <span>{r.userId}</span>
                </span>
                <span className="run-time">{stamp(r.startedAt)}</span>
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <div ref={detail} className="receipt">{run && <Receipt key={run.receiptId} run={run} />}</div>
    </div>
  );
}

function Receipt({ run }: { run: Run }) {
  const [view, setView] = useState<"json" | "summary">("summary");
  const [recomputed, setRecomputed] = useState<string | null>(null);
  const action = getAction(run.actionId);
  const passed = run.assertions.filter((a) => a.status === "passed").length;
  const result = run.output.result as JsonObject | undefined;

  return (
    <article>
      <header className="receipt-head">
        <div>
          <h2>{action.title}</h2>
          <p className="action-id"><Id>{action.id}</Id></p>
        </div>
        <p className={`verdict ${run.ok ? "text-good" : "text-bad"}`}>{run.ok ? "Completed and verified" : "Failed, not billed"}</p>
      </header>
      <dl className="facts">
        <div><dt>User</dt><dd>{run.userId}</dd></div>
        <div><dt>Site</dt><dd>{getSite(run.siteId).domain}</dd></div>
        <div><dt>Started</dt><dd>{stamp(run.startedAt)}</dd></div>
        <div><dt>Duration</dt><dd>{ms(run.durationMs)}</dd></div>
      </dl>
      {run.error && <p className="error-box"><code>{run.error.code}</code> {run.error.message}</p>}

      <div className="split">
        <section>
          <h3>Steps</h3>
          <StepList steps={run.steps} />
        </section>
        <section>
          <h3>Assertions <span className="aside">{passed} of {run.assertions.length} passed</span></h3>
          <AssertionList items={run.assertions} />
        </section>
      </div>

      <section>
        <div className="section-head">
          <h3>Output</h3>
          <div className="tools">
            <Segmented label="Output format" value={view} options={[{ id: "summary", label: "Table" }, { id: "json", label: "JSON" }]} onChange={setView} />
            <CopyButton text={JSON.stringify(run.output, null, 2)} label="Copy JSON" />
          </div>
        </div>
        {view === "json" ? <JsonView value={run.output} /> : <SummaryView data={(result?.data ?? run.output.error) as JsonObject} />}
      </section>

      <div className="split">
        <section>
          <h3>Proof</h3>
          <dl className="proof">
            <div><dt>Receipt ID</dt><dd><code>{run.receiptId}</code></dd></div>
            <div><dt>SHA-256</dt><dd><code>{run.proofHash}</code></dd></div>
          </dl>
          <p className="help">Covers the action, user, input, output and assertion results.</p>
          <p className="recompute">
            <button type="button" className="button small" onClick={() => setRecomputed(proofOf(run))}>Recompute hash</button>
            <span role="status">{recomputed && (recomputed === run.proofHash ? <span className="text-good">Matches the receipt</span> : <span className="text-bad">Doesn't match the receipt</span>)}</span>
          </p>
        </section>
        <section>
          <h3>Billing</h3>
          <table className="bill">
            <tbody>
              <tr><th scope="row">1 action at list price</th><td>{cents(PRICE_CENTS)}</td></tr>
              {!run.ok && <tr><th scope="row">Failed action, free</th><td>−{cents(PRICE_CENTS)}</td></tr>}
              <tr className="total"><th scope="row">Billed</th><td>{cents(run.chargedCents)}</td></tr>
            </tbody>
          </table>
        </section>
      </div>
    </article>
  );
}
