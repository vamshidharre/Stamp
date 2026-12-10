"use client";

import { Check, Copy, ExternalLink, Maximize2, Stamp, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";

import { useI18n } from "@/i18n/I18nProvider";
import type { Letter } from "@/lib/api";

export function LetterView({ letter }: { letter: Letter }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  const copyBody = async () => {
    await navigator.clipboard.writeText(letter.body);
    setCopied(true);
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
            <button type="button" className="btn btn-compact" onClick={() => setDrawerOpen(false)}>
              <X size={14} aria-hidden="true" />
              <span>{t.letter.focusClose}</span>
            </button>
          ) : (
            <button type="button" className="btn btn-compact" onClick={() => setDrawerOpen(true)}>
              <Maximize2 size={13} aria-hidden="true" />
              <span>{t.letter.focusOpen}</span>
            </button>
          )}
        </div>
      </div>
      {t.letter.germanOnlyNotice ? <p className="muted small">{t.letter.germanOnlyNotice}</p> : null}
      <p className="letter-to">{t.letter.to(letter.bidder_name)}</p>
      <p className="letter-subject" lang="de">
        {t.letter.subject(letter.subject)}
      </p>
      <pre className="letter-body" lang="de">
        {letter.body}
      </pre>
      <div className="letter-actions">
        <motion.button
          type="button"
          className={copied ? "btn btn-copied" : "btn"}
          whileTap={{ scale: 0.96 }}
          transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
          onClick={copyBody}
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
        <span className="muted small">{letter.by_claude ? t.letter.byClaude : t.letter.byTemplate}</span>
      </div>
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
  );

  return (
    <>
      <motion.article
        className="letter"
        initial={{ opacity: 0, y: 12, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.99 }}
        transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
      >
        {letterSheet(false)}
      </motion.article>

      <AnimatePresence>
        {drawerOpen ? (
          <motion.div
            className="letter-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            onClick={() => setDrawerOpen(false)}
          >
            <motion.aside
              className="letter-drawer"
              role="dialog"
              aria-modal="true"
              aria-label={t.letter.title}
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", duration: 0.42, bounce: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              {letterSheet(true)}
            </motion.aside>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
