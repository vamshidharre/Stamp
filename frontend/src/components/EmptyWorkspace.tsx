"use client";

import { ArrowRight, FileSpreadsheet, Loader2 } from "lucide-react";

import { useI18n } from "@/i18n/I18nProvider";

export function EmptyWorkspace({ loading, onLoadDemo }: { loading: boolean; onLoadDemo: () => void }) {
  const { t } = useI18n();

  return (
    <section className="intake-intro" aria-labelledby="intake-title">
      <div>
        <p className="intake-kicker">{t.empty.kicker}</p>
        <h1 id="intake-title">{t.empty.title}</h1>
        <p className="intake-description">{t.empty.subtitle}</p>
      </div>
      <div className="sample-case">
        <FileSpreadsheet size={22} aria-hidden="true" />
        <div>
          <p className="sample-title">{t.empty.sampleTitle}</p>
          <p className="sample-detail">{t.empty.sampleDetail}</p>
        </div>
        <button
          type="button"
          className="btn btn-sample"
          onClick={onLoadDemo}
          disabled={loading}
          aria-label={t.start.loadDemo}
        >
          {t.empty.demoAction}<ArrowRight size={17} aria-hidden="true" />
        </button>
      </div>
      {loading ? (
        <p className="intake-progress" role="status">
          <Loader2 className="spin" size={16} aria-hidden="true" />
          {t.start.scanning}
        </p>
      ) : null}
    </section>
  );
}
