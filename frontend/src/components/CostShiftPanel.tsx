"use client";

import { ArrowLeftRight } from "lucide-react";
import { motion } from "motion/react";

import { useI18n } from "@/i18n/I18nProvider";
import type { CostShift } from "@/lib/api";

export function CostShiftPanel({ shift }: { shift: CostShift }) {
  const { t, fmt } = useI18n();
  return (
    <motion.div
      className="shift"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
    >
      <p className="shift-title">
        <ArrowLeftRight size={15} aria-hidden="true" />
        <span>{t.shift.title}</span>
      </p>
      <p>{t.shift.low(shift.low_ozs.join(", "), fmt.money(shift.shortfall))}</p>
      <p>{t.shift.high(shift.high_ozs.join(", "), fmt.money(shift.surplus))}</p>
      <p className="muted small">{t.shift.question}</p>
    </motion.div>
  );
}
