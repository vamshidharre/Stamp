"use client";

import { AlertTriangle, ArrowRight, CheckCircle2, Info, ShieldAlert } from "lucide-react";
import { type Ref, useState } from "react";

import { RiskList } from "@/components/RiskList";
import { useI18n } from "@/i18n/I18nProvider";
import type { Analysis, BidderHistory, EstimateBasis, PriceRow, Risk } from "@/lib/api";
import { bidderLetter } from "@/lib/format";

interface SummaryProps {
  analysis: Analysis;
  demo: boolean;
  headingRef: Ref<HTMLHeadingElement>;
}

export function Summary({ analysis, demo, headingRef }: SummaryProps) {
  const { t } = useI18n();
  return (
    <section className="summary" aria-labelledby="case-title">
      <div className="case-overview">
        <div className="case-title">
          <p className="case-kicker">{demo ? t.workspace.demo : t.workspace.case}</p>
          <h1 className="project" id="case-title" lang="de" tabIndex={-1} ref={headingRef}>
            {analysis.project_name}
          </h1>
          {demo ? <p>{t.start.demoNotice}</p> : null}
          {t.start.sourceLanguageNotice ? <p>{t.start.sourceLanguageNotice}</p> : null}
        </div>
      </div>
    </section>
  );
}

interface BidOverviewProps {
  analysis: Analysis;
  items: PriceRow[];
  risks: Risk[] | "unavailable" | null;
  estimateBasis: EstimateBasis | null;
  activeBidderId: string;
  histories: Record<string, BidderHistory>;
  onSelectBidder: (bidderId: string) => void;
  onSelectFlag: (flagId: string) => void;
  onOpenIssues: () => void;
  onOpenHistory: () => void;
}

export function BidOverview({
  analysis,
  items,
  risks,
  estimateBasis,
  activeBidderId,
  histories,
  onSelectBidder,
  onSelectFlag,
  onOpenIssues,
  onOpenHistory,
}: BidOverviewProps) {
  const { t, fmt } = useI18n();
  const [showBasis, setShowBasis] = useState(false);
  const estimateTotal = analysis.estimate_total;
  const activeBid = analysis.bids.find((bid) => bid.bidder_id === activeBidderId) ?? analysis.bids[0];
  const activeFlags = analysis.flags.filter((flag) => flag.bidder_id === activeBid?.bidder_id);
  const activeHistory = activeBid ? histories[activeBid.bidder_id] : undefined;
  const activeLabel =
    activeBid && activeBid.bidder_id.startsWith("bieter_")
      ? t.common.bidder(bidderLetter(activeBid.bidder_id))
      : activeBid?.bidder_name ?? "";

  return (
    <section className="bid-overview" aria-labelledby="bid-overview-title">
      <div className="bid-overview-head">
        <h2 id="bid-overview-title">{t.workspace.bidders}</h2>
      </div>

      <ol className="bid-mini-list">
        {analysis.bids.map((bid) => {
          const isActive = bid.bidder_id === activeBid?.bidder_id;
          const flagCount = analysis.flags.filter((flag) => flag.bidder_id === bid.bidder_id).length;
          return (
            <li key={bid.bidder_id} className={isActive ? "bid-mini-item is-active" : "bid-mini-item"}>
              <button
                type="button"
                className="bid-mini-btn"
                aria-pressed={isActive}
                onClick={() => onSelectBidder(bid.bidder_id)}
              >
                <span className="bid-mini-rank num">{fmt.qty(String(bid.rank))}</span>
                <span className="bid-mini-name">{bid.bidder_name}</span>
                <span className="bid-mini-total num">{fmt.money(bid.total)}</span>
                <span className="bid-mini-dev num">
                  {fmt.signedPct(bid.deviation_from_median_pct)} {t.summary.toMedian}
                </span>
                <span className={flagCount > 0 ? "bid-flag-count has-flags num" : "bid-flag-count num"}>
                  {t.summary.flagsCount(flagCount)}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {estimateTotal !== null ? (
        <div className="estimate-informal">
          <span className="muted small num">{t.summary.informalEstimate(fmt.money(estimateTotal))}</span>
          {estimateBasis ? (
            <button
              type="button"
              className="estimate-basis-toggle"
              aria-expanded={showBasis}
              aria-controls="estimate-basis"
              onClick={() => setShowBasis((open) => !open)}
            >
              {showBasis ? t.summary.basisHide : t.summary.basisShow}
            </button>
          ) : null}
        </div>
      ) : null}

      {showBasis && estimateBasis ? (
        <section id="estimate-basis" className="estimate-basis" aria-labelledby="estimate-basis-title">
          <div className="estimate-basis-head">
            <h3 id="estimate-basis-title">{t.summary.basisTitle}</h3>
            {estimateBasis.synthetic ? <span className="chip">{t.summary.basisSynthetic}</span> : null}
          </div>
          <p lang="de">{estimateBasis.summary}</p>
          <ul className="estimate-sources">
            {estimateBasis.sources.map((source) => (
              <li key={source.name}>
                <span className="estimate-source-name" lang="de">{source.name}</span>
                <span className="estimate-source-meta">
                  <span>{t.summary.basisKind[source.kind]}</span>
                  <span>{t.summary.basisYear(String(source.year))}</span>
                  <span>{t.summary.basisItems(fmt.qty(String(source.items_used)))}</span>
                  {source.index_pct !== null ? <span>{t.summary.basisIndex(fmt.signedPct(source.index_pct))}</span> : null}
                  <span>
                    {t.summary.basisCategories}: {source.categories.map((category) => t.chart.groupLabel(category)).join(", ")}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {activeBid ? (
        <div className="bidder-details panel" aria-live="polite">
          <div className="bidder-details-head">
            <div>
              <h3>{t.summary.detailsTitle(activeBid.bidder_name)}</h3>
              <p className="muted small num">
                {fmt.money(activeBid.total)} · {fmt.signedPct(activeBid.deviation_from_median_pct)} {t.summary.toMedian}
                {activeBid.deviation_from_estimate_pct !== null
                  ? ` · ${fmt.signedPct(activeBid.deviation_from_estimate_pct)} ${t.summary.toEstimate}`
                  : ""}
              </p>
            </div>
            <div className="bidder-details-badges">
              {activeBid.estimate_check ? (
                <span className={"bid-check bid-check-" + activeBid.estimate_check}>
                  {t.summary.estimateCheck[activeBid.estimate_check]}
                </span>
              ) : null}
              {activeHistory && activeHistory.project_count > 0 && activeHistory.avg_overrun_pct !== null ? (
                <button type="button" className="btn btn-compact" onClick={onOpenHistory}>
                  <span className={activeHistory.status === "review" ? "bid-history is-review" : "bid-history"}>
                    {activeHistory.status === "review"
                      ? t.summary.historyReview(fmt.signedPct(activeHistory.avg_overrun_pct))
                      : t.summary.historyOk(fmt.signedPct(activeHistory.avg_overrun_pct))}
                  </span>
                </button>
              ) : (
                <button type="button" className="btn btn-compact" onClick={onOpenHistory}>
                  {t.summary.detailsOpenHistory}
                </button>
              )}
            </div>
          </div>

          <div className="bidder-details-flags">
            <div className="bidder-details-row">
              <strong>{t.summary.detailsFlagged}</strong>
              {activeFlags.length > 0 ? (
                <button type="button" className="btn btn-compact" onClick={onOpenIssues}>
                  <span>{t.summary.detailsOpenIssues}</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </button>
              ) : null}
            </div>
            {activeFlags.length > 0 ? (
              <ul className="bidder-flag-chips">
                {activeFlags.map((flag) => (
                  <li key={flag.flag_id}>
                    <button
                      type="button"
                      className={`chip num flag-chip-${flag.kind}`}
                      onClick={() => onSelectFlag(flag.flag_id)}
                    >
                      {t.common.item(flag.oz)} · {fmt.money(flag.unit_price)}/{t.common.unit(flag.unit)}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted small">{t.flags.noneForBidder(activeBid.bidder_name)}</p>
            )}
          </div>

          <section id="risks" className="risk-panel bidder-risks" aria-labelledby="risks-title">
            <div className="panel-header">
              <h3 id="risks-title"><ShieldAlert size={16} aria-hidden="true" />{t.risks.title}</h3>
              {Array.isArray(risks) ? <span className="count num">{fmt.qty(String(risks.length))}</span> : null}
            </div>
            {Array.isArray(risks) && risks.length > 0 ? <p className="muted small risk-intro">{t.risks.intro}</p> : null}
            <RiskList
              risks={risks}
              items={items}
              activeBidderId={activeBid.bidder_id}
              activeBidderLabel={activeLabel}
              flags={analysis.flags}
            />
          </section>
        </div>
      ) : null}

      <p className="bid-rule">
        {t.summary.thresholds} {analysis.estimate_total !== null ? t.summary.estimateRule : ""}
      </p>
    </section>
  );
}
