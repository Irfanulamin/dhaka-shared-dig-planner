import { Tip } from "@/components/ui/tooltip";
import { count } from "@/lib/labels";
import { showMonth } from "@/lib/utils";
import { cn } from "@/lib/utils";

const NAME = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });

/** One tile for each month: the darker it is, the more days have work on the road. */
export function Months({ months }: { months: { month: string; days: number; of: number }[] }) {
  return (
    <ol className="grid flex-1 grid-cols-4 gap-1.5">
      {months.map(({ month, days, of }, i) => {
        const share = days / of;
        return (
          <Tip key={month} text={`${showMonth(month)}: ${days ? `${count(days, "day")} with work` : "no work planned"}`}>
            <li className={cn("pop-in flex min-h-15.5 flex-col justify-between rounded-[0.875rem] px-2.5 py-2 text-[0.8125rem] leading-[1.125rem] font-medium", share > 0.75 ? "bg-primary text-on-primary" : share > 0.4 ? "bg-brand" : days ? "bg-tint" : "bg-soft text-muted")} style={{ "--i": i } as React.CSSProperties}>
              {NAME.format(new Date(`${month}T00:00:00Z`))}<span className="text-[1.0625rem] leading-5 font-semibold tabular-nums">{days || "0"}</span>
            </li>
          </Tip>
        );
      })}
    </ol>
  );
}
