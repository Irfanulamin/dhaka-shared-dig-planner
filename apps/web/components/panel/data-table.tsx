"use client";
import { CaretDown, CaretLeft, CaretRight, CaretUp, Eye, MagnifyingGlass, Rows as RowsIcon } from "@phosphor-icons/react";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Select, type Choice } from "@/components/ui/select";
import { Tip } from "@/components/ui/tooltip";
import { useUrlState } from "@/lib/use-url-state";
import { cn } from "@/lib/utils";
import { Empty, Section } from "./parts";

export type Column<T> = { key: string; title: string; width: string; cell: (row: T) => ReactNode; sort?: (row: T) => string | number; from?: "sm" | "md" | "lg" | "xl" };
export type Filter<T> = { key: string; label: string; choices: Choice[]; test: (row: T, value: string) => boolean };
type Props<T> = {
  /** Keeps two tables on one page apart in the address. */
  name: string;
  rows: T[]; columns: Column<T>[]; filters?: Filter<T>[]; search: (row: T) => string; searchHint: string; empty: ReactNode;
  onOpen?: (row: T) => void; openLabel?: (row: T) => string;
  /** Stands at the end of the search bar, such as a switch to another view. */
  extra?: ReactNode;
};
const FROM = { sm: "hidden sm:table-cell", md: "hidden md:table-cell", lg: "hidden lg:table-cell", xl: "hidden xl:table-cell" };

export function DataTable<T extends { id: string }>({ name, rows, columns, filters = [], search, searchHint, empty, onOpen, openLabel, extra }: Props<T>) {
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
  // The soft background lies in its own layer with round ends, so the line above a row stays straight up to its end.
  const cell = "relative isolate border-t px-3 py-2 before:absolute before:inset-0 before:-z-1 before:transition-colors before:duration-150 group-hover:before:bg-soft first:before:rounded-l-xl last:before:rounded-r-xl";

  return (
    <Section>
      <div className="mb-3.5 flex flex-wrap items-center gap-2.5">
        <label className="relative min-w-52 flex-1 sm:max-w-90"><span className="sr-only">Search</span><MagnifyingGlass size={18} aria-hidden className="absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
          <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={searchHint} className="h-11 w-full rounded-full bg-soft pr-4 pl-11 text-[0.9375rem] placeholder:text-muted pointer-coarse:text-base" /></label>
        {picked.map(({ f, value }) => <Select key={f.key} compact label={f.label} placeholder={f.label} value={value} choices={[{ value: "all", label: `${f.label}: all`, icon: RowsIcon }, ...f.choices]} onChange={(v) => setUrl({ [k(f.key)]: v === "all" ? null : v, [k("page")]: null })} className="w-46" />)}
        <Button kind="ghost" onClick={clear} className={cn(!filtered && "invisible max-sm:hidden")}>Clear</Button>
        {extra ? <div className="ml-auto max-w-full">{extra}</div> : null}
      </div>
      <table className="w-full table-fixed border-separate border-spacing-0">
        <thead><tr className="text-left text-sm text-muted">
          {columns.map((c) => {
            const mine = sortKey === c.key;
            const Arrow = mine && direction === "down" ? CaretDown : CaretUp;
            return (
              <th key={c.key} scope="col" aria-sort={mine ? (direction === "down" ? "descending" : "ascending") : undefined} style={{ width: c.width }} className={cn("px-3 pb-1 font-normal", c.from && FROM[c.from])}>
                {c.sort ? <Tip text={`Sort by ${c.title.toLowerCase()}`}><button type="button" onClick={() => setUrl({ [k("sort")]: `${c.key}-${mine && direction === "up" ? "down" : "up"}` })} className="relative pointer-coarse:after:absolute pointer-coarse:after:-inset-x-1 pointer-coarse:after:-inset-y-1.5 inline-flex h-8 items-center gap-1 transition-colors hover:text-foreground">{c.title}<Arrow size={12} weight="bold" className={cn(!mine && "opacity-0")} /></button></Tip> : c.title}
              </th>
            );
          })}
          {onOpen ? <th className="w-15"><span className="sr-only">Open</span></th> : null}
        </tr></thead>
        <tbody>
          {shown.map((row) => (
            <tr key={row.id} onClick={(e) => { if (onOpen && !(e.target as HTMLElement).closest("button, a, input, [role=switch]") && !getSelection()?.toString()) onOpen(row); }} className={cn("group h-15", onOpen && "cursor-pointer")}>
              {columns.map((c) => <td key={c.key} className={cn(cell, "truncate", c.from && FROM[c.from])}>{c.cell(row)}</td>)}
              {onOpen ? <td className={cn(cell, "pr-2 pl-0 text-right")}><Tip text={openLabel?.(row) ?? "Open the details"}><button type="button" onClick={() => onOpen(row)} aria-label={openLabel?.(row) ?? "Open the details"} className="ml-auto grid size-9 place-items-center rounded-full bg-soft transition-colors duration-200 group-hover:bg-brand pointer-coarse:size-11"><Eye size={17} /></button></Tip></td> : null}
            </tr>
          ))}
        </tbody>
      </table>
      {shown.length === 0 ? <div className="grid border-t">{filtered ? <Empty><p>Nothing matches your search.</p><Button onClick={clear}>Clear the search</Button></Empty> : <Empty>{empty}</Empty>}</div> : null}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
        <Select compact label="Rows per page" placeholder="Rows" value={String(size)} choices={[10, 20, 30].map((n) => ({ value: String(n), label: `${n} rows` }))} onChange={(v) => setUrl({ [k("rows")]: v, [k("page")]: null })} className="w-30 text-foreground" />
        <Pages page={page} pages={pages} size={size} total={found.length} onPage={(p) => setUrl({ [k("page")]: String(p) })} className="mt-0" />
      </div>
    </Section>
  );
}

/** "21 to 40 of 363" and the two buttons. */
export const Pages = ({ page, pages, size, total, onPage, className }: { page: number; pages: number; size: number; total: number; onPage: (page: number) => void; className?: string }) => (
  <div className={cn("mt-3.5 flex items-center justify-end gap-2 text-sm text-muted tabular-nums", className)}>
    <span className="mr-1 min-w-24 text-right">{total ? `${(page - 1) * size + 1} to ${Math.min(total, page * size)} of ${total}` : "0 of 0"}</span>
    <Tip text="Previous page"><Button kind="ghost" size="icon" aria-label="Previous page" className="bg-soft text-foreground desk:hover:bg-tint" disabled={page === 1} onClick={() => onPage(page - 1)}><CaretLeft size={16} /></Button></Tip>
    <Tip text="Next page"><Button kind="ghost" size="icon" aria-label="Next page" className="bg-soft text-foreground desk:hover:bg-tint" disabled={page === pages} onClick={() => onPage(page + 1)}><CaretRight size={16} /></Button></Tip>
  </div>
);
