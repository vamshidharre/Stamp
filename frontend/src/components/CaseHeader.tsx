"use client";

import { ArrowLeft } from "lucide-react";
import Image from "next/image";

import { Verdict } from "@/components/Verdict";
import { useI18n } from "@/i18n/I18nProvider";
import type { CaseView } from "@/lib/api";

interface CaseHeaderProps {
  view: CaseView;
  lowestLabel: string;
  onBack: () => void;
}

export function CaseHeader({ view, lowestLabel, onBack }: CaseHeaderProps) {
  const { t } = useI18n();
  const isDemo = view.case_id === "demo";
  return (
    <header className="case-header">
      <button type="button" className="case-back" onClick={onBack}>
        <ArrowLeft size={16} aria-hidden="true" />
        <span>{t.caseView.back}</span>
      </button>
      <div className="case-header-grid">
        <div className="case-identity">
          {isDemo ? (
            <figure className="case-photo">
              <Image src="/tenders/schule-1972.jpg" alt={t.board.photoAlt} fill loading="eager" sizes="320px" />
            </figure>
          ) : null}
          <div className="case-identity-text">
            <h1 className="project" lang="de">
              {view.analysis.project_name}
            </h1>
            {isDemo ? <p className="case-facts">{t.board.demoPlace}</p> : null}
            {isDemo ? <p className="case-note">{t.start.demoNotice}</p> : null}
            {t.start.sourceLanguageNotice ? <p className="case-note">{t.start.sourceLanguageNotice}</p> : null}
            {isDemo ? <p className="case-credit">{t.board.photoCredit}</p> : null}
          </div>
        </div>
        <Verdict analysis={view.analysis} lowestLabel={lowestLabel} />
      </div>
    </header>
  );
}
