"use client";

import { FileSignature, Loader2, ShieldAlert, Table2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { BidBreakdownChart } from "@/components/BidBreakdownChart";
import { ChangeFilesMenu } from "@/components/ChangeFilesMenu";
import { ChatPanel } from "@/components/ChatPanel";
import { type Decision, FlagList } from "@/components/FlagList";
import { GoToTop } from "@/components/GoToTop";
import { HistoryView } from "@/components/HistoryView";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { LetterView } from "@/components/LetterView";
import { NewProjectTile } from "@/components/NewProjectTile";
import { PriceTable } from "@/components/PriceTable";
import { RiskList } from "@/components/RiskList";
import { type CaseSection, type Screen, SideNav } from "@/components/SideNav";
import { Summary } from "@/components/Summary";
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
  const [pendingSection, setPendingSection] = useState<CaseSection | null>(null);
  const [view, setView] = useState<CaseView | null>(null);
  const [risks, setRisks] = useState<Risk[] | "unavailable" | null>(null);
  const [explanations, setExplanations] = useState<Explanation[] | "unavailable" | null>(null);
  const [grouping, setGrouping] = useState<GroupingResult | null>(null);
  const [groupingEnabled, setGroupingEnabled] = useState(true);
  const [groupBusy, setGroupBusy] = useState(false);
  const [histories, setHistories] = useState<Record<string, BidderHistory>>({});
  const [historyStatus, setHistoryStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [selection, setSelection] = useState<{ flagId: string; revision: number } | null>(null);
  const [activeBidderId, setActiveBidderId] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [letter, setLetter] = useState<Letter | null>(null);
  const [busy, setBusy] = useState(false);
  const [writing, setWriting] = useState(false);
  const currentCase = useRef<CaseView | null>(null);
  const letterRevision = useRef(0);
  const restoreBoardFocus = useRef(false);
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
    if (screen === "case" && pendingSection) {
      document.getElementById(pendingSection)?.scrollIntoView({ block: "start" });
      setPendingSection(null);
    } else if (screen === "case") caseHeading.current?.focus();
    else if (screen === "history") {
      window.scrollTo({ top: 0 });
      historyHeading.current?.focus({ preventScroll: true });
    } else if (restoreBoardFocus.current) {
      restoreBoardFocus.current = false;
      boardHeading.current?.focus();
    }
  }, [view, screen, pendingSection]);

  const open = async (load: () => Promise<CaseView>) => {
    setBusy(true);
    setError(null);
    try {
      const loaded = await load();
      const caseId = loaded.case_id;
      currentCase.current = loaded;
      letterRevision.current += 1;
      setRisks(null);
      setExplanations(null);
      setGrouping(null);
      setHistories({});
      setHistoryStatus("loading");
      setDecisions({});
      setSelection(null);
      setCategoryFilter(null);
      setLetter(null);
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

  const navigate = (target: Screen, section?: CaseSection) => {
    if (target === "board") {
      backToBoard();
      return;
    }
    setError(null);
    if (section && screen === "case") {
      document.getElementById(section)?.scrollIntoView({ block: "start" });
      return;
    }
    setPendingSection(section ?? null);
    setScreen(target);
  };

  const selectBidder = (bidderId: string) => {
    setActiveBidderId(bidderId);
    setSelection(null);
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
  };

  const select = (flagId: string) => {
    const clickedFlag = view?.analysis.flags.find((flag) => flag.flag_id === flagId);
    if (clickedFlag && clickedFlag.bidder_id !== activeBidderId) {
      setActiveBidderId(clickedFlag.bidder_id);
      letterRevision.current += 1;
      setLetter(null);
    }
    setSelection((previous) => ({ flagId, revision: (previous?.revision ?? 0) + 1 }));
    requestAnimationFrame(() => {
      const target = document.getElementById(`flag-${flagId}`);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "center" });
    });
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
    document.getElementById("risks")?.scrollIntoView({ block: "start" });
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
    if (!view || !inspectedId) return;
    const revision = letterRevision.current;
    setBusy(true);
    setWriting(true);
    setError(null);
    try {
      const drafted = await api.letter(view.case_id, inspectedId, confirmed);
      if (revision === letterRevision.current) setLetter(drafted);
    } catch (e) {
      if (revision === letterRevision.current) setError(toApiError(e));
    } finally {
      setBusy(false);
      setWriting(false);
    }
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
            <Table2 size={19} />
          </span>
          <p className="brand">VergabeGuard</p>
        </div>
        <SideNav screen={screen} hasCase={view !== null} busy={busy} onNavigate={navigate} />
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
              estimateBasis={view.estimate_basis}
              activeBidderId={inspectedId}
              histories={histories}
              onSelectBidder={selectBidder}
              demo={view.case_id === "demo"}
              headingRef={caseHeading}
            />

            <section id="risks" className="panel risk-panel" aria-labelledby="risks-title">
              <div className="panel-header">
                <h2 id="risks-title"><ShieldAlert size={18} aria-hidden="true" />{t.risks.title}</h2>
                {Array.isArray(risks) ? <span className="count num">{fmt.qty(String(risks.length))}</span> : null}
              </div>
              {Array.isArray(risks) && risks.length > 0 ? <p className="muted small risk-intro">{t.risks.intro}</p> : null}
              <RiskList risks={risks} />
            </section>

            <div className="comparison-grid">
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
            </div>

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
                  selected={selection?.flagId ?? null}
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
                    costShifts={view.analysis.cost_shifts}
                    decisions={decisions}
                    selected={selection?.flagId ?? null}
                    onDecide={decide}
                  />
                </details>
              ) : null}
            </section>

            <section id="letter" className="letter-section panel">
              <h2>
                <FileSignature size={18} aria-hidden="true" />
                <span>{t.letter.title}</span>
              </h2>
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
                {writing ? <Loader2 size={15} className="spin" aria-hidden="true" /> : null}
                <span>{writing ? (health?.claude ? t.letter.claudeWriting : t.letter.writing) : t.letter.create}</span>
              </button>
              {letter ? <LetterView key={`${letter.bidder_id}-${letter.flag_ids.join(",")}`} letter={letter} /> : null}
            </section>

            <ChatPanel
              key={view.case_id}
              caseId={view.case_id}
              analysis={view.analysis}
              risks={Array.isArray(risks) ? risks : []}
              histories={Object.values(histories)}
              claudeReady={health?.claude ?? false}
              onOpenItem={openItem}
            />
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
    </>
  );
}
