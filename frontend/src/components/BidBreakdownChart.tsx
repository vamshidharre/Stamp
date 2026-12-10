import { useState } from "react";

import { useI18n } from "@/i18n/I18nProvider";
import type { Analysis, Flag, PriceRow } from "@/lib/api";
import { bidderLetter } from "@/lib/format";

interface Props {
  analysis: Analysis;
  items: PriceRow[];
  activeBidderId: string;
  categoryFilter: string | null;
  onSelectBidder: (bidderId: string) => void;
  onToggleCategory: (groupKey: string) => void;
}

interface CategoryGroup {
  key: string;
  isOther: boolean;
  ozs: string[];
  color: string;
}

interface Segment {
  group: CategoryGroup;
  amount: number;
  sharePct: number;
  estimateAmount: number | null;
  medianAmount: number;
  flags: Flag[];
  dumpingCount: number;
  markupCount: number;
}

const SEGMENT_COLORS = ["#dce3eb", "#c0ccd9", "#9fb0c3", "#7b91a8", "#566f89", "#94a3b8"];
const MAX_GROUPS = 5;

function ozPrefix(oz: string): string {
  const dot = oz.indexOf(".");
  return dot > 0 ? oz.slice(0, dot) : "00";
}

function medianOf(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function buildGroups(items: PriceRow[], bidderIds: string[]): CategoryGroup[] {
  const order: string[] = [];
  const byKey = new Map<string, PriceRow[]>();
  for (const row of items) {
    const key = ozPrefix(row.oz);
    const list = byKey.get(key);
    if (list) {
      list.push(row);
    } else {
      order.push(key);
      byKey.set(key, [row]);
    }
  }
  if (order.length <= MAX_GROUPS + 1) {
    return order.map((key, idx) => ({
      key,
      isOther: false,
      ozs: (byKey.get(key) ?? []).map((row) => row.oz),
      color: SEGMENT_COLORS[idx % SEGMENT_COLORS.length],
    }));
  }
  const scores = order.map((key) => {
    const rows = byKey.get(key) ?? [];
    const totals = bidderIds.map((id) =>
      rows.reduce((sum, row) => sum + Number(row.qty) * Number(row.prices[id] ?? 0), 0),
    );
    return { key, score: medianOf(totals) };
  });
  const topKeys = new Set(
    [...scores]
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_GROUPS)
      .map((entry) => entry.key),
  );
  const groups: CategoryGroup[] = [];
  const otherOzs: string[] = [];
  for (const key of order) {
    const ozs = (byKey.get(key) ?? []).map((row) => row.oz);
    if (topKeys.has(key)) {
      groups.push({
        key,
        isOther: false,
        ozs,
        color: SEGMENT_COLORS[groups.length % SEGMENT_COLORS.length],
      });
    } else {
      otherOzs.push(...ozs);
    }
  }
  if (otherOzs.length > 0) {
    groups.push({
      key: "other",
      isOther: true,
      ozs: otherOzs,
      color: SEGMENT_COLORS[groups.length % SEGMENT_COLORS.length],
    });
  }
  return groups;
}

function sumGroup(rowsByOz: Map<string, PriceRow>, ozs: string[], bidderId: string | null): number {
  let sum = 0;
  for (const oz of ozs) {
    const row = rowsByOz.get(oz);
    if (!row) continue;
    const price = bidderId === null ? row.estimate : (row.prices[bidderId] ?? null);
    if (price !== null) sum += Number(row.qty) * Number(price);
  }
  return sum;
}

function niceStep(maxValue: number): number {
  if (maxValue <= 0) return 1000;
  const rough = maxValue / 5;
  const power = Math.pow(10, Math.floor(Math.log10(rough)));
  const norm = rough / power;
  const mult = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  return mult * power;
}

export function BidBreakdownChart({
  analysis,
  items,
  activeBidderId,
  categoryFilter,
  onSelectBidder,
  onToggleCategory,
}: Props) {
  const { t, fmt } = useI18n();
  const [hoveredSegment, setHoveredSegment] = useState<{ bidderId: string; groupKey: string } | null>(null);

  const bidderIds = analysis.bids.map((bid) => bid.bidder_id);
  const groups = buildGroups(items, bidderIds);
  const rowsByOz = new Map(items.map((row) => [row.oz, row]));
  const hasEstimate = analysis.estimate_total !== null;

  const groupEstimate = new Map<string, number | null>();
  const groupMedian = new Map<string, number>();
  for (const group of groups) {
    groupEstimate.set(group.key, hasEstimate ? sumGroup(rowsByOz, group.ozs, null) : null);
    groupMedian.set(
      group.key,
      medianOf(bidderIds.map((id) => sumGroup(rowsByOz, group.ozs, id))),
    );
  }

  const segmentsByBidder = new Map<string, Segment[]>();
  for (const bid of analysis.bids) {
    const total = Number(bid.total);
    const rawAmounts = groups.map((group) => sumGroup(rowsByOz, group.ozs, bid.bidder_id));
    const rawSum = rawAmounts.reduce((acc, value) => acc + value, 0);
    const scale = rawSum > 0 && total > 0 ? total / rawSum : 1;
    const bidderFlags = analysis.flags.filter((flag) => flag.bidder_id === bid.bidder_id);
    const segments: Segment[] = groups.map((group, idx) => {
      const ozSet = new Set(group.ozs);
      const segFlags = bidderFlags.filter((flag) => ozSet.has(flag.oz));
      const amount = rawAmounts[idx] * scale;
      return {
        group,
        amount,
        sharePct: total > 0 ? (amount / total) * 100 : 0,
        estimateAmount: groupEstimate.get(group.key) ?? null,
        medianAmount: groupMedian.get(group.key) ?? 0,
        flags: segFlags,
        dumpingCount: segFlags.filter((flag) => flag.kind === "dumping").length,
        markupCount: segFlags.filter((flag) => flag.kind === "markup").length,
      };
    });
    segmentsByBidder.set(bid.bidder_id, segments);
  }

  const bidTotals = analysis.bids.map((bid) => Number(bid.total));
  const medianTotal = medianOf(bidTotals);
  const meanTotal = bidTotals.length > 0 ? bidTotals.reduce((a, b) => a + b, 0) / bidTotals.length : 0;
  const estimateTotal = analysis.estimate_total !== null ? Number(analysis.estimate_total) : null;

  const rawMax = Math.max(...bidTotals, medianTotal, estimateTotal ?? 0, 1);
  const step = niceStep(rawMax * 1.08);
  const yMax = Math.ceil((rawMax * 1.06) / step) * step;
  const ticks: number[] = [];
  for (let val = 0; val <= yMax; val += step) {
    ticks.push(val);
  }

  const chartLeft = 78;
  const chartRight = 568;
  const chartTop = 30;
  const chartBottom = 278;
  const chartHeight = chartBottom - chartTop;
  const plotWidth = chartRight - chartLeft;
  const yFor = (amount: number) => chartBottom - (Math.max(0, amount) / yMax) * chartHeight;

  const bidCount = analysis.bids.length;
  const slotWidth = plotWidth / Math.max(bidCount, 1);
  const barWidth = Math.min(72, Math.max(32, slotWidth * 0.56));
  const compactLabels = slotWidth < 64;

  const yEstimate = estimateTotal !== null ? yFor(estimateTotal) : null;
  const yMedian = yFor(medianTotal);
  let yEstimateLabel = yEstimate;
  let yMedianLabel = yMedian;
  if (yEstimateLabel !== null && Math.abs(yEstimateLabel - yMedianLabel) < 26) {
    if (yEstimateLabel <= yMedianLabel) {
      yEstimateLabel = Math.max(chartTop + 12, yEstimateLabel - 12);
      yMedianLabel = Math.min(chartBottom - 12, yEstimateLabel + 26);
    } else {
      yMedianLabel = Math.max(chartTop + 12, yMedianLabel - 12);
      yEstimateLabel = Math.min(chartBottom - 12, yMedianLabel + 26);
    }
  }

  const inspectedBidderId = hoveredSegment?.bidderId ?? activeBidderId;
  const inspectedBid = analysis.bids.find((bid) => bid.bidder_id === inspectedBidderId) ?? analysis.bids[0];
  const inspectedSegments = segmentsByBidder.get(inspectedBid.bidder_id) ?? [];

  const groupTitle = (group: CategoryGroup) =>
    group.isOther ? t.chart.otherGroup : t.chart.groupLabel(group.key);

  return (
    <section className="breakdown">
      <div className="breakdown-head">
        <div>
          <h2>{t.chart.title}</h2>
          <p className="muted small breakdown-sub">{t.chart.subtitle}</p>
        </div>
        <div className="breakdown-stats small">
          {estimateTotal !== null ? (
            <span className="ref-pill ref-pill-estimate">
              <span className="ref-swatch ref-swatch-estimate" />
              {t.chart.estimateLine}: {fmt.money(String(estimateTotal))}
            </span>
          ) : null}
          <span className="ref-pill ref-pill-median">
            <span className="ref-swatch ref-swatch-median" />
            {t.chart.medianLine}: {fmt.money(medianTotal.toFixed(2))}
          </span>
          <span className="ref-pill">
            {t.chart.meanLabel}: {fmt.money(meanTotal.toFixed(2))}
          </span>
        </div>
      </div>

      <div className="breakdown-groups">
        {groups.map((group) => {
          const isFiltered = !group.isOther && categoryFilter === group.key;
          return (
            <button
              key={group.key}
              type="button"
              disabled={group.isOther}
              className={isFiltered ? "group-pill is-active" : "group-pill"}
              onClick={() => !group.isOther && onToggleCategory(group.key)}
            >
              <span className="group-swatch" style={{ background: group.color }} />
              <span>{groupTitle(group)}</span>
              <span className="muted">({t.chart.positions(group.ozs.length)})</span>
            </button>
          );
        })}
        {categoryFilter ? (
          <button type="button" className="group-pill group-reset" onClick={() => onToggleCategory(categoryFilter)}>
            {t.chart.clearFilter}
          </button>
        ) : null}
      </div>

      <div className="breakdown-layout">
        <div className="breakdown-chart-wrap">
          <svg
            viewBox="0 0 820 326"
            className="breakdown-svg"
            role="img"
            aria-label={t.chart.title}
          >
            {ticks.map((tick) => {
              const y = yFor(tick);
              return (
                <g key={tick}>
                  <line x1={chartLeft} y1={y} x2={chartRight} y2={y} stroke="#e7e3da" strokeWidth={1} />
                  <text x={chartLeft - 8} y={y + 4} textAnchor="end" className="chart-axis-text">
                    {fmt.compactMoney(tick)}
                  </text>
                </g>
              );
            })}

            {analysis.bids.map((bid, bidIdx) => {
              const xCenter = chartLeft + slotWidth * (bidIdx + 0.5);
              const xLeft = xCenter - barWidth / 2;
              const segments = segmentsByBidder.get(bid.bidder_id) ?? [];
              const total = Number(bid.total);
              const yTop = yFor(total);
              const isSelectedBidder = bid.bidder_id === activeBidderId;
              const isLowest = bid.bidder_id === analysis.lowest_bidder_id;
              const flagTotal = segments.reduce((sum, seg) => sum + seg.flags.length, 0);

              let cursorY = chartBottom;
              const placed = segments.map((seg) => {
                const segHeight = Math.max(0, (seg.amount / yMax) * chartHeight);
                const yStart = cursorY - segHeight;
                cursorY = yStart;
                return { seg, yStart, segHeight };
              });

              return (
                <g key={bid.bidder_id}>
                  {isSelectedBidder ? (
                    <rect
                      x={xLeft - 4}
                      y={yTop - 4}
                      width={barWidth + 8}
                      height={Math.max(chartBottom - yTop + 8, 12)}
                      rx={5}
                      fill="none"
                      stroke="#1f3a5f"
                      strokeWidth={2}
                    />
                  ) : null}

                  {placed.map(({ seg, yStart, segHeight }) => {
                    const hasDumping = seg.dumpingCount > 0;
                    const hasMarkup = seg.markupCount > 0;
                    const hasFlags = hasDumping || hasMarkup;
                    const isHovered =
                      hoveredSegment?.bidderId === bid.bidder_id &&
                      hoveredSegment?.groupKey === seg.group.key;
                    const isGroupDimmed =
                      categoryFilter !== null && !seg.group.isOther && categoryFilter !== seg.group.key;
                    const fill = hasDumping
                      ? "#f5c6c2"
                      : hasMarkup
                        ? "#f7dcb4"
                        : seg.group.color;
                    const stroke = hasDumping
                      ? "#b3261e"
                      : hasMarkup
                        ? "#a15c00"
                        : "#ffffff";
                    const strokeWidth = hasFlags || isHovered ? 1.75 : 1;
                    const badgeColor = hasDumping ? "#b3261e" : "#a15c00";
                    const renderedHeight = Math.max(segHeight, hasFlags ? 3 : 1);
                    const renderedY = hasFlags && segHeight < 3 ? yStart - (3 - segHeight) : yStart;

                    return (
                      <g
                        key={seg.group.key}
                        className="chart-seg"
                        style={{ opacity: isGroupDimmed ? 0.35 : 1 }}
                        tabIndex={0}
                        role="button"
                        aria-label={`${t.common.bidder(bidderLetter(bid.bidder_id))} ${groupTitle(seg.group)}: ${fmt.money(seg.amount.toFixed(2))}`}
                        onMouseEnter={() => setHoveredSegment({ bidderId: bid.bidder_id, groupKey: seg.group.key })}
                        onMouseLeave={() => setHoveredSegment(null)}
                        onFocus={() => setHoveredSegment({ bidderId: bid.bidder_id, groupKey: seg.group.key })}
                        onBlur={() => setHoveredSegment(null)}
                        onClick={() => {
                          onSelectBidder(bid.bidder_id);
                          if (!seg.group.isOther) onToggleCategory(seg.group.key);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onSelectBidder(bid.bidder_id);
                            if (!seg.group.isOther) onToggleCategory(seg.group.key);
                          }
                        }}
                      >
                        <rect
                          x={xLeft}
                          y={renderedY}
                          width={barWidth}
                          height={renderedHeight}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={strokeWidth}
                        />
                        {hasFlags && segHeight >= 20 ? (
                          <g pointerEvents="none">
                            <rect
                              x={xCenter - 15}
                              y={renderedY + renderedHeight / 2 - 9}
                              width={30}
                              height={18}
                              rx={9}
                              fill={badgeColor}
                            />
                            <text
                              x={xCenter}
                              y={renderedY + renderedHeight / 2 + 4}
                              textAnchor="middle"
                              className="chart-flag-badge"
                            >
                              ? {seg.flags.length}
                            </text>
                          </g>
                        ) : null}
                        {hasFlags && segHeight < 20 ? (
                          <g pointerEvents="none">
                            <line
                              x1={xLeft + barWidth}
                              y1={Math.min(chartBottom - 4, renderedY + renderedHeight / 2)}
                              x2={xLeft + barWidth + 8}
                              y2={Math.min(chartBottom - 4, renderedY + renderedHeight / 2)}
                              stroke={badgeColor}
                              strokeWidth={1.5}
                            />
                            <rect
                              x={xLeft + barWidth + 8}
                              y={Math.min(chartBottom - 18, renderedY + renderedHeight / 2 - 9)}
                              width={30}
                              height={18}
                              rx={9}
                              fill={badgeColor}
                            />
                            <text
                              x={xLeft + barWidth + 23}
                              y={Math.min(chartBottom - 5, renderedY + renderedHeight / 2 + 4)}
                              textAnchor="middle"
                              className="chart-flag-badge"
                            >
                              ? {seg.flags.length}
                            </text>
                          </g>
                        ) : null}
                      </g>
                    );
                  })}

                  {!compactLabels || isLowest || isSelectedBidder ? (
                    <text
                      x={xCenter}
                      y={yTop - 10}
                      textAnchor="middle"
                      className={isLowest ? "chart-bar-total is-lowest" : "chart-bar-total"}
                    >
                      {fmt.compactMoney(total)}
                    </text>
                  ) : null}

                  <g
                    className="chart-bidder-label"
                    onClick={() => onSelectBidder(bid.bidder_id)}
                  >
                    <text
                      x={xCenter}
                      y={chartBottom + 18}
                      textAnchor="middle"
                      className={isSelectedBidder ? "chart-x-label is-active" : "chart-x-label"}
                    >
                      {compactLabels
                        ? bidderLetter(bid.bidder_id)
                        : `#${bid.rank} ${t.common.bidder(bidderLetter(bid.bidder_id))}`}
                    </text>
                    {!compactLabels || flagTotal > 0 ? (
                      <text
                        x={xCenter}
                        y={chartBottom + 34}
                        textAnchor="middle"
                        className={flagTotal > 0 ? "chart-x-sub has-flags" : "chart-x-sub"}
                      >
                        {compactLabels ? `? ${fmt.qty(String(flagTotal))}` : t.summary.flagsCount(flagTotal)}
                      </text>
                    ) : null}
                  </g>
                </g>
              );
            })}

            {yEstimate !== null && yEstimateLabel !== null && estimateTotal !== null ? (
              <g pointerEvents="none">
                <line
                  x1={chartLeft}
                  y1={yEstimate}
                  x2={chartRight}
                  y2={yEstimate}
                  stroke="#1f3a5f"
                  strokeWidth={2}
                />
                <line
                  x1={chartRight}
                  y1={yEstimate}
                  x2={chartRight + 10}
                  y2={yEstimateLabel}
                  stroke="#1f3a5f"
                  strokeWidth={1.5}
                />
                <rect
                  x={chartRight + 10}
                  y={yEstimateLabel - 11}
                  width={234}
                  height={22}
                  rx={4}
                  fill="#1f3a5f"
                />
                <text
                  x={chartRight + 18}
                  y={yEstimateLabel + 4}
                  className="chart-ref-label"
                >
                  {t.chart.estimateLine}: {fmt.compactMoney(estimateTotal)}
                </text>
              </g>
            ) : null}

            {yMedianLabel !== undefined ? (
              <g pointerEvents="none">
                <line
                  x1={chartLeft}
                  y1={yMedian}
                  x2={chartRight}
                  y2={yMedian}
                  stroke="#0f766e"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                />
                <line
                  x1={chartRight}
                  y1={yMedian}
                  x2={chartRight + 10}
                  y2={yMedianLabel}
                  stroke="#0f766e"
                  strokeWidth={1.5}
                />
                <rect
                  x={chartRight + 10}
                  y={yMedianLabel - 11}
                  width={234}
                  height={22}
                  rx={4}
                  fill="#0f766e"
                />
                <text
                  x={chartRight + 18}
                  y={yMedianLabel + 4}
                  className="chart-ref-label"
                >
                  {t.chart.medianLine}: {fmt.compactMoney(medianTotal)}
                </text>
              </g>
            ) : null}
          </svg>
        </div>

        <aside className="breakdown-inspector">
          <div className="inspector-head">
            <div>
              <p className="inspector-kicker">
                #{inspectedBid.rank} · {t.common.bidder(bidderLetter(inspectedBid.bidder_id))}
              </p>
              <p className="inspector-title">{inspectedBid.bidder_name}</p>
            </div>
            <span className="inspector-total">{fmt.money(inspectedBid.total)}</span>
          </div>

          <ul className="inspector-list">
            {inspectedSegments.map((seg) => {
              const isHighlighted =
                hoveredSegment?.bidderId === inspectedBid.bidder_id &&
                hoveredSegment?.groupKey === seg.group.key;
              const isFiltered = !seg.group.isOther && categoryFilter === seg.group.key;
              const refBaseline = seg.estimateAmount ?? seg.medianAmount;
              const refLabel = seg.estimateAmount !== null ? t.chart.vsEstimate : t.chart.vsMedian;
              const deltaPct = refBaseline > 0 ? ((seg.amount - refBaseline) / refBaseline) * 100 : null;
              const hasDumping = seg.dumpingCount > 0;
              const hasMarkup = seg.markupCount > 0;
              return (
                <li
                  key={seg.group.key}
                  className={[
                    "inspector-row",
                    isHighlighted ? "is-highlighted" : "",
                    isFiltered ? "is-filtered" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  <button
                    type="button"
                    disabled={seg.group.isOther}
                    className="inspector-row-btn"
                    onClick={() => {
                      onSelectBidder(inspectedBid.bidder_id);
                      if (!seg.group.isOther) onToggleCategory(seg.group.key);
                    }}
                  >
                    <span className="inspector-row-top">
                      <span className="inspector-cat">
                        <span className="group-swatch" style={{ background: seg.group.color }} />
                        <span>{groupTitle(seg.group)}</span>
                      </span>
                      <span className="inspector-amounts">
                        {fmt.money(seg.amount.toFixed(2))} ({fmt.pct(seg.sharePct.toFixed(1))})
                      </span>
                    </span>
                    <span className="inspector-row-sub small muted">
                      <span>
                        {deltaPct !== null
                          ? `${fmt.signedPct(deltaPct.toFixed(1))} ${refLabel}`
                          : t.chart.positions(seg.group.ozs.length)}
                      </span>
                      {hasDumping || hasMarkup ? (
                        <span className={hasDumping ? "inspector-flag is-dumping" : "inspector-flag is-markup"}>
                          ? {t.chart.flagged(seg.flags.length)}
                        </span>
                      ) : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="muted small inspector-hint">{t.chart.clickBarHint}</p>
        </aside>
      </div>
    </section>
  );
}
