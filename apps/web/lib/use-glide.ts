"use client";
import { useEffect, useRef, useState } from "react";

/** Numbers that travel to their new value instead of jumping. A new target turns them around from where they are. With reduced motion they jump. */
export function useGlide(target: number[], ms = 700) {
  const [now, setNow] = useState(target);
  const at = useRef(target);
  const key = target.join();
  useEffect(() => {
    const to = key.split(",").map(Number), from = to.map((v, i) => at.current[i] ?? v);
    const put = (v: number[]) => { at.current = v; setNow(v); };
    let frame = 0;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches || from.every((v, i) => v === to[i]);
    const start = performance.now();
    const step = (t: number) => {
      const p = calm ? 1 : Math.min(1, Math.max(0, (t - start) / ms)), e = 1 - (1 - p) ** 4;
      put(p === 1 ? to : from.map((v, i) => v + (to[i]! - v) * e));
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [key, ms]);
  return now.length === target.length ? now : target;
}
