import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...classes: ClassValue[]) => twMerge(clsx(classes));

/** Dates are kept as YYYY-MM-DD and always shown the same way on the server and in the browser. */
export const showDate = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${iso}T00:00:00Z`));
/** For fields and other narrow places. */
export const showDateShort = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${iso}T00:00:00Z`));

const LOCAL = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Dhaka", dateStyle: "short", timeStyle: "short" });
/** The day and the time of something that happened, in Bangladesh. The change log already keeps local time, the database keeps world time. */
export function stampOf(at: string) {
  const local = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(at) ? at : LOCAL.format(new Date(at));
  const [h, m] = local.slice(11, 16).split(":").map(Number);
  return { day: showDate(local.slice(0, 10)), time: `${(h! + 11) % 12 + 1}:${String(m).padStart(2, "0")} ${h! < 12 ? "am" : "pm"}` };
}

export const showMonth = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${iso}T00:00:00Z`));

export const showTaka = (amount: number) =>
  `৳${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(amount)}`;

const SHORT_DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
/** Without the year, for narrow lists. */
export const showDay = (iso: string) => SHORT_DAY.format(new Date(`${iso}T00:00:00Z`));

/** The change log keeps plain values. The days in them are shown like everywhere else. */
export const readable = (text = "") => text.replace(/\d{4}-\d{2}-\d{2}/g, showDateShort).replace(/ (\d{4})(?= to \d+ \w+ \1)/, "");

/** "Sample super admin" is "Super admin", and "National Roadwork Office (invented)" loses its note. Only for small places: the bar on top already says that the data is simulated. */
export const shortName = (name: string) => name.replace(/^Sample /, "").replace(/ \(.*\)$/, "").replace(/^./, (c) => c.toUpperCase());
