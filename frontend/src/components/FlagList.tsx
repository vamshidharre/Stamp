import { useI18n } from "@/i18n/I18nProvider";
import type { Explanation, Flag } from "@/lib/api";
import { bidderLetter } from "@/lib/format";

export type Decision = "confirmed" | "dismissed";

interface Props {
  flags: Flag[];
  explanations: Explanation[] | null;
  decisions: Record<string, Decision>;
  selected: string | null;
  onDecide: (flagId: string, decision: Decision) => void;
}

export function FlagList({ flags, explanations, decisions, selected, onDecide }: Props) {
  const { t, fmt } = useI18n();
  const byId = new Map((explanations ?? []).map((item) => [item.flag_id, item]));
  return (
    <ul className="flags">
      {flags.map((flag) => {
        const explanation = byId.get(flag.flag_id);
        const decision = decisions[flag.flag_id];
        return (
          <li
            key={flag.flag_id}
            id={`flag-${flag.flag_id}`}
            className={`flag flag-card-${flag.kind} ${selected === flag.flag_id ? "is-selected" : ""} ${decision ? `is-${decision}` : ""}`}
          >
            <header>
              <span className={`tag tag-${flag.kind}`}>{t.flags.kind[flag.kind]}</span>
              <span className="flag-title">
                {t.common.bidder(bidderLetter(flag.bidder_id))} · {t.common.item(flag.oz)}{" "}
                <span lang="de">{flag.short_text}</span>
              </span>
            </header>
            <p className="flag-numbers num">
              {fmt.money(flag.unit_price)}/{flag.unit} · {fmt.qty(flag.qty)} {flag.unit}
            </p>
            <ul className="flag-refs">
              {flag.median_unit_price !== null && flag.deviation_pct !== null ? (
                <li>
                  {t.flags.insteadOfMedian}: {fmt.money(flag.median_unit_price)} ({fmt.signedPct(flag.deviation_pct)})
                </li>
              ) : null}
              {flag.estimate_unit_price !== null && flag.estimate_deviation_pct !== null ? (
                <li>
                  {t.flags.estimate}: {fmt.money(flag.estimate_unit_price)} ({fmt.signedPct(flag.estimate_deviation_pct)})
                </li>
              ) : null}
            </ul>
            <p className="flag-basis small">
              {flag.basis.map((basis) => (
                <span key={basis} className="chip">
                  {t.flags.basis[basis]}
                </span>
              ))}
            </p>
            <p className="flag-text" lang="de">
              {explanation ? explanation.text : <span className="muted">{t.flags.explanationLoading}</span>}
            </p>
            <footer>
              <span className="muted small">
                {t.flags.rule(flag.kind, flag.basis)}
                {explanation
                  ? ` · ${explanation.by_claude ? t.flags.explanationByClaude : t.flags.explanationByTemplate}`
                  : ""}
              </span>
              <span className="decide">
                <button
                  type="button"
                  className={decision === "confirmed" ? "btn btn-on" : "btn"}
                  onClick={() => onDecide(flag.flag_id, "confirmed")}
                >
                  {t.flags.confirm}
                </button>
                <button
                  type="button"
                  className={decision === "dismissed" ? "btn btn-off" : "btn"}
                  onClick={() => onDecide(flag.flag_id, "dismissed")}
                >
                  {t.flags.dismiss}
                </button>
              </span>
            </footer>
          </li>
        );
      })}
    </ul>
  );
}
