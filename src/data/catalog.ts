/**
 * Sample catalog. Site names are real; every action map, record, price, person and
 * document below is fictional. `respond` stands in for the site: it answers from the
 * records in this file, so changing the payload changes the result.
 */
import { sha256 } from "../lib/sha256";
import type { ActionSpec, JsonObject, Params, Site, SiteResponse, Vertical } from "../types";

export const TODAY = "2026-12-23";
export const VERTICALS: Vertical[] = ["Recruiting", "Real estate", "Robotics labs", "Operations", "Back office"];

export const SITES: Site[] = [
  { id: "amazon", name: "Amazon Business", domain: "business.amazon.com", verticals: ["Operations", "Back office"] },
  { id: "linkedin", name: "LinkedIn Recruiter", domain: "linkedin.com", verticals: ["Recruiting"] },
  { id: "digikey", name: "DigiKey Distributor Portal", domain: "digikey.com", verticals: ["Robotics labs", "Operations"] },
  { id: "county", name: "Alameda County Assessor", domain: "acassessor.org", verticals: ["Real estate"] },
  { id: "netsuite", name: "NetSuite Supplier Portal", domain: "netsuite.com", verticals: ["Back office"] },
];

const str = (p: Params, key: string) => String(p[key] ?? "").trim();
const num = (p: Params, key: string) => Number(p[key]);
const round = (n: number) => Math.round(n * 100) / 100;
const sum = (ns: number[]) => round(ns.reduce((a, b) => a + b, 0));
const digits = (seed: string, count: number) =>
  Array.from(sha256(seed).slice(0, count), (c) => String(parseInt(c, 16) % 10)).join("");
const unresolved = (message: string, failedCheck?: string): SiteResponse => ({
  kind: "error",
  code: "PARAM_UNRESOLVED",
  message,
  failedCheck,
});

/* Amazon Business */

const PAST_ITEMS = [
  { asin: "B0SAMPLE01", title: "Nitrile exam gloves, medium, case of 1,000", unit_price_usd: 42.8, last_ordered: "2026-11-18" },
  { asin: "B0SAMPLE02", title: "Thermal shipping labels 4x6, roll of 500", unit_price_usd: 18.49, last_ordered: "2026-12-02" },
  { asin: "B0SAMPLE03", title: "Recycled copy paper, 10-ream case", unit_price_usd: 46.99, last_ordered: "2026-10-27" },
];
const SALES_TAX = 0.0925;

function reorder(p: Params, seed: string): SiteResponse {
  const terms = str(p, "query").toLowerCase().split(/\s+/);
  const item = PAST_ITEMS.find((i) => terms.every((t) => i.title.toLowerCase().includes(t)));
  if (!item) {
    return unresolved(`No past order matches "${str(p, "query")}". Nothing was ordered.`, "previously_ordered");
  }
  const quantity = num(p, "quantity");
  const subtotal = round(item.unit_price_usd * quantity);
  const tax = round(subtotal * SALES_TAX);
  const total = round(subtotal + tax);
  const cap = num(p, "max_total_usd");
  if (total > cap) {
    return {
      kind: "error",
      code: "INVALID_PARAMS",
      message: `Cart total $${total.toFixed(2)} is over max_total_usd $${cap.toFixed(2)}. Stopped before checkout; nothing was ordered.`,
      failedCheck: "under_cap",
    };
  }
  const order_id = `114-${digits(seed, 7)}-${digits(`${seed}b`, 7)}`;
  return {
    kind: "data",
    data: {
      order_id,
      status: "placed",
      item: { asin: item.asin, title: item.title, last_ordered: item.last_ordered },
      quantity,
      unit_price_usd: item.unit_price_usd,
      subtotal_usd: subtotal,
      tax_usd: tax,
      total_usd: total,
      ship_to: str(p, "ship_to"),
      estimated_delivery: "2026-12-29",
    },
    checks: {
      previously_ordered: true,
      under_cap: total <= cap,
      quantity_matches: true,
      order_confirmed: /^\d{3}-\d{7}-\d{7}$/.test(order_id),
    },
  };
}

const INVOICES: Record<string, { invoice: string; issued: string; lines: { description: string; quantity: number; amount_usd: number }[]; tax: number }> = {
  "114-5550142-8800417": {
    invoice: "INV-SAMPLE-20417",
    issued: "2026-12-04",
    lines: [
      { description: "Thermal shipping labels 4x6, roll of 500", quantity: 12, amount_usd: 221.88 },
      { description: "Packing tape, 36 rolls", quantity: 2, amount_usd: 71.98 },
    ],
    tax: 27.18,
  },
  "114-5550198-2214063": {
    invoice: "INV-SAMPLE-19822",
    issued: "2026-11-20",
    lines: [{ description: "Nitrile exam gloves, medium, case of 1,000", quantity: 5, amount_usd: 214 }],
    tax: 19.8,
  },
};

function fetchInvoice(p: Params): SiteResponse {
  const orderId = str(p, "order_id");
  const found = INVOICES[orderId];
  if (!found) return unresolved(`Order ${orderId} has no invoice on this account.`, "order_matches");
  const total = sum([...found.lines.map((l) => l.amount_usd), found.tax]);
  return {
    kind: "data",
    data: {
      invoice_number: found.invoice,
      order_id: orderId,
      issued: found.issued,
      lines: found.lines,
      tax_usd: found.tax,
      total_usd: total,
      file: {
        name: `${found.invoice}.pdf`,
        content_type: "application/pdf",
        bytes: 48000 + Number(digits(orderId, 4)),
        sha256: sha256(`${found.invoice}:${total}`),
      },
    },
    checks: { order_matches: true, is_pdf: true, total_matches: true },
  };
}

/* LinkedIn Recruiter */

const PROFILE = "https://www.linkedin.com/in/";
const CANDIDATES: Record<string, JsonObject> = {
  "sample-jordan-ellery": {
    name: "Jordan Ellery",
    headline: "Staff controls engineer, warehouse robotics",
    location: "Oakland, California",
    open_to_work: true,
    experience: [
      { title: "Staff controls engineer", company: "Northbay Motion (sample)", start: "2023-03", end: null },
      { title: "Senior controls engineer", company: "Tidewater Automation (sample)", start: "2019-06", end: "2023-02" },
      { title: "Controls engineer", company: "Tidewater Automation (sample)", start: "2016-08", end: "2019-05" },
    ],
    skills: ["Motor control", "C++", "ROS 2", "EtherCAT"],
  },
  "sample-ines-okafor": {
    name: "Ines Okafor",
    headline: "Head of supply chain, medical devices",
    location: "Denver, Colorado",
    open_to_work: false,
    experience: [
      { title: "Head of supply chain", company: "Larkfield Devices (sample)", start: "2021-10", end: null },
      { title: "Procurement manager", company: "Copperline Health (sample)", start: "2017-01", end: "2021-09" },
    ],
    skills: ["Strategic sourcing", "ISO 13485", "Supplier audits"],
  },
};
const slugOf = (url: string) => url.replace(/\/$/, "").split("/").pop() ?? "";

function extractProfile(p: Params): SiteResponse {
  const slug = slugOf(str(p, "profile_url"));
  const candidate = Object.hasOwn(CANDIDATES, slug) ? CANDIDATES[slug] : undefined;
  if (!candidate) return unresolved(`No profile at /in/${slug} is visible to this recruiter seat.`, "profile_matches");
  return {
    kind: "data",
    data: { profile_url: PROFILE + slug, ...candidate },
    checks: { profile_matches: true, has_current_role: true, dates_valid: true },
  };
}

function saveDraft(p: Params, seed: string): SiteResponse {
  const slug = slugOf(str(p, "profile_url"));
  const candidate = Object.hasOwn(CANDIDATES, slug) ? CANDIDATES[slug] : undefined;
  if (!candidate) return unresolved(`No profile at /in/${slug} is visible to this recruiter seat. No draft was saved.`, "recipient_matches");
  return {
    kind: "data",
    data: {
      draft_id: `dr_${sha256(seed).slice(0, 12)}`,
      recipient: { name: candidate.name ?? null, profile_url: PROFILE + slug },
      subject: str(p, "subject"),
      body: str(p, "body"),
      state: "draft",
      sent: false,
      inmail_credits_used: 0,
    },
    checks: { recipient_matches: true, body_matches: true, not_sent: true },
  };
}

/* DigiKey */

const PARTS: Record<string, { description: string; stock: number; weeks: number; breaks: [number, number][] }> = {
  "SMP-BLDC-4215": { description: "Brushless DC motor, 42 mm, 24 V, 62 W", stock: 184, weeks: 11, breaks: [[1, 68.4], [25, 61.15], [100, 54.9]] },
  "SMP-ENC-2048A": { description: "Absolute magnetic encoder, 14-bit, SPI", stock: 1260, weeks: 6, breaks: [[1, 12.72], [100, 9.86], [500, 8.41]] },
  "SMP-DRV-48V20": { description: "Three-phase motor driver, 48 V, 20 A", stock: 0, weeks: 18, breaks: [[1, 34.1], [50, 29.75]] },
};

function checkStock(p: Params): SiteResponse {
  const partNumber = str(p, "part_number").toUpperCase();
  const part = PARTS[partNumber];
  if (!part) return unresolved(`"${partNumber}" has no exact match. Close matches are not substituted.`, "exact_part");
  const quantity = num(p, "quantity");
  const unit = [...part.breaks].reverse().find(([min]) => quantity >= min)?.[1] ?? part.breaks[0]![1];
  const shipsNow = Math.min(quantity, part.stock);
  const backordered = quantity - shipsNow;
  return {
    kind: "data",
    data: {
      part_number: partNumber,
      description: part.description,
      quantity_requested: quantity,
      in_stock: part.stock,
      ships_now: shipsNow,
      backordered,
      factory_lead_time_weeks: part.weeks,
      unit_price_usd: unit,
      extended_price_usd: round(unit * quantity),
      price_breaks: part.breaks.map(([min_quantity, unit_price_usd]) => ({ min_quantity, unit_price_usd })),
    },
    checks: {
      exact_part: true,
      split_adds_up: shipsNow + backordered === quantity,
      price_break: part.breaks.some(([min, price]) => price === unit && quantity >= min),
    },
  };
}

/* Alameda County Assessor */

const PARCELS: Record<string, { address: string; land: number; improvements: number; tax: number }> = {
  "999-0142-007": { address: "1480 Sample Avenue, Oakland", land: 412000, improvements: 538000, tax: 12873.4 },
};
const SALES = [
  { apn: "999-0142-031", address: "1522 Sample Avenue", distance_miles: 0.31, sold: "2026-10-09", price_usd: 1085000, sqft: 1790 },
  { apn: "999-0139-012", address: "87 Placeholder Court", distance_miles: 0.44, sold: "2026-07-22", price_usd: 962000, sqft: 1615 },
  { apn: "999-0151-004", address: "2210 Example Street", distance_miles: 0.72, sold: "2026-03-14", price_usd: 1210000, sqft: 2040 },
  { apn: "999-0160-019", address: "305 Specimen Lane", distance_miles: 0.95, sold: "2025-11-30", price_usd: 899000, sqft: 1580 },
  { apn: "999-0177-002", address: "41 Mockup Terrace", distance_miles: 1.6, sold: "2026-09-02", price_usd: 1340000, sqft: 2215 },
];

function pullComps(p: Params): SiteResponse {
  const apn = str(p, "apn");
  const parcel = PARCELS[apn];
  if (!parcel) return unresolved(`Parcel ${apn} isn't in the assessor roll.`, "parcel_matches");
  const radius = num(p, "radius_miles");
  const from = new Date(`${TODAY}T00:00:00Z`);
  from.setUTCMonth(from.getUTCMonth() - num(p, "sold_within_months"));
  const cutoff = from.toISOString().slice(0, 10);
  const comps = SALES.filter((s) => s.distance_miles <= radius && s.sold >= cutoff).map((s) => ({
    ...s,
    price_per_sqft_usd: round(s.price_usd / s.sqft),
  }));
  const rates = comps.map((c) => c.price_per_sqft_usd).sort((a, b) => a - b);
  const mid = rates.length / 2;
  const median = rates.length ? round((rates[Math.ceil(mid) - 1]! + rates[Math.floor(mid)]!) / 2) : 0;
  return {
    kind: "data",
    data: {
      apn,
      address: parcel.address,
      tax_year: "2026-27",
      assessed_land_usd: parcel.land,
      assessed_improvements_usd: parcel.improvements,
      assessed_total_usd: parcel.land + parcel.improvements,
      annual_tax_usd: parcel.tax,
      median_price_per_sqft_usd: median,
      comps,
    },
    checks: { parcel_matches: true, assessment_adds_up: true, has_comps: comps.length > 0 },
  };
}

/* NetSuite supplier portal */

const STATEMENTS: Record<string, { stated: number; lines: { invoice: string; date: string; amount_usd: number; status: string }[] }> = {
  "2026-11": {
    stated: 18342.75,
    lines: [
      { invoice: "HBS-30911", date: "2026-11-04", amount_usd: 7420, status: "paid" },
      { invoice: "HBS-30958", date: "2026-11-13", amount_usd: 6188.25, status: "open" },
      { invoice: "HBS-31007", date: "2026-11-26", amount_usd: 4734.5, status: "open" },
    ],
  },
  "2026-10": {
    stated: 12980,
    lines: [
      { invoice: "HBS-30744", date: "2026-10-06", amount_usd: 8115, status: "paid" },
      { invoice: "HBS-30802", date: "2026-10-21", amount_usd: 4415, status: "paid" },
    ],
  },
};

function collectStatement(p: Params): SiteResponse {
  const account = str(p, "supplier_account").toUpperCase();
  const period = str(p, "period");
  const statement = account === "HARBOR-SUPPLY-01" ? STATEMENTS[period] : undefined;
  if (!statement) return unresolved(`No ${period} statement is posted for ${account}.`, "period_matches");
  const lineTotal = sum(statement.lines.map((l) => l.amount_usd));
  return {
    kind: "data",
    data: {
      supplier_account: account,
      supplier_name: "Harbor Bearing & Supply (sample)",
      period,
      statement_total_usd: statement.stated,
      line_total_usd: lineTotal,
      open_balance_usd: sum(statement.lines.filter((l) => l.status === "open").map((l) => l.amount_usd)),
      invoices: statement.lines,
    },
    checks: { period_matches: true, dates_in_period: statement.lines.every((l) => l.date.startsWith(period)), totals_reconcile: lineTotal === statement.stated },
  };
}

const PROFILE_PARAM = {
  name: "profile_url",
  type: "string" as const,
  required: true,
  description: "Full LinkedIn profile URL.",
  pattern: /^https:\/\/www\.linkedin\.com\/in\/[\w-]+\/?$/,
  patternHint: "Use the form https://www.linkedin.com/in/name.",
};

export const ACTIONS: ActionSpec[] = [
  {
    id: "amazon.order.search_and_reorder",
    siteId: "amazon",
    title: "Find a past item and reorder it",
    summary: "Searches the account's order history, then places a new order for the match if the total stays under your cap.",
    effect: "write",
    params: [
      { name: "query", type: "string", required: true, description: "Words from the past item's title." },
      { name: "quantity", type: "integer", required: true, description: "Units to order.", min: 1, max: 500 },
      { name: "max_total_usd", type: "number", required: true, description: "Stop before checkout if the total with tax is higher.", min: 1 },
      { name: "ship_to", type: "string", required: true, description: "Saved address on the account.", options: ["HQ receiving", "Warehouse B"] },
    ],
    returns: { order_id: "string", status: "string", item: "object", quantity: "integer", unit_price_usd: "number", subtotal_usd: "number", tax_usd: "number", total_usd: "number", ship_to: "string", estimated_delivery: "string" },
    assertions: [
      { id: "previously_ordered", text: "Item appears in this account's order history", failure: "The item isn't in this account's order history." },
      { id: "under_cap", text: "Total with tax is at or under max_total_usd", failure: "The total is over the cap." },
      { id: "quantity_matches", text: "Quantity on the confirmation equals the request", failure: "The confirmed quantity differs from the request." },
      { id: "order_confirmed", text: "Confirmation page shows an order number", failure: "No order number was shown." },
    ],
    presets: [
      { label: "Gloves, 4 cases", params: { query: "nitrile gloves", quantity: 4, max_total_usd: 250, ship_to: "HQ receiving" } },
      { label: "Over the cap", params: { query: "copy paper", quantity: 10, max_total_usd: 300, ship_to: "Warehouse B" } },
    ],
    medianMs: 4180,
    p90Ms: 6350,
    mapVersion: "3.2.0",
    callLabel: "Order history search, cart, checkout",
    respond: reorder,
  },
  {
    id: "amazon.invoice.fetch_pdf",
    siteId: "amazon",
    title: "Fetch an order's invoice PDF",
    summary: "Downloads the invoice for one order and returns its line items next to the file details.",
    effect: "read",
    params: [
      { name: "order_id", type: "string", required: true, description: "Order number from the account.", pattern: /^\d{3}-\d{7}-\d{7}$/, patternHint: "Use the form 114-5550142-8800417." },
    ],
    returns: { invoice_number: "string", order_id: "string", issued: "string", lines: "array", tax_usd: "number", total_usd: "number", file: "object" },
    assertions: [
      { id: "order_matches", text: "Order number on the invoice equals the request", failure: "The invoice is for a different order." },
      { id: "is_pdf", text: "Downloaded file is a readable PDF", failure: "The file isn't a PDF." },
      { id: "total_matches", text: "Line items plus tax equal the invoice total", failure: "The line items don't add up to the invoice total." },
    ],
    presets: [
      { label: "Two-line invoice", params: { order_id: "114-5550142-8800417" } },
      { label: "Unknown order", params: { order_id: "114-0000000-0000000" } },
    ],
    medianMs: 1920,
    p90Ms: 2870,
    mapVersion: "2.4.1",
    callLabel: "Invoice lookup and download",
    respond: fetchInvoice,
  },
  {
    id: "linkedin.candidate.extract_profile",
    siteId: "linkedin",
    title: "Extract a candidate profile",
    summary: "Reads a profile as the signed-in recruiter sees it and returns roles, dates and skills as fields.",
    effect: "read",
    params: [PROFILE_PARAM],
    returns: { profile_url: "string", name: "string", headline: "string", location: "string", open_to_work: "boolean", experience: "array", skills: "array" },
    assertions: [
      { id: "profile_matches", text: "Returned profile is the one requested", failure: "A different profile was returned." },
      { id: "has_current_role", text: "At least one role has no end date", failure: "No current role was found." },
      { id: "dates_valid", text: "Every role has a start date", failure: "A role is missing its start date." },
    ],
    presets: [
      { label: "Jordan Ellery", params: { profile_url: `${PROFILE}sample-jordan-ellery` } },
      { label: "Ines Okafor", params: { profile_url: `${PROFILE}sample-ines-okafor` } },
      { label: "Profile not visible", params: { profile_url: `${PROFILE}sample-not-visible` } },
    ],
    medianMs: 1640,
    p90Ms: 2510,
    mapVersion: "5.1.3",
    callLabel: "Profile read",
    respond: extractProfile,
  },
  {
    id: "linkedin.inmail.send_draft",
    siteId: "linkedin",
    title: "Save an InMail draft",
    summary: "Puts a drafted InMail in the recruiter's drafts. It never sends; the recruiter reviews and sends it.",
    effect: "write",
    params: [
      PROFILE_PARAM,
      { name: "subject", type: "string", required: true, description: "Up to 200 characters.", maxLength: 200 },
      { name: "body", type: "string", required: true, description: "Up to 1,900 characters.", maxLength: 1900, multiline: true },
    ],
    returns: { draft_id: "string", recipient: "object", subject: "string", body: "string", state: "string", sent: "boolean", inmail_credits_used: "integer" },
    assertions: [
      { id: "recipient_matches", text: "Draft is addressed to the requested profile", failure: "The draft is addressed to someone else." },
      { id: "body_matches", text: "Saved text equals the submitted text", failure: "The saved text differs from the request." },
      { id: "not_sent", text: "Message is still a draft and used no InMail credit", failure: "The message left drafts." },
    ],
    presets: [
      {
        label: "Controls role intro",
        params: {
          profile_url: `${PROFILE}sample-jordan-ellery`,
          subject: "Controls lead role in Oakland",
          body: "Hi Jordan, we're hiring a controls lead for a warehouse robotics team in Oakland. Your work on motor control looks close to what they need. Would a 20-minute call in January suit you?",
        },
      },
    ],
    medianMs: 2260,
    p90Ms: 3490,
    mapVersion: "5.1.3",
    callLabel: "Draft save and read-back",
    respond: saveDraft,
  },
  {
    id: "digikey.part.check_stock_and_leadtime",
    siteId: "digikey",
    title: "Check stock and lead time",
    summary: "Looks up an exact part number and splits your quantity into what ships now and what waits on the factory.",
    effect: "read",
    params: [
      { name: "part_number", type: "string", required: true, description: "Exact manufacturer part number." },
      { name: "quantity", type: "integer", required: true, description: "Units you need.", min: 1, max: 100000 },
    ],
    returns: { part_number: "string", description: "string", quantity_requested: "integer", in_stock: "integer", ships_now: "integer", backordered: "integer", factory_lead_time_weeks: "integer", unit_price_usd: "number", extended_price_usd: "number", price_breaks: "array" },
    assertions: [
      { id: "exact_part", text: "Part number is an exact match, not a substitute", failure: "The part isn't an exact match." },
      { id: "split_adds_up", text: "Ships now plus backordered equals the request", failure: "The stock split doesn't add up." },
      { id: "price_break", text: "Unit price is the right break for the quantity", failure: "The unit price is from the wrong break." },
    ],
    presets: [
      { label: "60 motors, in stock", params: { part_number: "SMP-BLDC-4215", quantity: 60 } },
      { label: "250 motors, part backordered", params: { part_number: "SMP-BLDC-4215", quantity: 250 } },
      { label: "Driver, out of stock", params: { part_number: "SMP-DRV-48V20", quantity: 20 } },
    ],
    medianMs: 980,
    p90Ms: 1540,
    mapVersion: "1.8.0",
    callLabel: "Part lookup with account pricing",
    respond: checkStock,
  },
  {
    id: "county.parcel.pull_comps_and_tax",
    siteId: "county",
    title: "Pull parcel tax and comps",
    summary: "Returns a parcel's assessed value and tax bill, with recent nearby sales inside your radius and time window.",
    effect: "read",
    params: [
      { name: "apn", type: "string", required: true, description: "Assessor parcel number.", pattern: /^\d{3}-\d{4}-\d{3}$/, patternHint: "Use the form 999-0142-007." },
      { name: "radius_miles", type: "number", required: true, description: "Search radius for sales.", min: 0.1, max: 5 },
      { name: "sold_within_months", type: "integer", required: true, description: "How far back to look for sales.", min: 1, max: 36 },
    ],
    returns: { apn: "string", address: "string", tax_year: "string", assessed_land_usd: "number", assessed_improvements_usd: "number", assessed_total_usd: "number", annual_tax_usd: "number", median_price_per_sqft_usd: "number", comps: "array" },
    assertions: [
      { id: "parcel_matches", text: "Returned parcel equals the requested APN", failure: "A different parcel was returned." },
      { id: "assessment_adds_up", text: "Land plus improvements equals the assessed total", failure: "The assessment doesn't add up." },
      { id: "has_comps", text: "At least one sale falls inside the radius and window", failure: "No sales fall inside the radius and time window, so there is nothing to compare. Widen either one." },
    ],
    presets: [
      { label: "1 mile, 12 months", params: { apn: "999-0142-007", radius_miles: 1, sold_within_months: 12 } },
      { label: "Radius too tight", params: { apn: "999-0142-007", radius_miles: 0.25, sold_within_months: 6 } },
    ],
    medianMs: 3070,
    p90Ms: 5220,
    mapVersion: "1.3.2",
    callLabel: "Parcel, tax bill and sales lookup",
    respond: pullComps,
  },
  {
    id: "supplier.statement.collect_monthly",
    siteId: "netsuite",
    title: "Collect a monthly statement",
    summary: "Pulls one month's supplier statement and checks that the invoices add up to the stated total.",
    effect: "read",
    params: [
      { name: "supplier_account", type: "string", required: true, description: "Account name in the supplier portal." },
      { name: "period", type: "string", required: true, description: "Statement month, YYYY-MM.", pattern: /^\d{4}-(0[1-9]|1[0-2])$/, patternHint: "Use the form 2026-11." },
    ],
    returns: { supplier_account: "string", supplier_name: "string", period: "string", statement_total_usd: "number", line_total_usd: "number", open_balance_usd: "number", invoices: "array" },
    assertions: [
      { id: "period_matches", text: "Statement is for the requested month", failure: "The statement is for another month." },
      { id: "dates_in_period", text: "Every invoice date falls in that month", failure: "An invoice is dated outside the month." },
      { id: "totals_reconcile", text: "Invoices add up to the stated total", failure: "The portal states $12,980.00 but its invoices add up to $12,530.00, so the statement can't be verified." },
    ],
    presets: [
      { label: "November 2026", params: { supplier_account: "HARBOR-SUPPLY-01", period: "2026-11" } },
      { label: "October, doesn't reconcile", params: { supplier_account: "HARBOR-SUPPLY-01", period: "2026-10" } },
    ],
    medianMs: 2540,
    p90Ms: 4010,
    mapVersion: "2.0.5",
    callLabel: "Statement lookup and invoice read",
    respond: collectStatement,
  },
];

export function getAction(id: string): ActionSpec {
  const action = ACTIONS.find((a) => a.id === id);
  if (!action) throw new Error(`Unknown action ${id}`);
  return action;
}

export function getSite(id: string): Site {
  const site = SITES.find((s) => s.id === id);
  if (!site) throw new Error(`Unknown site ${id}`);
  return site;
}
