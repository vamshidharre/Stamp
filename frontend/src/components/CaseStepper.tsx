"use client";

import { Check } from "lucide-react";
import { LayoutGroup, motion } from "motion/react";

import { useI18n } from "@/i18n/I18nProvider";

export type CaseStep = "overview" | "prices" | "issues" | "letter";

interface CaseStepperProps {
  activeStep: CaseStep;
  bidsCount: number;
  itemsCount: number;
  inspectedFlagsCount: number;
  openCount: number;
  confirmedCount: number;
  hasDraft: boolean;
  onSelectStep: (step: CaseStep) => void;
}

export function CaseStepper({
  activeStep,
  bidsCount,
  itemsCount,
  inspectedFlagsCount,
  openCount,
  confirmedCount,
  hasDraft,
  onSelectStep,
}: CaseStepperProps) {
  const { t, fmt } = useI18n();

  const issuesMeta =
    openCount > 0
      ? t.flags.open(openCount)
      : inspectedFlagsCount > 0
        ? t.workspace.stepReviewed
        : t.workspace.stepNoFlags;

  const letterMeta = hasDraft ? t.workspace.stepDraftReady : t.workspace.stepLetterMeta(confirmedCount);

  const steps: { id: CaseStep; num: number; label: string; meta: string; done: boolean; attention: boolean }[] = [
    {
      id: "overview",
      num: 1,
      label: t.workspace.stepOverview,
      meta: t.workspace.stepOverviewMeta(fmt.qty(String(bidsCount))),
      done: activeStep !== "overview",
      attention: false,
    },
    {
      id: "prices",
      num: 2,
      label: t.workspace.stepPrices,
      meta: t.workspace.stepPricesMeta(fmt.qty(String(itemsCount))),
      done: activeStep === "issues" || activeStep === "letter",
      attention: false,
    },
    {
      id: "issues",
      num: 3,
      label: t.workspace.stepIssues,
      meta: issuesMeta,
      done: inspectedFlagsCount > 0 && openCount === 0,
      attention: openCount > 0,
    },
    {
      id: "letter",
      num: 4,
      label: t.workspace.stepLetter,
      meta: letterMeta,
      done: hasDraft,
      attention: false,
    },
  ];

  return (
    <nav id="case-steps" className="case-steps" aria-label={t.workspace.stepsLabel}>
      <LayoutGroup id="case-steps-group">
        <ol className="case-step-list">
          {steps.map((step) => {
            const active = activeStep === step.id;
            return (
              <li key={step.id} className="case-step-item">
                <button
                  type="button"
                  aria-current={active ? "step" : undefined}
                  className={`case-step-btn${active ? " is-active" : ""}${step.done ? " is-done" : ""}`}
                  onClick={() => onSelectStep(step.id)}
                >
                  {active ? (
                    <motion.span
                      layoutId="case-step-bg"
                      className="case-step-bg"
                      transition={{ type: "spring", duration: 0.32, bounce: 0 }}
                    />
                  ) : null}
                  <span className="case-step-inner">
                    <span className="case-step-num" aria-hidden="true">
                      {step.done && !active ? <Check size={13} /> : fmt.qty(String(step.num))}
                    </span>
                    <span className="case-step-label">{step.label}</span>
                    <span className={`case-step-meta num${step.attention ? " is-attention" : ""}`}>
                      {step.meta}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </LayoutGroup>
    </nav>
  );
}
