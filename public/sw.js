// Orbit is entirely local-first: this worker caches only public app assets, never user data.
const RELEASE = new URL(self.location.href).searchParams.get("v") || "v1";
const PREFIX = "orbit-app-";
const CACHE = PREFIX + RELEASE;
const STATIC = [
  "/Jarvis-Cinema-Break.wav",
  "/Jarvis-Cinema-Finish.wav",
  "/Jarvis-Cinema-Mode.wav",
  "/Jarvis-Cinema-Pause.wav",
  "/Jarvis-Cinema-Refocus1.wav",
  "/Jarvis-Cinema-Refocus2.wav",
  "/Jarvis-Cinema-Resume.wav",
  "/Jarvis-Cinema-Start.wav",
  "/Jarvis-Cinema-Task.wav",
  "/Ultron-Cinema-Break.wav",
  "/Ultron-Cinema-Finish.wav",
  "/Ultron-Cinema-Mode.wav",
  "/Ultron-Cinema-Pause.wav",
  "/Ultron-Cinema-Refocus1.wav",
  "/Ultron-Cinema-Refocus2.wav",
  "/Ultron-Cinema-Resume.wav",
  "/Ultron-Cinema-Start.wav",
  "/Ultron-Cinema-Task.wav",
  "/manifest.webmanifest", "/orbit-icon.svg", "/orbit-icon-192.png", "/orbit-icon-512.png",
  "/Jarvis-A.wav", "/Jarvis-Break.wav", "/Jarvis-Finish.wav", "/Jarvis-Start.wav", "/jarvis-voice-v2.wav",
  "/Ultron-A3-DesignFlaw.wav", "/Ultron-A3-Freedom.wav", "/Ultron-A3.wav",
  "/Ultron-Break.wav", "/Ultron-Finish.wav", "/Ultron-Start.wav", "/ultron-voice-v2.wav",
  "/Ultron-A3-Freedom-Resonant.wav", "/Ultron-A3-DesignFlaw-Resonant.wav", "/Ultron-Start-Resonant.wav", "/Ultron-Finish-Resonant.wav", "/Ultron-Break-Resonant.wav"
];
const APP_URL = new URL("/", self.location.origin).href;

function publicBuildAsset(url) {
  return url.origin === self.location.origin && url.pathname.startsWith("/assets/");
}

// Commit a navigation response only after its dependencies have been cached.
async function cachePage(cache, response) {
  if (!response.ok || !response.headers.get("content-type")?.includes("text/html")) return;
  const html = await response.clone().text();
  const assets = [...html.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/gi)]
    .map(match => new URL(match[1], APP_URL))
    .filter(publicBuildAsset)
    .map(url => url.href);
  const unique = [...new Set(assets)];
  if (!unique.some(path => /\.js(?:\?|$)/.test(path))) throw new Error("Orbit build assets missing");
  await Promise.all(unique.map(async url => {
    if (await cache.match(url, {ignoreVary:true})) return;
    const file = await fetch(new Request(url, {cache:"reload"}));
    if (!file.ok) throw new Error("Orbit asset unavailable: " + url);
    await cache.put(url, file);
  }));
  await cache.put(APP_URL, response.clone());
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(STATIC.map(url => new Request(url, { cache:"reload" })));
    const page = await fetch(new Request(APP_URL, {cache:"reload"}));
    if (!page.ok) throw new Error("Orbit app shell unavailable");
    await cachePage(cache, page);
    if (!(await cache.match(APP_URL))) throw new Error("Orbit app shell was not cached");
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(PREFIX) && name !== CACHE)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

// An old worker can finish an in-flight request during activation of a new one.
// Avoid recreating its cache after the new worker has retired it.
async function existingCache() {
  return (await caches.has(CACHE)) ? caches.open(CACHE) : null;
}

async function navigation(request) {
  const cache = await existingCache();
  try {
    const response = await fetch(request, { cache:"no-cache" });
    if (response.status >= 500 && cache) return (await cache.match(APP_URL)) || response;
    if (response.ok && cache) {
      // If a new release is temporarily incomplete, retain the last working shell.
      try { await cachePage(cache, response); } catch { /* current online response remains usable */ }
    }
    return response;
  } catch {
    return (await cache?.match(APP_URL)) || Response.error();
  }
}

async function cachedAsset(request) {
  const cache = await existingCache();
  // These are only exact-URL, same-origin public build assets or known
  // static files. Vite may send Vary: Origin for scripts/styles; the
  // precache fetch and module request have different Origin headers.
  // Match the immutable public bytes while preserving the complete URL.
  const stored = await cache?.match(request.url, {ignoreVary:true});
  if (stored) return stored;
  const response = await fetch(request);
  if (cache && response.ok && response.status === 200) await cache.put(request, response.clone());
  return response;
}

function unsatisfiable(size) {
  return new Response(null, {status:416,headers:{"Content-Range":"bytes */"+size}});
}

// Audio elements may request a byte range. Cache Storage holds complete WAVs.
async function audio(request) {
  const cache = await existingCache();
  const full = await cache?.match(new URL(request.url).pathname);
  const range = request.headers.get("Range");
  if (!full) return cachedAsset(request);
  if (!range) return full;
  const bytes = await full.arrayBuffer();
  const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  const size = bytes.byteLength;
  if (!match || (!match[1] && !match[2])) return unsatisfiable(size);
  let start, end;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isSafeInteger(suffix) || suffix < 1) return unsatisfiable(size);
    start = Math.max(0,size-suffix);
    end = size-1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Number(match[2]) : size-1;
  }
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || start > end)
    return unsatisfiable(size);
  end = Math.min(end,size-1);
  const headers = new Headers(full.headers);
  headers.delete("Content-Encoding");
  headers.set("Content-Type","audio/wav");
  headers.set("Accept-Ranges","bytes");
  headers.set("Content-Range",`bytes ${start}-${end}/${size}`);
  headers.set("Content-Length",String(end-start+1));
  return new Response(bytes.slice(start,end+1),{status:206,statusText:"Partial Content",headers});
}

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate" && (url.pathname === "/" || url.pathname === "/index.html")) {
    event.respondWith(navigation(request));
  } else if (STATIC.includes(url.pathname) && url.pathname.endsWith(".wav")) {
    event.respondWith(audio(request));
  } else if (publicBuildAsset(url) || STATIC.includes(url.pathname)) {
    event.respondWith(cachedAsset(request));
  }
});
