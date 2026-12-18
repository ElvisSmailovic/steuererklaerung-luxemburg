/* Desktop-Programm (nur Online-Version): Installation als App, Offline-Start, dauerhafter Speicher. */
(function () {
  'use strict';
  const V = (window.APP_VERSION && window.APP_VERSION.v) || '', OKEY = 'lux-steuer-offline-ver';
  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } } };
  const st = { prompt: null, installed: false, offline: ls.get(OKEY) === V && !!V, sw: false, persisted: null };
  const rerender = () => { try { if (window.APP && window.APP.render && document.querySelector('.appbox')) window.APP.render(); } catch (e) { /* */ } };
  const desktop = () => /[?&]app=desktop\b/.test(location.search);        // über die Windows-Programmdatei (.exe) gestartet
  const standalone = () => { if (desktop()) return true; try { return window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: window-controls-overlay)').matches; } catch (e) { return false; } };

  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); st.prompt = e; rerender(); });
  window.addEventListener('appinstalled', () => { st.prompt = null; st.installed = true; rerender(); });
  async function install() { if (!st.prompt) return false; const p = st.prompt; st.prompt = null; p.prompt(); let ok = false; try { ok = (await p.userChoice).outcome === 'accepted'; } catch (e) { /* */ } if (ok) st.installed = true; rerender(); return ok; }

  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.addEventListener('message', (e) => { const d = e.data || {}; if (d.type === 'offline-ready' && d.n >= d.total - 1) { st.offline = true; ls.set(OKEY, V); rerender(); } });
    window.addEventListener('load', async () => {
      try {
        await navigator.serviceWorker.register('sw.js'); st.sw = true;
        const reg = await navigator.serviceWorker.ready;
        // nach einem Programm-Update den Offline-Speicher vollständig auf den neuen Stand bringen
        if (ls.get(OKEY) !== V && reg.active && navigator.onLine !== false) reg.active.postMessage({ type: 'precache' });
      } catch (e) { /* ohne Service Worker läuft alles weiter, nur nicht offline */ }
      // Browser bitten, die gespeicherten Angaben nicht von sich aus zu löschen
      try { if (navigator.storage && navigator.storage.persist) st.persisted = (await navigator.storage.persisted()) || (await navigator.storage.persist()); } catch (e) { /* */ }
      rerender();
    });
  }
  window.PWA = { desktop, canInstall: () => !!st.prompt, install, installed: () => st.installed, standalone, offlineReady: () => st.offline, supported: () => 'serviceWorker' in navigator && window.isSecureContext, persisted: () => st.persisted };
})();
