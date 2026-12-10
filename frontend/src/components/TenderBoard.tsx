"use client";

import { Loader2 } from "lucide-react";
import Image from "next/image";

import { useI18n } from "@/i18n/I18nProvider";
import type { Analysis, CaseView } from "@/lib/api";

export type PreviewState = "loading" | "ready" | "offline";

interface TenderBoardProps {
  demo: CaseView | null;
  demoState: PreviewState;
  openingId: string | null;
  busy: boolean;
  onOpenDemo: () => void;
}

interface TenderCardProps {
  title: string;
  tag: string;
  facts: string | null;
  analysis: Analysis | null;
  state: PreviewState;
  opening: boolean;
  disabled: boolean;
  photo: { src: string; alt: string; credit: string };
  onOpen: () => void;
}

function TenderFigures({ analysis }: { analysis: Analysis }) {
  const { t, fmt } = useI18n();
  const lowest = analysis.bids.find((bid) => bid.bidder_id === analysis.lowest_bidder_id);
  return (
    <>
      <dl className="tender-figures">
        <div>
          <dt>{t.board.bids}</dt>
          <dd>{analysis.bids.length}</dd>
        </div>
        {analysis.estimate_total ? (
          <div>
            <dt>{t.board.estimate}</dt>
            <dd>{fmt.money(analysis.estimate_total)}</dd>
          </div>
        ) : null}
        {lowest ? (
          <div>
            <dt>{t.board.lowest}</dt>
            <dd>{fmt.money(lowest.total)}</dd>
          </div>
        ) : null}
        <div>
          <dt>{t.board.gap}</dt>
          <dd>{fmt.pct(analysis.gap_lowest_to_second_pct)}</dd>
        </div>
      </dl>
      <p className={`tender-status is-${analysis.alert}`}>{t.summary.headline[analysis.alert]}</p>
    </>
  );
}

function TenderCard({ title, tag, facts, analysis, state, opening, disabled, photo, onOpen }: TenderCardProps) {
  const { t } = useI18n();
  return (
    <article className={opening ? "tender-card is-opening" : "tender-card"}>
      <div className="tender-photo">
        <Image src={photo.src} alt={photo.alt} fill loading="eager" sizes="(max-width: 760px) 100vw, 460px" />
      </div>
      <div className="tender-body">
        <p className="tender-tag">{tag}</p>
        <h2 className="tender-title" lang="de">
          <button type="button" className="tender-open" disabled={disabled} onClick={onOpen}>
            {title}
          </button>
        </h2>
        {facts ? <p className="tender-facts">{facts}</p> : null}
        {analysis ? (
          <TenderFigures analysis={analysis} />
        ) : (
          <p className="tender-pending">{state === "offline" ? t.board.offlineFacts : t.board.loadingFacts}</p>
        )}
        {opening ? (
          <p className="tender-opening">
            <Loader2 size={15} className="spin" aria-hidden="true" />
            <span>{t.board.opening}</span>
          </p>
        ) : null}
      </div>
      <p className="tender-credit">{photo.credit}</p>
    </article>
  );
}

export function TenderBoard({
  demo,
  demoState,
  openingId,
  busy,
  onOpenDemo,
}: TenderBoardProps) {
  const { t } = useI18n();
  return (
    <section className="board">
      <header className="board-head">
        <h1 className="board-title">{t.board.title}</h1>
        <p className="board-intro">{t.board.intro}</p>
      </header>
      <div className="board-grid">
        <TenderCard
          title={demo?.analysis.project_name ?? t.board.demoFallbackTitle}
          tag={t.board.demoTag}
          facts={t.board.demoPlace}
          analysis={demo?.analysis ?? null}
          state={demoState}
          opening={openingId === "demo"}
          disabled={busy}
          photo={{ src: "/tenders/schule-1972.jpg", alt: t.board.photoAlt, credit: t.board.photoCredit }}
          onOpen={onOpenDemo}
        />
      </div>
    </section>
  );
}
