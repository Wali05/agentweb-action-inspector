import { fieldLabel, usd } from "../lib/format";
import type { Json, JsonObject } from "../types";

const isObject = (v: Json | undefined): v is JsonObject => typeof v === "object" && v !== null && !Array.isArray(v);

function cell(key: string, value: Json | undefined): string {
  if (value === null || value === undefined) return key === "end" ? "Present" : "None";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return key.endsWith("_usd") ? usd(value) : value.toLocaleString("en-US");
  if (Array.isArray(value)) return value.map((v) => cell(key, v)).join(", ");
  return String(value);
}

/** Renders any action's output: scalars as a field table, lists of records as their own tables. */
export function SummaryView({ data }: { data: JsonObject }) {
  const isRecords = (v: Json) => Array.isArray(v) && isObject(v[0]);
  const rows = Object.entries(data).flatMap(([key, value]): [string, string, Json][] => {
    if (isRecords(value)) return [];
    if (isObject(value)) return Object.entries(value).map(([k, v]) => [`${fieldLabel(key)}: ${fieldLabel(k).replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}`, k, v]);
    return [[fieldLabel(key), key, value]];
  });
  const tables = Object.entries(data).filter(([, v]) => isRecords(v)) as [string, JsonObject[]][];

  return (
    <div className="summary">
      <table className="kv">
        <tbody>
          {rows.map(([label, key, value]) => (
            <tr key={label}><th scope="row">{label}</th><td>{cell(key, value)}</td></tr>
          ))}
        </tbody>
      </table>
      {tables.map(([key, records]) => {
        const columns = Object.keys(records[0]!);
        const numeric = (c: string) => typeof records[0]![c] === "number";
        return (
          <div key={key} className="scroll" tabIndex={0} role="region" aria-label={fieldLabel(key)}>
            <table className="records">
              <caption>{fieldLabel(key)}</caption>
              <thead><tr>{columns.map((c) => <th key={c} scope="col" className={numeric(c) ? "right" : undefined}>{fieldLabel(c)}</th>)}</tr></thead>
              <tbody>
                {records.map((r, i) => (
                  <tr key={i}>{columns.map((c) => <td key={c} className={numeric(c) ? "right" : undefined}>{cell(c, r[c])}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}
