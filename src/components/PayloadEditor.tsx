import { useState } from "react";
import type { ActionSpec, Params, ParamSpec } from "../types";
import { Segmented } from "./shared";

interface Props {
  action: ActionSpec;
  params: Params;
  errors: Record<string, string>;
  onChange: (params: Params) => void;
  onBroken: (broken: boolean) => void;
}

const pretty = (p: Params) => JSON.stringify(p, null, 2);

export function PayloadEditor({ action, params, errors, onChange, onBroken }: Props) {
  const [mode, setMode] = useState<"form" | "json">("form");
  const [text, setText] = useState(() => pretty(params));
  const [parseError, setParseError] = useState<string | null>(null);

  const editText = (next: string) => {
    setText(next);
    let problem: string | null = null;
    try {
      const value: unknown = JSON.parse(next);
      if (value && typeof value === "object" && !Array.isArray(value)) onChange(value as Params);
      else problem = "The payload must be a JSON object.";
    } catch (e) {
      problem = `Not valid JSON: ${(e as Error).message}`;
    }
    setParseError(problem);
    onBroken(problem !== null);
  };

  const setField = (spec: ParamSpec, raw: string) => {
    const next = { ...params };
    if (raw === "") delete next[spec.name];
    else next[spec.name] = spec.type === "string" ? raw : Number(raw);
    onChange(next);
  };

  const unknown = Object.keys(errors).filter((k) => !action.params.some((p) => p.name === k));

  return (
    <section className="payload">
      <div className="section-head">
        <h3>Input</h3>
        <Segmented
          label="Payload editor"
          value={mode}
          options={[{ id: "form", label: "Form", disabled: parseError !== null }, { id: "json", label: "JSON" }]}
          onChange={(m) => {
            if (m === "json") setText(pretty(params));
            setMode(m);
          }}
        />
      </div>
      <div className="presets">
        <span>Try:</span>
        {action.presets.map((p) => (
          <button
            key={p.label}
            type="button"
            className="link"
            onClick={() => {
              onChange(p.params);
              setText(pretty(p.params));
              setParseError(null);
              onBroken(false);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>

      {mode === "form" ? (
        <div className="fields">
          {action.params.map((spec) => {
            const id = `f-${spec.name}`;
            const value = params[spec.name];
            const shared = {
              id,
              value: typeof value === "string" || typeof value === "number" ? value : "",
              "aria-invalid": errors[spec.name] ? true : undefined,
              "aria-describedby": `${id}-help`,
              onChange: (e: { target: { value: string } }) => setField(spec, e.target.value),
            };
            return (
              <div key={spec.name} className={`field ${spec.multiline || spec.pattern ? "wide" : ""}`}>
                <label htmlFor={id}><code>{spec.name}</code><span>{spec.type}{spec.required ? "" : ", optional"}</span></label>
                {spec.options ? (
                  <select {...shared}>
                    {!spec.options.includes(String(value)) && <option value="">Choose one</option>}
                    {spec.options.map((o) => <option key={o}>{o}</option>)}
                  </select>
                ) : spec.multiline ? (
                  <textarea rows={4} {...shared} />
                ) : (
                  <input type={spec.type === "string" ? "text" : "number"} step={spec.type === "integer" ? 1 : "any"} spellCheck={false} autoComplete="off" {...shared} />
                )}
                <p id={`${id}-help`} className={errors[spec.name] ? "error" : "help"}>{errors[spec.name] ?? spec.description}</p>
              </div>
            );
          })}
        </div>
      ) : (
        <textarea className="json-editor" aria-label="JSON payload" spellCheck={false} rows={Math.min(14, text.split("\n").length + 1)} value={text} onChange={(e) => editText(e.target.value)} aria-invalid={parseError ? true : undefined} />
      )}

      {(mode === "json" || unknown.length > 0) && (parseError || Object.keys(errors).length > 0) && (
        <ul className="error" role="status">
          {parseError ? <li>{parseError}</li> : (mode === "json" ? Object.keys(errors) : unknown).map((k) => <li key={k}><code>{k}</code>: {errors[k]}</li>)}
        </ul>
      )}
    </section>
  );
}
