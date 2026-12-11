// The game as an app (0.9.9.4): the service worker (installable, opens without internet), the "Get the app"
// dialog (install from the browser, the Windows app, the Android app), and offline mode in the menu —
// online games say they need internet instead of trying.
import * as offline from './offline';
import { getToken, OFFLINE_TEXT } from './api';
import * as ui from './ui';
import { tr } from './i18n';
import { APP_BUILD_NEEDS, APP_NEEDS, VERSION } from '../shared/version';

const RELEASES = 'https://github.com/Mashxur-Lee/kanji-battle/releases/latest/download';
export const DOWNLOADS = { windows: `${RELEASES}/KanjiWizards-Setup.exe`, android: '/download/KanjiWizards.apk' }; // the APK from our own address (0.9.9.4.1)

/** Inside the Windows or Android app, or installed from the browser. */
export const inApp = () => /KanjiWizards(Desktop|Android)/.test(navigator.userAgent)
  || matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

interface InstallPrompt extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
let installPrompt: InstallPrompt | null = null;

// things that need the server: online games, rooms, friends
const ONLINE_ONLY = '#adminBtn, #queueBtn, #join, #railAdd, #railReq, #railList, #railFab, #friendAdd, #friendsRefresh, #picInput, #picRemove';

// 0.9.9.9.6.4: updates. The page used to update only when the service worker happened to look for a new version
// (opening the page) and then only on the next visit — an app left open (a phone's app comes back from the
// background without reloading) ran the old version for days. Now the server says which build it serves in every
// welcome (the connection comes back after each release), and an app on an older build fetches the new one and
// reloads into it at the first quiet moment (on the menu, not in a room).
declare const __KW_BUILD__: string | undefined;
export const CLIENT_BUILD = typeof __KW_BUILD__ === 'string' ? __KW_BUILD__ : '';
let reloadOk: () => boolean = () => false;
let updating = false;
export function checkBuild(server: string | undefined) {
  if (!server || !CLIENT_BUILD || server === CLIENT_BUILD || updating) return;
  // (once per new build: if the reload still brought the old one, don't loop — the next welcome tries again later)
  let tried = '';
  try { tried = sessionStorage.getItem('kw:update-to') ?? ''; } catch { /* private mode */ }
  if (tried === server) return;
  updating = true;
  // 0.9.9.9.9.6 (round 6): the third start in a row still on the old version (the owner's phone "keeps trying to update
  // but can't"): the offline copy is dropped and the page loads straight from the server — the copy is made again after
  let fails = 0;
  try { const [b, n] = (localStorage.getItem('kw:update-fails') ?? '').split(':'); fails = b === server ? Number(n) || 0 : 0; localStorage.setItem('kw:update-fails', `${server}:${fails + 1}`); } catch { /* private mode */ }
  if (fails >= 2) {
    void (async () => {
      while (!reloadOk()) await new Promise((r) => setTimeout(r, 3000));
      try { sessionStorage.setItem('kw:update-to', server); } catch { /* private mode */ }
      ui.toast(tr('Updating to the new version…'), 2500);
      try { for (const r of (await navigator.serviceWorker?.getRegistrations()) ?? []) await r.unregister(); } catch { /* fine */ }
      setTimeout(() => location.reload(), 900);
    })();
    return;
  }
  void (async () => {
    const reg = await navigator.serviceWorker?.getRegistration().catch(() => undefined);
    await reg?.update().catch(() => undefined); // the new service worker installs (it fetches the new files) and takes over
    const go = async () => {
      if (!reloadOk()) { setTimeout(() => void go(), 3000); return; }
      try { sessionStorage.setItem('kw:update-to', server); } catch { /* private mode */ }
      // (the new version installing: waited for, up to 20 s — then the reload brings it from its own copy)
      for (let i = 0; i < 40 && reg && (reg.installing || reg.waiting); i++) await new Promise((r) => setTimeout(r, 500));
      // (0.9.9.9.9.6: the old copy is no longer dropped here — the new worker replaces it once its own copy is saved;
      // dropping it first left nothing to start from when the internet went before the new one was in: an offline
      // start then showed the phone's "Webpage not available")
      ui.toast(tr('Updating to the new version…'), 2500);
      setTimeout(() => location.reload(), 900);
    };
    setTimeout(() => void go(), reg ? 4000 : 0);
  })();
}

export function initApp(hooks: { canReload: () => boolean; backOnline: () => void; netStatus: () => void }) {
  reloadOk = hooks.canReload;
  // back from the background: also ask the service worker to look for a new version
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => { /* offline */ }); });
  offline.init(getToken, () => ['review', 'quiz', 'daily'].includes(ui.currentScreen() ?? ''));
  offline.onChange((off) => {
    document.body.classList.toggle('offline', off);
    hooks.netStatus();
    if (off) ui.toast('You\'re offline. Study spells, the quiz, reading passages, Customize and private games against bots still work - your progress syncs when you\'re back online.', 6000); // (0.9.9.9.7.1: the daily challenge needs internet)
    else { ui.toast('Back online - your progress is synced.', 3500); hooks.backOnline(); }
  });
  // offline: online-only buttons explain themselves instead of doing nothing
  document.addEventListener('click', (e) => {
    if (!offline.isOffline() && navigator.onLine) return;
    const t = (e.target as Element | null)?.closest?.(ONLINE_ONLY);
    if (!t) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    ui.toast(OFFLINE_TEXT, 3500);
  }, true);

  // ── service worker: install / open offline / updates ──
  const secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if ('serviceWorker' in navigator && secure && !/[?&]nosw\b/.test(location.search)) {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('/sw.js').catch((e) => console.warn('service worker', e));
    // a new version took over: reload into it as soon as that won't interrupt anything
    let waiting = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || waiting) return;
      waiting = true;
      const tryReload = () => { if (hooks.canReload()) location.reload(); else setTimeout(tryReload, 3000); };
      tryReload();
    });
  }

  // ── "Get the app" ──
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e as InstallPrompt; renderAppDialog(); });
  addEventListener('appinstalled', () => { installPrompt = null; renderAppDialog(); ui.toast('Kanji Wizards is installed - find it with your apps.'); });
  const btn = ui.$('appBtn');
  btn.hidden = inApp();
  btn.onclick = () => { renderAppDialog(); ui.$<HTMLDialogElement>('appDialog').showModal(); };
  void offerUpdate(btn);
  ui.$('appInstall').onclick = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice.catch(() => null);
    installPrompt = null;
    renderAppDialog();
  };
  initBack();
  ui.$<HTMLAnchorElement>('appWin').href = DOWNLOADS.windows;
  ui.$<HTMLAnchorElement>('appApk').href = DOWNLOADS.android;
}

function renderAppDialog() {
  ui.$('appInstall').hidden = !installPrompt;
  ui.$('appIos').hidden = !(isIos() && !inApp());
  ui.$('appManual').hidden = !!installPrompt || isIos() || inApp();
}

// ── the phone's back button (0.9.9.4.2) ─────────────────────────────────────
// The game is one page, so "back" had nothing to go back to. Now, whenever a dialog is open or you're on any
// screen but the menu, one extra history entry is kept; the back button uses it up: it closes the dialog or
// presses the screen's own back button. At the menu, back leaves the app as usual. Works in the Android
// app, in the installed web app and in the browser.
function goBack(): boolean {
  const open = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].pop();
  if (open) { open.close(); return true; }
  // (0.9.9.9.9.7: a page tour's bubble: Back skips the tour; the tutorial's cards: Back stays — it sent the app to the
  // background, as the menu is behind them; found on the Android emulator)
  const tourSkip = [...document.querySelectorAll<HTMLButtonElement>('.tut-spot .tb-acts .pill:not(.primary)')].pop();
  if (tourSkip) { tourSkip.click(); return true; }
  const tut = document.getElementById('tutorial');
  if (tut && !tut.hidden) return true;
  const scr = ui.currentScreen();
  if (!scr || scr === 'menu' || scr === 'auth') return false;
  // (0.9.9.9.9.6 round 2: in an open chat, back to the list of chats — it went to the menu)
  const chatBack = document.querySelector<HTMLElement>('#inbox.thread-open .msg-back');
  // (0.9.9.9.9.8 round 16: only where it shows — on a computer the chat sits beside the list, and Back leaves Messages
  // for the game or lesson it was opened from)
  if (scr === 'inbox' && chatBack && chatBack.getClientRects().length > 0) { chatBack.click(); return true; }
  // (0.9.9.9.9.6: on the pages with the navigation, its Back — one step back, not to the menu)
  const navBack = document.querySelector<HTMLElement>('body.has-nav .app-nav:not([hidden]) .an-back');
  if (navBack) { navBack.click(); return true; }
  const back = [...document.querySelectorAll<HTMLElement>(`#${scr} .back, #${scr} [id$="Back"], #${scr} [id$="back"]`)]
    .find((b) => b.getClientRects().length > 0 && !(b as HTMLButtonElement).disabled);
  back?.click();
  return true; // in a game: stay (no leaving by accident)
}
const away = () => !!document.querySelector('dialog[open]') || !['menu', 'auth', undefined].includes(ui.currentScreen());
// 0.9.9.9.9.8 (round 18, the owner: "in a chess match, then open messages, open a chat, then press a back button, going to
// chats, and if you press again to go back to ur game, the game just quits"): the spare entries are made only while you are
// touching the page, and two of them. A browser skips, on Back, an entry a page made without being touched (Chrome's rule
// against back-button traps), and the spare was made again right after each Back — untouched: the next Back went past the
// game and out of it (the Android app asks kwBackNative instead, no history). Two: two Backs in a row (the chat, then the
// list) both stay in; the next touch makes them two again.
const SPARES = 2;
let guards = 0, dropping = 0;
const touched = () => (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation?.isActive ?? true;
// 0.9.9.9.9.2: back at the menu by the game's own buttons, the extra entry stays (it used to be taken away with a
// history.back() of our own — two of those close together, leaving a room for a replay and then the replay, raced, and
// the next one went back past the game: Exit in a replay left Kanji Wizards). The next back press just uses it up.
function syncGuard() {
  if (!away() || dropping) return;
  if (!touched()) { if (!guards) { history.pushState({ kwGuard: 1 }, ''); guards = 1; } return; } // (untouched: one, as before)
  while (guards < SPARES) { history.pushState({ kwGuard: 1 }, ''); guards++; }
}
function initBack() {
  addEventListener('popstate', () => {
    if (dropping) { dropping = 0; return; } // (our own step back over the spares, below)
    if (!guards) return; // not ours
    guards--;
    if (away()) { goBack(); setTimeout(syncGuard, 0); return; }
    // at the menu: a spare used up; the ones left would swallow the next Backs — one step back over them (the page's own
    // entry stays: the next Back leaves, as it did with one spare)
    if (guards) { dropping = guards; guards = 0; history.go(-dropping); }
  });
  // a touch, a click or a key: the spares made again, while the page is being touched
  for (const ev of ['pointerup', 'mousedown', 'keydown', 'touchend']) addEventListener(ev, () => setTimeout(syncGuard, 0), { capture: true, passive: true });
  // screens and dialogs opening
  const mo = new MutationObserver(() => syncGuard());
  for (const el of document.querySelectorAll('.screen, dialog')) mo.observe(el, { attributes: true, attributeFilter: ['hidden', 'open'] });
  // the Android app (0.9.9.4) asked the page directly; keep answering for APKs from before this patch
  // 0.9.9.9.9.6 (round 6): the Android app asks this first — no history involved (the WebView skipped our extra entries
  // when they were added without a tap, and back in a chat left the app). false: at the menu, the app goes away
  (window as { kwBackNative?: () => boolean }).kwBackNative = () => goBack();
  (window as { kwBack?: () => boolean }).kwBack = () => { if (guards) { history.back(); return true; } return goBack(); };
}

// ── "Update the app" (0.9.9.6.1; 0.9.9.9.3: through the browser) ─────────────────────────────────────────────
// In an older Android app, "Get the app" turns into "Update the app". 0.9.9.9.3: the app no longer downloads and
// installs APKs itself (Play Protect counts an app that can install other apps as harmful), so the browser downloads
// the new one and Android installs it from there. Apps from before 0.9.9.9.3 were signed with the old (public) key:
// once, they have to be uninstalled before the new one installs — the button explains that first.
interface KWAndroidUpdate { version?: () => string; appBuild?: () => number }
const RELEASE_API = 'https://api.github.com/repos/Mashxur-Lee/kanji-battle/releases/latest';
/** the first app signed with the new private key */
const NEW_KEY_FROM = '0.9.9.9.3';

/** -1, 0 or 1, comparing dotted versions part by part ("0.9.9.6" < "0.9.9.6.1"). */
export function cmpVersion(a: string, b: string): number {
  const pa = a.replace(/^v/, '').split('.').map((x) => parseInt(x, 10) || 0), pb = b.replace(/^v/, '').split('.').map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const d = (pa[i] ?? 0) - (pb[i] ?? 0); if (d) return d < 0 ? -1 : 1; }
  return 0;
}

async function latestRelease(): Promise<string> {
  try {
    const r = await fetch(RELEASE_API, { headers: { Accept: 'application/vnd.github+json' } });
    if (r.ok) { const tag = String((await r.json() as { tag_name?: string }).tag_name ?? ''); if (/^v?\d+(\.\d+)+$/.test(tag)) return tag.replace(/^v/, ''); }
  } catch { /* offline or rate-limited: the website's own version */ }
  return VERSION;
}

/** the browser downloads the newest APK (a link to GitHub opens outside the app, in the phone's browser) */
const downloadInBrowser = () => window.open(`${RELEASES}/KanjiWizards.apk`, '_blank');

/** apps signed with the old key: uninstall, then install the new one — once */
function reinstallSteps() {
  const d = document.createElement('dialog');
  d.className = 'friend-dialog reinstall-dialog';
  d.innerHTML = `<h3>${tr('A one-time reinstall')}</h3>
    <p class="hint">${tr('The app now has its own private signature (the old one was public, so Play Protect blocked new versions as harmful). Android can’t update an app to a new signature, so this one time:')}</p>
    <ol class="reinstall-steps"><li>${tr('Tap “Download the new app” - your browser downloads it.')}</li><li>${tr('Uninstall Kanji Wizards (hold its icon → Uninstall).')}</li><li>${tr('Open KanjiWizards.apk from your downloads and install it, then sign in.')}</li></ol>
    <p class="hint">${tr('Your account, progress and decks are on the server - nothing is lost. Stay online for a moment first so everything is synced.')}</p>
    <div class="fb-actions"><button class="big" type="button" data-dl>${tr('Download the new app')}</button><button class="big alt" type="button" data-close>${tr('Later')}</button></div>`;
  document.body.append(d);
  d.querySelector<HTMLElement>('[data-dl]')!.onclick = () => downloadInBrowser();
  d.querySelector<HTMLElement>('[data-close]')!.onclick = () => d.close();
  d.addEventListener('close', () => d.remove());
  d.showModal();
}

/** 0.9.9.9.9.9 (round 5): an Android app of this version, but built before the code the game needs now (APP_BUILD_NEEDS) */
export function sameVersionBehind(): boolean {
  const kw = (window as { KWAndroid?: KWAndroidUpdate }).KWAndroid, mine = kw?.version?.();
  if (!kw || !mine || cmpVersion(mine, APP_NEEDS) !== 0) return false;
  try { return (Number(kw.appBuild?.()) || 0) < APP_BUILD_NEEDS; } catch { return true; }
}

/** the new app, downloaded by the browser (apps signed with the old key: the steps to reinstall it first) */
export function updateApp() {
  const mine = (window as { KWAndroid?: KWAndroidUpdate }).KWAndroid?.version?.() ?? '';
  if (mine && cmpVersion(mine, NEW_KEY_FROM) < 0) return reinstallSteps();
  downloadInBrowser();
  ui.toast('Your browser is downloading the new version - open KanjiWizards.apk when it finishes and tap Update.', 8000);
}

async function offerUpdate(btn: HTMLElement) {
  const kw = (window as { KWAndroid?: KWAndroidUpdate }).KWAndroid;
  const mine = kw?.version?.();
  if (!kw || !mine) return;
  // 0.9.9.9.6.1: only when this app is missing something (APP_NEEDS) — a new patch of the game reaches the app by
  // itself (it loads the game from the server), so "Update the app" isn't shown after every release any more
  // (0.9.9.9.9.9 round 5: or is an older build of the same version - the release's APK is the newer one then)
  const behind = sameVersionBehind();
  if (!behind && cmpVersion(mine, APP_NEEDS) >= 0) return;
  const latest = behind ? mine : await latestRelease();
  if (!behind && cmpVersion(mine, latest) >= 0) return;
  btn.hidden = false;
  btn.classList.add('update');
  btn.textContent = 'Update the app';
  btn.title = behind ? mine : `${mine} → ${latest}`;
  btn.onclick = () => updateApp();
}
