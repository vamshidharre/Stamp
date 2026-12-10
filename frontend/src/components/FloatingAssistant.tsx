"use client";

import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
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
    <span className="brand-emblem" aria-hidden="true">
      <Image src="/stamp.avif" alt="" width={32} height={32} unoptimized />
    </span>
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
