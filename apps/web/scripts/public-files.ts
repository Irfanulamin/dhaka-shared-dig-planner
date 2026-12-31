// Writes the two scripts that a browser asks for by address: node scripts/public-files.ts. They are made anew before every start and build, so they are not in the repository.
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import ts from "typescript";

// The map library draws in a second thread, and that part comes from our own server, so the map also opens without internet.
await mkdir("public/maplibre", { recursive: true });
await copyFile("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", "public/maplibre/maplibre-gl-worker.mjs");

const { outputText } = ts.transpileModule(await readFile("worker/sw.ts", "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } });
await writeFile("public/sw.js", outputText);
