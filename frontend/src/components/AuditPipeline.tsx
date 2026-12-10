"use client";

import { Calculator, Check, FileSignature, FileSpreadsheet, Loader2, ScanSearch, Sparkles } from "lucide-react";
import { motion } from "motion/react";

import { useI18n } from "@/i18n/I18nProvider";

type StageState = "done" | "running" | "ready" | "waiting";

interface AuditPipelineProps {
  loadingCase: boolean;
  hasView: boolean;
  risksReady: boolean;
  explanationsReady: boolean;
  hasConfirmed: boolean;
  writingLetter: boolean;
  hasLetter: boolean;
}

export function AuditPipeline({
  loadingCase,
  hasView,
  risksReady,
  explanationsReady,
  hasConfirmed,
  writingLetter,
  hasLetter,
}: AuditPipelineProps) {
  const { t } = useI18n();

  const stages: { key: string; label: string; state: StageState; icon: typeof Calculator }[] = [
    {
      key: "gaeb",
      label: t.pipeline.gaeb,
      state: loadingCase ? "running" : hasView ? "done" : "waiting",
      icon: FileSpreadsheet,
    },
    {
      key: "math",
      label: t.pipeline.math,
      state: loadingCase ? "running" : hasView ? "done" : "waiting",
      icon: Calculator,
    },
    {
      key: "risks",
      label: t.pipeline.risks,
      state: !hasView ? "waiting" : risksReady ? "done" : "running",
      icon: ScanSearch,
    },
    {
      key: "explain",
      label: t.pipeline.explain,
      state: !hasView ? "waiting" : explanationsReady ? "done" : "running",
      icon: Sparkles,
    },
    {
      key: "letter",
      label: t.pipeline.letter,
      state: writingLetter ? "running" : hasLetter ? "done" : hasConfirmed ? "ready" : "waiting",
      icon: FileSignature,
    },
  ];

  const completed = stages.filter((stage) => stage.state === "done").length;
  const progress = Math.round((completed / stages.length) * 100);

  return (
    <motion.section
      className="pipeline"
      aria-label={t.pipeline.label}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
    >
      <div className="pipeline-head">
        <span className="pipeline-title">
          <span className={stages.some((s) => s.state === "running") ? "pulse-dot is-active" : "pulse-dot"} />
          {t.pipeline.label}
        </span>
        <span className="pipeline-pct num">{progress}%</span>
      </div>
      <div className="pipeline-track" aria-hidden="true">
        <motion.div
          className="pipeline-fill"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: completed / stages.length }}
          transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
        />
      </div>
      <ol className="pipeline-steps">
        {stages.map((stage) => {
          const Icon = stage.icon;
          return (
            <li key={stage.key} className={`pipeline-step is-${stage.state}`}>
              <span className="pipeline-icon" aria-hidden="true">
                {stage.state === "done" ? (
                  <Check size={14} strokeWidth={2.4} />
                ) : stage.state === "running" ? (
                  <Loader2 size={14} className="spin" />
                ) : (
                  <Icon size={14} />
                )}
              </span>
              <span className="pipeline-name">{stage.label}</span>
              <span className="pipeline-state">{t.pipeline[stage.state]}</span>
            </li>
          );
        })}
      </ol>
    </motion.section>
  );
}
