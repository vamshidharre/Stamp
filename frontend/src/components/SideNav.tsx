"use client";

import { ClipboardCheck, FileSignature, Flag, History, House, type LucideIcon, Table2, Users } from "lucide-react";

import { useI18n } from "@/i18n/I18nProvider";

export type CaseStep = "overview" | "prices" | "issues" | "letter";
export type Screen = "board" | "case" | "history";

interface Props {
  screen: Screen;
  activeStep: CaseStep;
  hasCase: boolean;
  busy: boolean;
  onNavigate: (screen: Screen, step?: CaseStep) => void;
}

interface Entry {
  screen: Screen;
  label: string;
  icon: LucideIcon;
  needsCase: boolean;
}

export function SideNav({ screen, activeStep, hasCase, busy, onNavigate }: Props) {
  const { t } = useI18n();
  const entries: Entry[] = [
    { screen: "board", label: t.nav.board, icon: House, needsCase: false },
    { screen: "case", label: t.nav.review, icon: ClipboardCheck, needsCase: true },
    { screen: "history", label: t.nav.history, icon: History, needsCase: true },
  ];
  const pages: { step: CaseStep; label: string; icon: LucideIcon }[] = [
    { step: "overview", label: t.workspace.stepOverview, icon: Users },
    { step: "prices", label: t.workspace.stepPrices, icon: Table2 },
    { step: "issues", label: t.workspace.stepIssues, icon: Flag },
    { step: "letter", label: t.workspace.stepLetter, icon: FileSignature },
  ];

  return (
    <nav className="side-nav" aria-label={t.nav.label}>
      <ul className="side-nav-list">
        {entries.map(({ screen: target, label, icon: Icon, needsCase }) => {
          const unavailable = needsCase && !hasCase;
          return (
            <li key={target}>
              <button
                type="button"
                className="side-nav-item"
                aria-current={screen === target ? "page" : undefined}
                disabled={unavailable || busy}
                title={unavailable ? t.nav.needsCase : label}
                onClick={() => onNavigate(target)}
              >
                <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
                <span>{label}</span>
              </button>
              {target === "case" && hasCase ? (
                <ul className="side-nav-sub">
                  {pages.map(({ step, label: pageLabel, icon: PageIcon }) => {
                    const current = screen === "case" && activeStep === step;
                    return (
                      <li key={step}>
                        <button
                          type="button"
                          className="side-nav-item side-nav-subitem"
                          aria-current={current ? "step" : undefined}
                          disabled={busy}
                          title={pageLabel}
                          onClick={() => onNavigate("case", step)}
                        >
                          <PageIcon size={15} strokeWidth={1.8} aria-hidden="true" />
                          <span>{pageLabel}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
