"use client";

import { AlertCircle, CheckCircle2, History, Plus, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type FormEvent, useState } from "react";

import { errorText } from "@/i18n/errorText";
import { useI18n } from "@/i18n/I18nProvider";
import { type ApiError, type BidderHistory, type OutcomeInput, toApiError } from "@/lib/api";
import { bidderLetter } from "@/lib/format";

interface Props {
  bidderId: string;
  bidderName: string;
  history: BidderHistory | null;
  historyStatus: "loading" | "ready" | "unavailable";
  onSaveOutcome: (payload: OutcomeInput) => Promise<void>;
}

export function HistoryPanel({ bidderId, bidderName, history, historyStatus, onSaveOutcome }: Props) {
  const { t, fmt } = useI18n();
  const [openForm, setOpenForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<ApiError | null>(null);
  const [projectTitle, setProjectTitle] = useState("");
  const [year, setYear] = useState("2026");
  const [awarded, setAwarded] = useState("");
  const [finalTotal, setFinalTotal] = useState("");
  const [delayDays, setDelayDays] = useState("0");
  const [note, setNote] = useState("");

  const label = bidderId.startsWith("bieter_") ? t.common.bidder(bidderLetter(bidderId)) : bidderName;
  const statusClass =
    history?.status === "review"
      ? "history-status is-review"
      : history?.status === "ok"
        ? "history-status is-ok"
        : "history-status";
  const statusText =
    history?.status === "review"
      ? t.history.statusReview
      : history?.status === "ok"
        ? t.history.statusOk
        : t.history.statusNone;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      await onSaveOutcome({
        bidder_id: bidderId,
        bidder_name: bidderName,
        project_title: projectTitle,
        year: Number(year) || 2026,
        awarded_total: awarded.replace(",", "."),
        final_total: finalTotal.replace(",", "."),
        delay_days: Number(delayDays) || 0,
        note,
      });
      setProjectTitle("");
      setAwarded("");
      setFinalTotal("");
      setDelayDays("0");
      setNote("");
      setOpenForm(false);
    } catch (err) {
      setFormError(toApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="history-panel">
      <div className="history-head">
        <div>
          <h2>
            <History size={17} aria-hidden="true" />
            <span>{t.history.title(label)}</span>
          </h2>
          <p className="muted small history-note">{t.history.legalNote}</p>
        </div>
        <div className="history-actions">
          {history || historyStatus === "ready" ? (
            <span className={statusClass}>
              {history?.status === "review" ? (
                <AlertCircle size={13} aria-hidden="true" />
              ) : history?.status === "ok" ? (
                <CheckCircle2 size={13} aria-hidden="true" />
              ) : null}
              <span>{statusText}</span>
            </span>
          ) : null}
          <motion.button
            type="button"
            className="btn btn-compact"
            whileTap={{ scale: 0.96 }}
            transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
            disabled={historyStatus === "loading"}
            onClick={() => setOpenForm((v) => !v)}
          >
            {openForm ? <X size={13} aria-hidden="true" /> : <Plus size={13} aria-hidden="true" />}
            <span>{openForm ? t.history.recordCancel : t.history.recordToggle}</span>
          </motion.button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {openForm ? (
          <motion.form
            key="history-form"
            className="history-form"
            initial={{ opacity: 0, y: -6, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.99 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            onSubmit={submit}
          >
            <p className="muted small history-form-hint">{t.history.recordHint}</p>
            {formError ? <p className="error" role="alert">{formError.code === "invalid_request" ? t.history.invalidRequest : errorText(formError, t)}</p> : null}
            <div className="history-form-grid">
              <label>
                <span>{t.history.fieldProject}</span>
                <input
                  type="text"
                  required
                  value={projectTitle}
                  onChange={(e) => setProjectTitle(e.target.value)}
                />
              </label>
              <label>
                <span>{t.history.fieldYear}</span>
                <input
                  type="number"
                  min={2000}
                  max={2100}
                  required
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                />
              </label>
              <label>
                <span>{t.history.fieldAwarded}</span>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  placeholder="100000.00"
                  value={awarded}
                  onChange={(e) => setAwarded(e.target.value)}
                />
              </label>
              <label>
                <span>{t.history.fieldFinal}</span>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  placeholder="128000.00"
                  value={finalTotal}
                  onChange={(e) => setFinalTotal(e.target.value)}
                />
              </label>
              <label>
                <span>{t.history.fieldDelay}</span>
                <input
                  type="number"
                  min={0}
                  required
                  value={delayDays}
                  onChange={(e) => setDelayDays(e.target.value)}
                />
              </label>
              <label className="history-note-field">
                <span>{t.history.fieldNote}</span>
                <input type="text" value={note} onChange={(e) => setNote(e.target.value)} />
              </label>
            </div>
            <div className="history-form-submit">
              <motion.button
                type="submit"
                className="btn btn-primary btn-compact"
                disabled={saving}
                whileTap={saving ? undefined : { scale: 0.96 }}
                transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
              >
                {saving ? t.history.saving : t.history.save}
              </motion.button>
            </div>
          </motion.form>
        ) : null}
      </AnimatePresence>

      {history && history.project_count > 0 ? (
        <>
          <div className="history-metrics small">
            <span className="chip">{t.history.projectsCount(history.project_count)}</span>
            {history.avg_overrun_pct !== null ? (
              <span className="chip">{t.history.avgOverrun(fmt.signedPct(history.avg_overrun_pct))}</span>
            ) : null}
            <span className="chip">
              {t.history.delaysSummary(history.delayed_count, history.project_count, history.avg_delay_days)}
            </span>
          </div>
          <ul className="history-list">
            {history.records.map((record) => (
              <li key={record.record_id} className="history-item">
                <div className="history-item-top">
                  <strong lang="de">
                    {record.year} · {record.project_title}
                  </strong>
                  <span className="chip small">
                    {record.synthetic ? t.history.syntheticTag : t.history.recordedTag}
                  </span>
                </div>
                <p className="history-item-numbers small">
                  {t.history.awardedVsFinal(
                    fmt.money(record.awarded_total),
                    fmt.money(record.final_total),
                    fmt.signedPct(record.overrun_pct),
                  )}{" "}
                  · {t.history.delayDays(record.delay_days)}
                </p>
                {record.note ? (
                  <p className="muted small" lang="de">
                    {record.note}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {!history && historyStatus === "loading" ? (
        <p className="muted small history-empty" role="status">{t.history.loading}</p>
      ) : null}
      {!history && historyStatus === "unavailable" ? (
        <p className="error" role="alert">{t.history.unavailable}</p>
      ) : null}
      {(!history || history.project_count === 0) && historyStatus === "ready" ? (
        <p className="muted small history-empty">{t.history.noneBody}</p>
      ) : null}
    </section>
  );
}
