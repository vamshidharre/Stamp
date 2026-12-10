"use client";

import { Loader2, Sparkles, Tag } from "lucide-react";

import { useI18n } from "@/i18n/I18nProvider";
import type { Flag, PriceRow, Risk } from "@/lib/api";

interface RiskListProps {
  risks: Risk[] | "unavailable" | null;
  items?: PriceRow[];
  activeBidderId?: string;
  activeBidderLabel?: string;
  flags?: Flag[];
}

export function RiskList({ risks, items = [], activeBidderId = "", activeBidderLabel = "", flags = [] }: RiskListProps) {
  const { t, fmt } = useI18n();
  if (risks === null) {
    return (
      <div className="risk-loading-box" role="status">
        <p className="risk-loading-head muted">
          <Loader2 size={14} className="spin" aria-hidden="true" />
          <span>{t.risks.loading}</span>
        </p>
        <div className="risk-skeleton" aria-hidden="true" />
        <div className="risk-skeleton" aria-hidden="true" />
      </div>
    );
  }
  if (risks === "unavailable") return <p className="error" role="alert">{t.risks.unavailable}</p>;
  if (risks.length === 0) return <p className="muted risk-empty">{t.risks.none}</p>;
  const itemByOz = new Map(items.map((item) => [item.oz, item]));
  const bidderFlags = new Map(
    flags.filter((flag) => flag.bidder_id === activeBidderId).map((flag) => [flag.oz, flag]),
  );
  return (
    <ul className="risks">
      {risks.map((risk) => {
        const row = itemByOz.get(risk.oz);
        const unitPrice = row && activeBidderId ? row.prices[activeBidderId] : undefined;
        const flag = bidderFlags.get(risk.oz);
        const total =
          unitPrice !== null && unitPrice !== undefined && row
            ? (Number(unitPrice) * Number(row.qty)).toFixed(2)
            : null;
        return (
          <li
            key={`${risk.oz}-${risk.finding}`}
            className="risk"
          >
            <p className="risk-title">
              <span className="risk-item">{t.common.item(risk.oz)}:</span>{" "}
              <span lang="de">{risk.finding}</span>
            </p>
            {activeBidderId && row ? (
              <p className="risk-bidder-line num">
                <span>
                  {unitPrice !== null && unitPrice !== undefined && total !== null
                    ? t.summary.detailsRiskPrice(
                        activeBidderLabel,
                        fmt.money(unitPrice),
                        t.common.unit(row.unit),
                        fmt.money(total),
                      )
                    : t.summary.detailsRiskNotPriced(activeBidderLabel)}
                </span>
                {flag ? (
                  <span className={`tag tag-${flag.kind}`}>{t.flags.kind[flag.kind]}</span>
                ) : null}
              </p>
            ) : null}
            <blockquote lang="de">„{risk.source.quote}“</blockquote>
            <p className="risk-missing" lang="de">
              {risk.missing}
            </p>
            <p className="muted small risk-meta">
              {risk.by_claude ? <Sparkles size={12} aria-hidden="true" /> : <Tag size={12} aria-hidden="true" />}
              <span>
                {t.risks.source(risk.oz)} · {risk.by_claude ? t.risks.byClaude : t.risks.byKeyword}
              </span>
            </p>
          </li>
        );
      })}
    </ul>
  );
}
