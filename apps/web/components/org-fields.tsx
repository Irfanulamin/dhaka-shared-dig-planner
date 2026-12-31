"use client";
import { AreaField } from "@/components/ui/area-field";
import { Field } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import type { City } from "@/lib/places";
import { useFade } from "@/lib/use-fade";
import { cn } from "@/lib/utils";

export type OrgForm = { name: string; type: "agency" | "city"; is_private: boolean; cities: City[] };
export type OrgErrors = Partial<Record<"name" | "type" | "cities", string>>;
export const BLANK_ORG: OrgForm = { name: "", type: "agency", is_private: false, cities: [] };

type Kind = "agency" | "company" | "city";
/** Every kind asks in its own words. */
export const ORG_KIND: Record<Kind, { label: string; name: string; example: string; area: string; message: string }> = {
  agency: { label: "Agency", name: "Agency name", example: "For example: Jamuna Gas", area: "Where you work", message: "For example: we lay gas pipes under about ten roads each year" },
  company: { label: "Private company", name: "Company name", example: "For example: Meghna Fiber Ltd", area: "Where you lay cable or pipe", message: "For example: we bring fiber internet to homes in three towns" },
  city: { label: "City office", name: "Office name", example: "For example: Feni Municipality", area: "Your district", message: "For example: we approve every roadwork in our town" },
};
export const kindOf = (o: OrgForm): Kind => (o.type === "city" ? "city" : o.is_private ? "company" : "agency");
const KINDS = Object.entries(ORG_KIND).map(([value, { label }]) => ({ value, label }));

export const orgErrors = (o: OrgForm): OrgErrors => ({
  ...(o.name.trim().length < 2 ? { name: "Type the name of the organisation" } : {}), ...(o.cities.length ? {} : { cities: o.type === "city" ? "Choose the district of this office" : "Choose at least one place" }),
});

/** What the planner asks about an organisation. "For agencies" and the super admin use the same three fields. */
export function OrgFields({ value, onChange, errors, onLeave }: { value: OrgForm; onChange: (change: Partial<OrgForm>) => void; errors: OrgErrors; onLeave?: (key: "name") => void }) {
  const kind = useFade(kindOf(value)), says = ORG_KIND[kind.shown], office = kind.shown === "city";
  return (
    <>
      <Segmented label="Kind of organisation" className="flex w-full [&>[aria-pressed=true]]:text-on-primary [&>span]:bg-primary [&>span]:shadow-none [&>button]:h-10 [&>button]:flex-1 max-sm:[&>button]:px-1 max-sm:[&>button]:text-[0.8125rem] [&>button]:pointer-coarse:h-11" value={kindOf(value)} choices={KINDS}
        onChange={(kind) => onChange({ type: kind === "city" ? "city" : "agency", is_private: kind === "company", ...(kind === "city" && value.cities.length > 1 ? { cities: [] } : {}) })} />
      <div className={cn("mt-5 min-w-0", kind.fade)}>
        <Field label={says.name} placeholder={says.example} maxLength={80} value={value.name} onChange={(e) => onChange({ name: e.target.value })} onBlur={() => { if (value.name) onLeave?.("name"); }} error={errors.name} />
        <AreaField key={office ? "one" : "many"} single={office} label={says.area} value={value.cities} onChange={(cities) => onChange({ cities })} error={errors.cities} />
      </div>
    </>
  );
}
