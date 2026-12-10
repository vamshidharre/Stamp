import { useI18n } from "@/i18n/I18nProvider";
import type { CostShift } from "@/lib/api";

export function CostShiftPanel({ shift }: { shift: CostShift }) {
  const { t, fmt } = useI18n();
  return (
    <div className="shift">
      <p className="shift-title">{t.shift.title}</p>
      <p>{t.shift.low(shift.low_ozs.join(", "), fmt.money(shift.shortfall))}</p>
      <p>{t.shift.high(shift.high_ozs.join(", "), fmt.money(shift.surplus))}</p>
      <p className="muted small">{t.shift.question}</p>
    </div>
  );
}
