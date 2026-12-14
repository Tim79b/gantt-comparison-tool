/* Service worker for the Lyall Hamson Programme Based Delay Analysis Tool (installed app).

   What it does:
   - keeps a copy of the tool (apab-xer.html), its manifest and icons, and the libraries and fonts the tool loads
     (SheetJS and jsPDF from cdnjs, the Google fonts), so the installed app opens at once and works offline;
   - serves the tool from that copy and, each time the tool is opened, checks the server in the background; where the
     server holds a different version, the copy is replaced and the open windows are told, so that the analyst can
     reload when convenient (the tool shows "Version N is available").

   What it does not do: programme (.xer) files, saved views and work files are read and written by the page on this
   computer only. They are never requested from or sent to the server, and are never kept by this service worker.

   The tool's own version is read from APP_VERSION in apab-xer.html, so this file need not change for each release.
   Change SW_VERSION only where this file itself changes. */
const SW_VERSION = 2;
const SHELL = 'apab-shell-v' + SW_VERSION;   // the tool, manifest and icons
const LIBS = 'apab-libs-v' + SW_VERSION;     // libraries and fonts from other sites

const SCOPE = new URL(self.registration.scope);
const APP_URL = new URL('apab-xer.html', SCOPE).href;
const SHELL_FILES = ['manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/icon-maskable-512.png', 'icons/favicon-32.png', 'icons/apple-touch-icon-180.png',
  // the preview site's manifest and icons (a red P badge): present on every deployment, used only on a preview address
  'manifest-preview.webmanifest', 'icons/preview-icon-192.png', 'icons/preview-icon-512.png', 'icons/preview-icon-maskable-512.png',
  'icons/preview-favicon-32.png', 'icons/preview-apple-touch-icon-180.png'].map(p => new URL(p, SCOPE).href);
const LIB_FILES = ['https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'];
const LIB_HOSTS = new Set(['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com']);
// addresses at which the tool itself is opened (some hosts, such as Cloudflare Pages, drop the .html)
const APP_PATHS = new Set(['', 'index.html', 'apab-xer.html', 'apab-xer']);

const verOf = txt => { const m = /const APP_VERSION='([^']+)'/.exec(txt || ''); return m ? m[1] : null };

// A response that came through a redirect cannot be used to answer a page request, so keep a plain copy of it.
async function plain(res) {
  if (!res.redirected) return res;
  return new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers });
}

/* Fetch the tool from the server. Returns { res, text } for the tool, or { signin: true } where the site asks for its
   sign-in (for example Cloudflare Access, once its session has expired), and throws where the server cannot be reached. */
async function fetchApp() {
  let res;
  try { res = await fetch(APP_URL, { cache: 'no-cache' }) }
  catch (e) {
    // either offline, or sent to a sign-in page on another site (which fetch cannot follow): ask again without following
    const r = await fetch(APP_URL, { cache: 'no-cache', redirect: 'manual' });   // throws again where offline
    if (r.type === 'opaqueredirect') return { signin: true };
    throw e;
  }
  if (!res.ok) throw new Error('HTTP ' + res.status);
  if (new URL(res.url).origin !== SCOPE.origin) return { signin: true };
  const p = await plain(res), text = await p.clone().text();
  if (!verOf(text)) return { signin: true };   // a page other than the tool, such as a sign-in page: never kept
  return { res: p, text };
}
// whether the site last asked for its sign-in, kept so that a window opened just afterwards can be told too
const SIGNIN_KEY = new URL('__signin-needed', SCOPE).href;
const setSignin = async on => { const c = await caches.open(SHELL); on ? await c.put(SIGNIN_KEY, new Response('1')) : await c.delete(SIGNIN_KEY) };
const tell = async msg => { for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) c.postMessage(msg) };

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const shell = await caches.open(SHELL);
    const app = await fetchApp();
    if (!app.res) throw new Error('The tool could not be fetched for keeping.');
    await shell.put(APP_URL, app.res);
    await Promise.all(SHELL_FILES.map(async u => { const r = await fetch(u, { cache: 'no-cache' }); if (r.ok) await shell.put(u, await plain(r)) }));
    // the libraries are wanted for offline Excel and PDF export, but the app still installs if they cannot be fetched now
    const libs = await caches.open(LIBS);
    await Promise.all(LIB_FILES.map(u => fetch(u, { mode: 'no-cors' }).then(r => libs.put(u, r)).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keep = new Set([SHELL, LIBS]);
    for (const k of await caches.keys()) if (k.startsWith('apab-') && !keep.has(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

// Check the server for the tool; where it differs from the copy kept, replace the copy and tell the open windows.
async function refreshApp(cachedText) {
  try {
    const app = await fetchApp();
    if (app.signin) { await setSignin(true); await tell({ type: 'signin' }); return }
    await setSignin(false);
    if (cachedText == null) { const c = await caches.match(APP_URL); cachedText = c ? await c.text() : '' }
    if (app.text === cachedText) return;
    await (await caches.open(SHELL)).put(APP_URL, app.res);
    await tell({ type: 'updated', version: verOf(app.text), previous: verOf(cachedText) });
  } catch (e) { /* offline, or the server could not be reached: keep the copy held */ }
}

async function serveApp(event) {
  const cached = await caches.match(APP_URL);
  if (cached) {
    const text = await cached.clone().text();
    event.waitUntil(refreshApp(text));
    return cached;
  }
  try {
    const app = await fetchApp();
    if (app.res) { await (await caches.open(SHELL)).put(APP_URL, app.res.clone()); return app.res }
  } catch (e) { }
  return fetch(event.request);   // let the browser follow any sign-in itself
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === SCOPE.origin && url.pathname.startsWith(SCOPE.pathname)) {
    const rel = url.pathname.slice(SCOPE.pathname.length);
    // ?online=1 asks for the tool from the server, not the copy held (used to sign in to the site again)
    if (req.mode === 'navigate' && APP_PATHS.has(rel) && !url.searchParams.has('online')) { event.respondWith(serveApp(event)); return }
    const key = url.origin + url.pathname;
    if (SHELL_FILES.includes(key)) {
      event.respondWith(caches.match(key).then(r => r || fetch(req)));
    }
    return;   // anything else on this site (archived versions, the change log, examples) goes to the server as usual
  }

  if (LIB_HOSTS.has(url.hostname)) {
    // library and font addresses include their version, so a copy once held never needs replacing
    event.respondWith((async () => {
      const hit = await caches.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') (await caches.open(LIBS)).put(req, res.clone());
      return res;
    })());
  }
});

self.addEventListener('message', event => {
  const d = event.data || {};
  if (d.type === 'version?') {
    // the page asks which version is held, so that it can offer the newer one where the copy has been replaced
    event.waitUntil((async () => {
      const r = await caches.match(APP_URL), t = r ? await r.text() : '', signin = !!(await caches.match(SIGNIN_KEY));
      if (event.source) event.source.postMessage({ type: 'cached-version', version: verOf(t), signin });
    })());
  } else if (d.type === 'refresh') {
    event.waitUntil(refreshApp(null));
  }
});
