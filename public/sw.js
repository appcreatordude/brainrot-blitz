const CACHE = "brainrot-v1";
const OFFLINE_URL = "/";

// NUR statische Assets cachen (Bilder, Icons, Fonts) — NIEMALS HTML oder JS.
// HTML/JS ändern sich bei jedem Deploy; Cachen verursacht den "falsches Bundle"-Bug.
const PRECACHE = ["/manifest.json"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;

  const url = new URL(e.request.url);

  // Niemals abfangen: cross-origin (Supabase u.a.), Vite-Internals, Server-Functions
  if (url.hostname !== location.hostname) return;
  if (url.pathname.startsWith("/@")) return;   // Vite: /@vite/client, /@fs/...
  if (url.pathname.startsWith("/api/")) return;
  if (url.pathname.startsWith("/__")) return;  // TanStack Start server functions

  // NIEMALS HTML cachen — immer frisch holen, damit das JS-Bundle stimmt.
  const isHtml = e.request.headers.get("accept")?.includes("text/html");
  if (isHtml || url.pathname === "/" || url.pathname.endsWith(".html")) return;

  // NIEMALS JS/CSS cachen — sind ohnehin content-hashed.
  if (/\.(js|css|ts|tsx|mjs)$/.test(url.pathname)) return;

  // Nur statische Assets cachen: Bilder, Fonts, Icons, Manifest.
  const isStaticAsset = /\.(png|jpg|jpeg|webp|svg|ico|gif|woff2?|ttf|json)$/i.test(url.pathname);
  if (!isStaticAsset) return;

  e.respondWith(
    caches.match(e.request).then((cached) => {
      if (cached) return cached;
      return fetch(e.request)
        .then((response) => {
          if (response.ok && response.type === "basic") {
            const clone = response.clone();
            caches.open(CACHE).then((c) => c.put(e.request, clone));
          }
          return response;
        })
        .catch(() => {
          if (isHtml) return caches.match(OFFLINE_URL);
          return new Response("", { status: 503 });
        });
    })
  );
});
