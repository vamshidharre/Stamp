"use client";

import { Check, FileText, Loader2, Plus, Sparkles, TrendingDown, TrendingUp, X } from "lucide-react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { useId, useState } from "react";

import { useI18n } from "@/i18n/I18nProvider";
import type { CostShift, Explanation, Flag } from "@/lib/api";
import { bidderLetter } from "@/lib/format";

export type Decision = "confirmed" | "dismissed";
type FilterKind = "all" | "open" | "confirmed" | "dismissed";

interface Props {
  flags: Flag[];
  explanations: Explanation[] | "unavailable" | null;
  costShifts: CostShift[];
  decisions: Record<string, Decision>;
  dismissReasons: Record<string, string>;
  selected: string | null;
  onDecide: (flagId: string, decision: Decision) => void;
  onReasonChange: (flagId: string, reason: string) => void;
}

export function FlagList({
  flags,
  explanations,
  costShifts,
  decisions,
  dismissReasons,
  selected,
  onDecide,
  onReasonChange,
}: Props) {
  const { t, fmt } = useI18n();
  const [filter, setFilter] = useState<FilterKind>("all");
  const filterGroupId = useId();
  const shiftPartners = (flag: Flag) => {
    const shift = costShifts.find((candidate) => candidate.bidder_id === flag.bidder_id);
    if (!shift) return "";
    return (flag.kind === "dumping" ? shift.high_ozs : shift.low_ozs).map((oz) => t.common.item(oz)).join(", ");
  };
  const withDeviation = (price: string | null, deviation: string | null) =>
    price === null || deviation === null ? null : `${fmt.money(price)} (${fmt.signedPct(deviation)})`;
  const translated = (flag: Flag) =>
    t.flags.translatedExplanation({
      item: t.common.item(flag.oz),
      price: fmt.money(flag.unit_price),
      unit: t.common.unit(flag.unit),
      median: withDeviation(flag.median_unit_price, flag.deviation_pct),
      estimate: withDeviation(flag.estimate_unit_price, flag.estimate_deviation_pct),
      low: flag.kind === "dumping",
      partners: shiftPartners(flag),
    });
  const byId = new Map(Array.isArray(explanations) ? explanations.map((item) => [item.flag_id, item]) : []);

  const counts = {
    all: flags.length,
    open: flags.filter((f) => !decisions[f.flag_id]).length,
    confirmed: flags.filter((f) => decisions[f.flag_id] === "confirmed").length,
    dismissed: flags.filter((f) => decisions[f.flag_id] === "dismissed").length,
  };

  const visibleFlags = flags.filter((flag) => {
    const d = decisions[flag.flag_id];
    if (filter === "open") return !d;
    if (filter === "confirmed") return d === "confirmed";
    if (filter === "dismissed") return d === "dismissed";
    return true;
  });

  const filterTabs: { key: FilterKind; label: string; count: number }[] = [
    { key: "all", label: t.flags.filterAll, count: counts.all },
    { key: "open", label: t.flags.filterOpen, count: counts.open },
    { key: "confirmed", label: t.flags.filterConfirmed, count: counts.confirmed },
    { key: "dismissed", label: t.flags.filterDismissed, count: counts.dismissed },
  ];

  return (
    <div className="flags-wrap">
      {flags.length > 1 ? (
        <LayoutGroup id={`flag-filter-${filterGroupId}`}>
          <div className="flag-filters" role="group">
            {filterTabs.map((tab) => {
              const active = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  aria-pressed={active}
                  className={active ? "flag-filter-btn is-active" : "flag-filter-btn"}
                  onClick={() => setFilter(tab.key)}
                >
                  {active ? (
                    <motion.span
                      layoutId="flag-filter-pill"
                      className="flag-filter-pill"
                      transition={{ type: "spring", duration: 0.32, bounce: 0 }}
                    />
                  ) : null}
                  <span className="flag-filter-text">
                    {tab.label} <span className="flag-filter-count num">{tab.count}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </LayoutGroup>
      ) : null}

      {visibleFlags.length === 0 ? (
        <p className="muted small">{t.flags.noMatchesFilter}</p>
      ) : (
        <ul className="flags">
          <AnimatePresence mode="popLayout" initial={false}>
            {visibleFlags.map((flag) => {
              const explanation = byId.get(flag.flag_id);
              const englishExplanation = explanation ? translated(flag) : "";
              const decision = decisions[flag.flag_id];
              const KindIcon = flag.kind === "dumping" ? TrendingDown : TrendingUp;
              return (
                <motion.li
                  key={flag.flag_id}
                  layout="position"
                  id={`flag-${flag.flag_id}`}
                  tabIndex={-1}
                  initial={{ opacity: 0, y: 8, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                  className={`flag flag-card-${flag.kind} ${selected === flag.flag_id ? "is-selected" : ""} ${decision ? `is-${decision}` : ""}`}
                >
                  <header className="flag-header">
                    <div className="flag-meta">
                      <span className={`tag tag-${flag.kind}`}>
                        <KindIcon size={13} aria-hidden="true" />
                        <span>{t.flags.kind[flag.kind]}</span>
                      </span>
                      <span className="flag-oz">{t.common.item(flag.oz)}</span>
                      <span className="flag-bidder">{t.common.bidder(bidderLetter(flag.bidder_id))}</span>
                    </div>
                    <p className="flag-item" lang="de">{flag.short_text}</p>
                  </header>
                  <div className="flag-stats">
                    <div className="flag-stat flag-stat-offered">
                      <span className="flag-stat-label">{t.flags.offeredLabel}</span>
                      <span className="flag-stat-value num">
                        {fmt.money(flag.unit_price)}
                        <span className="flag-stat-unit">/{t.common.unit(flag.unit)}</span>
                      </span>
                      <span className="flag-stat-ref num">
                        {fmt.qty(flag.qty)} {t.common.unit(flag.unit)}
                      </span>
                    </div>
                    {flag.median_unit_price !== null && flag.deviation_pct !== null ? (
                      <div className={flag.basis.includes("bids") ? "flag-stat is-fired" : "flag-stat"}>
                        <span className="flag-stat-label">{t.flags.medianLabel}</span>
                        <span className="flag-stat-value num">{fmt.signedPct(flag.deviation_pct)}</span>
                        <span className="flag-stat-ref num">{t.flags.medianRef(fmt.money(flag.median_unit_price))}</span>
                      </div>
                    ) : null}
                    {flag.estimate_unit_price !== null && flag.estimate_deviation_pct !== null ? (
                      <div className={flag.basis.includes("estimate") ? "flag-stat is-fired" : "flag-stat"}>
                        <span className="flag-stat-label">{t.flags.estimateLabel}</span>
                        <span className="flag-stat-value num">{fmt.signedPct(flag.estimate_deviation_pct)}</span>
                        <span className="flag-stat-ref num">{fmt.money(flag.estimate_unit_price)}</span>
                      </div>
                    ) : null}
                  </div>
                  {explanations === null ? (
                    <p className="flag-text muted flag-loading">
                      <Loader2 size={13} className="spin" aria-hidden="true" />
                      <span>{t.flags.explanationLoading}</span>
                    </p>
                  ) : null}
                  <details className="flag-details">
                    <summary>{t.flags.details}</summary>
                    {explanation && englishExplanation ? (
                      <>
                        <p className="flag-text">{englishExplanation}</p>
                        <details className="flag-original">
                          <summary>
                            {t.flags.germanOriginal}
                            {explanation.by_claude ? ` · ${t.flags.explanationByClaude}` : ""}
                          </summary>
                          <p className="flag-text" lang="de">{explanation.text}</p>
                        </details>
                      </>
                    ) : explanation ? (
                      <p className="flag-text" lang="de">{explanation.text}</p>
                    ) : null}
                    <p className="muted small flag-source-line">
                      <span>{t.flags.rule(flag.kind, flag.basis)}</span>
                      {explanation ? (
                        <span className="flag-author-chip">
                          {explanation.by_claude && !englishExplanation ? (
                            <Sparkles size={12} aria-hidden="true" />
                          ) : (
                            <FileText size={12} aria-hidden="true" />
                          )}
                          <span>
                            {explanation.by_claude && !englishExplanation ? t.flags.explanationByClaude : t.flags.explanationByTemplate}
                          </span>
                        </span>
                      ) : null}
                    </p>
                  </details>
                  <footer>
                    <span className="decide">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
                        className={decision === "confirmed" ? "btn btn-on" : "btn"}
                        aria-pressed={decision === "confirmed"}
                        onClick={() => onDecide(flag.flag_id, "confirmed")}
                      >
                        {decision === "confirmed" ? <Check size={15} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
                        <span>{t.flags.confirm}</span>
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
                        className={decision === "dismissed" ? "btn btn-off" : "btn"}
                        aria-pressed={decision === "dismissed"}
                        onClick={() => {
                          onDecide(flag.flag_id, "dismissed");
                          requestAnimationFrame(() => {
                            document.getElementById(`dismiss-reason-${flag.flag_id}`)?.focus();
                          });
                        }}
                      >
                        {decision === "dismissed" ? <Check size={15} aria-hidden="true" /> : <X size={14} aria-hidden="true" />}
                        <span>{t.flags.dismiss}</span>
                      </motion.button>
                    </span>
                  </footer>
                  {decision === "dismissed" ? (
                    <div className="dismiss-reason">
                      <div className="dismiss-reason-head">
                        <label htmlFor={`dismiss-reason-${flag.flag_id}`}>
                          {t.flags.dismissReasonLabel}
                        </label>
                        <span
                          className={
                            (dismissReasons[flag.flag_id] ?? "").trim().length > 0
                              ? "dismiss-reason-status is-saved"
                              : "dismiss-reason-status is-missing"
                          }
                        >
                          {(dismissReasons[flag.flag_id] ?? "").trim().length > 0
                            ? t.flags.dismissReasonSaved
                            : t.flags.dismissReasonMissing}
                        </span>
                      </div>
                      <textarea
                        id={`dismiss-reason-${flag.flag_id}`}
                        rows={2}
                        required
                        value={dismissReasons[flag.flag_id] ?? ""}
                        placeholder={t.flags.dismissReasonPlaceholder}
                        onChange={(event) => onReasonChange(flag.flag_id, event.target.value)}
                      />
                    </div>
                  ) : null}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}
