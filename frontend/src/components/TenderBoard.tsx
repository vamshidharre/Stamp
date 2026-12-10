"use client";

import { ArrowRight, FilePlus2, Loader2, Plus } from "lucide-react";
import Image from "next/image";
import type { Ref } from "react";

import { useI18n } from "@/i18n/I18nProvider";
import type { Analysis, CaseView } from "@/lib/api";

interface TenderBoardProps {
  preview: Analysis | null;
  previewPending: boolean;
  busy: boolean;
  opening: boolean;
  openCase: CaseView | null;
  uploadOpen: boolean;
  onResumeCase: () => void;
  headingRef: Ref<HTMLHeadingElement>;
  onOpenDemo: () => void;
  onToggleUpload: () => void;
}

export function TenderBoard({
  preview,
  previewPending,
  busy,
  opening,
  openCase,
  uploadOpen,
  onResumeCase,
  headingRef,
  onOpenDemo,
  onToggleUpload,
}: TenderBoardProps) {
  const { t, fmt } = useI18n();
  const lowest = preview?.bids.find((bid) => bid.bidder_id === preview.lowest_bidder_id);

  return (
    <section className="tender-board" aria-labelledby="board-title">
      <header className="board-heading">
        <h1 id="board-title" ref={headingRef} tabIndex={-1}>{t.board.title}</h1>
        <p>{t.board.intro}</p>
      </header>
      <div className="board-grid">
        <article className="tender-card" aria-labelledby="tender-title">
          <figure className="tender-figure">
            <div className="tender-photo">
              <Image
                src="/tenders/schule-1972.jpg"
                alt={t.board.photoAlt}
                fill
                loading="eager"
                sizes="(max-width: 720px) 100vw, (max-width: 1440px) 32vw, 420px"
              />
            </div>
            <figcaption>{t.board.photoCredit}</figcaption>
          </figure>
          <div className="tender-content">
            <p className="tender-label">{t.board.demoLabel}</p>
            <h2 id="tender-title" lang="de">{preview?.project_name ?? t.board.fallbackTitle}</h2>
            {preview ? (
              <dl className="tender-figures">
                <div><dt>{t.board.bids}</dt><dd>{fmt.qty(String(preview.bids.length))}</dd></div>
                {preview.estimate_total !== null ? (
                  <div><dt>{t.chart.estimateLine}</dt><dd>{fmt.money(preview.estimate_total)}</dd></div>
                ) : null}
                {lowest ? <div><dt>{t.board.lowest}</dt><dd>{fmt.money(lowest.total)}</dd></div> : null}
                <div><dt>{t.board.gap}</dt><dd>{fmt.pct(preview.gap_lowest_to_second_pct)}</dd></div>
              </dl>
            ) : (
              <p className="tender-preview" role="status">{previewPending ? t.board.loading : t.board.unavailable}</p>
            )}
            <div className="tender-actions">
              <button type="button" className="btn btn-primary" onClick={onOpenDemo} disabled={busy}>
                {opening ? <Loader2 className="spin" size={16} aria-hidden="true" /> : null}
                {opening ? t.start.scanning : openCase?.case_id === "demo" ? t.board.resume : t.board.open}
                {!opening ? <ArrowRight size={17} aria-hidden="true" /> : null}
              </button>
              {preview ? (
                <span className={`tender-status alert-${preview.alert}`}>{t.summary.headline[preview.alert]}</span>
              ) : null}
            </div>
          </div>
        </article>

        <article className="tender-card tender-card-new" aria-labelledby="new-project-title">
          <div className="tender-new-art" aria-hidden="true">
            <span className="tender-new-badge">
              <FilePlus2 size={28} strokeWidth={1.7} />
            </span>
            <span className="tender-new-formats">.X83 · .X84 · .D83 · .P83</span>
          </div>
          <div className="tender-content">
            <p className="tender-label">{t.board.newLabel}</p>
            <h2 id="new-project-title">{t.start.uploadTitle}</h2>
            <p className="tender-preview">{t.board.newHint}</p>
            <div className="tender-actions">
              <button
                type="button"
                className={uploadOpen ? "btn btn-primary" : "btn"}
                aria-expanded={uploadOpen}
                onClick={onToggleUpload}
                disabled={busy}
              >
                <Plus size={17} aria-hidden="true" />
                <span>{t.board.newProject}</span>
              </button>
            </div>
          </div>
        </article>
      </div>
      {openCase && openCase.case_id !== "demo" ? (
        <div className="resume-case">
          <p lang="de">{openCase.analysis.project_name}</p>
          <button type="button" className="btn" disabled={busy} onClick={onResumeCase}>
            {t.board.resume}<ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </section>
  );
}
