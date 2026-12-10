"use client";

import { motion } from "motion/react";
import { useCallback } from "react";

import { NumberTicker } from "@/components/NumberTicker";
import { useI18n } from "@/i18n/I18nProvider";
import type { Analysis } from "@/lib/api";

const AMBER_THRESHOLD = 10;
const RED_THRESHOLD = 20;
const MARKER_SECONDS = 0.9;
const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

interface VerdictProps {
  analysis: Analysis;
  lowestLabel: string;
}

const toPercentOfScale = (value: number, scaleMax: number) => `${Math.min(100, Math.max(0, (value / scaleMax) * 100))}%`;

export function Verdict({ analysis, lowestLabel }: VerdictProps) {
  const { t, fmt } = useI18n();
  const gap = Number(analysis.gap_lowest_to_second_pct);
  const scaleMax = Math.max(30, Math.ceil((gap + 4) / 10) * 10);
  const ticks = Array.from({ length: scaleMax + 1 }, (_, value) => value);
  const lowestFlags = analysis.flags.filter((flag) => flag.bidder_id === analysis.lowest_bidder_id).length;
  const formatPct = useCallback((n: number) => fmt.pct(n.toFixed(1)), [fmt]);

  return (
    <section className={`verdict verdict-${analysis.alert}`}>
      <p className="verdict-status">{t.summary.headline[analysis.alert]}</p>
      <div className="verdict-figure-row">
        <p className="verdict-figure">
          <NumberTicker value={gap} format={formatPct} duration={MARKER_SECONDS} />
        </p>
        <p className="verdict-caption">{t.verdict.caption(lowestLabel)}</p>
      </div>

      <div className="ruler" role="img" aria-label={t.verdict.rulerLabel(fmt.pct(analysis.gap_lowest_to_second_pct))}>
        <div className="ruler-track">
          <span
            className="ruler-zone ruler-zone-amber"
            style={{
              left: toPercentOfScale(AMBER_THRESHOLD, scaleMax),
              width: toPercentOfScale(RED_THRESHOLD - AMBER_THRESHOLD, scaleMax),
            }}
          />
          <span
            className="ruler-zone ruler-zone-red"
            style={{ left: toPercentOfScale(RED_THRESHOLD, scaleMax), right: 0 }}
          />
          {ticks.map((value) => (
            <span
              key={value}
              className={value % 10 === 0 ? "ruler-tick is-major" : value % 5 === 0 ? "ruler-tick is-mid" : "ruler-tick"}
              style={{ left: toPercentOfScale(value, scaleMax) }}
            />
          ))}
          <motion.span
            className="ruler-marker"
            initial={{ left: "0%" }}
            animate={{ left: toPercentOfScale(gap, scaleMax) }}
            transition={{ duration: MARKER_SECONDS, ease: EASE_OUT }}
          >
            <span className="ruler-marker-label">{lowestLabel}</span>
          </motion.span>
        </div>
        <div className="ruler-scale" aria-hidden="true">
          {ticks
            .filter((value) => value % 10 === 0)
            .map((value) => (
              <span
                key={value}
                className={
                  value === 0 ? "ruler-number is-start" : value === scaleMax ? "ruler-number is-end" : "ruler-number"
                }
                style={{ left: toPercentOfScale(value, scaleMax) }}
              >
                {fmt.wholePct(value)}
              </span>
            ))}
          <span
            className="ruler-zone-caption is-amber"
            style={{ left: toPercentOfScale(AMBER_THRESHOLD, scaleMax) }}
          >
            {t.verdict.zoneAmber}
          </span>
          <span className="ruler-zone-caption is-red" style={{ left: toPercentOfScale(RED_THRESHOLD, scaleMax) }}>
            {t.verdict.zoneRed}
          </span>
        </div>
      </div>

      <ul className="verdict-facts">
        <li>{t.summary.belowMedian(fmt.pct(analysis.gap_lowest_to_median_pct))}</li>
        <li>{t.summary.flaggedPrices(lowestFlags)}</li>
        {analysis.estimate_total ? <li>{t.summary.estimate(fmt.money(analysis.estimate_total))}</li> : null}
      </ul>
      <p className="verdict-note">{t.verdict.note}</p>
    </section>
  );
}
