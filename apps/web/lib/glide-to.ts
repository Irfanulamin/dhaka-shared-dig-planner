/** Scrolls slowly to a part of the page, with a soft start and a soft stop. The wheel, a finger or a key takes over at once. */
export function glideTo(target: HTMLElement) {
  const from = scrollY, room = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
  const way = Math.min(target.getBoundingClientRect().top + from - room, document.documentElement.scrollHeight - innerHeight) - from;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || Math.abs(way) < 2) return scrollTo({ top: from + way, behavior: "instant" });
  const ms = Math.min(1600, 900 + Math.abs(way) / 8), start = performance.now(), ends = ["wheel", "touchstart", "keydown", "pointerdown"];
  let on = true;
  const stop = () => { on = false; ends.forEach((e) => removeEventListener(e, stop)); };
  ends.forEach((e) => addEventListener(e, stop, { passive: true }));
  const step = (now: number) => {
    if (!on) return;
    const t = Math.min(1, (now - start) / ms), k = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    scrollTo({ top: from + way * k, behavior: "instant" });
    if (t < 1) requestAnimationFrame(step); else stop();
  };
  requestAnimationFrame(step);
}
