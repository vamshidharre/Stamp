"use client";

import { AlertTriangle, ArrowRight, CheckCircle2, Info } from "lucide-react";
import { type Ref, useState } from "react";

import type { CaseStep } from "@/components/CaseStepper";
import { useI18n } from "@/i18n/I18nProvider";
import type { Analysis, BidderHistory, EstimateBasis } from "@/lib/api";
import { bidderLetter } from "@/lib/format";

interface SummaryProps {
  analysis: Analysis;
  demo: boolean;
  headingRef: Ref<HTMLHeadingElement>;
  activeStep: CaseStep;
  confirmedCount: number;
  onGoToStep: (step: CaseStep) => void;
}

export function Summary({
  analysis,
  demo,
  headingRef,
  activeStep,
  confirmedCount,
  onGoToStep,
}: SummaryProps) {
  const { t, fmt } = useI18n();
  const lowest = analysis.bids.find((bid) => bid.bidder_id === analysis.lowest_bidder_id);
  const lowestLabel = analysis.lowest_bidder_id.startsWith("bieter_")
    ? t.common.bidder(bidderLetter(analysis.lowest_bidder_id))
    : lowest?.bidder_name ?? analysis.lowest_bidder_id;
  const lowestFlags = analysis.flags.filter((flag) => flag.bidder_id === analysis.lowest_bidder_id).length;
  const totalFlags = analysis.flags.length;
  const warningBadgeCount = lowestFlags > 0 ? lowestFlags : totalFlags;
  const AlertIcon = analysis.alert === "red" ? AlertTriangle : analysis.alert === "amber" ? Info : CheckCircle2;

  const nextAction =
    activeStep === "compare"
      ? {
          step: "warnings" as const,
          label: warningBadgeCount > 0 ? t.summary.nextCheckWarnings(warningBadgeCount) : t.summary.nextOpenWarnings,
        }
      : activeStep === "warnings" && confirmedCount > 0
        ? {
            step: "letter" as const,
            label: t.summary.nextWriteLetter(confirmedCount),
          }
        : activeStep === "letter" && confirmedCount === 0
          ? {
              step: "warnings" as const,
              label: t.letter.goToWarnings,
            }
          : null;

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
        <div className="alert">
          <p className={"alert-kicker alert-" + analysis.alert}>
            <AlertIcon size={16} aria-hidden="true" />
            {t.summary.headline[analysis.alert]}
          </p>
          <p className="alert-value">{fmt.pct(analysis.gap_lowest_to_second_pct)}</p>
          <p className="alert-main">{t.summary.gapContext(lowestLabel)}</p>
          <p className="alert-sub">{t.summary.flaggedPrices(lowestFlags)}</p>
          {nextAction ? (
            <div className="alert-actions">
              <button type="button" className="btn btn-primary" onClick={() => onGoToStep(nextAction.step)}>
                <span>{nextAction.label}</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

interface BidOverviewProps {
  analysis: Analysis;
  estimateBasis: EstimateBasis | null;
  activeBidderId: string;
  histories: Record<string, BidderHistory>;
  onSelectBidder: (bidderId: string) => void;
}

export function BidOverview({
  analysis,
  estimateBasis,
  activeBidderId,
  histories,
  onSelectBidder,
}: BidOverviewProps) {
  const { t, fmt } = useI18n();
  const [showBasis, setShowBasis] = useState(false);
  const estimateTotal = analysis.estimate_total;
  const estimateSlot =
    estimateTotal === null ? -1 : analysis.bids.filter((bid) => Number(bid.total) <= Number(estimateTotal)).length;

  const estimateCard =
    estimateTotal === null ? null : (
      <li key="estimate" className="bid bid-estimate">
        <div className="bid-button bid-estimate-card">
          <span className="bid-rank">{t.summary.estimateRank}</span>
          <span className="bid-label">{t.summary.estimateCard}</span>
          <span className="bid-total">{fmt.money(estimateTotal)}</span>
          <span className="bid-dev">{t.summary.estimateCardNote}</span>
          {estimateBasis ? (
            <span className="bid-badges">
              <button
                type="button"
                className="estimate-basis-toggle"
                aria-expanded={showBasis}
                aria-controls="estimate-basis"
                onClick={() => setShowBasis((open) => !open)}
              >
                {showBasis ? t.summary.basisHide : t.summary.basisShow}
              </button>
            </span>
          ) : null}
        </div>
      </li>
    );

  return (
    <section className="bid-overview" aria-labelledby="bid-overview-title">
      <div className="bid-overview-head">
        <h2 id="bid-overview-title">{t.workspace.bidders}</h2>
      </div>
      <ol className="bids">
        {analysis.bids.flatMap((bid, index) => {
          const isActive = bid.bidder_id === activeBidderId;
          const flagCount = analysis.flags.filter((flag) => flag.bidder_id === bid.bidder_id).length;
          const history = histories[bid.bidder_id];
          const card = (
            <li key={bid.bidder_id} className={isActive ? "bid bid-active" : "bid"}>
              <button
                type="button"
                className="bid-button"
                aria-pressed={isActive}
                onClick={() => onSelectBidder(bid.bidder_id)}
              >
                <span className="bid-rank">{fmt.qty(String(bid.rank))}</span>
                <span className="bid-label">{bid.bidder_name}</span>
                <span className="bid-total">{fmt.money(bid.total)}</span>
                <span className="bid-dev">
                  <span>{fmt.signedPct(bid.deviation_from_median_pct)} {t.summary.toMedian}</span>
                  {bid.deviation_from_estimate_pct !== null ? (
                    <span>{fmt.signedPct(bid.deviation_from_estimate_pct)} {t.summary.toEstimate}</span>
                  ) : null}
                </span>
                <span className="bid-badges">
                  {bid.estimate_check ? (
                    <span className={"bid-check bid-check-" + bid.estimate_check}>
                      {t.summary.estimateCheck[bid.estimate_check]}
                    </span>
                  ) : null}
                  <span className={flagCount > 0 ? "bid-flag-count has-flags" : "bid-flag-count"}>
                    {t.summary.flagsCount(flagCount)}
                  </span>
                  {history && history.project_count > 0 && history.avg_overrun_pct !== null ? (
                    <span className={history.status === "review" ? "bid-history is-review" : "bid-history"}>
                      {history.status === "review"
                        ? t.summary.historyReview(fmt.signedPct(history.avg_overrun_pct))
                        : t.summary.historyOk(fmt.signedPct(history.avg_overrun_pct))}
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          );
          return index === estimateSlot ? [estimateCard, card] : [card];
        })}
        {estimateSlot === analysis.bids.length ? estimateCard : null}
      </ol>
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
      <p className="bid-rule">
        {t.summary.thresholds} {analysis.estimate_total !== null ? t.summary.estimateRule : ""}
      </p>
    </section>
  );
}
