type AlertLevel = "green" | "amber" | "red";
export type FlagKind = "dumping" | "markup";
export type Basis = "bids" | "estimate";
type TotalCheck = "too_low" | "too_high";

export interface BidSummary {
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

type ReferenceSourceKind = "past_tender" | "price_database" | "price_list";

interface ReferenceSource {
  name: string;
  kind: ReferenceSourceKind;
  year: number;
  items_used: number;
  index_pct: string | null;
  categories: string[];
}

export interface EstimateBasis {
  synthetic: boolean;
  estimate_name: string;
  summary: string;
  sources: ReferenceSource[];
}

export interface CaseView {
  case_id: string;
  analysis: Analysis;
  items: PriceRow[];
  estimate_basis: EstimateBasis | null;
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

export interface ChatTurn {
  role: "user" | "assistant";
  text: string;
}

export interface ChatAnswer {
  status: "answered" | "offline" | "unverified";
  text: string;
  sources: Source[];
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
  credit_note: string;
}

export interface BidderHistory {
  bidder_id: string;
  bidder_name: string;
  project_count: number;
  avg_overrun_pct: string | null;
  delayed_count: number;
  avg_delay_days: number;
  credit_issue_count: number;
  review_reasons: ("overrun" | "delays" | "credit")[];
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
  credit_note: string;
}

export interface ItemGroup {
  group_id: string;
  label: string;
  rationale: string;
  ozs: string[];
}

export interface GroupingResult {
  groups: ItemGroup[];
  by_claude: boolean;
  user_corrected: boolean;
  feedback_note: string;
}

export interface GroupFeedbackInput {
  oz?: string;
  target_group_id?: string | null;
  new_label?: string | null;
  note?: string;
  reset?: boolean;
}

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export class ApiError extends Error {
  readonly code: string;
  readonly params: Record<string, string>;

  constructor(code: string, message: string, params: Record<string, string> = {}) {
    super(message);
    this.code = code;
    this.params = params;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

const stringParams = (value: unknown): Record<string, string> =>
  isRecord(value)
    ? Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string"))
    : {};

const errorFrom = (body: unknown, statusText: string): ApiError => {
  const detail = isRecord(body) ? body.detail : undefined;
  if (isRecord(detail) && typeof detail.code === "string") {
    const message = typeof detail.message === "string" ? detail.message : statusText;
    return new ApiError(detail.code, message, stringParams(detail.params));
  }
  return new ApiError("invalid_request", typeof detail === "string" ? detail : statusText);
};

export const toApiError = (error: unknown): ApiError =>
  error instanceof ApiError ? error : new ApiError("unknown", error instanceof Error ? error.message : String(error));

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, init);
  } catch (error) {
    throw new ApiError("network", error instanceof Error ? error.message : String(error));
  }
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    throw errorFrom(body, response.statusText);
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
  chat: (caseId: string, question: string, history: ChatTurn[]) =>
    request<ChatAnswer>(`/api/cases/${caseId}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, history }),
    }),
  history: (caseId: string) => request<BidderHistory[]>(`/api/cases/${caseId}/history`),
  addOutcome: (payload: OutcomeInput) =>
    request<BidderHistory>("/api/history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  groups: (caseId: string) => request<GroupingResult>(`/api/cases/${caseId}/groups`),
  groupFeedback: (caseId: string, payload: GroupFeedbackInput) =>
    request<GroupingResult>(`/api/cases/${caseId}/groups/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
};
