"use client";

import { ArrowUp } from "lucide-react";
import { useEffect, useState } from "react";

import { useI18n } from "@/i18n/I18nProvider";

const SHOW_AFTER_PX = 640;

export function GoToTop({ targetId }: { targetId: string }) {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const update = () => setVisible(window.scrollY > SHOW_AFTER_PX);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  const goToTop = () => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    document.getElementById(targetId)?.focus({ preventScroll: true });
  };

  if (!visible) return null;
  return (
    <button type="button" className="go-to-top" onClick={goToTop}>
      <ArrowUp size={16} aria-hidden="true" />
      <span>{t.nav.toTop}</span>
    </button>
  );
}
