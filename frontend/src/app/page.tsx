"use client";

import { useEffect, useRef, useState } from "react";

import { BidBreakdownChart } from "@/components/BidBreakdownChart";
import { CostShiftPanel } from "@/components/CostShiftPanel";
import { type Decision, FlagList } from "@/components/FlagList";
import { HistoryPanel } from "@/components/HistoryPanel";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { LetterView } from "@/components/LetterView";
import { PriceTable } from "@/components/PriceTable";
import { RiskList } from "@/components/RiskList";
import { Summary } from "@/components/Summary";
import { errorText } from "@/i18n/errorText";
import { useI18n } from "@/i18n/I18nProvider";
import {
  api,
  type ApiError,
  type BidderHistory,
  type CaseView,
  type Explanation,
  type Health,
  type Letter,
  type OutcomeInput,
  type Risk,
  toApiError,
} from "@/lib/api";
import { bidderLetter } from "@/lib/format";

export default function Home() {
  const { t } = useI18n();
  const [health, setHealth] = useState<Health | null>(null);
  const [view, setView] = useState<CaseView | null>(null);
  const [risks, setRisks] = useState<Risk[] | null>(null);
  const [explanations, setExplanations] = useState<Explanation[] | null>(null);
  const [histories, setHistories] = useState<Record<string, BidderHistory>>({});
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [activeBidderId, setActiveBidderId] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [letter, setLetter] = useState<Letter | null>(null);
  const [busy, setBusy] = useState(false);
  const [writing, setWriting] = useState(false);
  const currentCase = useRef<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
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
    setHistories({});
    setDecisions({});
    setSelected(null);
    setActiveBidderId("");
    setCategoryFilter(null);
    setLetter(null);
    currentCase.current = null;
    try {
      const loaded = await load();
      const caseId = loaded.case_id;
      currentCase.current = caseId;
      setView(loaded);
      setActiveBidderId(loaded.analysis.lowest_bidder_id);
      const forThisCase =
        <T,>(apply: (value: T) => void) =>
        (value: T) => {
          if (currentCase.current === caseId) apply(value);
        };
      const showError = forThisCase((e: unknown) => setError(toApiError(e)));
      api.risks(caseId).then(forThisCase(setRisks), showError);
      api.explanations(caseId).then(forThisCase(setExplanations), showError);
      api.history(caseId).then(
        forThisCase((list) => setHistories(Object.fromEntries(list.map((entry) => [entry.bidder_id, entry])))),
        showError,
      );
    } catch (e) {
      setError(toApiError(e));
    } finally {
      setBusy(false);
    }
  };

  const selectBidder = (bidderId: string) => {
    setActiveBidderId(bidderId);
    setSelected(null);
    if (letter && letter.bidder_id !== bidderId) setLetter(null);
  };

  const toggleCategory = (groupKey: string) => {
    setCategoryFilter((current) => (current === groupKey ? null : groupKey));
  };

  const decide = (flagId: string, decision: Decision) => {
    setDecisions((current) => ({ ...current, [flagId]: decision }));
    setLetter(null);
  };

  const select = (flagId: string) => {
    const clickedFlag = view?.analysis.flags.find((flag) => flag.flag_id === flagId);
    if (clickedFlag) setActiveBidderId(clickedFlag.bidder_id);
    setSelected(flagId);
    requestAnimationFrame(() => {
      document.getElementById(`flag-${flagId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  const lowestId = view?.analysis.lowest_bidder_id ?? "";
  const inspectedId = activeBidderId || lowestId;
  const inspectedBid = view?.analysis.bids.find((bid) => bid.bidder_id === inspectedId);
  const inspectedFlags = view?.analysis.flags.filter((flag) => flag.bidder_id === inspectedId) ?? [];
  const inspectedShift = view?.analysis.cost_shifts.find((shift) => shift.bidder_id === inspectedId);
  const otherFlags = view?.analysis.flags.filter((flag) => flag.bidder_id !== inspectedId) ?? [];
  const confirmedFlags = inspectedFlags.filter((flag) => decisions[flag.flag_id] === "confirmed");
  const confirmed = confirmedFlags.map((flag) => flag.flag_id);
  const includesLowPrice = confirmedFlags.some((flag) => flag.kind === "dumping");
  const openCount = inspectedFlags.filter((flag) => !decisions[flag.flag_id]).length;
  const inspectedLabel = inspectedId.startsWith("bieter_")
    ? t.common.bidder(bidderLetter(inspectedId))
    : (inspectedBid?.bidder_name ?? inspectedId);

  const saveOutcome = async (payload: OutcomeInput) => {
    const updated = await api.addOutcome(payload);
    setHistories((current) => ({ ...current, [updated.bidder_id]: updated }));
  };

  const writeLetter = async () => {
    if (!view || !inspectedId) return;
    setBusy(true);
    setWriting(true);
    setError(null);
    try {
      setLetter(await api.letter(view.case_id, inspectedId, confirmed));
    } catch (e) {
      setError(toApiError(e));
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
          <input
            type="file"
            accept=".x83,.X83,.p83,.P83,.d83,.D83"
            onChange={(e) => setTenderFile(e.target.files?.[0] ?? null)}
          />
        </label>
        <label className="file">
          {t.start.bidFiles}
          <input
            type="file"
            accept=".x84,.X84,.p84,.P84,.d84,.D84"
            multiple
            onChange={(e) => setBidFiles(Array.from(e.target.files ?? []))}
          />
        </label>
        <label className="file">
          {t.start.estimateFile}
          <input
            type="file"
            accept=".x84,.X84,.p84,.P84,.d84,.D84"
            onChange={(e) => setEstimateFile(e.target.files?.[0] ?? null)}
          />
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

      {error ? <p className="error">{errorText(error, t)}</p> : null}

      {view ? (
        <>
          <h1 className="project" lang="de">{view.analysis.project_name}</h1>
          {view.case_id === "demo" ? <p className="muted small">{t.start.demoNotice}</p> : null}
          {t.start.sourceLanguageNotice ? <p className="muted small">{t.start.sourceLanguageNotice}</p> : null}
          <Summary
            analysis={view.analysis}
            activeBidderId={inspectedId}
            histories={histories}
            onSelectBidder={selectBidder}
          />

          <BidBreakdownChart
            analysis={view.analysis}
            items={view.items}
            activeBidderId={inspectedId}
            categoryFilter={categoryFilter}
            onSelectBidder={selectBidder}
            onToggleCategory={toggleCategory}
          />

          <section className="grid">
            <div>
              <h2>{t.prices.title}</h2>
              <p className="muted small legend">
                <span className="swatch swatch-dumping" /> {t.prices.low} <span className="swatch swatch-markup" />{" "}
                {t.prices.high} · {t.prices.clickHint}
              </p>
              <PriceTable
                analysis={view.analysis}
                items={view.items}
                selected={selected}
                activeBidderId={inspectedId}
                categoryFilter={categoryFilter}
                onSelect={select}
                onClearFilter={() => setCategoryFilter(null)}
              />
            </div>
            <aside>
              <h2>{t.risks.title}</h2>
              <RiskList risks={risks} />
            </aside>
          </section>

          <section>
            <h2>
              {inspectedId === lowestId ? t.flags.title(inspectedLabel) : t.flags.titleBidder(inspectedLabel)}
              <span className="count">{t.flags.open(openCount)}</span>
            </h2>
            {inspectedShift ? <CostShiftPanel shift={inspectedShift} /> : null}
            {inspectedFlags.length > 0 ? (
              <FlagList
                flags={inspectedFlags}
                explanations={explanations}
                decisions={decisions}
                selected={selected}
                onDecide={decide}
              />
            ) : (
              <p className="muted">{t.flags.noneForBidder(inspectedLabel)}</p>
            )}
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

          <HistoryPanel
            bidderId={inspectedId}
            bidderName={inspectedBid?.bidder_name ?? inspectedLabel}
            history={histories[inspectedId] ?? null}
            onSaveOutcome={saveOutcome}
          />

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
