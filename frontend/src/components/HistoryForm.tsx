"use client";

import { type FormEvent, useState } from "react";

import { errorText } from "@/i18n/errorText";
import { useI18n } from "@/i18n/I18nProvider";
import { type ApiError, type OutcomeInput, toApiError } from "@/lib/api";

interface Props {
  bidderId: string;
  bidderName: string;
  onSave: (payload: OutcomeInput) => Promise<void>;
  onSaved: () => void;
}

export function HistoryForm({ bidderId, bidderName, onSave, onSaved }: Props) {
  const { t } = useI18n();
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<ApiError | null>(null);
  const [projectTitle, setProjectTitle] = useState("");
  const [year, setYear] = useState("2026");
  const [awarded, setAwarded] = useState("");
  const [finalTotal, setFinalTotal] = useState("");
  const [delayDays, setDelayDays] = useState("0");
  const [note, setNote] = useState("");
  const [creditNote, setCreditNote] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      await onSave({
        bidder_id: bidderId,
        bidder_name: bidderName,
        project_title: projectTitle,
        year: Number(year) || 2026,
        awarded_total: awarded.replace(",", "."),
        final_total: finalTotal.replace(",", "."),
        delay_days: Number(delayDays) || 0,
        note,
        credit_note: creditNote,
      });
      onSaved();
    } catch (err) {
      setFormError(toApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="history-form" onSubmit={submit}>
      <p className="muted small history-form-hint">{t.history.recordHint}</p>
      {formError ? (
        <p className="error" role="alert">
          {formError.code === "invalid_request" ? t.history.invalidRequest : errorText(formError, t)}
        </p>
      ) : null}
      <div className="history-form-grid">
        <label>
          <span>{t.history.fieldProject}</span>
          <input type="text" required value={projectTitle} onChange={(e) => setProjectTitle(e.target.value)} />
        </label>
        <label>
          <span>{t.history.fieldYear}</span>
          <input type="number" min={2000} max={2100} required value={year} onChange={(e) => setYear(e.target.value)} />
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
          <input type="number" min={0} required value={delayDays} onChange={(e) => setDelayDays(e.target.value)} />
        </label>
        <label className="history-wide-field">
          <span>{t.history.fieldNote}</span>
          <input type="text" value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <label className="history-wide-field">
          <span>{t.history.fieldCredit}</span>
          <input type="text" value={creditNote} onChange={(e) => setCreditNote(e.target.value)} />
        </label>
      </div>
      <div className="history-form-submit">
        <button type="submit" className="btn btn-primary btn-compact" disabled={saving}>
          {saving ? t.history.saving : t.history.save}
        </button>
      </div>
    </form>
  );
}
