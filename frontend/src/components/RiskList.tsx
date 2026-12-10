"use client";

import { Loader2, Sparkles, Tag } from "lucide-react";

import { useI18n } from "@/i18n/I18nProvider";
import type { Risk } from "@/lib/api";

export function RiskList({ risks }: { risks: Risk[] | "unavailable" | null }) {
  const { t } = useI18n();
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
  return (
    <ul className="risks">
      {risks.map((risk) => (
        <li
          key={`${risk.oz}-${risk.finding}`}
          className="risk"
        >
          <p className="risk-title">
            <span className="risk-item">{t.common.item(risk.oz)}:</span>{" "}
            <span lang="de">{risk.finding}</span>
          </p>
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
      ))}
    </ul>
  );
}
