"use client";

import { ArrowDownRight, ArrowUpRight, ChevronDown, ChevronRight, Filter, Layers, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { type FormEvent, Fragment, useState } from "react";

import { useI18n } from "@/i18n/I18nProvider";
import type { Analysis, Flag, GroupFeedbackInput, GroupingResult, ItemGroup, PriceRow } from "@/lib/api";
import { bidderLetter } from "@/lib/format";

interface Props {
  analysis: Analysis;
  items: PriceRow[];
  groups: ItemGroup[];
  groupingMeta: GroupingResult | null;
  groupingEnabled: boolean;
  groupBusy: boolean;
  selected: string | null;
  activeBidderId: string;
  categoryFilter: string | null;
  onSelect: (flagId: string) => void;
  onClearFilter: () => void;
  onToggleGrouping: () => void;
  onGroupFeedback: (payload: GroupFeedbackInput) => Promise<void>;
}

const NEW_GROUP_VALUE = "__new__";

function subtotalForGroup(rows: PriceRow[], bidderId: string | null): string | null {
  let cents = 0;
  let hasAny = false;
  for (const row of rows) {
    const unit = bidderId === null ? row.estimate : (row.prices[bidderId] ?? null);
    if (unit === null) continue;
    hasAny = true;
    cents += Math.round(Number(row.qty) * Number(unit) * 100);
  }
  return hasAny ? (cents / 100).toFixed(2) : null;
}

export function PriceTable({
  analysis,
  items,
  groups,
  groupingMeta,
  groupingEnabled,
  groupBusy,
  selected,
  activeBidderId,
  categoryFilter,
  onSelect,
  onClearFilter,
  onToggleGrouping,
  onGroupFeedback,
}: Props) {
  const { t, fmt } = useI18n();
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [selectedOz, setSelectedOz] = useState(items[0]?.oz ?? "");
  const [targetGroup, setTargetGroup] = useState(groups[0]?.group_id ?? NEW_GROUP_VALUE);
  const [newLabel, setNewLabel] = useState("");
  const [note, setNote] = useState("");
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const flags = new Map<string, Flag>(analysis.flags.map((flag) => [flag.flag_id, flag]));
  const bidders = analysis.bids.map((bid) => bid.bidder_id);
  const bidderNames = new Map(analysis.bids.map((bid) => [bid.bidder_id, bid.bidder_name]));
  const hasEstimate = analysis.estimate_total !== null;
  const rowsByOz = new Map(items.map((row) => [row.oz, row]));
  const activeGroup = categoryFilter ? groups.find((g) => g.group_id === categoryFilter) ?? null : null;

  const visibleGroups = groupingEnabled
    ? (activeGroup ? [activeGroup] : groups)
    : [];

  const visibleItems = activeGroup
    ? activeGroup.ozs.map((oz) => rowsByOz.get(oz)).filter((row): row is PriceRow => row !== undefined)
    : items;

  const currentOz = rowsByOz.has(selectedOz) ? selectedOz : (items[0]?.oz ?? "");
  const effectiveTarget =
    targetGroup === NEW_GROUP_VALUE || groups.some((g) => g.group_id === targetGroup)
      ? targetGroup
      : (groups[0]?.group_id ?? NEW_GROUP_VALUE);

  const submitFeedback = async (e: FormEvent) => {
    e.preventDefault();
    setFeedbackError(null);
    try {
      await onGroupFeedback({
        oz: currentOz,
        target_group_id: effectiveTarget === NEW_GROUP_VALUE ? null : effectiveTarget,
        new_label: effectiveTarget === NEW_GROUP_VALUE ? newLabel : null,
        note,
      });
      setNewLabel("");
      setNote("");
      setAdjustOpen(false);
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : String(err));
    }
  };

  const renderRow = (row: PriceRow) => (
    <tr key={row.oz}>
      <th scope="row" className="oz">{row.oz}</th>
      <td lang="de">{row.short_text}</td>
      <td className="num">
        {fmt.qty(row.qty)} {t.common.unit(row.unit)}
      </td>
      {hasEstimate ? <td className="num col-estimate">{fmt.eur(row.estimate)}</td> : null}
      {bidders.map((id) => {
        const flag = flags.get(`${id}:${row.oz}`);
        const unitPrice = fmt.eur(row.prices[id] ?? null);
        const Direction = flag?.kind === "dumping" ? ArrowDownRight : ArrowUpRight;
        const classes = ["num", "price"];
        if (id === activeBidderId) classes.push("col-active");
        if (flag) classes.push(`flag-${flag.kind}`);
        if (flag && flag.flag_id === selected) classes.push("is-selected");
        return (
          <td key={id} className={classes.join(" ")}>
            {flag ? (
              <button
                type="button"
                aria-label={t.workspace.priceDetails(t.common.bidder(bidderLetter(id)), t.common.item(row.oz), unitPrice, t.flags.kind[flag.kind])}
                onClick={() => onSelect(flag.flag_id)}
              >
                <Direction size={13} aria-hidden="true" />
                {unitPrice}
              </button>
            ) : (
              unitPrice
            )}
          </td>
        );
      })}
    </tr>
  );

  return (
    <>
      <div className="table-controls small">
        <button
          type="button"
          className={groupingEnabled ? "btn btn-compact group-toggle is-on" : "btn btn-compact group-toggle"}
          aria-pressed={groupingEnabled}
          onClick={onToggleGrouping}
        >
          <Layers size={13} aria-hidden="true" />
          <span>{groupingEnabled ? t.grouping.toggleOn : t.grouping.toggleOff}</span>
        </button>
        {groupingEnabled ? (
          <button
            type="button"
            className="btn btn-compact"
            aria-expanded={adjustOpen}
            onClick={() => setAdjustOpen((v) => !v)}
          >
            <SlidersHorizontal size={13} aria-hidden="true" />
            <span>{adjustOpen ? t.grouping.closeAdjust : t.grouping.adjust}</span>
          </button>
        ) : null}
        {groupingEnabled && groupingMeta?.user_corrected ? (
          <button
            type="button"
            className="btn btn-compact"
            disabled={groupBusy}
            onClick={() => {
              void onGroupFeedback({ reset: true });
            }}
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>{t.grouping.reset}</span>
          </button>
        ) : null}
      </div>

      {adjustOpen && groupingEnabled ? (
        <form className="group-feedback-form" onSubmit={submitFeedback}>
          {feedbackError ? <p className="error" role="alert">{feedbackError}</p> : null}
          <div className="group-feedback-grid">
            <label>
              <span>{t.grouping.itemLabel}</span>
              <select value={currentOz} onChange={(e) => setSelectedOz(e.target.value)}>
                {items.map((item) => (
                  <option key={item.oz} value={item.oz}>
                    {item.oz} · {item.short_text}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>{t.grouping.targetLabel}</span>
              <select value={effectiveTarget} onChange={(e) => setTargetGroup(e.target.value)}>
                {groups.map((group) => (
                  <option key={group.group_id} value={group.group_id}>
                    {group.label}
                  </option>
                ))}
                <option value={NEW_GROUP_VALUE}>{t.grouping.newGroupOption}</option>
              </select>
            </label>
            {effectiveTarget === NEW_GROUP_VALUE ? (
              <label>
                <span>{t.grouping.newGroupPlaceholder}</span>
                <input
                  type="text"
                  required
                  value={newLabel}
                  placeholder={t.grouping.newGroupPlaceholder}
                  onChange={(e) => setNewLabel(e.target.value)}
                />
              </label>
            ) : null}
            <label className="group-feedback-note">
              <span>{t.grouping.noteLabel}</span>
              <input
                type="text"
                value={note}
                placeholder={t.grouping.notePlaceholder}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
          </div>
          <div className="group-feedback-actions">
            <button type="submit" className="btn btn-primary btn-compact" disabled={groupBusy}>
              {groupBusy ? t.grouping.applying : t.grouping.apply}
            </button>
          </div>
        </form>
      ) : null}

      {activeGroup ? (
        <div className="table-filter-bar small">
          <span className="table-filter-label">
            <Filter size={13} aria-hidden="true" />
            <span lang="de">{t.chart.activeFilter(activeGroup.label)}</span>
          </span>
          <button type="button" className="btn btn-compact" onClick={onClearFilter}>
            <X size={13} aria-hidden="true" />
            <span>{t.chart.clearFilter}</span>
          </button>
        </div>
      ) : null}

      <div className="table-wrap" role="region" aria-label={t.prices.title} tabIndex={0}>
        <table className="prices">
          <thead>
            <tr>
              <th scope="col">{t.prices.item}</th>
              <th scope="col">{t.prices.service}</th>
              <th scope="col" className="num">{t.prices.quantity}</th>
              {hasEstimate ? <th scope="col" className="num col-estimate">{t.prices.estimate}</th> : null}
              {bidders.map((id) => {
                const headerClasses = ["num", "col-bidder"];
                if (id === analysis.lowest_bidder_id) headerClasses.push("col-lowest");
                if (id === activeBidderId) headerClasses.push("col-active");
                return (
                  <th key={id} scope="col" className={headerClasses.join(" ")}>
                    <span className="col-bidder-name" lang="de">{bidderNames.get(id) ?? t.common.bidder(bidderLetter(id))}</span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {groupingEnabled
              ? visibleGroups.map((group) => {
                  const groupRows = group.ozs
                    .map((oz) => rowsByOz.get(oz))
                    .filter((row): row is PriceRow => row !== undefined);
                  const isCollapsed = Boolean(collapsed[group.group_id]);
                  const estimateSubtotal = hasEstimate ? subtotalForGroup(groupRows, null) : null;
                  return (
                    <Fragment key={group.group_id}>
                      <tr className="group-row">
                        <th scope="row" colSpan={3}>
                          <button
                            type="button"
                            className="group-row-toggle"
                            aria-expanded={!isCollapsed}
                            onClick={() =>
                              setCollapsed((prev) => ({ ...prev, [group.group_id]: !prev[group.group_id] }))
                            }
                          >
                            {isCollapsed ? (
                              <ChevronRight size={14} aria-hidden="true" />
                            ) : (
                              <ChevronDown size={14} aria-hidden="true" />
                            )}
                            <span lang="de">{group.label}</span>
                            <span className="muted small">({t.chart.positions(groupRows.length)})</span>
                          </button>
                        </th>
                        {hasEstimate ? (
                          <td className="num col-estimate">{fmt.eur(estimateSubtotal)}</td>
                        ) : null}
                        {bidders.map((id) => (
                          <td key={id} className={id === activeBidderId ? "num col-active" : "num"}>
                            {fmt.eur(subtotalForGroup(groupRows, id))}
                          </td>
                        ))}
                      </tr>
                      {!isCollapsed ? groupRows.map(renderRow) : null}
                    </Fragment>
                  );
                })
              : visibleItems.map(renderRow)}
          </tbody>
        </table>
      </div>
    </>
  );
}
