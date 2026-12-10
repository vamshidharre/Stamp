import type { Letter } from "@/lib/api";

export function LetterView({ letter }: { letter: Letter }) {
  return (
    <article className="letter">
      <p className="draft-stamp">Entwurf · Freigabe durch Sachbearbeitung erforderlich</p>
      <p className="letter-to">An: {letter.bidder_name}</p>
      <p className="letter-subject">Betreff: {letter.subject}</p>
      <pre className="letter-body">{letter.body}</pre>
      <div className="letter-actions">
        <button type="button" className="btn" onClick={() => navigator.clipboard.writeText(letter.body)}>
          Text kopieren
        </button>
        <span className="muted small">
          {letter.by_claude ? "Formuliert von Claude; Zahlen und Tabelle aus dem Code" : "Textbaustein (Claude nicht verfügbar)"}
        </span>
      </div>
      <h3>Belege</h3>
      <ul className="sources">
        {letter.sources.map((source) => (
          <li key={`${source.kind}-${source.ref}`}>
            <strong>{source.ref}</strong>{" "}
            {source.url ? (
              <a href={source.url} target="_blank" rel="noreferrer">
                Quelle
              </a>
            ) : null}
            <p className="muted small">{source.quote}</p>
          </li>
        ))}
      </ul>
    </article>
  );
}
