"use client";
import { CaretDown, CaretLeft, CaretRight, CaretUp, Eye, MagnifyingGlass, Rows as RowsIcon } from "@phosphor-icons/react";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Select, type Choice } from "@/components/ui/select";
import { Tip } from "@/components/ui/tooltip";
import { useUrlState } from "@/lib/use-url-state";
import { cn } from "@/lib/utils";

export type Column<T> = { key: string; title: string; width: string; cell: (row: T) => ReactNode; sort?: (row: T) => string | number; from?: "sm" | "md" | "lg" | "xl" };
export type Filter<T> = { key: string; label: string; choices: Choice[]; test: (row: T, value: string) => boolean };
type Props<T> = {
  /** Keeps two tables on one page apart in the address. */
  name: string;
  rows: T[]; columns: Column<T>[]; filters?: Filter<T>[]; search: (row: T) => string; searchHint: string; empty: ReactNode;
  onOpen?: (row: T) => void; openLabel?: (row: T) => string;
};
const FROM = { sm: "hidden sm:table-cell", md: "hidden md:table-cell", lg: "hidden lg:table-cell", xl: "hidden xl:table-cell" };

export function DataTable<T extends { id: string }>({ name, rows, columns, filters = [], search, searchHint, empty, onOpen, openLabel }: Props<T>) {
  const [url, setUrl] = useUrlState();
  const k = (key: string) => `${name}.${key}`;
  const [text, setText] = useState(url.get(k("q")) ?? "");
  const q = url.get(k("q")) ?? "";
  useEffect(() => {
    if (text === q) return;
    const wait = setTimeout(() => setUrl({ [`${name}.q`]: text, [`${name}.page`]: null }), 300);
    return () => clearTimeout(wait);
  }, [text, q, name, setUrl]);

  const [sortKey, direction] = (url.get(k("sort")) ?? "").split("-");
  const size = Number(url.get(k("rows")) ?? 10);
  const sorter = columns.find((c) => c.key === sortKey)?.sort;
  const picked = filters.map((f) => ({ f, value: url.get(k(f.key)) ?? "all" }));
  const found = rows.filter((r) => search(r).toLowerCase().includes(q.trim().toLowerCase()) && picked.every(({ f, value }) => value === "all" || f.test(r, value)));
  if (sorter) found.sort((a, b) => { const [x, y] = [sorter(a), sorter(b)]; return (x < y ? -1 : x > y ? 1 : 0) * (direction === "down" ? -1 : 1); });
  const pages = Math.max(1, Math.ceil(found.length / size));
  const page = Math.min(pages, Math.max(1, Number(url.get(k("page")) ?? 1)));
  const shown = found.slice((page - 1) * size, page * size);
  const filtered = q !== "" || picked.some((p) => p.value !== "all");
  const clear = () => { setText(""); setUrl(Object.fromEntries([k("q"), k("page"), ...filters.map((f) => k(f.key))].map((key) => [key, null]))); };

  return (
    <div className="overflow-hidden rounded-lg border bg-surface">
      <div className="flex flex-wrap items-center gap-2 border-b bg-soft p-2.5">
        <label className="relative min-w-48 flex-1 sm:max-w-72"><span className="sr-only">Search</span><MagnifyingGlass size={15} aria-hidden className="absolute top-1/2 left-2.5 -translate-y-1/2 text-muted" />
          <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={searchHint} className="h-8 w-full rounded-md border border-line-strong bg-surface pr-2 pl-8 text-[0.8125rem] placeholder:text-muted pointer-coarse:h-11 pointer-coarse:text-base" /></label>
        {picked.map(({ f, value }) => <Select key={f.key} compact label={f.label} placeholder={f.label} value={value} choices={[{ value: "all", label: `${f.label}: all`, icon: RowsIcon }, ...f.choices]} onChange={(v) => setUrl({ [k(f.key)]: v === "all" ? null : v, [k("page")]: null })} className="w-44" />)}
        <Button size="sm" kind="ghost" onClick={clear} className={cn(!filtered && "invisible")}>Clear</Button>
      </div>
      <table className="w-full table-fixed text-sm">
        <thead><tr className="border-b text-left text-[0.8125rem] text-muted">
          {columns.map((c) => {
            const mine = sortKey === c.key;
            const Arrow = mine && direction === "down" ? CaretDown : CaretUp;
            return (
              <th key={c.key} scope="col" aria-sort={mine ? (direction === "down" ? "descending" : "ascending") : undefined} style={{ width: c.width }} className={cn("h-9 px-3 font-medium", c.from && FROM[c.from])}>
                {c.sort ? <Tip text={`Sort by ${c.title.toLowerCase()}`}><button type="button" onClick={() => setUrl({ [k("sort")]: `${c.key}-${mine && direction === "up" ? "down" : "up"}` })} className="inline-flex h-8 items-center gap-1 hover:text-foreground">{c.title}<Arrow size={11} weight="bold" className={cn(!mine && "opacity-0")} /></button></Tip> : c.title}
              </th>
            );
          })}
          {onOpen ? <th className="w-14 sm:w-24"><span className="sr-only">Open</span></th> : null}
        </tr></thead>
        <tbody className="divide-y">
          {shown.map((row) => (
            <tr key={row.id} className="h-12 transition-colors duration-150 hover:bg-soft/60">
              {columns.map((c) => <td key={c.key} className={cn("truncate px-3 py-1.5", c.from && FROM[c.from])}>{c.cell(row)}</td>)}
              {onOpen ? <td className="px-2 text-right"><Tip text={openLabel?.(row) ?? "Open the details"}><Button size="sm" onClick={() => onOpen(row)} className="max-sm:px-0 max-sm:size-11" aria-label={openLabel?.(row) ?? "Open the details"}><Eye size={15} /><span className="max-sm:hidden">View</span></Button></Tip></td> : null}
            </tr>
          ))}
        </tbody>
      </table>
      {shown.length === 0 ? <div className="grid min-h-40 place-content-center justify-items-center gap-3 p-6 text-center text-balance">{filtered ? <><p>Nothing matches your search.</p><Button size="sm" onClick={clear}>Clear the search</Button></> : empty}</div> : null}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-soft px-2.5 py-2 text-[0.8125rem]">
        <Select compact label="Rows per page" placeholder="Rows" value={String(size)} choices={[10, 20, 30].map((n) => ({ value: String(n), label: `${n} rows` }))} onChange={(v) => setUrl({ [k("rows")]: v, [k("page")]: null })} className="w-28" />
        <div className="flex items-center gap-1.5 tabular-nums">
          <span className="min-w-24 text-right text-muted">{found.length ? `${(page - 1) * size + 1} to ${Math.min(found.length, page * size)} of ${found.length}` : "0 of 0"}</span>
          <Tip text="Previous page"><Button kind="ghost" size="icon" aria-label="Previous page" disabled={page === 1} onClick={() => setUrl({ [k("page")]: String(page - 1) })}><CaretLeft size={15} /></Button></Tip>
          <Tip text="Next page"><Button kind="ghost" size="icon" aria-label="Next page" disabled={page === pages} onClick={() => setUrl({ [k("page")]: String(page + 1) })}><CaretRight size={15} /></Button></Tip>
        </div>
      </div>
    </div>
  );
}
