/* Offline support. A new build gets its own store, and the old one is deleted when no page uses it any more. scripts/public-files.ts turns this file into /sw.js. */
const sw = self;
const BUILD = new URL(sw.location.href).searchParams.get("v") || "local";
const APP = `app-${BUILD}`;
const TILES = "map-tiles-v2";
// While somebody works on the site, scripts change under the same address. There the saved copy is only for being offline.
const AT_WORK = sw.location.hostname === "localhost";
const MAX_TILES = 500;
const PAGES = [
    "/map", "/", "/offline", "/ask", "/docs", "/login",
    "/agency", "/agency/roadworks", "/agency/clashes", "/agency/roadworks/new", "/agency/merges/m1", "/join",
    "/city", "/city/queue", "/city/map",
    "/admin", "/admin/roadworks", "/admin/map", "/admin/requests", "/admin/orgs", "/admin/users", "/admin/rules", "/admin/ai", "/admin/log", "/admin/system",
];
const FILES = ["/manifest.webmanifest", "/map-style.json", "/map-light.json", "/atlas.json", "/streets.json", "/icons/icon-192.png", "/icons/icon-512.png", "/maplibre/maplibre-gl-worker.mjs"];
const isFile = (path) => path.startsWith("/_next/static/") || path.startsWith("/maplibre/") || path.startsWith("/icons/") || path === "/manifest.webmanifest" || path === "/map-style.json" || path === "/map-light.json" || path === "/atlas.json" || path === "/streets.json";
async function keepFile(cache, url) {
    if (await cache.match(url))
        return;
    const answer = await fetch(url);
    if (answer.ok)
        await cache.put(url, answer);
}
/** Saves a page together with every script, style and font that it names. */
async function keepPage(cache, path) {
    const answer = await fetch(path, { credentials: "same-origin" });
    if (!answer.ok || answer.redirected)
        return;
    const html = await answer.clone().text();
    await cache.put(path, answer);
    const files = new Set(html.match(/\/_next\/static\/[^"'\\\s)<>]+/g) || []);
    await Promise.allSettled([...files].map((f) => keepFile(cache, f)));
}
async function keepPages(cache, pages) {
    // Four at a time, so a slow phone connection is not flooded.
    const queue = [...pages];
    await Promise.all(Array.from({ length: 4 }, async () => {
        for (let path = queue.shift(); path; path = queue.shift())
            await keepPage(cache, path).catch(() => { });
    }));
}
sw.addEventListener("install", (event) => {
    if (AT_WORK)
        void sw.skipWaiting();
    event.waitUntil((async () => {
        const cache = await caches.open(APP);
        await keepPage(cache, "/offline");
        await keepPage(cache, "/map");
        await Promise.allSettled(FILES.map((f) => keepFile(cache, f)));
    })());
});
sw.addEventListener("activate", (event) => {
    event.waitUntil((async () => {
        const names = await caches.keys();
        await Promise.all(names.filter((n) => n !== APP && n !== TILES).map((n) => caches.delete(n)));
        await sw.clients.claim();
    })());
});
sw.addEventListener("message", (event) => {
    if (!event.data || event.data.type !== "keep")
        return;
    const files = (event.data.files || []).filter((u) => typeof u === "string" && new URL(u, sw.location.origin).origin === sw.location.origin);
    event.waitUntil((async () => {
        const cache = await caches.open(APP);
        await Promise.allSettled(files.map((f) => keepFile(cache, f)));
        const missing = [];
        for (const page of PAGES)
            if (!(await cache.match(page)))
                missing.push(page);
        await keepPages(cache, missing);
    })());
});
/** The newest page when there is internet, the saved one when there is none or it takes over 4 seconds. */
async function page(request) {
    const url = new URL(request.url);
    const cache = await caches.open(APP);
    const saved = await cache.match(url.pathname, { ignoreVary: true });
    const live = fetch(request).then((answer) => {
        if (answer.ok && !answer.redirected)
            void cache.put(url.pathname, answer.clone());
        return answer;
    });
    if (!saved)
        return live.catch(async () => (await cache.match("/offline", { ignoreVary: true })) || Response.error());
    live.catch(() => { });
    const late = new Promise((done) => setTimeout(() => done(saved), 4000));
    return Promise.race([live.catch(() => saved), late]);
}
async function file(request) {
    const cache = await caches.open(APP);
    const saved = await cache.match(request, { ignoreVary: true });
    if (saved && !AT_WORK)
        return saved;
    const answer = await fetch(request).catch(() => saved || Response.error());
    if (answer.ok)
        void cache.put(request, answer.clone());
    return answer;
}
/** Parts of the map that were seen once stay on the phone. A piece of streets never changes under its address, so it is not loaded twice. */
let kept = 0;
async function tile(request, fixed) {
    const cache = await caches.open(TILES);
    const saved = await cache.match(request, { ignoreVary: true });
    if (saved && fixed)
        return saved;
    const live = fetch(request).then((answer) => {
        // Saving never holds up the map, and the store is only counted now and then.
        if (answer.ok)
            void cache.put(request, answer.clone()).then(async () => {
                if (++kept % 50)
                    return;
                const keys = await cache.keys();
                await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_TILES)).map((k) => cache.delete(k)));
            }).catch(() => { });
        return answer;
    });
    if (!saved)
        return live;
    live.catch(() => { });
    return saved;
}
sw.addEventListener("fetch", (event) => {
    const { request } = event;
    if (request.method !== "GET")
        return;
    const url = new URL(request.url);
    if (url.hostname.endsWith(".cartocdn.com") || url.hostname === "tiles.openfreemap.org")
        return event.respondWith(tile(request, url.pathname.endsWith(".pbf")));
    if (url.origin !== sw.location.origin)
        return;
    if (url.pathname.startsWith("/api/"))
        return;
    if (request.mode === "navigate")
        return event.respondWith(page(request));
    if (isFile(url.pathname))
        event.respondWith(file(request));
});
