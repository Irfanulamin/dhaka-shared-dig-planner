"use client";
import { useEffect, useRef, useState, type ComponentProps } from "react";

/** A part whose graphs wait until somebody can see them. It counts pixels and not a share of the part, because a long list never shows 12% of itself at once. */
export function Seen(props: ComponentProps<"section">) {
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver((all) => { const e = all.at(-1); if (e?.isIntersecting) { setSeen(true); watch.disconnect(); } }, { rootMargin: "0px 0px -80px 0px" });
    if (ref.current) watch.observe(ref.current);
    return () => watch.disconnect();
  }, []);
  return <section ref={ref} data-seen={seen} {...props} />;
}
