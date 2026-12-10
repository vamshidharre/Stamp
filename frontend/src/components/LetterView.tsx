import { useI18n } from "@/i18n/I18nProvider";
import type { Letter } from "@/lib/api";

export function LetterView({ letter }: { letter: Letter }) {
  const { t } = useI18n();
  return (
    <article className="letter">
      <p className="draft-stamp">{t.letter.draftStamp}</p>
      {t.letter.germanOnlyNotice ? <p className="muted small">{t.letter.germanOnlyNotice}</p> : null}
      <p className="letter-to">{t.letter.to(letter.bidder_name)}</p>
      <p className="letter-subject" lang="de">
        {t.letter.subject(letter.subject)}
      </p>
      <pre className="letter-body" lang="de">
        {letter.body}
      </pre>
      <div className="letter-actions">
        <button type="button" className="btn" onClick={() => navigator.clipboard.writeText(letter.body)}>
          {t.letter.copy}
        </button>
        <span className="muted small">{letter.by_claude ? t.letter.byClaude : t.letter.byTemplate}</span>
      </div>
      <h3>{t.letter.sources}</h3>
      <ul className="sources">
        {letter.sources.map((source) => (
          <li key={`${source.kind}-${source.ref}`}>
            <strong>{source.ref}</strong>{" "}
            {source.url ? (
              <a href={source.url} target="_blank" rel="noreferrer">
                {t.letter.sourceLink}
              </a>
            ) : null}
            <p className="muted small" lang="de">
              {source.quote}
            </p>
          </li>
        ))}
      </ul>
    </article>
  );
}
