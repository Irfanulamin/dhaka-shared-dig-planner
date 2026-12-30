import type { Line } from "./core/types";

/** One big city from each of the eight divisions, and Cox's Bazar. `km` is how far the city reaches from its center. */
export const CITIES = {
  dhaka: { name: "Dhaka", office: "Dhaka North and South City Corporations", center: [90.396, 23.782], km: 12 },
  chattogram: { name: "Chattogram", office: "Chattogram City Corporation", center: [91.812, 22.341], km: 10 },
  sylhet: { name: "Sylhet", office: "Sylhet City Corporation", center: [91.872, 24.899], km: 7 },
  rajshahi: { name: "Rajshahi", office: "Rajshahi City Corporation", center: [88.6, 24.374], km: 7 },
  khulna: { name: "Khulna", office: "Khulna City Corporation", center: [89.553, 22.82], km: 8 },
  barishal: { name: "Barishal", office: "Barishal City Corporation", center: [90.362, 22.702], km: 7 },
  rangpur: { name: "Rangpur", office: "Rangpur City Corporation", center: [89.251, 25.75], km: 7 },
  mymensingh: { name: "Mymensingh", office: "Mymensingh City Corporation", center: [90.402, 24.754], km: 7 },
  coxsbazar: { name: "Cox's Bazar", office: "Cox's Bazar Municipality", center: [91.982, 21.432], km: 7 },
} as const satisfies Record<string, { name: string; office: string; center: readonly [number, number]; km: number }>;

export type City = keyof typeof CITIES;
export type Place = City | "all";
export const CITY_KEYS = Object.keys(CITIES) as City[];
export const isCity = (value: string | null): value is City => value !== null && Object.hasOwn(CITIES, value);
export const placeName = (place: Place) => (place === "all" ? "All of Bangladesh" : CITIES[place].name);

const COUNTRY: Line = [[88.0, 20.6], [92.7, 26.65]];
const around = (city: City, share: number): Line => {
  const { center: [lng, lat], km } = CITIES[city];
  const [x, y] = [(km * share) / 102, (km * share) / 110.6];
  return [[lng - x, lat - y], [lng + x, lat + y]];
};
/** Two corners that the map should show. */
export const viewOf = (place: Place): Line => (place === "all" ? COUNTRY : around(place, place === "dhaka" ? 0.55 : 0.42));
export const insideCity = (line: Line, city: City) => {
  const [[west, south], [east, north]] = around(city, 1) as [[number, number], [number, number]];
  return line.every(([lng, lat]) => lng >= west && lng <= east && lat >= south && lat <= north);
};
export const nearestCity = ([lng, lat]: readonly [number, number]) =>
  CITY_KEYS.reduce((best, c) => (Math.hypot(CITIES[c].center[0] - lng, CITIES[c].center[1] - lat) < Math.hypot(CITIES[best].center[0] - lng, CITIES[best].center[1] - lat) ? c : best));
