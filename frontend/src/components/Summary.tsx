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
  return (
    <section className="summary">
      <div className={`alert alert-${analysis.alert}`}>
        <p className="alert-kicker">{t.summary.headline[analysis.alert]}</p>
        <p className="alert-main">
          {t.summary.lowestBefore(t.common.bidder(lowest ? bidderLetter(lowest.bidder_id) : "?"))}
          <strong>{fmt.pct(analysis.gap_lowest_to_second_pct)} %</strong>
          {t.summary.lowestAfter}
        </p>
        <p className="alert-sub">
          {t.summary.belowMedian(fmt.pct(analysis.gap_lowest_to_median_pct))} · {t.summary.flaggedPrices(lowestFlags)}{" "}
          · {t.summary.thresholds}
        </p>
        {analysis.estimate_total ? (
          <p className="alert-sub">
            {t.summary.estimate(fmt.eur(analysis.estimate_total))} · {t.summary.estimateRule}
          </p>
        ) : null}
      </div>
      <ol className="bids">
        {analysis.bids.map((bid) => {
          const isLowest = bid.bidder_id === analysis.lowest_bidder_id;
          const isActive = bid.bidder_id === activeBidderId;
          const flagCount = analysis.flags.filter((flag) => flag.bidder_id === bid.bidder_id).length;
          const history = histories[bid.bidder_id];
          const cardClasses = [
            "bid",
            isLowest ? "bid-lowest" : "",
            isActive ? "bid-active" : "",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <li key={bid.bidder_id} className={cardClasses}>
              <button
                type="button"
                className="bid-button"
                aria-pressed={isActive}
                onClick={() => onSelectBidder(bid.bidder_id)}
              >
                <span className="bid-rank">{bid.rank}</span>
                <span className="bid-name">{bid.bidder_name}</span>
                <span className="bid-total">{fmt.eur(bid.total)} €</span>
                <span className="bid-dev">
                  <span>
                    {bid.deviation_from_median_pct.startsWith("-") ? "" : "+"}
                    {fmt.pct(bid.deviation_from_median_pct)} % {t.summary.toMedian}
                  </span>
                  {bid.deviation_from_estimate_pct !== null ? (
                    <span>
                      {bid.deviation_from_estimate_pct.startsWith("-") ? "" : "+"}
                      {fmt.pct(bid.deviation_from_estimate_pct)} % {t.summary.toEstimate}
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
                        ? t.summary.historyReview(fmt.pct(history.avg_overrun_pct))
                        : t.summary.historyOk(fmt.pct(history.avg_overrun_pct))}
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
