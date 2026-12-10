"use client";

import { Calculator, FileCheck2, ScanSearch } from "lucide-react";
import { motion } from "motion/react";

import { useI18n } from "@/i18n/I18nProvider";

export function EmptyWorkspace({ loading }: { loading: boolean }) {
  const { t } = useI18n();

  if (loading) {
    return (
      <motion.section
        className="scan-skeleton"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
      >
        <div className="scan-skeleton-bar" />
        <p className="scan-skeleton-label">{t.start.scanning}</p>
        <div className="scan-skeleton-grid">
          <div className="scan-skeleton-card" />
          <div className="scan-skeleton-card" />
          <div className="scan-skeleton-card" />
          <div className="scan-skeleton-card" />
        </div>
      </motion.section>
    );
  }

  return (
    <motion.section
      className="empty-workspace"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
    >
      <div className="empty-hero">
        <p className="empty-kicker">{t.empty.kicker}</p>
        <h1 className="empty-title">{t.empty.title}</h1>
        <p className="empty-subtitle">{t.empty.subtitle}</p>
      </div>
      <div className="empty-pillars">
        <article className="empty-pillar">
          <span className="empty-pillar-icon">
            <Calculator size={18} />
          </span>
          <h2>{t.empty.step1Title}</h2>
          <p>{t.empty.step1Body}</p>
        </article>
        <article className="empty-pillar">
          <span className="empty-pillar-icon">
            <ScanSearch size={18} />
          </span>
          <h2>{t.empty.step2Title}</h2>
          <p>{t.empty.step2Body}</p>
        </article>
        <article className="empty-pillar">
          <span className="empty-pillar-icon">
            <FileCheck2 size={18} />
          </span>
          <h2>{t.empty.step3Title}</h2>
          <p>{t.empty.step3Body}</p>
        </article>
      </div>
    </motion.section>
  );
}
