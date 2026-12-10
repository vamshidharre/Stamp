import { useI18n } from "@/i18n/I18nProvider";
import type { Risk } from "@/lib/api";

export function RiskList({ risks }: { risks: Risk[] | null }) {
  const { t } = useI18n();
  if (risks === null) return <p className="muted">{t.risks.loading}</p>;
  if (risks.length === 0) return <p className="muted">{t.risks.none}</p>;
  return (
    <ul className="risks">
      {risks.map((risk) => (
        <li key={`${risk.oz}-${risk.finding}`} className="risk">
          <p className="risk-title">
            {t.common.item(risk.oz)}: <span lang="de">{risk.finding}</span>
          </p>
          <blockquote lang="de">„{risk.source.quote}“</blockquote>
          <p className="risk-missing" lang="de">
            {risk.missing}
          </p>
          <p className="muted small">
            {t.risks.source(risk.source.ref)} · {risk.by_claude ? t.risks.byClaude : t.risks.byKeyword}
          </p>
        </li>
      ))}
    </ul>
  );
}
