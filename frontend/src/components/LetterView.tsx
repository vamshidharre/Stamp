"use client";

import { Check, Copy, ExternalLink, Maximize2, Stamp, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { useI18n } from "@/i18n/I18nProvider";
import type { Letter } from "@/lib/api";

interface LetterViewProps {
  bidderName: string;
  subject: string;
  body: string;
  letter: Letter | null;
  autoFocus?: boolean;
  onSubjectChange: (value: string) => void;
  onBodyChange: (value: string) => void;
}

export function LetterView({
  bidderName,
  subject,
  body,
  letter,
  autoFocus = false,
  onSubjectChange,
  onBodyChange,
}: LetterViewProps) {
  const { t } = useI18n();
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed" | "failed-in-drawer">("idle");
  const copied = copyStatus === "copied";
  const drawer = useRef<HTMLDialogElement>(null);
  const sheet = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!autoFocus) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const frame = requestAnimationFrame(() => {
      sheet.current?.focus({ preventScroll: true });
      sheet.current?.scrollIntoView({ block: "start", behavior: reduceMotion ? "auto" : "smooth" });
    });
    return () => cancelAnimationFrame(frame);
  }, [autoFocus, letter]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopyStatus("idle"), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copyBody = async (inDrawer: boolean) => {
    try {
      await navigator.clipboard.writeText(body);
      setCopyStatus("copied");
    } catch {
      setCopyStatus(inDrawer ? "failed-in-drawer" : "failed");
    }
  };

  const letterSheet = (inDrawer: boolean) => (
    <>
      <div className="letter-top">
        <p className="draft-stamp">
          <Stamp size={13} aria-hidden="true" />
          <span>{t.letter.draftStamp}</span>
        </p>
        <div className="letter-top-actions">
          {inDrawer ? (
            <button type="button" className="btn btn-compact" onClick={() => drawer.current?.close()}>
              <X size={14} aria-hidden="true" />
              <span>{t.letter.focusClose}</span>
            </button>
          ) : (
            <button type="button" className="btn btn-compact" onClick={() => drawer.current?.showModal()}>
              <Maximize2 size={13} aria-hidden="true" />
              <span>{t.letter.focusOpen}</span>
            </button>
          )}
        </div>
      </div>
      {t.letter.germanOnlyNotice ? <p className="muted small">{t.letter.germanOnlyNotice}</p> : null}
      <p className="letter-to">{t.letter.to(bidderName)}</p>
      {inDrawer ? (
        <>
          <p className="letter-subject" lang="de">
            {t.letter.subject(subject)}
          </p>
          <pre className="letter-body" lang="de">
            {body}
          </pre>
        </>
      ) : (
        <div className="letter-editor">
          <label className="letter-field">
            <span className="muted small">{t.letter.subjectLabel}</span>
            <input
              type="text"
              lang="de"
              value={subject}
              onChange={(event) => onSubjectChange(event.target.value)}
            />
          </label>
          <label className="letter-field">
            <span className="muted small">{t.letter.bodyLabel}</span>
            <textarea
              rows={11}
              lang="de"
              value={body}
              placeholder={t.letter.bodyPlaceholder}
              onChange={(event) => onBodyChange(event.target.value)}
            />
          </label>
        </div>
      )}
      <div className="letter-actions">
        <motion.button
          type="button"
          className={copied ? "btn btn-copied" : "btn"}
          disabled={body.trim().length === 0}
          whileTap={{ scale: 0.96 }}
          transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
          onClick={() => copyBody(inDrawer)}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {copied ? (
              <motion.span
                key="copied"
                className="btn-icon-swap"
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
              >
                <Check size={14} aria-hidden="true" />
                <span>{t.letter.copied}</span>
              </motion.span>
            ) : (
              <motion.span
                key="copy"
                className="btn-icon-swap"
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
              >
                <Copy size={14} aria-hidden="true" />
                <span>{t.letter.copy}</span>
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
        <span className="muted small">
          {letter ? (letter.by_claude ? t.letter.byClaude : t.letter.byTemplate) : t.letter.freeSourceNote}
        </span>
      </div>
      {copyStatus === (inDrawer ? "failed-in-drawer" : "failed") ? (
        <p className="error" role="alert">{t.letter.copyFailed}</p>
      ) : null}
      {letter && letter.sources.length > 0 ? (
        <>
          <h3>{t.letter.sources}</h3>
          <ul className="sources">
            {letter.sources.map((source) => (
              <li key={`${source.kind}-${source.ref}`}>
                <strong>{source.ref}</strong>{" "}
                {source.url ? (
                  <a href={source.url} target="_blank" rel="noreferrer" className="source-link">
                    <span>{t.letter.sourceLink}</span>
                    <ExternalLink size={12} aria-hidden="true" />
                  </a>
                ) : null}
                <p className="muted small" lang="de">
                  {source.quote}
                </p>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </>
  );

  return (
    <>
      <motion.article
        ref={sheet}
        tabIndex={-1}
        className="letter"
        initial={{ opacity: 0, y: 12, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.99 }}
        transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
      >
        {letterSheet(false)}
      </motion.article>

      <dialog
        ref={drawer}
        className="letter-drawer"
        aria-label={t.letter.title}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <article className="letter">{letterSheet(true)}</article>
      </dialog>
    </>
  );
}
