"use client";

import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { ChatPanel } from "@/components/ChatPanel";
import { useI18n } from "@/i18n/I18nProvider";
import type { Analysis, BidderHistory, Risk } from "@/lib/api";

interface FloatingAssistantProps {
  caseId: string | null;
  analysis: Analysis | null;
  risks: Risk[];
  histories: BidderHistory[];
  claudeReady: boolean;
  activeBidderName: string;
  hasLetterDraft: boolean;
  onOpenItem: (oz: string) => void;
  onOpenDemo: () => void;
}

function OfficialStampIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M9.5 4.5a2.5 2.5 0 1 1 5 0c0 .9-.45 1.55-.82 2.24-.34.63-.48 1.24-.48 2.26h-2.4c0-1.02-.14-1.63-.48-2.26C9.95 6.05 9.5 5.4 9.5 4.5Z"
        fill="currentColor"
        opacity="0.92"
      />
      <rect x="4.5" y="10.5" width="15" height="4.5" rx="1.6" fill="currentColor" />
      <rect x="3" y="16.5" width="18" height="2.4" rx="1.2" fill="currentColor" opacity="0.88" />
      <line x1="4.5" y1="20.75" x2="19.5" y2="20.75" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
}

export function FloatingAssistant({
  caseId,
  analysis,
  risks,
  histories,
  claudeReady,
  activeBidderName,
  hasLetterDraft,
  onOpenItem,
  onOpenDemo,
}: FloatingAssistantProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const launcherRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        launcherRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="floating-assistant">
      <AnimatePresence>
        {open ? (
          <motion.section
            className="assistant-popover panel"
            role="dialog"
            aria-label={t.chat.title}
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
          >
            <header className="assistant-popover-head">
              <div className="assistant-popover-title">
                <OfficialStampIcon />
                <div>
                  <h2>{t.chat.title}</h2>
                  {caseId && activeBidderName ? (
                    <p className="muted small">{t.chat.letterContext(activeBidderName, hasLetterDraft)}</p>
                  ) : null}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-compact"
                aria-label={t.chat.closeLauncher}
                onClick={() => {
                  setOpen(false);
                  launcherRef.current?.focus();
                }}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </header>
            <div className="assistant-popover-body">
              {caseId && analysis ? (
                <ChatPanel
                  key={caseId}
                  caseId={caseId}
                  analysis={analysis}
                  risks={risks}
                  histories={histories}
                  claudeReady={claudeReady}
                  onOpenItem={(oz) => {
                    onOpenItem(oz);
                    setOpen(false);
                  }}
                />
              ) : (
                <div className="assistant-empty">
                  <p className="muted small">{t.chat.noCaseHint}</p>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      onOpenDemo();
                    }}
                  >
                    {t.chat.openDemo}
                  </button>
                </div>
              )}
            </div>
          </motion.section>
        ) : null}
      </AnimatePresence>

      <button
        ref={launcherRef}
        type="button"
        className={`stamp-launcher${open ? " is-open" : ""}`}
        aria-expanded={open}
        aria-label={open ? t.chat.closeLauncher : t.chat.launcher}
        title={t.chat.title}
        onClick={() => setOpen((current) => !current)}
      >
        <OfficialStampIcon />
        <span className="stamp-launcher-label">{t.chat.title}</span>
      </button>
    </div>
  );
}
