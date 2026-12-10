import { useI18n } from "@/i18n/I18nProvider";
import type { Analysis } from "@/lib/api";
import { bidderLetter } from "@/lib/format";

export function Summary({ analysis }: { analysis: Analysis }) {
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
        {analysis.bids.map((bid) => (
          <li key={bid.bidder_id} className={bid.bidder_id === analysis.lowest_bidder_id ? "bid bid-lowest" : "bid"}>
            <span className="bid-rank">{bid.rank}</span>
            <span className="bid-name">{bid.bidder_name}</span>
            <span className="bid-total num">{fmt.eur(bid.total)} €</span>
            <span className="bid-dev num">
              {bid.deviation_from_median_pct.startsWith("-") ? "" : "+"}
              {fmt.pct(bid.deviation_from_median_pct)} % {t.summary.toMedian}
              {bid.deviation_from_estimate_pct !== null ? (
                <>
                  {" · "}
                  {bid.deviation_from_estimate_pct.startsWith("-") ? "" : "+"}
                  {fmt.pct(bid.deviation_from_estimate_pct)} % {t.summary.toEstimate}
                </>
              ) : null}
            </span>
            {bid.estimate_check ? (
              <span className={`bid-check bid-check-${bid.estimate_check}`}>
                {t.summary.estimateCheck[bid.estimate_check]}
              </span>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
