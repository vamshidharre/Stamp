"use client";

import { ClipboardCheck, FileSignature, Flag, History, House, type LucideIcon, MessageSquare, ShieldAlert, Table2 } from "lucide-react";

import { useI18n } from "@/i18n/I18nProvider";

export type Screen = "board" | "case" | "history";
export type CaseSection = "risks" | "prices" | "findings" | "letter" | "chat";

interface Props {
  screen: Screen;
  hasCase: boolean;
  busy: boolean;
  onNavigate: (screen: Screen, section?: CaseSection) => void;
}

interface Entry {
  screen: Screen;
  label: string;
  icon: LucideIcon;
  needsCase: boolean;
}

export function SideNav({ screen, hasCase, busy, onNavigate }: Props) {
  const { t } = useI18n();
  const entries: Entry[] = [
    { screen: "board", label: t.nav.board, icon: House, needsCase: false },
    { screen: "case", label: t.nav.review, icon: ClipboardCheck, needsCase: true },
    { screen: "history", label: t.nav.history, icon: History, needsCase: true },
  ];
  const sections: { section: CaseSection; label: string; icon: LucideIcon }[] = [
    { section: "risks", label: t.risks.nav, icon: ShieldAlert },
    { section: "prices", label: t.prices.title, icon: Table2 },
    { section: "findings", label: t.workspace.findings, icon: Flag },
    { section: "letter", label: t.letter.title, icon: FileSignature },
    { section: "chat", label: t.chat.title, icon: MessageSquare },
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
                  {sections.map(({ section, label: sectionLabel, icon: SectionIcon }) => (
                    <li key={section}>
                      <button
                        type="button"
                        className="side-nav-item side-nav-subitem"
                        disabled={busy}
                        title={sectionLabel}
                        onClick={() => onNavigate("case", section)}
                      >
                        <SectionIcon size={15} strokeWidth={1.8} aria-hidden="true" />
                        <span>{sectionLabel}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
