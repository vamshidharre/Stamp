"use client";

import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import type { Ref } from "react";

import { BidGapRuler } from "@/components/BidGapRuler";
import { useI18n } from "@/i18n/I18nProvider";
import type { Analysis, BidderHistory } from "@/lib/api";
import { bidderLetter } from "@/lib/format";

interface SummaryProps {
  analysis: Analysis;
  activeBidderId: string;
  histories: Record<string, BidderHistory>;
  onSelectBidder: (bidderId: string) => void;
  demo: boolean;
  headingRef: Ref<HTMLHeadingElement>;
}

export function Summary({ analysis, activeBidderId, histories, onSelectBidder, demo, headingRef }: SummaryProps) {
  const { t, fmt } = useI18n();
  const lowest = analysis.bids.find((bid) => bid.bidder_id === analysis.lowest_bidder_id);
  const lowestLabel = analysis.lowest_bidder_id.startsWith("bieter_")
    ? t.common.bidder(bidderLetter(analysis.lowest_bidder_id))
    : lowest?.bidder_name ?? analysis.lowest_bidder_id;
  const lowestFlags = analysis.flags.filter((flag) => flag.bidder_id === analysis.lowest_bidder_id).length;
  const AlertIcon = analysis.alert === "red" ? AlertTriangle : analysis.alert === "amber" ? Info : CheckCircle2;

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
        <div className={"alert alert-" + analysis.alert}>
          <p className="alert-kicker">
            <AlertIcon size={16} aria-hidden="true" />
            {t.summary.headline[analysis.alert]}
          </p>
          <p className="alert-value">{fmt.pct(analysis.gap_lowest_to_second_pct)}</p>
          <p className="alert-main">{t.summary.gapContext(lowestLabel)}</p>
          <BidGapRuler gap={analysis.gap_lowest_to_second_pct} />
          <p className="alert-sub">{t.summary.flaggedPrices(lowestFlags)}</p>
        </div>
      </div>

      <section className="bid-overview" aria-labelledby="bid-overview-title">
        <div className="bid-overview-head">
          <h2 id="bid-overview-title">{t.workspace.bidders}</h2>
          {analysis.estimate_total !== null ? (
            <p className="estimate-reference">{t.chart.estimateLine} <strong>{fmt.money(analysis.estimate_total)}</strong></p>
          ) : null}
        </div>
        <ol className="bids">
          {analysis.bids.map((bid) => {
            const isActive = bid.bidder_id === activeBidderId;
            const flagCount = analysis.flags.filter((flag) => flag.bidder_id === bid.bidder_id).length;
            const history = histories[bid.bidder_id];
            return (
              <li key={bid.bidder_id} className={isActive ? "bid bid-active" : "bid"}>
                <button
                  type="button"
                  className="bid-button"
                  aria-pressed={isActive}
                  onClick={() => onSelectBidder(bid.bidder_id)}
                >
                  <span className="bid-rank">{fmt.qty(String(bid.rank))}</span>
                  <span className="bid-label">{t.common.bidder(bidderLetter(bid.bidder_id))}</span>
                  <span className="bid-name">{bid.bidder_name}</span>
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
          })}
        </ol>
        <p className="bid-rule">
          {t.summary.thresholds} {analysis.estimate_total !== null ? t.summary.estimateRule : ""}
        </p>
      </section>
    </section>
  );
}
