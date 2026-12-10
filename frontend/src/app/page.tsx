"use client";

import { ArrowLeft, ArrowRight, FileSignature, Loader2 } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { BidBreakdownChart } from "@/components/BidBreakdownChart";
import { type CaseStep, CaseStepper } from "@/components/CaseStepper";
import { ChangeFilesMenu } from "@/components/ChangeFilesMenu";
import { type Decision, FlagList } from "@/components/FlagList";
import { FloatingAssistant } from "@/components/FloatingAssistant";
import { GoToTop } from "@/components/GoToTop";
import { HistoryView } from "@/components/HistoryView";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { LetterView } from "@/components/LetterView";
import { NewProjectTile } from "@/components/NewProjectTile";
import { PriceTable } from "@/components/PriceTable";
import { type Screen, SideNav } from "@/components/SideNav";
import { BidOverview, Summary } from "@/components/Summary";
import { TenderBoard } from "@/components/TenderBoard";
import { UploadDock } from "@/components/UploadDock";
import { errorText } from "@/i18n/errorText";
import { useI18n } from "@/i18n/I18nProvider";
import {
  api,
  type ApiError,
  type BidderHistory,
  type CaseView,
  type Explanation,
  type GroupFeedbackInput,
  type GroupingResult,
  type Health,
  type ItemGroup,
  type Letter,
  type OutcomeInput,
  type PriceRow,
  type Risk,
  toApiError,
} from "@/lib/api";
import { bidderLetter } from "@/lib/format";

function fallbackGroupsFor(items: PriceRow[], groupLabel: (prefix: string) => string): ItemGroup[] {
  const order: string[] = [];
  const byKey = new Map<string, string[]>();
  for (const row of items) {
    const dot = row.oz.indexOf(".");
    const key = dot > 0 ? row.oz.slice(0, dot) : "00";
    const list = byKey.get(key);
    if (list) list.push(row.oz);
    else {
      order.push(key);
      byKey.set(key, [row.oz]);
    }
  }
  return order.map((key) => ({
    group_id: key,
    label: groupLabel(key),
    rationale: "",
    ozs: byKey.get(key) ?? [],
  }));
}

export default function Home() {
  const { t, fmt } = useI18n();
  const [health, setHealth] = useState<Health | null>(null);
  const [healthPending, setHealthPending] = useState(true);
  const [demoPreview, setDemoPreview] = useState<CaseView | null>(null);
  const [previewPending, setPreviewPending] = useState(true);
  const [openingDemo, setOpeningDemo] = useState(false);
  const [screen, setScreen] = useState<Screen>("board");
  const [activeStep, setActiveStep] = useState<CaseStep>("overview");
  const [pendingScrollId, setPendingScrollId] = useState<string | null>(null);
  const [view, setView] = useState<CaseView | null>(null);
  const [risks, setRisks] = useState<Risk[] | "unavailable" | null>(null);
  const [explanations, setExplanations] = useState<Explanation[] | "unavailable" | null>(null);
  const [grouping, setGrouping] = useState<GroupingResult | null>(null);
  const [groupingEnabled, setGroupingEnabled] = useState(true);
  const [groupBusy, setGroupBusy] = useState(false);
  const [histories, setHistories] = useState<Record<string, BidderHistory>>({});
  const [historyStatus, setHistoryStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [dismissReasons, setDismissReasons] = useState<Record<string, string>>({});
  const [selection, setSelection] = useState<{ flagId: string; revision: number } | null>(null);
  const [activeBidderId, setActiveBidderId] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [letter, setLetter] = useState<Letter | null>(null);
  const [letterDrafts, setLetterDrafts] = useState<Record<string, { subject: string; body: string }>>({});
  const [letterAutoFocus, setLetterAutoFocus] = useState(false);
  const [busy, setBusy] = useState(false);
  const [writing, setWriting] = useState(false);
  const currentCase = useRef<CaseView | null>(null);
  const letterRevision = useRef(0);
  const restoreBoardFocus = useRef(false);
  const pendingFlagFocus = useRef<string | null>(null);
  const previousScreen = useRef<Screen>("board");
  const boardHeading = useRef<HTMLHeadingElement>(null);
  const caseHeading = useRef<HTMLHeadingElement>(null);
  const historyHeading = useRef<HTMLHeadingElement>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [tenderFile, setTenderFile] = useState<File | null>(null);
  const [bidFiles, setBidFiles] = useState<File[]>([]);
  const [estimateFile, setEstimateFile] = useState<File | null>(null);

  useEffect(() => {
    api.health().then(setHealth, () => setHealth(null)).finally(() => setHealthPending(false));
    api.demo().then(setDemoPreview, () => {}).finally(() => setPreviewPending(false));
  }, []);

  useEffect(() => {
    const prev = previousScreen.current;
    previousScreen.current = screen;
    if (screen === "case" && pendingScrollId) {
      const target = pendingScrollId;
      setPendingScrollId(null);
      requestAnimationFrame(() => {
        document.getElementById(target)?.scrollIntoView({ block: "start" });
      });
    } else if (screen === "case" && prev !== "case") {
      caseHeading.current?.focus();
    } else if (screen === "history") {
      window.scrollTo({ top: 0 });
      historyHeading.current?.focus({ preventScroll: true });
    } else if (screen === "board" && restoreBoardFocus.current) {
      restoreBoardFocus.current = false;
      boardHeading.current?.focus();
    }
  }, [view, screen, activeStep, pendingScrollId]);

  useEffect(() => {
    if (screen !== "case" || activeStep !== "issues" || !pendingFlagFocus.current) return;
    const flagId = pendingFlagFocus.current;
    pendingFlagFocus.current = null;
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(`flag-${flagId}`);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "center" });
    });
    return () => cancelAnimationFrame(frame);
  }, [screen, activeStep, selection]);

  const open = async (load: () => Promise<CaseView>) => {
    setBusy(true);
    setError(null);
    try {
      const loaded = await load();
      const caseId = loaded.case_id;
      currentCase.current = loaded;
      letterRevision.current += 1;
      pendingFlagFocus.current = null;
      previousScreen.current = "board";
      setActiveStep("overview");
      setRisks(null);
      setExplanations(null);
      setGrouping(null);
      setHistories({});
      setHistoryStatus("loading");
      setDecisions({});
      setDismissReasons({});
      setSelection(null);
      setCategoryFilter(null);
      setLetter(null);
      setLetterDrafts({});
      setLetterAutoFocus(false);
      setView(loaded);
      setScreen("case");
      setActiveBidderId(loaded.analysis.lowest_bidder_id);
      const forThisCase =
        <T,>(apply: (value: T) => void) =>
        (value: T) => {
          if (currentCase.current === loaded) apply(value);
        };
      api.risks(caseId).then(forThisCase(setRisks), forThisCase(() => setRisks("unavailable")));
      api.explanations(caseId).then(forThisCase(setExplanations), forThisCase(() => setExplanations("unavailable")));
      api.groups(caseId).then(forThisCase(setGrouping), () => {});
      api.history(caseId).then(
        forThisCase((list) => {
          setHistories(Object.fromEntries(list.map((entry) => [entry.bidder_id, entry])));
          setHistoryStatus("ready");
        }),
        forThisCase(() => setHistoryStatus("unavailable")),
      );
    } catch (e) {
      setError(toApiError(e));
    } finally {
      setBusy(false);
    }
  };

  const openDemo = async () => {
    if (screen === "board" && view?.case_id === "demo") {
      setScreen("case");
      return;
    }
    setOpeningDemo(true);
    await open(async () => {
      const demo = demoPreview ?? await api.demo();
      setDemoPreview(demo);
      return { ...demo };
    });
    setOpeningDemo(false);
  };

  const backToBoard = () => {
    restoreBoardFocus.current = true;
    setError(null);
    setScreen("board");
  };

  const navigate = (target: Screen, step?: CaseStep) => {
    if (target === "board") {
      backToBoard();
      return;
    }
    setError(null);
    setLetterAutoFocus(false);
    if (target === "case" && step) {
      setActiveStep(step);
      setPendingScrollId(screen === "case" ? "case-steps" : null);
      setScreen("case");
      return;
    }
    setPendingScrollId(null);
    setScreen(target);
  };

  const goToStep = (step: CaseStep, scrollToSteps = false) => {
    setLetterAutoFocus(false);
    setActiveStep(step);
    if (scrollToSteps) {
      requestAnimationFrame(() => {
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        document.getElementById("case-steps")?.scrollIntoView({
          block: "nearest",
          behavior: reduceMotion ? "auto" : "smooth",
        });
      });
    }
  };

  const selectBidder = (bidderId: string) => {
    setActiveBidderId(bidderId);
    setSelection(null);
    setLetterAutoFocus(false);
    if (bidderId !== activeBidderId) {
      letterRevision.current += 1;
      setLetter(null);
    }
  };

  const toggleCategory = (groupKey: string) => {
    setCategoryFilter((current) => (current === groupKey ? null : groupKey));
  };

  const toggleGrouping = () => {
    setGroupingEnabled((current) => {
      if (current) setCategoryFilter(null);
      return !current;
    });
  };

  const submitGroupFeedback = async (payload: GroupFeedbackInput) => {
    if (!view) return;
    const savedCase = currentCase.current;
    setGroupBusy(true);
    try {
      const updated = await api.groupFeedback(view.case_id, payload);
      if (currentCase.current === savedCase) {
        setGrouping(updated);
        if (categoryFilter && !updated.groups.some((g) => g.group_id === categoryFilter)) {
          setCategoryFilter(null);
        }
      }
    } finally {
      setGroupBusy(false);
    }
  };

  const decide = (flagId: string, decision: Decision) => {
    setDecisions((current) => ({ ...current, [flagId]: decision }));
    letterRevision.current += 1;
    setLetter(null);
    setLetterAutoFocus(false);
    const flag = view?.analysis.flags.find((entry) => entry.flag_id === flagId);
    if (flag) {
      setLetterDrafts((current) => {
        if (!(flag.bidder_id in current)) return current;
        const next = { ...current };
        delete next[flag.bidder_id];
        return next;
      });
    }
  };

  const setReason = (flagId: string, reason: string) => {
    setDismissReasons((current) => ({ ...current, [flagId]: reason }));
  };

  const select = (flagId: string) => {
    const clickedFlag = view?.analysis.flags.find((flag) => flag.flag_id === flagId);
    if (clickedFlag && clickedFlag.bidder_id !== activeBidderId) {
      setActiveBidderId(clickedFlag.bidder_id);
      letterRevision.current += 1;
      setLetter(null);
      setLetterAutoFocus(false);
    }
    pendingFlagFocus.current = flagId;
    setSelection((previous) => ({ flagId, revision: (previous?.revision ?? 0) + 1 }));
    setScreen("case");
    setActiveStep("issues");
  };

  const openItem = (oz: string) => {
    const flags = view?.analysis.flags.filter((flag) => flag.oz === oz) ?? [];
    const flag =
      flags.find((entry) => entry.bidder_id === (activeBidderId || view?.analysis.lowest_bidder_id)) ??
      flags.find((entry) => entry.bidder_id === view?.analysis.lowest_bidder_id) ??
      flags[0];
    if (flag) {
      select(flag.flag_id);
      return;
    }
    setActiveStep("overview");
    setPendingScrollId("risks");
    setScreen("case");
  };

  const lowestId = view?.analysis.lowest_bidder_id ?? "";
  const inspectedId = activeBidderId || lowestId;
  const inspectedBid = view?.analysis.bids.find((bid) => bid.bidder_id === inspectedId);
  const inspectedFlags = view?.analysis.flags.filter((flag) => flag.bidder_id === inspectedId) ?? [];
  const otherFlags = view?.analysis.flags.filter((flag) => flag.bidder_id !== inspectedId) ?? [];
  const confirmedFlags = inspectedFlags.filter((flag) => decisions[flag.flag_id] === "confirmed");
  const confirmed = confirmedFlags.map((flag) => flag.flag_id);
  const includesLowPrice = confirmedFlags.some((flag) => flag.kind === "dumping");
  const openCount = inspectedFlags.filter((flag) => !decisions[flag.flag_id]).length;
  const inspectedLabel = inspectedId.startsWith("bieter_")
    ? t.common.bidder(bidderLetter(inspectedId))
    : (inspectedBid?.bidder_name ?? inspectedId);
  const activeLetter = letter && letter.bidder_id === inspectedId ? letter : null;
  const defaultSubject = view ? t.letter.freeSubjectDefault(view.analysis.project_name) : "";
  const activeDraft = letterDrafts[inspectedId] ?? {
    subject: activeLetter?.subject ?? defaultSubject,
    body: activeLetter?.body ?? "",
  };
  const rawGroups = view ? (grouping?.groups ?? fallbackGroupsFor(view.items, t.chart.groupLabel)) : [];
  const activeGroups =
    grouping && !grouping.by_claude
      ? rawGroups.map((group) => ({ ...group, label: t.grouping.presetLabels[group.group_id] ?? group.label }))
      : rawGroups;

  const saveOutcome = async (payload: OutcomeInput) => {
    const savedCase = currentCase.current;
    const updated = await api.addOutcome(payload);
    if (currentCase.current === savedCase) {
      setHistories((current) => ({ ...current, [updated.bidder_id]: updated }));
    }
  };

  const writeLetter = async () => {
    if (!view || !inspectedId || confirmed.length === 0) return;
    const revision = letterRevision.current;
    setBusy(true);
    setWriting(true);
    setError(null);
    try {
      const drafted = await api.letter(view.case_id, inspectedId, confirmed);
      if (revision === letterRevision.current) {
        setLetter(drafted);
        setLetterAutoFocus(true);
        setLetterDrafts((current) => ({
          ...current,
          [inspectedId]: { subject: drafted.subject, body: drafted.body },
        }));
      }
    } catch (e) {
      if (revision === letterRevision.current) setError(toApiError(e));
    } finally {
      setBusy(false);
      setWriting(false);
    }
  };

  const updateDraft = (patch: Partial<{ subject: string; body: string }>) => {
    setLetterDrafts((current) => {
      const base = current[inspectedId] ?? {
        subject: activeLetter?.subject ?? defaultSubject,
        body: activeLetter?.body ?? "",
      };
      return { ...current, [inspectedId]: { ...base, ...patch } };
    });
  };

  const uploadDock = (
    <UploadDock
      busy={busy}
      tenderFile={tenderFile}
      bidFiles={bidFiles}
      estimateFile={estimateFile}
      onTenderChange={setTenderFile}
      onBidsChange={setBidFiles}
      onEstimateChange={setEstimateFile}
      onSubmitFiles={() => tenderFile && open(() => api.upload(tenderFile, bidFiles, estimateFile))}
    />
  );

  return (
    <>
      <a className="skip-link" href="#workspace">{t.workspace.skip}</a>
      <div className="app-shell">
        <aside className="side">
          <div className="brand-row">
            <span className="brand-emblem" aria-hidden="true">
              <Image src="/stamp.avif" alt="" width={32} height={32} unoptimized />
            </span>
            <p className="brand">Vergabekompass</p>
          </div>
          <SideNav
            screen={screen}
            activeStep={activeStep}
            hasCase={view !== null}
            busy={busy}
            onNavigate={navigate}
          />
        </aside>
        <div className="app-main">
          <header className="topbar">
            <div className="masthead">
              <p className="tagline">{t.meta.tagline}</p>
              <div className="masthead-side">
                <p
                  className={`status ${health?.claude ? "is-live" : health || healthPending ? "" : "is-offline"}`}
                  role="status"
                  title={health?.claude ? health.model : undefined}
                >
                  <span className="status-dot" aria-hidden="true" />
                  <span>{healthPending ? t.status.connecting : !health ? t.status.offline : health.claude ? t.status.claudeActive : t.status.noKey}</span>
                  {health?.claude ? <span className="status-model">({health.model})</span> : null}
                </p>
                <LanguageSwitcher />
              </div>
            </div>
          </header>

          <main className="page" id="workspace" tabIndex={-1}>
            {error ? <p className="error" role="alert">{errorText(error, t)}</p> : null}

            {screen === "board" ? (
              <>
                <TenderBoard
                  preview={demoPreview?.analysis ?? null}
                  previewPending={previewPending}
                  busy={busy}
                  opening={openingDemo}
                  openCase={view}
                  onResumeCase={() => setScreen("case")}
                  headingRef={boardHeading}
                  onOpenDemo={openDemo}
                />
                <NewProjectTile>{uploadDock}</NewProjectTile>
              </>
            ) : null}

            {screen === "case" && view ? (
              <div className="case-content">
                <div className="case-toolbar">
                  <ChangeFilesMenu key={view.case_id} label={t.workspace.changeFiles}>
                    {uploadDock}
                    <button type="button" className="btn" onClick={openDemo} disabled={busy}>
                      {t.start.loadDemo}
                    </button>
                  </ChangeFilesMenu>
                </div>

                <Summary
                  analysis={view.analysis}
                  demo={view.case_id === "demo"}
                  headingRef={caseHeading}
                  activeStep={activeStep}
                  confirmedCount={confirmed.length}
                  onGoToStep={(step) => goToStep(step, false)}
                />

                <CaseStepper
                  activeStep={activeStep}
                  bidsCount={view.analysis.bids.length}
                  itemsCount={view.items.length}
                  inspectedFlagsCount={inspectedFlags.length}
                  openCount={openCount}
                  confirmedCount={confirmed.length}
                  hasDraft={Boolean(activeDraft.body.trim())}
                  onSelectStep={(step) => goToStep(step, false)}
                />

                {activeStep === "overview" ? (
                  <div className="case-step-panel">
                    <BidOverview
                      analysis={view.analysis}
                      items={view.items}
                      risks={risks}
                      estimateBasis={view.estimate_basis}
                      activeBidderId={inspectedId}
                      histories={histories}
                      onSelectBidder={selectBidder}
                      onSelectFlag={select}
                      onOpenIssues={() => goToStep("issues", true)}
                      onOpenHistory={() => navigate("history")}
                    />

                    <div className="step-footer">
                      <span />
                      <button type="button" className="btn btn-primary" onClick={() => goToStep("prices", true)}>
                        <span>{t.workspace.continueToPrices}</span>
                        <ArrowRight size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ) : null}

                {activeStep === "prices" ? (
                  <div className="case-step-panel">
                    <div id="breakdown">
                      <BidBreakdownChart
                        analysis={view.analysis}
                        items={view.items}
                        groups={activeGroups}
                        groupingMeta={grouping}
                        groupingEnabled={groupingEnabled}
                        activeBidderId={inspectedId}
                        categoryFilter={categoryFilter}
                        onSelectBidder={selectBidder}
                        onToggleCategory={toggleCategory}
                        onToggleGrouping={toggleGrouping}
                      />
                    </div>

                    <section id="prices" className="panel" aria-labelledby="prices-title">
                      <div className="panel-header">
                        <h2 id="prices-title">{t.prices.title}</h2>
                        <span className="muted small">{t.workspace.positions(fmt.qty(String(view.items.length)))}</span>
                      </div>
                      <p className="muted small legend">
                        <span><span className="swatch swatch-dumping" /> {t.prices.low}</span>
                        <span><span className="swatch swatch-markup" /> {t.prices.high}</span>
                        <a href="#breakdown">{t.workspace.breakdown}</a>
                      </p>
                      <PriceTable
                        analysis={view.analysis}
                        items={view.items}
                        groups={activeGroups}
                        groupingMeta={grouping}
                        groupingEnabled={groupingEnabled}
                        groupBusy={groupBusy}
                        selected={selection?.flagId ?? null}
                        activeBidderId={inspectedId}
                        categoryFilter={categoryFilter}
                        onSelect={select}
                        onClearFilter={() => setCategoryFilter(null)}
                        onToggleGrouping={toggleGrouping}
                        onGroupFeedback={submitGroupFeedback}
                      />
                    </section>

                    <div className="step-footer">
                      <button type="button" className="btn" onClick={() => goToStep("overview", true)}>
                        <ArrowLeft size={15} aria-hidden="true" />
                        <span>{t.workspace.backToOverview}</span>
                      </button>
                      <button type="button" className="btn btn-primary" onClick={() => goToStep("issues", true)}>
                        <span>{t.workspace.continueToIssues}</span>
                        <ArrowRight size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ) : null}

                {activeStep === "issues" ? (
                  <div className="case-step-panel">
                    <div className="step-bidder-bar panel">
                      <div className="step-bidder-info">
                        <span className="muted small">{t.workspace.activeBidder}</span>
                        <strong className="step-bidder-name">
                          {inspectedLabel}
                          {inspectedBid && inspectedId.startsWith("bieter_") ? ` · ${inspectedBid.bidder_name}` : ""}
                        </strong>
                        {inspectedBid ? (
                          <span className="chip num">{fmt.money(inspectedBid.total)}</span>
                        ) : null}
                      </div>
                      <label className="step-bidder-select">
                        <span className="muted small">{t.workspace.switchBidder}</span>
                        <select
                          value={inspectedId}
                          onChange={(event) => selectBidder(event.target.value)}
                        >
                          {view.analysis.bids.map((bid) => {
                            const count = view.analysis.flags.filter((f) => f.bidder_id === bid.bidder_id).length;
                            const label = bid.bidder_id.startsWith("bieter_")
                              ? `${t.common.bidder(bidderLetter(bid.bidder_id))} · ${bid.bidder_name}`
                              : bid.bidder_name;
                            return (
                              <option key={bid.bidder_id} value={bid.bidder_id}>
                                {label} ({t.summary.flagsCount(count)})
                              </option>
                            );
                          })}
                        </select>
                      </label>
                    </div>

                    <section id="findings">
                      <div className="section-heading">
                        <h2>{inspectedId === lowestId ? t.flags.title(inspectedLabel) : t.flags.titleBidder(inspectedLabel)}</h2>
                        <span className="count">{t.flags.open(openCount)}</span>
                      </div>
                      {view.analysis.flags.length > 0 ? <p className="muted small">{t.flags.decisionHint}</p> : null}
                      {explanations === "unavailable" ? <p className="error" role="alert">{t.flags.explanationUnavailable}</p> : null}
                      {inspectedFlags.length > 0 ? (
                        <FlagList
                          key={`${inspectedId}:${selection?.revision ?? 0}`}
                          flags={inspectedFlags}
                          explanations={explanations}
                          costShifts={view.analysis.cost_shifts}
                          decisions={decisions}
                          dismissReasons={dismissReasons}
                          selected={selection?.flagId ?? null}
                          onDecide={decide}
                          onReasonChange={setReason}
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
                            costShifts={view.analysis.cost_shifts}
                            decisions={decisions}
                            dismissReasons={dismissReasons}
                            selected={selection?.flagId ?? null}
                            onDecide={decide}
                            onReasonChange={setReason}
                          />
                        </details>
                      ) : null}
                    </section>

                    <div className="step-footer">
                      <button type="button" className="btn" onClick={() => goToStep("prices", true)}>
                        <ArrowLeft size={15} aria-hidden="true" />
                        <span>{t.workspace.backToPrices}</span>
                      </button>
                      <button type="button" className="btn btn-primary" onClick={() => goToStep("letter", true)}>
                        <span>{t.workspace.continueToLetter(confirmed.length)}</span>
                        <ArrowRight size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ) : null}

                {activeStep === "letter" ? (
                  <div className="case-step-panel">
                    <section id="letter" className="letter-section panel">
                      <div className="letter-section-head">
                        <h2>
                          <FileSignature size={18} aria-hidden="true" />
                          <span>{t.letter.title}</span>
                        </h2>
                        <span className="chip">{t.letter.recipient(inspectedBid?.bidder_name ?? inspectedLabel)}</span>
                      </div>

                      <div className="letter-bidders" role="group" aria-label={t.letter.selectBidder}>
                        {view.analysis.bids.map((bid) => {
                          const bidderConfirmed = view.analysis.flags.filter(
                            (flag) => flag.bidder_id === bid.bidder_id && decisions[flag.flag_id] === "confirmed",
                          ).length;
                          const isCurrent = bid.bidder_id === inspectedId;
                          return (
                            <button
                              key={bid.bidder_id}
                              type="button"
                              aria-pressed={isCurrent}
                              className={`chip letter-bidder-pill${isCurrent ? " is-active" : ""}`}
                              onClick={() => selectBidder(bid.bidder_id)}
                            >
                              <span>{bid.bidder_name}</span>
                              <span className="num">({fmt.qty(String(bidderConfirmed))})</span>
                            </button>
                          );
                        })}
                      </div>

                      <p className="muted">
                        {t.letter.onlyConfirmed(confirmed.length)}{" "}
                        {confirmed.length > 0 ? t.letter.legalBasis(includesLowPrice) : ""}
                      </p>
                      <p className="muted small">{t.letter.confidential}</p>
                      {confirmedFlags.length > 0 ? (
                        <>
                          <ul className="letter-flag-chips" aria-label={t.workspace.stepIssues}>
                            {confirmedFlags.map((flag) => (
                              <li key={flag.flag_id} className="chip num">
                                {t.common.item(flag.oz)}
                              </li>
                            ))}
                          </ul>
                          <button
                            type="button"
                            className="btn btn-primary"
                            disabled={busy}
                            onClick={writeLetter}
                          >
                            {writing ? <Loader2 size={15} className="spin" aria-hidden="true" /> : null}
                            <span>{writing ? (health?.claude ? t.letter.claudeWriting : t.letter.writing) : t.letter.create}</span>
                          </button>
                        </>
                      ) : (
                        <div className="letter-empty-hint">
                          <p className="muted small">{t.letter.noneConfirmedHint}</p>
                          <button type="button" className="btn btn-compact" onClick={() => goToStep("issues", true)}>
                            <ArrowLeft size={13} aria-hidden="true" />
                            <span>{t.letter.goToWarnings}</span>
                          </button>
                        </div>
                      )}

                      {confirmed.length === 0 || activeLetter || activeDraft.body.length > 0 ? (
                        <LetterView
                          key={`${inspectedId}-${activeLetter?.flag_ids.join(",") ?? "free"}`}
                          bidderName={inspectedBid?.bidder_name ?? inspectedLabel}
                          subject={activeDraft.subject}
                          body={activeDraft.body}
                          letter={activeLetter}
                          autoFocus={letterAutoFocus}
                          onSubjectChange={(subject) => updateDraft({ subject })}
                          onBodyChange={(body) => updateDraft({ body })}
                        />
                      ) : null}
                    </section>

                    <div className="step-footer">
                      <button type="button" className="btn" onClick={() => goToStep("issues", true)}>
                        <ArrowLeft size={15} aria-hidden="true" />
                        <span>{t.workspace.backToIssues}</span>
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            {screen === "history" && view ? (
              <HistoryView
                bids={view.analysis.bids}
                activeBidderId={inspectedId}
                histories={histories}
                historyStatus={historyStatus}
                headingRef={historyHeading}
                onSelectBidder={selectBidder}
                onSaveOutcome={saveOutcome}
              />
            ) : null}
          </main>
        </div>
      </div>
      <GoToTop targetId="workspace" />
      <FloatingAssistant
        caseId={view?.case_id ?? null}
        analysis={view?.analysis ?? null}
        risks={Array.isArray(risks) ? risks : []}
        histories={Object.values(histories)}
        claudeReady={health?.claude ?? false}
        activeBidderName={inspectedBid?.bidder_name ?? inspectedLabel}
        hasLetterDraft={Boolean(activeDraft.body.trim())}
        onOpenItem={openItem}
        onOpenDemo={openDemo}
      />
    </>
  );
}
