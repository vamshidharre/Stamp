"use client";

import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { LayoutGroup, motion } from "motion/react";
import { useCallback } from "react";

import { NumberTicker } from "@/components/NumberTicker";
import { useI18n } from "@/i18n/I18nProvider";
import type { Analysis, BidderHistory } from "@/lib/api";
import { bidderLetter } from "@/lib/format";

interface SummaryProps {
  analysis: Analysis;
  activeBidderId: string;
  histories: Record<string, BidderHistory>;
  onSelectBidder: (bidderId: string) => void;
}

export function Summary({ analysis, activeBidderId, histories, onSelectBidder }: SummaryProps) {
  const { t, fmt } = useI18n();
  const lowest = analysis.bids.find((bid) => bid.bidder_id === analysis.lowest_bidder_id);
  const lowestFlags = analysis.flags.filter((flag) => flag.bidder_id === analysis.lowest_bidder_id).length;

  const formatMoneyTick = useCallback((n: number) => fmt.money(n.toFixed(2)), [fmt]);
  const formatPctTick = useCallback((n: number) => fmt.pct(n.toFixed(1)), [fmt]);

  const AlertIcon = analysis.alert === "red" ? AlertTriangle : analysis.alert === "amber" ? Info : CheckCircle2;

  return (
    <section className="summary">
      <motion.div
        className={`alert alert-${analysis.alert}`}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
      >
        <p className="alert-kicker">
          <AlertIcon size={14} aria-hidden="true" />
          <span>{t.summary.headline[analysis.alert]}</span>
        </p>
        <p className="alert-main">
          {t.summary.lowestBefore(t.common.bidder(lowest ? bidderLetter(lowest.bidder_id) : "?"))}
          <strong className="num-strong">
            <NumberTicker value={Number(analysis.gap_lowest_to_second_pct)} format={formatPctTick} />
          </strong>
          {t.summary.lowestAfter}
        </p>
        <p className="alert-sub">
          {t.summary.belowMedian(fmt.pct(analysis.gap_lowest_to_median_pct))} · {t.summary.flaggedPrices(lowestFlags)}{" "}
          · {t.summary.thresholds}
        </p>
        {analysis.estimate_total ? (
          <p className="alert-sub">
            {t.summary.estimate(fmt.money(analysis.estimate_total))} · {t.summary.estimateRule}
          </p>
        ) : null}
      </motion.div>

      <LayoutGroup id="summary-bids">
        <ol className="bids">
          {analysis.bids.map((bid, idx) => {
            const isLowest = bid.bidder_id === analysis.lowest_bidder_id;
            const isActive = bid.bidder_id === activeBidderId;
            const flagCount = analysis.flags.filter((flag) => flag.bidder_id === bid.bidder_id).length;
            const history = histories[bid.bidder_id];
            const cardClasses = ["bid", isLowest ? "bid-lowest" : "", isActive ? "bid-active" : ""]
              .filter(Boolean)
              .join(" ");
            const delay = Math.min(idx * 0.045, 0.16);
            return (
              <motion.li
                key={bid.bidder_id}
                className={cardClasses}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay, ease: [0.23, 1, 0.32, 1] }}
              >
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
                    <NumberTicker value={Number(bid.total)} format={formatMoneyTick} />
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
              </motion.li>
            );
          })}
        </ol>
      </LayoutGroup>
    </section>
  );
}
