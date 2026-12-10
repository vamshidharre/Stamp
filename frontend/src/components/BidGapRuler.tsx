"use client";

import { useI18n } from "@/i18n/I18nProvider";

const REVIEW_THRESHOLD = 10;
const HIGH_THRESHOLD = 20;

export function BidGapRuler({ gap }: { gap: string }) {
  const { t, fmt } = useI18n();
  const value = Number(gap);
  const max = Math.max(30, Math.ceil((value + 5) / 10) * 10);
  const offset = (point: number) => `${Math.max(0, Math.min(100, 100 * point / max))}%`;
  const review = fmt.wholePct(REVIEW_THRESHOLD);
  const high = fmt.wholePct(HIGH_THRESHOLD);

  return (
    <div className="gap-ruler" role="img" aria-label={t.board.ruler(fmt.pct(gap), review, high)}>
      <div className="gap-track" aria-hidden="true">
        <span className="gap-band gap-band-review" style={{ left: offset(REVIEW_THRESHOLD) }} />
        <span className="gap-band gap-band-high" style={{ left: offset(HIGH_THRESHOLD) }} />
        <span className="gap-marker" style={{ left: offset(value) }} />
      </div>
      <div className="gap-labels" aria-hidden="true">
        <span style={{ left: offset(REVIEW_THRESHOLD) }}>{review}</span>
        <span style={{ left: offset(HIGH_THRESHOLD) }}>{high}</span>
        <span className="gap-scale-end">{fmt.wholePct(max)}</span>
      </div>
    </div>
  );
}
