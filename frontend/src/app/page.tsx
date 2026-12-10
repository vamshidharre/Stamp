"use client";

import { useEffect, useRef, useState } from "react";

import { CostShiftPanel } from "@/components/CostShiftPanel";
import { type Decision, FlagList } from "@/components/FlagList";
import { LetterView } from "@/components/LetterView";
import { PriceTable } from "@/components/PriceTable";
import { RiskList } from "@/components/RiskList";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Summary } from "@/components/Summary";
import { useI18n } from "@/i18n/I18nProvider";
import { api, type CaseView, type Explanation, type Health, type Letter, type Risk } from "@/lib/api";
import { bidderLetter } from "@/lib/format";

export default function Home() {
  const { t } = useI18n();
  const [health, setHealth] = useState<Health | null>(null);
  const [view, setView] = useState<CaseView | null>(null);
  const [risks, setRisks] = useState<Risk[] | null>(null);
  const [explanations, setExplanations] = useState<Explanation[] | null>(null);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [letter, setLetter] = useState<Letter | null>(null);
  const [busy, setBusy] = useState(false);
  const [writing, setWriting] = useState(false);
  const currentCase = useRef<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tenderFile, setTenderFile] = useState<File | null>(null);
  const [bidFiles, setBidFiles] = useState<File[]>([]);
  const [estimateFile, setEstimateFile] = useState<File | null>(null);

  useEffect(() => {
    api.health().then(setHealth, () => setHealth(null));
  }, []);

  const open = async (load: () => Promise<CaseView>) => {
    setBusy(true);
    setError(null);
    setView(null);
    setRisks(null);
    setExplanations(null);
    setDecisions({});
    setLetter(null);
    setSelected(null);
    currentCase.current = null;
    try {
      const loaded = await load();
      const caseId = loaded.case_id;
      currentCase.current = caseId;
      setView(loaded);
      const forThisCase =
        <T,>(apply: (value: T) => void) =>
        (value: T) => {
          if (currentCase.current === caseId) apply(value);
        };
      const showError = forThisCase((e: Error) => setError(e.message));
      api.risks(caseId).then(forThisCase(setRisks), showError);
      api.explanations(caseId).then(forThisCase(setExplanations), showError);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const decide = (flagId: string, decision: Decision) => {
    setDecisions((current) => ({ ...current, [flagId]: decision }));
    setLetter(null);
  };

  const select = (flagId: string) => {
    setSelected(flagId);
    document.getElementById(`flag-${flagId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const lowestId = view?.analysis.lowest_bidder_id ?? "";
  const lowestFlags = view?.analysis.flags.filter((flag) => flag.bidder_id === lowestId) ?? [];
  const lowestShift = view?.analysis.cost_shifts.find((shift) => shift.bidder_id === lowestId);
  const otherFlags = view?.analysis.flags.filter((flag) => flag.bidder_id !== lowestId) ?? [];
  const confirmedFlags = lowestFlags.filter((flag) => decisions[flag.flag_id] === "confirmed");
  const confirmed = confirmedFlags.map((flag) => flag.flag_id);
  const includesLowPrice = confirmedFlags.some((flag) => flag.kind === "dumping");
  const open_count = lowestFlags.filter((flag) => !decisions[flag.flag_id]).length;

  const writeLetter = async () => {
    if (!view) return;
    setBusy(true);
    setWriting(true);
    setError(null);
    try {
      setLetter(await api.letter(view.case_id, lowestId, confirmed));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      setWriting(false);
    }
  };

  return (
    <main className="page">
      <header className="masthead">
        <div>
          <p className="brand">VergabeGuard</p>
          <p className="tagline">{t.meta.tagline}</p>
        </div>
        <div className="masthead-side">
          <LanguageSwitcher />
          <p className="status small">
            {health === null
              ? t.status.offline
              : health.claude
                ? t.status.claudeActive(health.model)
                : t.status.noKey}
          </p>
        </div>
      </header>

      <section className="start">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => open(api.demo)}>
          {t.start.loadDemo}
        </button>
        <span className="muted">{t.start.orCheckFiles}</span>
        <label className="file">
          {t.start.tenderFile}
          <input type="file" accept=".x83,.X83" onChange={(e) => setTenderFile(e.target.files?.[0] ?? null)} />
        </label>
        <label className="file">
          {t.start.bidFiles}
          <input
            type="file"
            accept=".x84,.X84"
            multiple
            onChange={(e) => setBidFiles(Array.from(e.target.files ?? []))}
          />
        </label>
        <label className="file">
          {t.start.estimateFile}
          <input type="file" accept=".x84,.X84" onChange={(e) => setEstimateFile(e.target.files?.[0] ?? null)} />
        </label>
        <button
          type="button"
          className="btn"
          disabled={busy || tenderFile === null || bidFiles.length < 2}
          onClick={() => tenderFile && open(() => api.upload(tenderFile, bidFiles, estimateFile))}
        >
          {t.start.check}
        </button>
      </section>

      {error ? <p className="error">{error}</p> : null}

      {view ? (
        <>
          <h1 className="project" lang="de">{view.analysis.project_name}</h1>
          {view.case_id === "demo" ? <p className="muted small">{t.start.demoNotice}</p> : null}
          {t.start.sourceLanguageNotice ? <p className="muted small">{t.start.sourceLanguageNotice}</p> : null}
          <Summary analysis={view.analysis} />

          <section className="grid">
            <div>
              <h2>{t.prices.title}</h2>
              <p className="muted small legend">
                <span className="swatch swatch-dumping" /> {t.prices.low} <span className="swatch swatch-markup" />{" "}
                {t.prices.high} · {t.prices.clickHint}
              </p>
              <PriceTable analysis={view.analysis} items={view.items} selected={selected} onSelect={select} />
            </div>
            <aside>
              <h2>{t.risks.title}</h2>
              <RiskList risks={risks} />
            </aside>
          </section>

          <section>
            <h2>
              {t.flags.title(t.common.bidder(bidderLetter(lowestId)))}
              <span className="count">{t.flags.open(open_count)}</span>
            </h2>
            {lowestShift ? <CostShiftPanel shift={lowestShift} /> : null}
            <FlagList
              flags={lowestFlags}
              explanations={explanations}
              decisions={decisions}
              selected={selected}
              onDecide={decide}
            />
            {otherFlags.length > 0 ? (
              <details className="others">
                <summary>{t.flags.others(otherFlags.length)}</summary>
                <FlagList
                  flags={otherFlags}
                  explanations={explanations}
                  decisions={decisions}
                  selected={selected}
                  onDecide={decide}
                />
              </details>
            ) : null}
          </section>

          <section className="letter-section">
            <h2>{t.letter.title}</h2>
            <p className="muted">
              {t.letter.onlyConfirmed(confirmed.length)} {t.letter.legalBasis(includesLowPrice)}
            </p>
            <p className="muted small">{t.letter.confidential}</p>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || confirmed.length === 0}
              onClick={writeLetter}
            >
              {writing ? (health?.claude ? t.letter.claudeWriting : t.letter.writing) : t.letter.create}
            </button>
            {letter ? <LetterView letter={letter} /> : null}
          </section>
        </>
      ) : null}
    </main>
  );
}
