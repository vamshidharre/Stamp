"use client";

import { CircleCheck, CircleDot, type LucideIcon, Minus, OctagonAlert, Plus, TriangleAlert, X } from "lucide-react";
import { type RefObject, useState } from "react";

import { HistoryForm } from "@/components/HistoryForm";
import { useI18n } from "@/i18n/I18nProvider";
import type { BidderHistory, BidSummary, OutcomeInput } from "@/lib/api";
import { bidderLetter } from "@/lib/format";

type Tone = "ok" | "info" | "warn" | "alert" | "none";

interface Answer {
  question: string;
  answer: string;
  detail?: string;
  tone: Tone;
}

interface Props {
  bids: BidSummary[];
  activeBidderId: string;
  histories: Record<string, BidderHistory>;
  historyStatus: "loading" | "ready" | "unavailable";
  headingRef: RefObject<HTMLHeadingElement | null>;
  onSelectBidder: (bidderId: string) => void;
  onSaveOutcome: (payload: OutcomeInput) => Promise<void>;
}

const TONE_ICON: Record<Tone, LucideIcon> = {
  ok: CircleCheck,
  info: CircleDot,
  warn: TriangleAlert,
  alert: OctagonAlert,
  none: Minus,
};

function yearSpan(history: BidderHistory): string {
  const years = history.records.map((record) => record.year);
  const first = Math.min(...years);
  const last = Math.max(...years);
  return first === last ? String(first) : `${first}–${last}`;
}

export function HistoryView({
  bids,
  activeBidderId,
  histories,
  historyStatus,
  headingRef,
  onSelectBidder,
  onSaveOutcome,
}: Props) {
  const { t, fmt } = useI18n();
  const [formFor, setFormFor] = useState<string | null>(null);
  const bid = bids.find((entry) => entry.bidder_id === activeBidderId) ?? bids[0];
  const history = histories[bid.bidder_id] ?? null;
  const label = bid.bidder_id.startsWith("bieter_") ? t.common.bidder(bidderLetter(bid.bidder_id)) : bid.bidder_name;
  const formOpen = formFor === bid.bidder_id;

  const answers = (h: BidderHistory): Answer[] => {
    const a = t.history.answers;
    const q = t.history.questions;
    const total = h.project_count;
    if (total === 0) {
      return [
        { question: q.projects, answer: a.noProjects, tone: "none" },
        { question: q.onTime, answer: a.noData, tone: "none" },
        { question: q.delays, answer: a.noData, tone: "none" },
        { question: q.credit, answer: a.noData, tone: "none" },
        { question: q.costs, answer: a.noData, tone: "none" },
      ];
    }
    const delayFlagged = h.review_reasons.includes("delays");
    const delayTone: Tone = h.delayed_count === 0 ? "ok" : delayFlagged ? "warn" : "info";
    const longest = Math.max(...h.records.map((record) => record.delay_days));
    return [
      { question: q.projects, answer: a.projects(total, yearSpan(h)), tone: "info" },
      { question: q.onTime, answer: a.onTime(total - h.delayed_count, total), tone: delayTone },
      {
        question: q.delays,
        answer: h.delayed_count === 0 ? a.noDelays : a.delays(h.delayed_count, total),
        detail: h.delayed_count === 0 ? undefined : a.longestDelay(longest),
        tone: delayTone,
      },
      {
        question: q.credit,
        answer: h.credit_issue_count === 0 ? a.noCredit : a.credit(h.credit_issue_count),
        tone: h.credit_issue_count === 0 ? "ok" : "alert",
      },
      {
        question: q.costs,
        answer: h.avg_overrun_pct === null ? a.noData : a.costs(fmt.signedPct(h.avg_overrun_pct)),
        tone: h.avg_overrun_pct === null ? "none" : h.review_reasons.includes("overrun") ? "warn" : "ok",
      },
    ];
  };

  return (
    <section className="history-view" aria-labelledby="history-title">
      <header className="history-view-head">
        <h1 id="history-title" ref={headingRef} tabIndex={-1}>
          {t.history.title(label)}
        </h1>
        <p className="history-legal">{t.history.legalNote}</p>
      </header>

      <div className="history-bidders" role="group" aria-label={t.history.bidderPicker}>
        {bids.map((entry) => {
          const entryHistory = histories[entry.bidder_id];
          return (
            <button
              key={entry.bidder_id}
              type="button"
              className="history-bidder"
              aria-pressed={entry.bidder_id === bid.bidder_id}
              onClick={() => onSelectBidder(entry.bidder_id)}
            >
              <span className="history-bidder-rank num">{fmt.qty(String(entry.rank))}</span>
              <span className="history-bidder-name">{entry.bidder_name}</span>
              {entryHistory?.status === "review" ? (
                <TriangleAlert size={14} className="history-bidder-mark" aria-label={t.history.statusReview} />
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="history-sheet">
        <div className="history-sheet-head">
          <p className="history-bidder-full" lang="de">{bid.bidder_name}</p>
          {history ? (
            <span className={`history-status is-${history.status}`}>
              {history.status === "review"
                ? t.history.statusReview
                : history.status === "ok"
                  ? t.history.statusOk
                  : t.history.statusNone}
            </span>
          ) : null}
        </div>

        {history ? (
          <dl className="history-answers" aria-label={t.history.questionsLabel}>
            {answers(history).map((row) => {
              const Icon = TONE_ICON[row.tone];
              return (
                <div key={row.question} className={`history-answer is-${row.tone}`}>
                  <Icon size={18} strokeWidth={1.9} className="history-answer-mark" aria-hidden="true" />
                  <dt>{row.question}</dt>
                  <dd>
                    <span className="history-answer-value">{row.answer}</span>
                    {row.detail ? <span className="history-answer-detail">{row.detail}</span> : null}
                  </dd>
                </div>
              );
            })}
          </dl>
        ) : historyStatus === "loading" ? (
          <p className="muted small" role="status">{t.history.loading}</p>
        ) : historyStatus === "unavailable" ? (
          <p className="error" role="alert">{t.history.unavailable}</p>
        ) : (
          <p className="muted small">{t.history.noneBody}</p>
        )}

        {history && history.records.length > 0 ? (
          <>
            <h2 className="history-projects-title">{t.history.projectsHeading}</h2>
            <ol className="history-list">
              {history.records.map((record) => (
                <li key={record.record_id} className="history-item">
                  <span className="history-year num">{record.year}</span>
                  <div className="history-item-body">
                    <div className="history-item-top">
                      <strong lang="de">{record.project_title}</strong>
                      <span className="history-tag">
                        {record.synthetic ? t.history.syntheticTag : t.history.recordedTag}
                      </span>
                    </div>
                    <p className="history-item-facts">
                      <span className={record.delay_days > 0 ? "history-fact is-late" : "history-fact"}>
                        {t.history.delayDays(record.delay_days)}
                      </span>
                      <span className="history-fact">
                        {t.history.awardedVsFinal(
                          fmt.money(record.awarded_total),
                          fmt.money(record.final_total),
                          fmt.signedPct(record.overrun_pct),
                        )}
                      </span>
                    </p>
                    {record.credit_note ? (
                      <p className="history-credit" lang="de">{t.history.creditNote(record.credit_note)}</p>
                    ) : null}
                    {record.note ? <p className="history-item-note" lang="de">{record.note}</p> : null}
                  </div>
                </li>
              ))}
            </ol>
          </>
        ) : null}

        <div className="history-record">
          <button
            type="button"
            className="btn btn-compact"
            disabled={historyStatus === "loading"}
            aria-expanded={formOpen}
            onClick={() => setFormFor(formOpen ? null : bid.bidder_id)}
          >
            {formOpen ? <X size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
            <span>{formOpen ? t.history.recordCancel : t.history.recordToggle}</span>
          </button>
          {formOpen ? (
            <HistoryForm
              bidderId={bid.bidder_id}
              bidderName={bid.bidder_name}
              onSave={onSaveOutcome}
              onSaved={() => setFormFor(null)}
            />
          ) : null}
        </div>
      </div>
    </section>
  );
}
