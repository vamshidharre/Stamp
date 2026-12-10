"use client";

import { FileSignature, Loader2, ShieldCheck } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { AuditPipeline } from "@/components/AuditPipeline";
import { BidBreakdownChart } from "@/components/BidBreakdownChart";
import { CaseHeader } from "@/components/CaseHeader";
import { CostShiftPanel } from "@/components/CostShiftPanel";
import { type Decision, FlagList } from "@/components/FlagList";
import { HistoryPanel } from "@/components/HistoryPanel";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { LetterView } from "@/components/LetterView";
import { PriceTable } from "@/components/PriceTable";
import { RiskList } from "@/components/RiskList";
import { Summary } from "@/components/Summary";
import { type PreviewState, TenderBoard } from "@/components/TenderBoard";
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
  const [demoPreview, setDemoPreview] = useState<CaseView | null>(null);
  const [demoState, setDemoState] = useState<PreviewState>("loading");
  const [openingId, setOpeningId] = useState<string | null>(null);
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

  useEffect(() => {
    api.health().then(setHealth, () => setHealth(null));
    api.demo().then(
      (demo) => {
        setDemoPreview(demo);
        setDemoState("ready");
      },
      () => setDemoState("offline"),
    );
  }, []);

  const resetCase = () => {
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
  };

  const open = async (openingKey: string, load: () => Promise<CaseView>) => {
    setBusy(true);
    setOpeningId(openingKey);
    setError(null);
    resetCase();
    try {
      const loaded = await load();
      const caseId = loaded.case_id;
      currentCase.current = caseId;
      setView(loaded);
      setActiveBidderId(loaded.analysis.lowest_bidder_id);
      window.scrollTo({ top: 0 });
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
      setOpeningId(null);
    }
  };

  const backToBoard = () => {
    resetCase();
    setError(null);
    window.scrollTo({ top: 0 });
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

  const labelFor = (bidderId: string) =>
    bidderId.startsWith("bieter_")
      ? t.common.bidder(bidderLetter(bidderId))
      : (view?.analysis.bids.find((bid) => bid.bidder_id === bidderId)?.bidder_name ?? bidderId);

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
  const inspectedLabel = labelFor(inspectedId);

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
      requestAnimationFrame(() => {
        document.getElementById("letter")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    } catch (e) {
      setError(toApiError(e));
    } finally {
      setBusy(false);
      setWriting(false);
    }
  };

  const errorBanner = (
    <AnimatePresence>
      {error ? (
        <motion.p
          key="error-banner"
          className="error"
          role="alert"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          {errorText(error, t)}
        </motion.p>
      ) : null}
    </AnimatePresence>
  );

  return (
    <main className="page">
      <header className="masthead">
        <div className="brand-block">
          <div className="brand-row">
            <span className="brand-emblem" aria-hidden="true">
              <ShieldCheck size={22} strokeWidth={2.2} />
            </span>
            <p className="brand">VergabeGuard</p>
          </div>
          <p className="tagline">{t.meta.tagline}</p>
        </div>
        <div className="masthead-side">
          <p className={`status ${health === null ? "is-offline" : health.claude ? "is-live" : "is-fallback"}`}>
            <span className={health?.claude ? "pulse-dot is-active" : "pulse-dot"} aria-hidden="true" />
            <span>
              {health === null
                ? t.status.offline
                : health.claude
                  ? t.status.claudeActive(health.model)
                  : t.status.noKey}
            </span>
          </p>
          <LanguageSwitcher />
        </div>
      </header>

      {!view ? (
        <>
          {errorBanner}
          <TenderBoard
            demo={demoPreview}
            demoState={demoState}
            openingId={openingId}
            busy={busy}
            onOpenDemo={() => open("demo", api.demo)}
          />
        </>
      ) : (
        <div className="case" key={view.case_id}>
          <CaseHeader view={view} lowestLabel={labelFor(lowestId)} onBack={backToBoard} />
          {errorBanner}

          <div className="case-body">
            <aside className="rail">
              <section className="rail-block">
                <h2>{t.caseView.bidsHeading}</h2>
                <Summary
                  analysis={view.analysis}
                  activeBidderId={inspectedId}
                  histories={histories}
                  onSelectBidder={selectBidder}
                />
              </section>

              <section className="rail-block">
                <h2>{t.caseView.stepsHeading}</h2>
                <AuditPipeline
                  loadingCase={false}
                  hasView
                  risksReady={risks !== null}
                  explanationsReady={explanations !== null}
                  hasConfirmed={confirmed.length > 0}
                  writingLetter={writing}
                  hasLetter={letter !== null}
                />
              </section>

              <section className="rail-block rail-letter">
                <h2>{t.letter.title}</h2>
                <p className="rail-progress">
                  {t.caseView.progress(inspectedFlags.length - openCount, inspectedFlags.length)}
                </p>
                <p className="small muted">
                  {t.letter.onlyConfirmed(confirmed.length)} {t.letter.legalBasis(includesLowPrice)}
                </p>
                <motion.button
                  type="button"
                  className="btn btn-primary rail-letter-btn"
                  disabled={busy || confirmed.length === 0}
                  whileTap={busy || confirmed.length === 0 ? undefined : { scale: 0.97 }}
                  transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
                  onClick={writeLetter}
                >
                  {writing ? <Loader2 size={15} className="spin" aria-hidden="true" /> : null}
                  <span>{writing ? (health?.claude ? t.letter.claudeWriting : t.letter.writing) : t.letter.create}</span>
                </motion.button>
              </section>
            </aside>

            <div className="case-main">
              <BidBreakdownChart
                analysis={view.analysis}
                items={view.items}
                activeBidderId={inspectedId}
                categoryFilter={categoryFilter}
                onSelectBidder={selectBidder}
                onToggleCategory={toggleCategory}
              />

              <section className="case-section">
                <h2>{t.prices.title}</h2>
                <p className="muted small legend">
                  <span className="swatch swatch-dumping" /> {t.prices.low} <span className="swatch swatch-markup" />{" "}
                  {t.prices.high}, {t.prices.clickHint}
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
              </section>

              <section className="case-section">
                <h2>{t.risks.title}</h2>
                <RiskList risks={risks} />
              </section>

              <section className="case-section">
                <h2>
                  <span>
                    {inspectedId === lowestId ? t.flags.title(inspectedLabel) : t.flags.titleBidder(inspectedLabel)}
                  </span>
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

              <section className="case-section letter-section" id="letter">
                <h2>
                  <FileSignature size={18} aria-hidden="true" />
                  <span>{t.letter.title}</span>
                </h2>
                <p className="muted small">{t.letter.confidential}</p>
                <AnimatePresence>
                  {letter ? (
                    <LetterView key={`${letter.bidder_id}-${letter.flag_ids.join(",")}`} letter={letter} />
                  ) : null}
                </AnimatePresence>
              </section>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
