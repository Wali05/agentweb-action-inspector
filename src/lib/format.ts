export const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
export const cents = (n: number) => usd(n / 100);
export const ms = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(2)} s` : `${n} ms`);

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "UTC" });
export const stamp = (iso: string) => `${day.format(new Date(iso))}, ${time.format(new Date(iso))} UTC`;

/** "unit_price_usd" -> "Unit price" */
export function fieldLabel(key: string): string {
  const words = key.replace(/_usd$/, "").replace(/_/g, " ").replace(/\b(id|url|apn|asin|sha256|sqft)\b/g, (w) => (w === "sqft" ? "sq ft" : w.toUpperCase()));
  return words.charAt(0).toUpperCase() + words.slice(1);
}
