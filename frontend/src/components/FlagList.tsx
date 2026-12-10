import type { Explanation, Flag } from "@/lib/api";
import { bidderLetter, eur, pct, qty } from "@/lib/format";

export type Decision = "confirmed" | "dismissed";

interface Props {
  flags: Flag[];
  explanations: Explanation[] | null;
  decisions: Record<string, Decision>;
  selected: string | null;
  onDecide: (flagId: string, decision: Decision) => void;
}

const KIND_LABEL = { dumping: "Auffällig niedrig", markup: "Auffällig hoch" } as const;

export function FlagList({ flags, explanations, decisions, selected, onDecide }: Props) {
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
              <span className={`tag tag-${flag.kind}`}>{KIND_LABEL[flag.kind]}</span>
              <span className="flag-title">
                Bieter {bidderLetter(flag.bidder_id)} · OZ {flag.oz} {flag.short_text}
              </span>
            </header>
            <p className="flag-numbers num">
              {eur(flag.unit_price)} €/{flag.unit} statt Median {eur(flag.median_unit_price)} € ({pct(flag.deviation_pct)}{" "}
              %) · {qty(flag.qty)} {flag.unit}
            </p>
            <p className="flag-text">
              {explanation ? explanation.text : <span className="muted">Erklärung wird geladen …</span>}
            </p>
            <footer>
              <span className="muted small">
                Regel: {flag.rule}
                {explanation ? (explanation.by_claude ? " · Erklärung: Claude" : " · Erklärung: Textbaustein") : ""}
              </span>
              <span className="decide">
                <button
                  type="button"
                  className={decision === "confirmed" ? "btn btn-on" : "btn"}
                  onClick={() => onDecide(flag.flag_id, "confirmed")}
                >
                  Bestätigt
                </button>
                <button
                  type="button"
                  className={decision === "dismissed" ? "btn btn-off" : "btn"}
                  onClick={() => onDecide(flag.flag_id, "dismissed")}
                >
                  Fehlalarm
                </button>
              </span>
            </footer>
          </li>
        );
      })}
    </ul>
  );
}
