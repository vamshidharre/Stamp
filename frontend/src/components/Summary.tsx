"use client";

import { LayoutGroup, motion } from "motion/react";

import { useI18n } from "@/i18n/I18nProvider";
import type { Analysis, BidderHistory } from "@/lib/api";

interface SummaryProps {
  analysis: Analysis;
  activeBidderId: string;
  histories: Record<string, BidderHistory>;
  onSelectBidder: (bidderId: string) => void;
}

export function Summary({ analysis, activeBidderId, histories, onSelectBidder }: SummaryProps) {
  const { t, fmt } = useI18n();

  return (
    <div className="summary">
      <LayoutGroup id="summary-bids">
        <ol className="bids">
          {analysis.bids.map((bid) => {
            const isLowest = bid.bidder_id === analysis.lowest_bidder_id;
            const isActive = bid.bidder_id === activeBidderId;
            const flagCount = analysis.flags.filter((flag) => flag.bidder_id === bid.bidder_id).length;
            const history = histories[bid.bidder_id];
            const cardClasses = ["bid", isLowest ? "bid-lowest" : "", isActive ? "bid-active" : ""]
              .filter(Boolean)
              .join(" ");
            return (
              <li key={bid.bidder_id} className={cardClasses}>
                {isActive ? (
                  <motion.span
                    layoutId="active-bidder-ring"
                    className="bid-active-bar"
                    transition={{ type: "spring", duration: 0.35, bounce: 0 }}
                    aria-hidden="true"
                  />
                ) : null}
                <motion.button
                  type="button"
                  className="bid-button"
                  aria-pressed={isActive}
                  whileTap={{ scale: 0.985 }}
                  transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
                  onClick={() => onSelectBidder(bid.bidder_id)}
                >
                  <span className="bid-rank">{bid.rank}</span>
                  <span className="bid-name">{bid.bidder_name}</span>
                  <span className="bid-total">
                    {fmt.money(bid.total)}
                  </span>
                  <span className="bid-dev">
                    <span>
                      {fmt.signedPct(bid.deviation_from_median_pct)} {t.summary.toMedian}
                    </span>
                    {bid.deviation_from_estimate_pct !== null ? (
                      <span>
                        {fmt.signedPct(bid.deviation_from_estimate_pct)} {t.summary.toEstimate}
                      </span>
                    ) : null}
                  </span>
                  <span className="bid-badges">
                    {bid.estimate_check ? (
                      <span className={`bid-check bid-check-${bid.estimate_check}`}>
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
                </motion.button>
              </li>
            );
          })}
        </ol>
      </LayoutGroup>
    </div>
  );
}
