import type { Analysis, Flag, PriceRow } from "@/lib/api";
import { bidderLetter, eur, qty } from "@/lib/format";

interface Props {
  analysis: Analysis;
  items: PriceRow[];
  selected: string | null;
  onSelect: (flagId: string) => void;
}

export function PriceTable({ analysis, items, selected, onSelect }: Props) {
  const flags = new Map<string, Flag>(analysis.flags.map((flag) => [flag.flag_id, flag]));
  const bidders = analysis.bids.map((bid) => bid.bidder_id);
  return (
    <div className="table-wrap">
      <table className="prices">
        <thead>
          <tr>
            <th>OZ</th>
            <th>Leistung</th>
            <th className="num">Menge</th>
            {bidders.map((id) => (
              <th key={id} className={id === analysis.lowest_bidder_id ? "num col-lowest" : "num"}>
                Bieter {bidderLetter(id)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((row) => (
            <tr key={row.oz}>
              <td className="oz">{row.oz}</td>
              <td>{row.short_text}</td>
              <td className="num">
                {qty(row.qty)} {row.unit}
              </td>
              {bidders.map((id) => {
                const flag = flags.get(`${id}:${row.oz}`);
                const classes = ["num", "price"];
                if (flag) classes.push(`flag-${flag.kind}`);
                if (flag && flag.flag_id === selected) classes.push("is-selected");
                return (
                  <td key={id} className={classes.join(" ")}>
                    {flag ? (
                      <button type="button" onClick={() => onSelect(flag.flag_id)}>
                        {eur(row.prices[id] ?? null)}
                      </button>
                    ) : (
                      eur(row.prices[id] ?? null)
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
