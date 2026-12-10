"use client";

import { animate, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

interface NumberTickerProps {
  value: number;
  format: (n: number) => string;
  className?: string;
  duration?: number;
}

export function NumberTicker({ value, format, className, duration = 0.42 }: NumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const previous = useRef<number | null>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const finalText = format(value);
    if (reduceMotion || !Number.isFinite(value)) {
      node.textContent = finalText;
      previous.current = value;
      return;
    }
    const from = previous.current ?? 0;
    previous.current = value;
    if (Math.abs(from - value) < 1e-6) {
      node.textContent = finalText;
      return;
    }
    const controls = animate(from, value, {
      duration,
      ease: [0.23, 1, 0.32, 1],
      onUpdate: (latest) => {
        if (ref.current) ref.current.textContent = format(latest);
      },
      onComplete: () => {
        if (ref.current) ref.current.textContent = finalText;
      },
    });
    return () => controls.stop();
  }, [value, format, reduceMotion, duration]);

  return (
    <span ref={ref} className={className ? `num-ticker ${className}` : "num-ticker"}>
      {format(value)}
    </span>
  );
}
