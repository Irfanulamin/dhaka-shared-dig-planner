/** The address of a map file, with the build in it. An offline worker from an older visit has no copy under this address, so it can never hand out an old map to new code. worker/sw.ts keeps them under the same address. */
export const mapFile = (name: "atlas" | "streets") => `/${name}.json?v=${process.env.NEXT_PUBLIC_BUILD || "local"}`;
