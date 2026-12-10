import { useI18n } from "@/i18n/I18nProvider";
import type { Analysis, Flag, PriceRow } from "@/lib/api";
import { bidderLetter } from "@/lib/format";

interface Props {
  analysis: Analysis;
  items: PriceRow[];
  selected: string | null;
  onSelect: (flagId: string) => void;
}

export function PriceTable({ analysis, items, selected, onSelect }: Props) {
  const { t, fmt } = useI18n();
  const flags = new Map<string, Flag>(analysis.flags.map((flag) => [flag.flag_id, flag]));
  const bidders = analysis.bids.map((bid) => bid.bidder_id);
  const hasEstimate = analysis.estimate_total !== null;
  return (
    <div className="table-wrap">
      <table className="prices">
        <thead>
          <tr>
            <th>{t.prices.item}</th>
            <th>{t.prices.service}</th>
            <th className="num">{t.prices.quantity}</th>
            {hasEstimate ? <th className="num col-estimate">{t.prices.estimate}</th> : null}
            {bidders.map((id) => (
              <th key={id} className={id === analysis.lowest_bidder_id ? "num col-lowest" : "num"}>
                {t.common.bidder(bidderLetter(id))}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((row) => (
            <tr key={row.oz}>
              <td className="oz">{row.oz}</td>
              <td lang="de">{row.short_text}</td>
              <td className="num">
                {fmt.qty(row.qty)} {row.unit}
              </td>
              {hasEstimate ? <td className="num col-estimate">{fmt.eur(row.estimate)}</td> : null}
              {bidders.map((id) => {
                const flag = flags.get(`${id}:${row.oz}`);
                const classes = ["num", "price"];
                if (flag) classes.push(`flag-${flag.kind}`);
                if (flag && flag.flag_id === selected) classes.push("is-selected");
                return (
                  <td key={id} className={classes.join(" ")}>
                    {flag ? (
                      <button type="button" onClick={() => onSelect(flag.flag_id)}>
                        {fmt.eur(row.prices[id] ?? null)}
                      </button>
                    ) : (
                      fmt.eur(row.prices[id] ?? null)
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
