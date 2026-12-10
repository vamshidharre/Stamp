import type { Analysis } from "@/lib/api";
import { bidderLetter, eur, pct } from "@/lib/format";

const HEADLINE = {
  red: "Prüfschwelle überschritten",
  amber: "Auffälliger Abstand",
  green: "Kein auffälliger Abstand",
} as const;

export function Summary({ analysis }: { analysis: Analysis }) {
  const lowest = analysis.bids.find((bid) => bid.bidder_id === analysis.lowest_bidder_id);
  const lowestFlags = analysis.flags.filter((flag) => flag.bidder_id === analysis.lowest_bidder_id).length;
  return (
    <section className="summary">
      <div className={`alert alert-${analysis.alert}`}>
        <p className="alert-kicker">{HEADLINE[analysis.alert]}</p>
        <p className="alert-main">
          Bieter {lowest ? bidderLetter(lowest.bidder_id) : "?"} liegt{" "}
          <strong>{pct(analysis.gap_lowest_to_second_pct)} %</strong> unter dem zweitgünstigsten Angebot
        </p>
        <p className="alert-sub">
          {pct(analysis.gap_lowest_to_median_pct)} % unter dem Median · {lowestFlags} auffällige Einheitspreise ·
          Prüfschwellen 10 % / 20 % (interne Prüfregel, keine gesetzliche Grenze)
        </p>
      </div>
      <ol className="bids">
        {analysis.bids.map((bid) => (
          <li key={bid.bidder_id} className={bid.bidder_id === analysis.lowest_bidder_id ? "bid bid-lowest" : "bid"}>
            <span className="bid-rank">{bid.rank}</span>
            <span className="bid-name">{bid.bidder_name}</span>
            <span className="bid-total num">{eur(bid.total)} €</span>
            <span className="bid-dev num">
              {bid.deviation_from_median_pct.startsWith("-") ? "" : "+"}
              {pct(bid.deviation_from_median_pct)} % zum Median
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
