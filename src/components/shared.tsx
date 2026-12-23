import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import type { AssertionResult, ConnectionStatus, StepStatus, TraceStep } from "../types";
import { ms } from "../lib/format";

const STATUS: Record<ConnectionStatus, string> = {
  connected: "ok",
  needs_reauth: "warn",
  hosted_link_sent: "wait",
  not_connected: "off",
};

export function StatusTag({ status }: { status: ConnectionStatus }) {
  return <span className={`status status-${STATUS[status]}`}>{status}</span>;
}

/** Lets long dotted or underscored IDs wrap at sensible points. */
export function Id({ children }: { children: string }) {
  return (
    <code>
      {children.split(/(?<=[._])/).map((part, i) => (
        <Fragment key={i}>{part}<wbr /></Fragment>
      ))}
    </code>
  );
}

const MARK: Record<StepStatus | "running" | "pending", ReactNode> = {
  passed: <path d="M4 8.5l2.7 2.7L12 5.5" />,
  failed: <path d="M5 5l6 6M11 5l-6 6" />,
  skipped: <path d="M5 8h6" />,
  running: <circle cx="8" cy="8" r="4.5" />,
  pending: null,
};

export function Mark({ status }: { status: StepStatus | "running" | "pending" }) {
  return (
    <span className={`mark mark-${status}`}>
      <svg viewBox="0 0 16 16" aria-hidden="true">{MARK[status]}</svg>
      <span className="sr">{status}</span>
    </span>
  );
}

export function StepList({ steps, done = steps.length }: { steps: TraceStep[]; done?: number }) {
  return (
    <ol className="steps">
      {steps.map((step, i) => {
        const state = i < done ? step.status : i === done ? "running" : "pending";
        return (
          <li key={step.id} className={`is-${state}`}>
            <Mark status={state} />
            <div>
              <strong>{step.label}</strong>
              <span>{i < done ? step.detail : i === done ? "Running" : "Waiting"}</span>
            </div>
            <span className="num">{i < done && step.status !== "skipped" ? ms(step.durationMs) : ""}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function AssertionList({ items }: { items: AssertionResult[] }) {
  return (
    <ul className="checks">
      {items.map((a) => (
        <li key={a.id} className={`is-${a.status}`}>
          <Mark status={a.status} />
          <span>{a.text}</span>
          {a.status !== "passed" && <span className="check-state">{a.status === "failed" ? "Failed" : "Not checked"}</span>}
        </li>
      ))}
    </ul>
  );
}

export function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: { id: T; label: string; disabled?: boolean }[];
  onChange: (id: T) => void;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} disabled={o.disabled} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API is unavailable on plain-HTTP origins.
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => setState("idle"), [text]);
  return (
    <button
      type="button"
      className="button small copy"
      onClick={async () => {
        setState((await copyText(text)) ? "copied" : "failed");
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setState("idle"), 1800);
      }}
    >
      <span aria-live="polite">{state === "idle" ? label : state === "copied" ? "Copied" : "Select and copy"}</span>
    </button>
  );
}

const TOKEN = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?)/g;

export function JsonView({ value }: { value: unknown }) {
  const text = JSON.stringify(value, null, 2);
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    out.push(text.slice(last, m.index));
    const kind = m[1] ? (m[2] ? "key" : "str") : m[3] ? "lit" : "numv";
    out.push(<span key={m.index} className={`j-${kind}`}>{m[1] ?? m[0]}</span>, m[2] ?? "");
    last = m.index + m[0].length;
  }
  out.push(text.slice(last));
  return <pre className="code" tabIndex={0}>{out}</pre>;
}
