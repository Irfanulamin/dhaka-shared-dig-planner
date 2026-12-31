"use client";

const FILL = ["bg-brand", "bg-sage", "bg-tint"];

/** Standing bars for the metres of road that somebody else wants too. */
export function SharedMetres({ rows }: { rows: { key: string; road: string; metres: number; line: string; onPick: () => void }[] }) {
  const top = Math.max(1, ...rows.map((r) => r.metres));
  return (
    <div className="grid min-h-52 flex-1 auto-cols-fr grid-flow-col gap-2.5">
      {rows.map((r, i) => (
        <button key={r.key} type="button" onClick={r.onPick} className="group flex min-w-0 flex-col gap-2.5 rounded-[1.125rem] text-left">
          <span className="relative w-full flex-1 overflow-hidden rounded-[1.125rem] bg-soft">
            <span className={`grow-y absolute inset-x-0 bottom-0 min-h-11 rounded-[1.125rem] ${FILL[i % FILL.length]}`} style={{ height: `${(r.metres / top) * 100}%`, "--i": i * 10 } as React.CSSProperties} />
            <span className="absolute bottom-2.5 left-3 font-semibold tabular-nums">{r.metres} m</span>
          </span>
          <span className="min-w-0"><span className="block truncate text-sm font-medium underline-offset-3 group-hover:underline">{r.road}</span><span className="block text-[0.8125rem] text-muted">{r.line}</span></span>
        </button>
      ))}
    </div>
  );
}
