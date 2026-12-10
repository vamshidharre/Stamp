type AlertLevel = "green" | "amber" | "red";
type FlagKind = "dumping" | "markup";
type Basis = "bids" | "estimate";
type TotalCheck = "too_low" | "too_high";

interface BidSummary {
  bidder_id: string;
  bidder_name: string;
  total: string;
  rank: number;
  gap_to_next_pct: string | null;
  deviation_from_median_pct: string;
  deviation_from_estimate_pct: string | null;
  estimate_check: TotalCheck | null;
}

export interface Flag {
  flag_id: string;
  bidder_id: string;
  oz: string;
  short_text: string;
  kind: FlagKind;
  qty: string;
  unit: string;
  unit_price: string;
  median_unit_price: string | null;
  deviation_pct: string | null;
  estimate_unit_price: string | null;
  estimate_deviation_pct: string | null;
  basis: Basis[];
  gap_amount: string;
  rule: string;
}

export interface CostShift {
  bidder_id: string;
  low_ozs: string[];
  high_ozs: string[];
  shortfall: string;
  surplus: string;
}

export interface Analysis {
  project_name: string;
  bids: BidSummary[];
  lowest_bidder_id: string;
  gap_lowest_to_second_pct: string;
  gap_lowest_to_median_pct: string;
  alert: AlertLevel;
  flags: Flag[];
  estimate_total: string | null;
  cost_shifts: CostShift[];
}

export interface PriceRow {
  oz: string;
  short_text: string;
  qty: string;
  unit: string;
  prices: Record<string, string | null>;
  estimate: string | null;
}

export interface CaseView {
  case_id: string;
  analysis: Analysis;
  items: PriceRow[];
}

interface Source {
  kind: "law" | "lv";
  ref: string;
  quote: string;
  url: string;
}

export interface Risk {
  oz: string;
  finding: string;
  missing: string;
  source: Source;
  by_claude: boolean;
}

export interface Explanation {
  flag_id: string;
  text: string;
  by_claude: boolean;
}

export interface Letter {
  bidder_id: string;
  bidder_name: string;
  subject: string;
  body: string;
  flag_ids: string[];
  sources: Source[];
  by_claude: boolean;
  answer_by: string;
}

export interface Health {
  ok: boolean;
  claude: boolean;
  model: string;
}

interface ProjectOutcome {
  record_id: string;
  bidder_key: string;
  bidder_name: string;
  project_title: string;
  year: number;
  awarded_total: string;
  final_total: string;
  overrun_pct: string;
  delay_days: number;
  note: string;
  synthetic: boolean;
}

export interface BidderHistory {
  bidder_id: string;
  bidder_name: string;
  project_count: number;
  avg_overrun_pct: string | null;
  delayed_count: number;
  avg_delay_days: number;
  status: "review" | "ok" | "none";
  records: ProjectOutcome[];
}

export interface OutcomeInput {
  bidder_id: string;
  bidder_name: string;
  project_title: string;
  year: number;
  awarded_total: string;
  final_total: string;
  delay_days: number;
  note: string;
}

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE}${path}`, init);
  if (!response.ok) {
    const detail = await response.json().catch(() => ({ detail: response.statusText }));
    throw new Error(String(detail.detail ?? response.statusText));
  }
  return (await response.json()) as T;
}

export const api = {
  health: () => request<Health>("/api/health"),
  demo: () => request<CaseView>("/api/cases/demo"),
  upload: (tender: File, bids: File[], estimate: File | null) => {
    const form = new FormData();
    form.append("tender", tender);
    bids.forEach((bid) => form.append("bids", bid));
    if (estimate) form.append("estimate", estimate);
    return request<CaseView>("/api/cases", { method: "POST", body: form });
  },
  risks: (caseId: string) => request<Risk[]>(`/api/cases/${caseId}/risks`),
  explanations: (caseId: string) => request<Explanation[]>(`/api/cases/${caseId}/explanations`),
  letter: (caseId: string, bidderId: string, flagIds: string[]) =>
    request<Letter>(`/api/cases/${caseId}/letter`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bidder_id: bidderId, flag_ids: flagIds }),
    }),
  history: (caseId: string) => request<BidderHistory[]>(`/api/cases/${caseId}/history`),
  addOutcome: (payload: OutcomeInput) =>
    request<BidderHistory>("/api/history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
};
