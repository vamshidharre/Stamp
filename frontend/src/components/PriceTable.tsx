import { useI18n } from "@/i18n/I18nProvider";
import type { Analysis, Flag, PriceRow } from "@/lib/api";
import { bidderLetter } from "@/lib/format";

interface Props {
  analysis: Analysis;
  items: PriceRow[];
  selected: string | null;
  activeBidderId: string;
  categoryFilter: string | null;
  onSelect: (flagId: string) => void;
  onClearFilter: () => void;
}

export function PriceTable({
  analysis,
  items,
  selected,
  activeBidderId,
  categoryFilter,
  onSelect,
  onClearFilter,
}: Props) {
  const { t, fmt } = useI18n();
  const flags = new Map<string, Flag>(analysis.flags.map((flag) => [flag.flag_id, flag]));
  const bidders = analysis.bids.map((bid) => bid.bidder_id);
  const hasEstimate = analysis.estimate_total !== null;
  const visibleItems = categoryFilter
    ? items.filter((row) =>
        categoryFilter === "00" ? !row.oz.includes(".") : row.oz.startsWith(`${categoryFilter}.`),
      )
    : items;
  return (
    <>
      {categoryFilter ? (
        <div className="table-filter-bar small">
          <span>{t.chart.activeFilter(categoryFilter)}</span>
          <button type="button" className="btn btn-compact" onClick={onClearFilter}>
            {t.chart.clearFilter}
          </button>
        </div>
      ) : null}
      <div className="table-wrap">
        <table className="prices">
          <thead>
            <tr>
              <th>{t.prices.item}</th>
              <th>{t.prices.service}</th>
              <th className="num">{t.prices.quantity}</th>
              {hasEstimate ? <th className="num col-estimate">{t.prices.estimate}</th> : null}
              {bidders.map((id) => {
                const headerClasses = ["num"];
                if (id === analysis.lowest_bidder_id) headerClasses.push("col-lowest");
                if (id === activeBidderId) headerClasses.push("col-active");
                return (
                  <th key={id} className={headerClasses.join(" ")}>
                    {t.common.bidder(bidderLetter(id))}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visibleItems.map((row) => (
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
                  if (id === activeBidderId) classes.push("col-active");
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
    </>
  );
}
