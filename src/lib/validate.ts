import type { ParamSpec, Params } from "../types";

/** Returns one message per invalid field, keyed by param name. */
export function validateParams(specs: ParamSpec[], params: Params): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const spec of specs) {
    const message = check(spec, params[spec.name]);
    if (message) errors[spec.name] = message;
  }
  for (const key of Object.keys(params)) {
    if (!specs.some((s) => s.name === key)) errors[key] = "Not an input of this action.";
  }
  return errors;
}

function check(spec: ParamSpec, value: unknown): string | null {
  if (value === undefined || value === null || value === "") return spec.required ? "Required." : null;
  if (spec.type === "string") {
    if (typeof value !== "string") return "Must be a string.";
    if (!value.trim()) return spec.required ? "Required." : null;
    if (spec.options && !spec.options.includes(value)) return `Must be one of: ${spec.options.join(", ")}.`;
    if (spec.pattern && !spec.pattern.test(value)) return spec.patternHint ?? "Wrong format.";
    if (spec.maxLength && value.length > spec.maxLength) return `${value.length} characters; the limit is ${spec.maxLength}.`;
    return null;
  }
  if (typeof value !== "number" || !Number.isFinite(value)) return "Must be a number.";
  if (spec.type === "integer" && !Number.isInteger(value)) return "Must be a whole number.";
  if (spec.min !== undefined && value < spec.min) return `Must be at least ${spec.min}.`;
  if (spec.max !== undefined && value > spec.max) return `Must be at most ${spec.max}.`;
  return null;
}
