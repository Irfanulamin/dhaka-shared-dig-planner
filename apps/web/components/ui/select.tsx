"use client";
import { CaretDown, Check, type Icon } from "@phosphor-icons/react";
import { Select as S } from "radix-ui";
import type { ComponentType } from "react";
import { cn } from "@/lib/utils";

export type Choice = { value: string; label: string; icon?: Icon | ComponentType<{ size?: number | string; className?: string }>; /** A picture in place of the icon, such as a logo. */ image?: string | null; /** Small words at the end of the row, such as a number. */ note?: string; /** A name for a whole group. A thin line stands above it. */ head?: boolean; /** Belongs to the head above. */ under?: boolean; /** A thin line above this row. */ line?: boolean };
type Props = {
  value: string;
  onChange: (value: string) => void;
  choices: Choice[];
  label: string;
  placeholder: string;
  id?: string;
  invalid?: boolean;
  compact?: boolean;
  className?: string;
};

const Front = ({ choice: { icon: Mark, image } }: { choice: Choice }) =>
  image ? <img data-front="image" src={image} alt="" width={24} height={24} className="size-6 shrink-0 rounded-sm bg-white object-contain" /> : Mark ? <span data-front="icon" className={cn("grid shrink-0 place-items-center", image === null && "size-6")}><Mark size={16} /></span> : null;

export function Select({ value, onChange, choices, label, placeholder, id, invalid, compact, className }: Props) {
  const picked = choices.find((c) => c.value === value);
  return (
    <S.Root value={value} onValueChange={onChange}>
      <S.Trigger id={id} aria-label={label} aria-invalid={invalid}
        className={cn("flex w-full min-w-0 items-center gap-2 rounded-md border border-line-strong bg-surface px-3 text-left transition-colors duration-150 hover:bg-soft aria-invalid:border-late data-placeholder:text-muted",
          compact ? "h-8 text-[0.8125rem] pointer-coarse:h-11 pointer-coarse:text-base desk:h-11 desk:rounded-full desk:border-transparent desk:bg-soft desk:px-4 desk:text-[0.9375rem] desk:font-medium desk:hover:bg-tint desk:pointer-coarse:text-base" : "h-11 text-base desk:h-12", className)}>
        {picked ? <Front choice={picked} /> : null}
        <span className="min-w-0 flex-1 truncate"><S.Value placeholder={placeholder}>{picked?.label}</S.Value></span>
        <CaretDown size={14} className="shrink-0 text-muted" />
      </S.Trigger>
      <S.Portal>
        <S.Content position="popper" sideOffset={4} collisionPadding={12}
          className="grow z-60 max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) origin-(--radix-select-content-transform-origin) overflow-hidden rounded-md border bg-surface shadow-float">
          <S.Viewport className="scroll-thin p-1">
            {choices.map((c) => (
              <S.Item key={c.value} value={c.value}
                className={cn("relative flex h-9 cursor-pointer items-center gap-2 rounded-sm px-2 text-sm outline-hidden select-none data-highlighted:bg-soft pointer-coarse:h-11", (c.head || c.line) && "not-first:mt-2 not-first:before:absolute not-first:before:inset-x-1 not-first:before:-top-1 not-first:before:h-px not-first:before:bg-line", c.head && "font-semibold", c.under && "pl-6")}>
                <Front choice={c} />
                <S.ItemText>{c.label}</S.ItemText>
                {c.note ? <span className="ml-auto pl-4 font-normal text-muted tabular-nums">{c.note}</span> : null}
                <span className={cn("w-4", c.note ? "shrink-0" : "ml-auto pl-2")}><S.ItemIndicator><Check size={14} /></S.ItemIndicator></span>
              </S.Item>
            ))}
          </S.Viewport>
        </S.Content>
      </S.Portal>
    </S.Root>
  );
}
