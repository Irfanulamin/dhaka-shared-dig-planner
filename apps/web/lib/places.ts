import type { Line } from "./core/types";

/** The eight divisions. `at` is where the name stands on a map of the whole country. */
export const DIVISIONS = {
  dhaka: { name: "Dhaka", at: [90.123, 23.487] },
  chattogram: { name: "Chattogram", at: [92.057, 22.721] },
  sylhet: { name: "Sylhet", at: [91.7, 24.5] },
  rajshahi: { name: "Rajshahi", at: [89.219, 24.566] },
  khulna: { name: "Khulna", at: [89.459, 22.563] },
  barishal: { name: "Barishal", at: [90.251, 22.374] },
  rangpur: { name: "Rangpur", at: [89.401, 25.56] },
  mymensingh: { name: "Mymensingh", at: [90.4, 25.05] },
} as const satisfies Record<string, { name: string; at: readonly [number, number] }>;
export type Division = keyof typeof DIVISIONS;
export const DIVISION_KEYS = Object.keys(DIVISIONS) as Division[];

/** All 64 districts: name, division, the middle of the main town, how far that town reaches in km, and the box around the district (west, south, east, north). Borders from geoBoundaries. */
const ROWS = {
  dhaka: ["Dhaka", "dhaka", 90.396, 23.782, 12, 90.0, 23.52, 90.52, 24.05],
  faridpur: ["Faridpur", "dhaka", 89.842, 23.604, 6, 89.48, 23.21, 90.19, 23.73],
  gazipur: ["Gazipur", "dhaka", 90.418, 24.0, 6, 90.14, 23.84, 90.71, 24.35],
  gopalganj: ["Gopalganj", "dhaka", 89.83, 23.005, 6, 89.67, 22.85, 90.15, 23.37],
  kishoreganj: ["Kishoreganj", "dhaka", 90.786, 24.434, 6, 90.57, 24.03, 91.26, 24.65],
  madaripur: ["Madaripur", "dhaka", 90.205, 23.168, 6, 89.93, 22.96, 90.36, 23.5],
  manikganj: ["Manikganj", "dhaka", 90.0, 23.87, 6, 89.68, 23.63, 90.26, 24.04],
  munshiganj: ["Munshiganj", "dhaka", 90.535, 23.548, 6, 90.15, 23.37, 90.72, 23.68],
  narayanganj: ["Narayanganj", "dhaka", 90.499, 23.624, 6, 90.42, 23.53, 90.75, 23.9],
  narsingdi: ["Narsingdi", "dhaka", 90.715, 23.92, 6, 90.56, 23.76, 90.99, 24.26],
  rajbari: ["Rajbari", "dhaka", 89.648, 23.754, 6, 89.29, 23.55, 89.87, 23.92],
  shariatpur: ["Shariatpur", "dhaka", 90.348, 23.213, 6, 90.22, 23.0, 90.61, 23.46],
  tangail: ["Tangail", "dhaka", 89.915, 24.251, 6, 89.73, 23.96, 90.31, 24.79],
  chattogram: ["Chattogram", "chattogram", 91.812, 22.341, 10, 91.31, 21.85, 92.22, 22.99],
  bandarban: ["Bandarban", "chattogram", 92.222, 22.197, 6, 92.05, 21.18, 92.69, 22.36],
  brahmanbaria: ["Brahmanbaria", "chattogram", 91.11, 23.969, 6, 90.72, 23.64, 91.33, 24.27],
  chandpur: ["Chandpur", "chattogram", 90.655, 23.226, 6, 90.53, 22.98, 91.04, 23.51],
  coxsbazar: ["Cox's Bazar", "chattogram", 91.982, 21.432, 7, 91.82, 20.59, 92.36, 21.93],
  cumilla: ["Cumilla", "chattogram", 91.181, 23.461, 6, 90.62, 23.04, 91.38, 23.8],
  feni: ["Feni", "chattogram", 91.397, 23.007, 6, 91.24, 22.75, 91.58, 23.29],
  khagrachhari: ["Khagrachhari", "chattogram", 91.989, 23.108, 6, 91.71, 22.68, 92.19, 23.74],
  lakshmipur: ["Lakshmipur", "chattogram", 90.828, 22.945, 6, 90.64, 22.49, 91.02, 23.18],
  noakhali: ["Noakhali", "chattogram", 91.1, 22.864, 6, 90.88, 22.02, 91.43, 23.14],
  rangamati: ["Rangamati", "chattogram", 92.181, 22.651, 6, 91.92, 21.85, 92.64, 23.75],
  sylhet: ["Sylhet", "sylhet", 91.872, 24.899, 7, 91.63, 24.59, 92.5, 25.19],
  habiganj: ["Habiganj", "sylhet", 91.412, 24.388, 6, 91.15, 23.97, 91.67, 24.7],
  moulvibazar: ["Moulvibazar", "sylhet", 91.763, 24.488, 6, 91.6, 24.13, 92.3, 24.84],
  sunamganj: ["Sunamganj", "sylhet", 91.399, 25.067, 6, 90.92, 24.56, 91.74, 25.21],
  rajshahi: ["Rajshahi", "rajshahi", 88.6, 24.374, 7, 88.29, 24.11, 88.97, 24.72],
  bogura: ["Bogura", "rajshahi", 89.373, 24.85, 6, 88.96, 24.53, 89.74, 25.13],
  chapainawabganj: ["Chapainawabganj", "rajshahi", 88.271, 24.595, 6, 88.0, 24.41, 88.52, 24.97],
  joypurhat: ["Joypurhat", "rajshahi", 89.023, 25.104, 6, 88.91, 24.84, 89.29, 25.28],
  naogaon: ["Naogaon", "rajshahi", 88.945, 24.807, 6, 88.38, 24.53, 89.16, 25.22],
  natore: ["Natore", "rajshahi", 88.987, 24.413, 6, 88.84, 24.09, 89.35, 24.69],
  pabna: ["Pabna", "rajshahi", 89.245, 24.007, 6, 88.99, 23.8, 89.74, 24.36],
  sirajganj: ["Sirajganj", "rajshahi", 89.706, 24.457, 6, 89.24, 24.01, 89.83, 24.79],
  khulna: ["Khulna", "khulna", 89.553, 22.82, 8, 89.23, 21.69, 89.76, 23.02],
  bagerhat: ["Bagerhat", "khulna", 89.794, 22.655, 6, 89.53, 21.71, 89.97, 22.99],
  chuadanga: ["Chuadanga", "khulna", 88.846, 23.644, 6, 88.63, 23.36, 89.02, 23.84],
  jashore: ["Jashore", "khulna", 89.209, 23.167, 6, 88.84, 22.79, 89.57, 23.38],
  jhenaidah: ["Jhenaidah", "khulna", 89.173, 23.545, 6, 88.69, 23.21, 89.38, 23.78],
  kushtia: ["Kushtia", "khulna", 89.13, 23.899, 6, 88.69, 23.69, 89.37, 24.2],
  magura: ["Magura", "khulna", 89.42, 23.488, 6, 89.24, 23.25, 89.65, 23.69],
  meherpur: ["Meherpur", "khulna", 88.637, 23.782, 6, 88.55, 23.6, 88.89, 23.98],
  narail: ["Narail", "khulna", 89.505, 23.175, 6, 89.37, 22.94, 89.81, 23.33],
  satkhira: ["Satkhira", "khulna", 89.075, 22.717, 6, 88.89, 21.65, 89.36, 22.95],
  barishal: ["Barishal", "barishal", 90.362, 22.702, 7, 90.01, 22.45, 90.69, 23.08],
  barguna: ["Barguna", "barishal", 90.118, 22.159, 6, 89.87, 21.86, 90.38, 22.49],
  bhola: ["Bhola", "barishal", 90.641, 22.689, 6, 90.52, 21.85, 91.03, 22.85],
  jhalokathi: ["Jhalokathi", "barishal", 90.199, 22.643, 6, 90.01, 22.33, 90.39, 22.79],
  patuakhali: ["Patuakhali", "barishal", 90.331, 22.359, 6, 90.08, 21.76, 90.67, 22.6],
  pirojpur: ["Pirojpur", "barishal", 89.969, 22.579, 6, 89.85, 22.15, 90.19, 22.88],
  rangpur: ["Rangpur", "rangpur", 89.251, 25.75, 7, 88.93, 25.29, 89.54, 25.97],
  dinajpur: ["Dinajpur", "rangpur", 88.635, 25.626, 6, 88.38, 25.22, 89.31, 26.07],
  gaibandha: ["Gaibandha", "rangpur", 89.548, 25.331, 6, 89.18, 25.03, 89.76, 25.65],
  kurigram: ["Kurigram", "rangpur", 89.643, 25.813, 6, 89.45, 25.37, 89.89, 26.24],
  lalmonirhat: ["Lalmonirhat", "rangpur", 89.446, 25.916, 6, 88.9, 25.78, 89.58, 26.47],
  nilphamari: ["Nilphamari", "rangpur", 88.853, 25.934, 6, 88.73, 25.73, 89.15, 26.32],
  panchagarh: ["Panchagarh", "rangpur", 88.556, 26.332, 6, 88.32, 26.0, 88.8, 26.64],
  thakurgaon: ["Thakurgaon", "rangpur", 88.463, 26.033, 6, 88.08, 25.66, 88.65, 26.21],
  mymensingh: ["Mymensingh", "mymensingh", 90.402, 24.754, 7, 90.07, 24.24, 90.83, 25.2],
  jamalpur: ["Jamalpur", "mymensingh", 89.944, 24.926, 6, 89.63, 24.56, 90.21, 25.44],
  netrokona: ["Netrokona", "mymensingh", 90.733, 24.885, 6, 90.49, 24.57, 91.25, 25.2],
  sherpur: ["Sherpur", "mymensingh", 90.015, 25.023, 6, 89.87, 24.88, 90.31, 25.31],
} as const satisfies Record<string, readonly [string, Division, number, number, number, number, number, number, number]>;

/** A district. In the data it is called `city`. */
export type City = keyof typeof ROWS;
/** The whole country, one division or one district. */
export type Place = City | `${Division}-division` | "all";
type District = { name: string; division: Division; office: string; center: readonly [number, number]; km: number; box: readonly [number, number, number, number] };
/** Every other district has a municipality. */
const CORPORATIONS = new Set<City>(["gazipur", "narayanganj", "cumilla", "chattogram", "sylhet", "rajshahi", "khulna", "barishal", "rangpur", "mymensingh"]);

export const CITY_KEYS = Object.keys(ROWS) as City[];
export const CITIES = Object.fromEntries(CITY_KEYS.map((c) => {
  const [name, division, lng, lat, km, ...box] = ROWS[c];
  return [c, { name, division, km, box, center: [lng, lat], office: c === "dhaka" ? "Dhaka North and South City Corporations" : `${name} ${CORPORATIONS.has(c) ? "City Corporation" : "Municipality"}` }];
})) as unknown as Record<City, District>;
export const DISTRICTS = Object.fromEntries(DIVISION_KEYS.map((d) => [d, CITY_KEYS.filter((c) => CITIES[c].division === d)])) as Record<Division, City[]>;

export const isCity = (value: string | null | undefined): value is City => Boolean(value) && Object.hasOwn(CITIES, value!);
/** The division, when the place is a whole division. */
export const divisionIn = (place: string | null | undefined): Division | null => { const d = place?.endsWith("-division") ? place.slice(0, -9) : ""; return Object.hasOwn(DIVISIONS, d) ? (d as Division) : null; };
export const isPlace = (value: string | null | undefined): value is Place => value === "all" || isCity(value) || divisionIn(value) !== null;
export const wholeOf = (division: Division): Place => `${division}-division`;
/** Does this district belong to the place? */
export const covers = (place: Place, city: City) => place === "all" || place === city || divisionIn(place) === CITIES[city].division;
export const placeName = (place: Place) => { const d = divisionIn(place); return place === "all" ? "All of Bangladesh" : d ? `${DIVISIONS[d].name} Division` : CITIES[place as City].name; };

/** Where somebody works, in as few words as possible. */
export function areaText(cities: readonly City[]) {
  if (cities.length === CITY_KEYS.length) return "all of Bangladesh";
  const whole = DIVISION_KEYS.filter((d) => DISTRICTS[d].every((c) => cities.includes(c)));
  const names = [...whole.map((d) => `${DIVISIONS[d].name} Division`), ...cities.filter((c) => !whole.includes(CITIES[c].division)).map((c) => CITIES[c].name)];
  return names.length > 4 ? `${names.slice(0, 3).join(", ")} and ${names.length - 3} more` : names.join(", ");
}

const COUNTRY: Line = [[88.0, 20.6], [92.7, 26.65]];
const around = (city: City, share: number): Line => {
  const { center: [lng, lat], km } = CITIES[city];
  const [x, y] = [(km * share) / 102, (km * share) / 110.6];
  return [[lng - x, lat - y], [lng + x, lat + y]];
};
/** Two corners that the map should show. */
export const viewOf = (place: Place): Line => {
  if (place === "all") return COUNTRY;
  const d = divisionIn(place);
  if (!d) return around(place as City, place === "dhaka" ? 0.55 : 0.42);
  const boxes = DISTRICTS[d].map((c) => CITIES[c].box);
  return [[Math.min(...boxes.map((b) => b[0])), Math.min(...boxes.map((b) => b[1]))], [Math.max(...boxes.map((b) => b[2])), Math.max(...boxes.map((b) => b[3]))]];
};
/** A quick look with the box of the district. The server knows the exact border. */
export const insideCity = (line: Line, city: City) => { const [west, south, east, north] = CITIES[city].box; return line.every(([lng, lat]) => lng >= west && lng <= east && lat >= south && lat <= north); };
