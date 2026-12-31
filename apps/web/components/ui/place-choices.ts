import { MapPin, MapTrifold } from "@phosphor-icons/react";
import { Bangladesh } from "@/components/bangladesh";
import { CITIES, DISTRICTS, DIVISION_KEYS, placeName, wholeOf, type City, type Place } from "@/lib/places";
import type { Choice } from "./select";

/** The whole country, then every division with its districts below it. `sum` writes how many there are, `only` leaves districts out. */
export function placeChoices({ all = placeName("all"), sum, only }: { all?: string; sum?: (place: Place) => number; only?: (city: City) => boolean } = {}): Choice[] {
  const row = (value: Place, label: string, icon: Choice["icon"], more?: Partial<Choice>): Choice => ({ value, label, icon, ...(sum?.(value) ? { note: String(sum(value)) } : {}), ...more });
  return [row("all", all, Bangladesh), ...DIVISION_KEYS.flatMap((d) => {
    const inside = DISTRICTS[d].filter((c) => !only || only(c));
    return inside.length ? [row(wholeOf(d), placeName(wholeOf(d)), MapTrifold, { head: true }), ...inside.map((c) => row(c, CITIES[c].name, MapPin, { under: true }))] : [];
  })];
}
/** Only districts, sorted by division, for a form that needs exactly one. */
export const districtChoices = (cities: readonly City[]): Choice[] => DIVISION_KEYS.flatMap((d) => DISTRICTS[d].filter((c) => cities.includes(c)).map((c, i): Choice => ({ value: c, label: CITIES[c].name, icon: MapPin, note: placeName(wholeOf(d)).replace(" Division", ""), line: i === 0 })));
