"use client";

import { Calculator, Check, FileSignature, FileSpreadsheet, Loader2, ScanSearch, Sparkles } from "lucide-react";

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

  return (
    <ol className="pipeline pipeline-steps" aria-label={t.pipeline.label}>
      {stages.map((stage) => {
        const Icon = stage.icon;
        return (
          <li key={stage.key} className={`pipeline-step is-${stage.state}`}>
            <span className="pipeline-icon" aria-hidden="true">
              {stage.state === "done" ? (
                <Check size={16} strokeWidth={2.4} />
              ) : stage.state === "running" ? (
                <Loader2 size={16} className="spin" />
              ) : (
                <Icon size={16} />
              )}
            </span>
            <span className="pipeline-name">{stage.label}</span>
            <span className="pipeline-state">{t.pipeline[stage.state]}</span>
          </li>
        );
      })}
    </ol>
  );
}
