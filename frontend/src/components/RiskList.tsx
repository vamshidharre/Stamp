"use client";

import { Loader2, ShieldAlert, Sparkles, Tag } from "lucide-react";
import { motion } from "motion/react";

import { useI18n } from "@/i18n/I18nProvider";
import type { Risk } from "@/lib/api";

export function RiskList({ risks }: { risks: Risk[] | null }) {
  const { t } = useI18n();
  if (risks === null) {
    return (
      <div className="risk-loading-box">
        <p className="risk-loading-head muted">
          <Loader2 size={14} className="spin" aria-hidden="true" />
          <span>{t.risks.loading}</span>
        </p>
        <div className="risk-skeleton" aria-hidden="true" />
        <div className="risk-skeleton" aria-hidden="true" />
      </div>
    );
  }
  if (risks.length === 0) return <p className="muted">{t.risks.none}</p>;
  return (
    <ul className="risks">
      {risks.map((risk, idx) => (
        <motion.li
          key={`${risk.oz}-${risk.finding}`}
          className="risk"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: Math.min(idx * 0.05, 0.16), ease: [0.23, 1, 0.32, 1] }}
        >
          <p className="risk-title">
            <ShieldAlert size={15} className="risk-icon" aria-hidden="true" />
            <span>
              {t.common.item(risk.oz)}: <span lang="de">{risk.finding}</span>
            </span>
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
        </motion.li>
      ))}
    </ul>
  );
}
