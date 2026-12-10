import type { Risk } from "@/lib/api";

export function RiskList({ risks }: { risks: Risk[] | null }) {
  if (risks === null) return <p className="muted">Claude liest das Leistungsverzeichnis …</p>;
  if (risks.length === 0) return <p className="muted">Keine Schadstoffhinweise ohne passende LV-Position gefunden.</p>;
  return (
    <ul className="risks">
      {risks.map((risk) => (
        <li key={`${risk.oz}-${risk.finding}`} className="risk">
          <p className="risk-title">
            OZ {risk.oz}: {risk.finding}
          </p>
          <blockquote>„{risk.source.quote}“</blockquote>
          <p className="risk-missing">{risk.missing}</p>
          <p className="muted small">
            Quelle: Leistungsverzeichnis, {risk.source.ref} · {risk.by_claude ? "gefunden von Claude" : "Stichwortregel"}
          </p>
        </li>
      ))}
    </ul>
  );
}
