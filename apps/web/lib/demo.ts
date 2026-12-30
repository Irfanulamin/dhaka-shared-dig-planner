import type { City } from "./places";
import type { Role } from "./sample/data";

/** Printed on purpose, here and in /docs. These accounts are invented and hold invented data only. */
export const DEMO_PASSWORD = "dig-once-2026";
export const DEMO: Record<Role, string> = { agency: "wasa@example.com", ngo: "community@example.com", city: "city@example.com" };
export const agencyLogin = (org: string) => `${org}@example.com`;
export const cityLogin = (city: City) => (city === "dhaka" ? DEMO.city : `${city}@example.com`);
