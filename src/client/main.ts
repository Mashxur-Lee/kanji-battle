import { characterOf, poseOf } from '../shared/progress';
import { prefetchWords, setWordCharacter } from './wordvoice';
import { knowPlayer, setMentionSelf } from './mentions';
import { initSongs, openSongs, setSongsAdmin, songsLeft, setSongLink, watchSong, songLive, unwatchSong, songWatching, getSongVolume, setSongVolume } from './songs';
import { openGrammar, setGrammarUser, takeGrammarReturn } from './grammarui';
import { showClashHistory, clashReconnected, clashSpectate, initClash, onClashError, onClashInvite, onClashQueue, onClashRoom, setClashUser } from './clash';
import { chessLeft, chessReconnected, chessSpectate, initChess, onChessError, onChessInvite, onChessRoom, chessTyping, openChess, setChessUser, showChessHistory } from './chess';
import { setGifUser } from './gifpicker';
import { initReminders, remindersSignedIn, remindersSignedOut } from './reminders';
import './support'; // error reporting first, so early errors are caught too
import { refreshOnline, reportLayout } from './support';
import { onTaskDone, quizMode, showMissedSave } from './decks';
import { initTasks, onTaskClaim, openTasks, renderTasks, taskActions, tasksAtLogin, tasksChanged } from './dailytasks';
import { checkNews, goTo, renderPurse } from './purse'; // 0.9.9.9.9.9 (round 14)
import { conveneProfile, openConvene } from './convene';
import { openShop, shopProfile } from './shopui';
import { checkRewards } from './rewards';
import { initWhatsNew } from './whatsnew';
initWhatsNew();
import { adminTab, backToReport, onAdminSelfTest, refreshInboxBadge, setAdminTab, giveDialog } from './adminui';
import { gameKbAvailable, gameKbPref, gameKbReset, setGameKb, setGameKbPref } from './gamekb';
import { celebrate, celebrateNew, comboMilestone } from './achievements';
import { knownFriends, railScreen, refreshRail, setRailMe, setRailUser } from './friendrail';
import { dictRailScreen, setDictRailUser } from './dictrail';
import { initMenuDecorSettings, initMenuVeil } from './menuveil';
import { inLocalRoom, initLocalGames, localSend, OFFLINE_MODES } from './offline/localgames';
initMenuVeil();
import { initTips } from './tips';
initTips(); // 0.9.9.9.9.2: explanations fold behind an (i)
import { initNav } from './nav';
initNav(); // 0.9.9.9.9.3: the sidebar / the tab bar
import { initWindows } from './windows';
initWindows(); // 0.9.9.9.9.9 (round 7): one window for the whole game - its ✕ at the top right, a press outside closes it
import { initPerf } from './perf';
initPerf(); // 0.9.9.9.9.5: light effects on weaker phones
import { writeTargets, writeTemplate } from '../shared/kana';
import { initI18n, lang, setLang, tr } from './i18n';
import { idle } from './idle';
import { applyUiZoom, centerScreens } from './zoom';
import { passwordEyes } from './passeye';
import * as voice from './voice';
import { setPlayAi, initQueue, onQueue, openQueue, resetQueue, searchOnly } from './queue';
import { brushCursor } from './cursor';
import { VERSION } from '../shared/version';
import { STUDY_LOCK, isBookId, isSwordId, weaponOf } from '../shared/progress';
import { arena, arenaLook, arenaTyping, arenaQuality, arenaScreen, arenaSupported, hasWebgl, preloadArena, primeArena, setArenaBackground, setArenaQuality, type ArenaQuality } from './arena';
import { LEVELS, MODE_LABEL, type ClientMessage, type DrawnChar, type GameMode, type Level, type PlayerId, type PlayerView, type PublicProfile, type PublicUser, type ServerMessage } from '../shared/protocol';
import { api, ApiError, getToken, setToken, type Friend, type Profile } from './api';
import * as audio from './audio';
import { getTimePref, paintBackground, resolveTime, setWeatherPref, untilNextStep, weatherPref, type Weather } from './backgrounds';
import { safetyRow, setPlayerViewer, showPlayer } from './playerview';
import { claimDialog, codeDialog, emailDialog, forgotDialog } from './account';
import { initInbox, inboxLeft, inboxReconnected, inboxUser, onDm, onDmGroup, onDmRead, onDmTyping, onDmUpdate, openInbox, setInboxSocket, setInviteJoin } from './inbox';
import { onLeagueEquip } from './leagueup';
import { chatMessages, chatTyping, clearChat, deckEvent, deckInk, initDeck, renderDeck, resetDeck } from './deckui';
import { GameSocket } from './net';
import { HandwritingPad } from './pad';
import { customizeHidden, customizeProfile, onProfileChange, openCustomize, openStudy } from './study';
import * as ui from './ui';
import { openProgress } from './progressui';
import { dailyPending, openDaily } from './dailyui';
import { closeRematchAsk, initFriends, onFriendEvent, onFriendPresence, onInvite, onInviteDeclined, onRematchAsk, refreshFriendsBadge, renderLobbyInvites } from './friendsui';
import { alertsOn, pushSignedOut, registerPush, setAlerts } from './push';
import { blink, eyesForget, eyesNow } from './eyelids'; // 0.9.9.9.9.9 (round 13)
import { initReview, reviewWaits } from './review';
import { initWatch, LEAVING, liveEnded, liveStarted, mayWhileWatching, playReplay, sceneStarted, stopWatching, watching, type ReplayState } from './watch';
import { renderRankBox } from './ladder';
import { canPlay, resetPageTours, initTutorial, inTutorialBattle, lockText, setModeAccess, startTutorial, tutorialChallenge, tutorialScreen, tutorialTouring } from './tutorial';
import { askNotifyPermission } from './notify';
import { initSelects } from './selects';
import * as offline from './offline';
import { initKana, openKana, setKanaProgress } from './kanaui';
import { initMotion } from './motion';
import { initMenuCarousel } from './menucarousel';
import { initKanjiDay } from './kanjiday';
import { initLockKanji } from './lockkanji';
import { initQuizzes, quizzesProfile } from './quizzesui';
import { initGrammarQuiz } from './grammarquiz';
import { initApp, checkBuild } from './appshell';
import './dictui'; // (the dictionary page; opened from the side panel)

// 0.9.9.9.9.6 (round 6): a notification's link (?inbox=… / ?join=…) is read once, as the page starts, and taken out of
// the address at once. It stayed in until you were signed in: the back button's extra history entry, added before
// that, kept it — back to that entry, and the next reconnect opened the notification's chat again (the team's, in the
// middle of another conversation)
const startLink = (() => {
  try {
    const q = new URLSearchParams(location.search);
    const link = { inbox: q.get('inbox') ?? '', join: q.get('join') ?? '' };
    if (link.inbox || link.join) { q.delete('inbox'); q.delete('join'); const rest = q.toString(); history.replaceState(history.state, '', location.pathname + (rest ? `?${rest}` : '') + location.hash); }
    return link;
  } catch { return { inbox: '', join: '' }; }
})();

applyUiZoom(); // before anything is laid out
passwordEyes(); // 0.9.9.9.9.8 (round 2): an eye on every password field, to see what you typed
centerScreens();
initReminders();

// ── state ────────────────────────────────────────────────────────────────────
let user: PublicUser | null = null;
let profile: Profile | null = null;
// 0.9.9.9.7.4: who looks at a player's card (Block / Report), and whom they've blocked ("block:<id>" in their unlocks)
setPlayerViewer(() => (user ? {
  id: user.id, guest: !!user.guest,
  blocked: () => (profile?.unlocks ?? []).filter((x) => x.startsWith('block:')).map((x) => x.slice(6)),
  setBlocked: (ids) => { if (profile) profile = { ...profile, unlocks: [...(profile.unlocks ?? []).filter((x) => !x.startsWith('block:')), ...ids.map((i) => `block:${i}`)] }; },
} : null));
let you: PlayerId = '';
let code = '';
let mode: GameMode = 'reading';
let players: PlayerView[] = [];
let minPlayers = 2;
let challengeId = 0;
let inRoom = false;
/** 0.9.9.9.9.1: a replay rebuilding a moment — its messages go in without sounds, banners or spells flying */
let quiet = false;
/** 0.9.9.9.9.1: the results coming up after a game_over (stopped when a replay jumps back, or you leave) */
let overTimers: number[] = [];
/**
 * 0.9.9.9.9.9 (round 12, the owner: "we can add a finisher cutscene"): the last hit of a battle is played as a short scene in
 * 3D (arena3d's finisher). What comes after a battle - the results, then your XP - waits for its end; a tap or a key skips to it.
 */
let finisherUntil = 0;
const afterFinisher = new Map<number, () => void>();
/** `fn` after `ms`, or at the end of the finisher if that's later */
function afterBattle(fn: () => void, ms: number): number {
  const left = finisherUntil ? finisherUntil - performance.now() + (ms > 2000 ? ms - 2000 : 0) : 0;
  const t = window.setTimeout(() => { afterFinisher.delete(t); fn(); }, Math.max(ms, left));
  if (left > ms) afterFinisher.set(t, fn);
  return t;
}
function skipFinisher() {
  if (!afterFinisher.size || performance.now() < finisherUntil - 3600) return; // (not by the key that cast it: after its first second)
  finisherUntil = 0;
  const todo = [...afterFinisher]; afterFinisher.clear();
  todo.forEach(([t, fn], i) => { clearTimeout(t); if (i) setTimeout(fn, 100 * i); else fn(); });
}
addEventListener('pointerdown', skipFinisher);
addEventListener('keydown', (e) => { if (!e.repeat) skipFinisher(); });
function stopOver() {
  for (const t of overTimers) { clearTimeout(t); afterFinisher.delete(t); }
  overTimers = []; finisherUntil = 0;
}
/** Is this hit the one that ends the battle? (the dragon's last, or nobody left standing but one) */
function lastHit(msg: Extract<ServerMessage, { type: 'battle_update' }>): boolean {
  if (msg.event.kind !== 'hit' || mode === 'deck') return false;
  if (msg.boss) return msg.boss.hp <= 0;
  return players.length > 1 && players.filter((p) => p.hp > 0).length <= 1;
}
/** 0.9.9.9.9.1: what to do once the server says you've left the room (watch a replay) */
let afterLeft: (() => void) | null = null;
// writing (battle writing mode and Deck Duel casts)
let writing = false;
let charCount = 0;
let written: DrawnChar[] = [];

const store = {
  get(key: string) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key: string, v: string) { try { localStorage.setItem(key, v); } catch { /* ignore */ } },
};
const savedLevels = (): Level[] => {
  try {
    const raw = JSON.parse(store.get('kb:levels') ?? '[]');
    const lv = LEVELS.filter((l) => Array.isArray(raw) && raw.includes(l));
    if (ui.kanaBeginner()) return ['KANA']; // hiragana first
    return lv.length ? lv : ['N3', 'N2'];
  } catch { return ui.kanaBeginner() ? ['KANA'] : ['N3', 'N2']; }
};

// 0.9.9.9.6: a game against the AI started offline goes on when the connection comes back. The server may still
// keep a seat for you in a room from before (it hands it back on reconnecting) — that took you out of the battle
// and into that lobby. While a game here runs, the server's room messages are ignored and that seat is given up.
const NOT_ROOM = new Set(['welcome', 'auth_error', 'kicked', 'ping', 'friend', 'friend_presence', 'invite', 'invite_declined', 'notice', 'progress']);
function fromServer(m: ServerMessage) {
  if (inLocalRoom() && !NOT_ROOM.has(m.type)) {
    if (m.type === 'joined') toServerRaw?.({ type: 'leave' });
    return;
  }
  onMessage(m);
}
let toServerRaw: ((m: ClientMessage) => void) | null = null;
let wasDown = false;
const socket = new GameSocket(fromServer, (s) => {
  netState = s;
  if (s === 'online') {
    lastWhere = ''; tellWhere();
    // 0.9.9.9.7: back after the connection was lost (a sleeping server waking up, the app back from the background):
    // what came in meanwhile — messages, the badge, the profile — is fetched again (it stayed empty until a restart)
    if (wasDown && user) { void refreshProfile(); inboxReconnected(); }
    wasDown = false;
  } else if (s === 'reconnecting' || s === 'stopped') wasDown = true;
  if (s === 'reconnecting') void offline.probe();
  showNetStatus();
});
// 0.9.9.8.2: offline (or in a room made offline), games against the AI run in the app — see offline/localgames.ts
initLocalGames((m) => onMessage(m));
{
  const toServer = socket.send.bind(socket);
  toServerRaw = toServer;
  socket.send = (m: ClientMessage) => {
    // 0.9.9.9.9: watching (a friend's game, a replay): nothing that acts on a game goes out; leaving leaves the watching
    if (watching()) { if (LEAVING.has(m.type)) { stopWatching(); return; } if (!mayWhileWatching(m.type)) return; }
    if (user && (inLocalRoom() || (offline.isOffline() && m.type !== 'pong'))) void localSend(m, { id: user.id, name: user.name ?? user.username });
    else toServer(m);
  };
}
let netState = '';
// 0.9.9.4.3: tell the server where you are outside rooms (friends see "Studying spells", not "In the menus")
let lastWhere = '';
function tellWhere() {
  if (inRoom || !user) return;
  // (0.9.9.9.9.5: a replay or a friend's game plays on the battle screen — friends see "Watching a replay")
  const w = watching();
  const where = w === 'replay' ? 'replay' : w === 'live' || songWatching() ? 'watching' : ui.currentScreen() === 'quiz' && quizMode() === 'ono' ? 'onoquiz' : ui.currentScreen() ?? '';
  if (where === lastWhere) return;
  lastWhere = where;
  socket.send({ type: 'where', screen: where });
}
{
  let t = 0;
  const mo = new MutationObserver(() => { clearTimeout(t); t = window.setTimeout(tellWhere, 300); });
  for (const el of document.querySelectorAll('.screen')) mo.observe(el, { attributes: true, attributeFilter: ['hidden', 'open'] });
}
/** 0.9.9.4: offline → a calm "Offline" pill instead of "Reconnecting…" forever */
function showNetStatus() {
  if (offline.isOffline()) ui.setNetStatus(offline.pending() ? `Offline mode · ${offline.pending()} to sync` : 'Offline mode');
  else ui.setNetStatus(netState === 'reconnecting' ? 'Reconnecting…' : null);
}

/** Who is this player on screen? You are always on the left; in boss mode the other player is your ally. */
/** the preparation's "1/2 ready": the people only — the AI is always ready and isn't counted (0.9.9.9.2) */
function prepReady(readyIds: readonly PlayerId[]) {
  const humans = players.filter((p) => !p.bot);
  ui.setReady(humans.filter((p) => readyIds.includes(p.id)).length, humans.length, readyIds.includes(you));
}
const actorOf = (id: PlayerId | 'boss'): ui.Actor => (id === 'boss' ? 'boss' : id === you ? 'me' : mode === 'boss' ? `ally:${id}` : 'opp');
const nameOf = (id: PlayerId) => players.find((p) => p.id === id)?.name ?? 'Someone';

// Music only in menus (not during study phase, battles or the deck duel).
// battle theme while playing (study phase, battle, Deck Duel); the calm theme returns on the results screen and in menus
const GAME_SCREENS = new Set(['prep', 'battle', 'deck']);
let lastScreen = '';
ui.onScreen((s) => {
  // (0.9.9.9.9.7 round 6, the owner: the game's own music kept playing over Song lyrics' song)
  audio.setScene(s === 'songs' ? 'silent' : GAME_SCREENS.has(s) ? 'game' : 'menu');
  audio.setMusicCalm(s === 'grammar' || s === 'clash'); // (0.9.9.9.9.9 round 10: lower where sentences are read out)
  arenaScreen(s); // the 3D arena on battle screens
  if (s !== 'customize') customizeHidden(); // its little 3D preview stops drawing
  // the mode's name at the very top while playing
  const title = ui.$('modeTitle');
  title.hidden = !['prep', 'battle', 'deck'].includes(s);
  document.body.classList.toggle('mode-shown', !title.hidden);
  title.classList.toggle('in-game', s === 'battle'); // the clock takes the top centre; the name sits bottom-left
  title.classList.toggle('in-deck', s === 'deck'); // Deck Duel: under your name, top-left (the Omnipotence button is bottom-left)
  // leaving the battle: let go of the answer box (it stays enabled between words so the phone keyboard stays up)
  if (s !== 'battle' && document.activeElement?.id === 'answer') (document.activeElement as HTMLElement).blur();
  if (!title.hidden) title.replaceChildren(ui.modeBadge(s === 'deck' ? 'deck' : mode), document.createTextNode(MODE_LABEL[s === 'deck' ? 'deck' : mode]));
  if (s === 'menu' && profile) void refreshProfile(); // e.g. the study lock lifts after studying
  if (s !== 'lobby') void renderLobbyInvites(false);
  if (s !== 'inbox') inboxLeft(); // 0.9.9.9.6.4: "typing…" stops, menus close
  // 0.9.9.9.6.6: leaving Messages with the phone's keyboard up: let go of the message box, and once the keyboard has
  // gone measure the page again — the menu could scroll on into empty space after Messages
  if (s !== 'inbox' && document.activeElement?.closest?.('#inbox')) (document.activeElement as HTMLElement).blur();
  if (s !== 'inbox' && lastScreen === 'inbox') setTimeout(() => {
    applyUiZoom(); centerScreens();
    const se = document.scrollingElement;
    if (se && se.scrollTop > Math.max(0, se.scrollHeight - innerHeight)) se.scrollTop = Math.max(0, se.scrollHeight - innerHeight);
    // 0.9.9.9.6.7: on a computer the menu fits the window — if the page is taller anyway, tell the admin what made it
    // so (style.css keeps it from scrolling there now; this finds the cause)
    // (0.9.9.9.9.5: and still on it — a jump with the navigation passes through the menu on its way to a long page)
    if (s === 'menu' && ui.currentScreen() === 'menu' && innerWidth >= 901 && se && se.scrollHeight > innerHeight + 40) {
      const tall = [...document.body.querySelectorAll<HTMLElement>('*')].map((e) => ({ e, b: e.getBoundingClientRect().bottom + se.scrollTop })).filter((x) => x.b > innerHeight + 40).sort((a, b) => b.b - a.b).slice(0, 5)
        .map(({ e, b }) => `${e.tagName.toLowerCase()}#${e.id}.${String(e.className).slice(0, 30)} ↓${Math.round(b)} ${getComputedStyle(e).position}${e.hidden ? ' hidden' : ''}`);
      reportLayout('Menu taller than the window after Messages', `page ${se.scrollHeight} > window ${innerHeight}\n${tall.join('\n')}`);
    }
  }, 450);
  lastScreen = s;
  railScreen(s);
  dictRailScreen(s); // 0.9.9.8: the dictionary side panel
  if (s !== 'results') closeRematchAsk(); // (a rematch card only means something there)
  if (s === 'menu' || s === 'queue') void refreshOnline();
  for (const b of document.querySelectorAll<HTMLElement>('[data-pause]')) b.hidden = !(soloVsAi && ['prep', 'battle', 'deck'].includes(s));
  if (!['prep', 'battle', 'deck'].includes(s)) setPaused(false);
  setGameKb(s === 'battle' && mode !== 'writing'); // phones: the compact battle keyboard
  tutorialScreen(s);
  if (s !== 'songs') songsLeft(); // (0.9.9.9.9.7 round 2: the song stops when you leave)
  if (s !== 'chess') chessLeft(); // (round 4: a wizard game left is no longer watchable)
  setTimeout(() => applyBackground(!GAME_SCREENS.has(s)), 0); // catch up on the cycle after a game; the arena (or not) for this screen
});

/**
 * Paint the chosen background at the chosen time of day, with its ambient sounds. "Cycle" goes
 * day → sunset → night (5 min each) with a cross-fade — but never during a game (it would distract);
 * the picture catches up once the game is over.
 */
const NO_BG_CHANGE = new Set(['prep', 'battle', 'deck']);
let shownTime = '';
function applyBackground(fade = false) {
  const bg = profile?.background ?? 'forest';
  const time = resolveTime(getTimePref());
  if (fade && NO_BG_CHANGE.has(ui.currentScreen() ?? '')) return;
  // 0.9.9.8.1: outside the games, the place without its arena (the menu has no wizards in it any more)
  paintBackground(ui.$('bg'), bg, time, fade && shownTime !== '' && shownTime !== time, !GAME_SCREENS.has(ui.currentScreen() ?? 'menu'));
  setArenaBackground(bg, time);
  shownTime = time;
  audio.setAmbience(bg, time);
}
function scheduleCycle() {
  setTimeout(() => { applyBackground(true); scheduleCycle(); }, untilNextStep() + 50);
}
scheduleCycle();

let tutorialShown = false;
let pendingJoin = '';
const rematchSeen = new Set<string>(); // who already asked for a rematch this round (the card shows once each)
let soloVsAi = false; // you are the only human in the room → Pause
/**
 * 0.9.9.9.9.9 (round 7, the owner: "if you leave a game from online match with an AI, it sends you to private lobby menu, instead
 * it should send you to the queue"): the room came from the online queue (a match found, or a bot while you wait) — leaving it
 * goes back to the queue, and its Leave button is Forfeit (results, match history)
 */
let fromQueue = false;
let writeShape = ''; // the word being written with its kanji hidden: 必ず → □ず
function applyProfile(p: Profile) {
  if (user) celebrateNew(user.id, p.unlocks); // new achievements: the celebration
  // (0.9.9.3: new unlocks — monthly rewards too — are shown by the reward box, rewards.ts)
  profile = p;
  ui.setProfile(p);
  setWordCharacter(characterOf(p.unlocks)); // (0.9.9.9.9.7 round 4: whose voice says your words)
  ui.$('kanaRow').hidden = ui.$('kanaInfo').hidden = false;
  ui.$<HTMLInputElement>('kanaMastered').checked = !ui.kanaBeginner();
  setModeAccess(p.level, user?.role === 'admin', ui.kanaBeginner());
  if (!p.tutorialDone && !tutorialShown && user && !inRoom) { tutorialShown = true; startTutorial(); }
  void dailyPending().then((open) => { ui.$('dailyBadge').hidden = !open; });
  refreshFriendsBadge();
  renderTasks(p, user?.id ?? ''); // the daily streak tasks
  // 0.9.9.9.9.9 (round 14): keys and coins at the top, the pages that show them, what arrived meanwhile
  renderPurse(p); conveneProfile(p); shopProfile(p); customizeProfile(p);
  if (user && p.tutorialDone && !inRoom) checkNews(p, () => !inRoom && !document.body.classList.contains('pulling'), applyProfile);
  quizzesProfile(p, user?.id ?? ''); // (the Quizzes screen shows today's quiz task; 0.9.9.9.5.5: and the account's records)
  setKanaProgress(p.kana); // 0.9.9.9.5: the Kana section
  if (user && !inRoom && ui.currentScreen() === 'menu') checkRewards(user.id, p, user.role === 'admin', applyProfile); // something new unlocked → a reward box
  if (user && p.tutorialDone && !tutorialShown && !inRoom && ui.currentScreen() === 'menu') tasksAtLogin(p);
  if (user?.role === 'admin') void refreshInboxBadge(); // new bug reports / suggestions
  // too many struggling spells waiting → the game modes are locked until you study (the server checks too)
  const locked = user?.role !== 'admin' && (p.strugglingDue ?? 0) > STUDY_LOCK;
  ui.$('menu').classList.toggle('locked', locked);
  ui.$('studyLock').hidden = !locked;
  ui.$('studyLockText').textContent = locked ? `${p.strugglingDue} struggling spells are waiting. Study them down to ${STUDY_LOCK} to unlock the game modes.` : '';
  applyBackground();
  preloadArena();
}
onProfileChange(applyProfile);
onTaskDone.cb = applyProfile;
onTaskClaim(applyProfile); // (round 14)
tasksChanged.cb = () => void refreshProfile(); // (0.9.9.9.9.9 round 5: the daily challenge, a grammar lesson)
initTasks();
taskActions.learn = () => (ui.kanaBeginner() ? openKana() : ui.$('studyBtn').click());
// 0.9.9.9.9.9 (round 4, the owner: "When you press on quiz's go from daily streak task window it starts jlpt quiz for you, it should
// send you to quizzes menu instead"): any quiz counts, so the task opens the Quizzes screen to pick one
taskActions.quiz = () => ui.$('quizzesBtn').click();
taskActions.daily = () => ui.$('dailyBtn').click();
taskActions.passage = () => ui.$('passageBtn').click();
taskActions.practice = () => ui.$('quizzesBtn').click(); // (0.9.9.9.6.9: Today's quiz step)
taskActions.grammar = () => ui.$('grammarBtn').click(); // (0.9.9.9.9.7 round 2)
// 0.9.9.9.6.9: a duel against the AI at your level; 0.9.9.9.9.9 (round 14): and a boss fight with three of them at your side
const aiGame = (mode: GameMode) => () => {
  if (!canPlay(mode)) { ui.toast(lockText(mode), 5000); return; }
  const lv = savedLevels();
  pendingAi = { mode, level: lv[0] ?? 'N5' };
  socket.send({ type: 'create', mode, levels: lv.length ? lv : ['N5'] });
};
taskActions.win = aiGame('reading');
taskActions.boss = aiGame('boss');
taskActions.online = () => ui.$('queueBtn').click();
taskActions.song = () => openSongs();
// 0.9.9.9.9.9 (round 14): Convene and the shop
goTo.convene = (kind) => { if (profile) openConvene(profile, applyProfile, kind); };
goTo.shop = (kind) => { if (profile) openShop(profile, applyProfile, kind); };
goTo.dailies = openTasks;
ui.$('conveneBtn').onclick = () => goTo.convene();
ui.$('shopBtn').onclick = () => goTo.shop();
ui.$('conveneBack').onclick = () => ui.show('menu');
ui.$('shopBack').onclick = () => ui.show('menu');

async function refreshProfile() {
  try { applyProfile((await api.me()).profile); } catch { /* offline: keep what we have */ }
}

// ── session lifecycle ────────────────────────────────────────────────────────
async function boot() {
  applyBackground();
  ui.setAudioButtons(audio.isRadioOn(), audio.isSfxOn());
  // 0.9.9.5.1: online but the server doesn't answer → it's probably asleep: wait for it with a progress bar
  // instead of dropping into offline mode for a minute
  // 0.9.9.7.3: the loading screen covers the first 8 s (a phone's first connection can be slow); only then is it a
  // sleeping server, and the waking-up screen takes over
  if (!offline.isOffline() && navigator.onLine && !(await serverAnswers(8000))) {
    ui.hideBootScreen(true);
    const r = await wakeServer();
    if (r === 'offline') { if (await offline.goOffline()) return void boot(); }
  }
  if (!getToken()) return showAuth();
  try {
    const { user: u, profile: p } = await api.me();
    applyProfile(p);
    signedIn(u);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 401 || e.status === 403)) { setToken(''); showAuth(e.status === 403 ? e.message : ''); return; }
    // 0.9.9.4.2: no server, but this account is saved here → straight into offline mode
    if (!offline.isOffline() && await offline.canGoOffline() && await offline.goOffline()) return void boot();
    ui.show('auth');
    const canOffline = await offline.canGoOffline();
    ui.$('authError').textContent = canOffline ? 'The server can\'t be reached right now.'
      : e instanceof ApiError && e.status === 0 ? 'No internet connection. Sign in once while online - then Study spells and more work offline too.' : 'Server unreachable - try again in a moment.';
    ui.$('playOffline').hidden = !canOffline;
  }
}
/** Does the server answer at all within `ms`? */
async function serverAnswers(ms: number): Promise<boolean> {
  // (a plain timer, not AbortSignal.timeout — older Android WebViews don't have it, and the check failed at once,
  // so the "waking up" screen showed on every start — 0.9.9.7.3)
  // 0.9.9.9.5: a quick failure (the phone's network not ready yet, a blip) is tried again until `ms` is up — one
  // failed request at start showed "Waking up the server…" while the server was wide awake
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), Math.max(500, end - Date.now()));
    try {
      const r = await fetch('/api/online', { cache: 'no-store', signal: ctl.signal });
      if (r.ok && /json/.test(r.headers.get('content-type') ?? '')) return true;
    } catch { /* not yet */ } finally { clearTimeout(t); }
    await new Promise((ok) => setTimeout(ok, 700));
  }
  return false;
}
const WAKE_KEY = 'kw:wake-secs';
/**
 * The "waking up" screen: asks the server every few seconds; the bar follows how long it took last time
 * (about a minute on a free plan). Resolves 'up', 'offline' (you chose to play offline) or 'gave-up' (2½ minutes).
 */
async function wakeServer(): Promise<'up' | 'offline' | 'gave-up'> {
  const scr = ui.$('wakeScreen'), bar = ui.$('wakeBar'), sec = ui.$('wakeSec'), off = ui.$<HTMLButtonElement>('wakeOffline');
  let est = 55;
  try { est = Math.max(15, Math.min(120, Number(localStorage.getItem(WAKE_KEY)) || 55)); } catch { /* private mode */ }
  // 0.9.9.9.9.6: a slow connection looks the same as a sleeping server — and the server is kept awake now, so a slow
  // phone connection is the likelier reason (the owner: "with a bad internet connection it shows waking up the server")
  const net = (navigator as Navigator & { connection?: { effectiveType?: string; rtt?: number; downlink?: number } }).connection;
  const slow = !!net && (/^(slow-2g|2g|3g)$/.test(net.effectiveType ?? '') || (net.rtt ?? 0) > 700 || (net.downlink ?? 10) < 0.6);
  scr.querySelector('.wake-title')!.textContent = tr(slow ? 'Slow internet - connecting…' : 'Connecting to the server…');
  scr.querySelector('.wake-why')!.textContent = tr(slow ? 'Your connection is slow right now - this can take a while.' : 'If the game has just been updated, the server takes about a minute to start.');
  scr.hidden = false;
  off.hidden = !(await offline.canGoOffline());
  const t0 = Date.now();
  const tick = window.setInterval(() => {
    const t = (Date.now() - t0) / 1000, k = t / est;
    bar.style.width = `${(k < 1 ? 92 * (1 - (1 - k) * (1 - k)) : 92 + 6 * (1 - Math.exp(-(k - 1)))).toFixed(1)}%`;
    sec.textContent = String(Math.floor(t));
  }, 250);
  let chose = false;
  const choice = new Promise<'offline'>((ok) => { off.onclick = () => { chose = true; ok('offline'); }; });
  const poll = (async (): Promise<'up' | 'gave-up'> => {
    while (Date.now() - t0 < 150_000 && !chose) {
      if (await serverAnswers(20_000)) return 'up';
      await new Promise((ok) => setTimeout(ok, 2500));
    }
    return 'gave-up';
  })();
  const r = await Promise.race([poll, choice]);
  clearInterval(tick);
  if (r === 'up') {
    try { localStorage.setItem(WAKE_KEY, String(Math.round((Date.now() - t0) / 1000))); } catch { /* private mode */ }
    bar.style.width = '100%';
    await new Promise((ok) => setTimeout(ok, 400));
  }
  scr.hidden = true;
  return r;
}

ui.$('playOffline').onclick = async () => {
  ui.$('playOffline').hidden = true;
  if (await offline.goOffline()) void boot();
  else ui.$('authError').textContent = 'Nothing saved on this device yet - sign in once while online.';
};

function signedIn(u: PublicUser) {
  user = u;
  setMentionSelf(u.id, u.username, u.name);
  remindersSignedIn();
  if (!offline.isOffline()) void offline.signedIn(u.id); // keep a copy of the account for offline use
  ui.setUser(u);
  setRailUser(true);
  setDictRailUser(true);
  setGifUser(u.id); // (0.9.9.9.9.6: their own saved GIFs on this device)
  setGrammarUser(u.id); // (0.9.9.9.9.9 round 10: and their own grammar - a guest had the last account's level)
  socket.start(getToken());
  if (!inRoom) ui.show('menu');
  if (!profile) void refreshProfile();
  else applyProfile(profile); // now that we know who you are (admin? tutorial?)
}

function showAuth(message = '') {
  ui.$('playOffline').hidden = true;
  user = null;
  profile = null;
  inRoom = false;
  ui.setUser(null);
  setRailUser(false);
  setDictRailUser(false);
  ui.setAuthTab(authTab);
  ui.show('auth');
  let left = '';
  try { left = sessionStorage.getItem('kw:auth-msg') ?? ''; sessionStorage.removeItem('kw:auth-msg'); } catch { /* private mode */ }
  ui.$('authError').textContent = message || left;
  if (!watching()) replayFromLink(); // 0.9.9.9.9: a shared replay plays without signing in
}

function logout(message = '') {
  const reminders = remindersSignedOut(); // (before the token goes)
  const push = pushSignedOut();
  setToken('');
  socket.stop();
  // 0.9.9.6: start the page afresh, so nothing of this account (study plan, story limit, stars, settings
  // from the server) carries over to the next one who signs in
  // 0.9.9.9.9.8 (round 5, the owner: "when you press log out … it takes a while to actually log out"): the page waited for the
  // server (handing back the phone's notification token: seconds on a weak connection, or with the server still waking
  // up) and showed nothing meanwhile. You're out at once now: the sign-in page shows straight away, the clean-up gets at
  // most a second (the server call is sent so that it finishes even as the page starts again), then the page reloads
  showAuth(message);
  try { sessionStorage.setItem('kw:auth-msg', message); } catch { /* private mode */ } // (showAuth used it up; for after the reload)
  const cap = new Promise<void>((done) => setTimeout(done, 1000));
  void Promise.race([Promise.allSettled([reminders, push, offline.signedOut()]), cap]).finally(() => location.reload());
}

function backToMenu() {
  eyesForget(); // (round 13: left while the eyes were closing)
  if (watching()) stopWatching(); // (0.9.9.9.9.1: a replay doesn't play on behind the menu)
  stopOver();
  ui.setWatchers(0); // (0.9.9.9.9)
  inRoom = false;
  fromQueue = false;
  you = '';
  code = '';
  players = [];
  stopWriting();
  resetDeck();
  clearChat();
  ui.stopCountdown();
  if (ui.isLobbyAside()) ui.setLobbyAside(false); // (reading Messages: stay there; its back button now leads to the menu)
  else ui.show('menu');
}

// ── server messages ──────────────────────────────────────────────────────────
/** (0.9.9.9.9.9 round 13) what needs the battle on the screen: the eyes closing over the study phase don't hold it up */
const IN_BATTLE = new Set(['challenge', 'answer_result', 'battle_update', 'battle_start', 'game_over', 'prep', 'lobby']);
function onMessage(msg: ServerMessage) {
  if (IN_BATTLE.has(msg.type)) eyesNow();
  switch (msg.type) {
    case 'queue':
      onQueue(msg);
      if (msg.state === 'searching' && msg.modes?.some((m) => PRIMED.has(m))) primeMine();
      break;
    case 'ping':
      socket.send({ type: 'pong', t: msg.t });
      break;
    case 'net':
      ui.setNet(msg.rtt);
      break;
    case 'chat':
      chatMessages(msg.messages);
      break;
    case 'chat_typing':
      chatTyping(msg.id, msg.name, msg.on);
      break;
    case 'chess': // 0.9.9.9.9.6: Kanji chess with a friend
      onChessRoom(msg.room);
      break;
    case 'chess_typing': // (0.9.9.9.9.8 round 9)
      chessTyping(msg.name, msg.on);
      break;
    case 'chess_error':
      onChessError(msg.error);
      break;
    case 'chess_invite': // 0.9.9.9.9.6 (round 4): a friend asks you to a game of Kanji chess
      void onChessInvite(msg.from, msg.code);
      break;
    // 0.9.9.9.9.6 (round 4): Grammar Clash
    case 'clash':
      onClashRoom(msg.room);
      break;
    case 'clash_error':
      onClashError(msg.error);
      break;
    case 'clash_queue':
      onClashQueue(msg.on, msg.waiting, msg.ranked);
      break;
    case 'clash_invite':
      void onClashInvite(msg.from, msg.code);
      break;
    case 'dm': // 0.9.9.9.6: the messenger
      onDm(msg.message, msg.fromName, msg.muted === true);
      break;
    case 'dm_read': // 0.9.9.9.6.1: ✓ → ✓✓
      onDmRead(msg.reader);
      break;
    case 'dm_update': // 0.9.9.9.6.4: edited, deleted, reacted to
      onDmUpdate(msg.message);
      break;
    case 'dm_typing': // 0.9.9.9.6.4: "typing…"
      onDmTyping(msg.conv, msg.from, msg.name, msg.on);
      break;
    case 'dm_group': // 0.9.9.9.6.4: a group changed (or you left it)
      onDmGroup(msg.group, msg.event);
      break;
    case 'look':
      arenaLook(msg.id, msg.yaw, msg.pitch);
      break;
    case 'typing':
      arenaTyping(msg.id, msg.on);
      break;
    case 'welcome':
      chessReconnected(); // (0.9.9.9.9.6: a friend game picks up where it was; round 3: a watched one too)
      clashReconnected(); // (round 4: and a Grammar Clash)
      offline.serverSeen(); // 0.9.9.9.5: the server is there — leave offline mode now
      checkBuild(msg.build); // 0.9.9.9.6.4: an older app updates itself
      user = msg.user;
      setChessUser(msg.user.id);
      setClashUser(msg.user.id);
      setMentionSelf(msg.user.id, msg.user.username, msg.user.name);
      ui.setUser(msg.user);
      void refreshOnline(); // now this player counts too
      registerPush(msg.user.id); // 0.9.9.9.5: friends' invites reach this phone while the app is closed
      if (watchedFriend && watching() === 'live') socket.send({ type: 'watch', userId: watchedFriend }); // (0.9.9.9.9.5: back from the background)
      inboxUser(msg.user.id, msg.user.role === 'admin'); // 0.9.9.9.6: Messages (unread)
      setSongsAdmin(msg.user.role === 'admin'); // (0.9.9.9.9.7 round 3: admins time the songs)
      askEmail(); // 0.9.9.9.6.6: an account from before emails adds one, once
      setRailMe(msg.user.id); // 0.9.9.9.6.3: friends in your room: "Playing with you"
      // 0.9.9.9.7.3: back after a long while away (the app in the background) and the room has closed meanwhile: to the
      // menu, saying so (the results screen stayed up with every button dead)
      // (not a game against the AI run offline, in the app; 0.9.9.9.9.1: nor a replay — it has no seat: back from the
      // background it sent you to the menu while the replay played on, its sounds too)
      if (msg.seated === false && inRoom && !inLocalRoom() && !watching()) { backToMenu(); ui.toast('The room closed while you were away'); }
      joinFromLink();
      break;
    case 'invite_declined':
      onInviteDeclined(msg);
      break;
    case 'watching': // 0.9.9.9.9: watching a friend's game (or not any more)
      // (0.9.9.9.9.7 round 3: a friend's Kanji chess or Grammar Clash — their own screens, read-only; the game comes next)
      // (0.9.9.9.9.8: a friend singing — their song plays on the Song lyrics page, read-only)
      if (msg.on && msg.mode === 'songs') { watchSong(msg.target ?? watchedFriend, msg.name ?? '', () => { watchedFriend = ''; socket.send({ type: 'unwatch' }); unwatchSong(); }); break; }
      if (msg.on && (msg.mode === 'chess' || msg.mode === 'clash')) { (msg.mode === 'chess' ? chessSpectate : clashSpectate)(msg.target ?? watchedFriend, msg.name ?? ''); break; }
      if (msg.on) liveStarted(msg);
      else { watchedFriend = ''; liveEnded(); chessSpectate('', ''); clashSpectate('', ''); unwatchSong(); if (msg.reason) ui.toast(tr(msg.reason)); }
      break;
    case 'watch_wait': // 0.9.9.9.9.5: they're still studying — the battle opens here when it starts
      ui.toast(tr('They are studying their spells - the battle opens here when it starts ({s} s)').replace('{s}', String(Math.max(1, Math.round(msg.leftMs / 1000)))), 6000);
      break;
    case 'song_live': // 0.9.9.9.9.8: the friend you watch, singing
      songLive(msg);
      break;
    case 'watchers': // 0.9.9.9.9: how many are watching your game
      ui.setWatchers(msg.count);
      break;
    case 'auth_error':
      logout(msg.message);
      break;
    case 'kicked':
      socket.stop();
      if (/banned/i.test(msg.message)) return logout(msg.message);
      backToMenu();
      ui.setError(`${tr(msg.message)} ${tr('Refresh this page to play here.')}`); // (round 12: in Russian too)
      break;
    case 'joined':
      createDone();
      resetQueue();
      if (msg.code !== code) fromQueue = !!msg.queued || !!pendingAi; // (round 7: a new room — from the queue or not)
      you = msg.you;
      code = msg.code;
      mode = msg.mode;
      inRoom = true;
      if (ui.isLobbyAside()) ui.show('lobby'); // (a different room: its lobby)
      ui.setError('');
      break;
    case 'left':
      if (afterLeft) { const go = afterLeft; afterLeft = null; backToMenu(); go(); break; } // (0.9.9.9.9.1: left to watch a replay)
      if (watching() === 'replay') break; // (a late one: it isn't the replay's to end)
      { const toQueue = fromQueue && !pendingJoin && !pendingChallenge; backToMenu(); if (toQueue) openQueue(); } // (round 7: back to the queue it came from)
      if (pendingJoin) { socket.send({ type: 'join', code: pendingJoin, levels: savedLevels() }); pendingJoin = ''; }
      if (pendingChallenge && !pendingChallenge.sent) { pendingChallenge.sent = true; socket.send({ type: 'create', mode: pendingChallenge.mode, levels: savedLevels() }); }
      break;
    case 'notice':
      ui.toast(msg.message);
      break;
    case 'purse': // 0.9.9.9.9.9 (round 14): keys or coins arrived (an admin's gift, a month's goals)
      void refreshProfile();
      break;
    case 'friend_presence': // 0.9.9.9.5.3: a friend came online / left — the lists update now
      void refreshRail();
      onFriendPresence();
      break;
    case 'friend':
      onFriendEvent(msg);
      void refreshRail();
      break;
    case 'invite':
      onInvite(msg);
      break;
    case 'lobby':
      closeRematchAsk();
      // someone else went back to the lobby while you are still reading the results: stay, and let
      // "Back to lobby" take you there when you're ready
      if (ui.currentScreen() === 'results' && !lobbyRequested) {
        pendingLobby = msg;
        ui.$<HTMLButtonElement>('rematch').disabled = true;
        ui.$('rematchStatus').textContent = 'The room is back in its lobby - press Back to lobby when you\'re ready.';
        ui.$('resultLobby').classList.add('pulse');
        break;
      }
      lobbyRequested = false;
      pendingLobby = null;
      // a challenge from a friend's profile: the room is made — invite them right away
      if (pendingChallenge && msg.hostId === you && msg.mode === pendingChallenge.mode) {
        socket.send({ type: 'invite', friendId: pendingChallenge.friendId, challenge: true });
        ui.toast(`Challenge sent to ${pendingChallenge.name} - they get an invite to your ${MODE_LABEL[msg.mode]} room.`, 5000);
        pendingChallenge = null;
      }
      ui.$('resultLobby').classList.remove('pulse');
      players = msg.players;
      // only you against the AI (or a solo Boss run): the game can be paused
      soloVsAi = msg.players.filter((p) => !p.bot || p.ai).length === 1; // (round 7: an AI player from the queue is a player)
      forfeitLabels();
      setPaused(false);
      mode = msg.mode;
      minPlayers = msg.minPlayers;
      stopWriting();
      resetDeck();
      ui.resetWriteMisses(); // (0.9.9.9.9.9 round 7: back in the room - the next match keeps its own)
      ui.lockLobbyMode(inTutorialBattle());
      // (0.9.9.9.9.6 round 5: a chess or Grammar Clash game just ended — its result stays on screen; Back to lobby goes there)
      if ((ui.currentScreen() === 'chess' || ui.currentScreen() === 'clash') && !roomLobbyNow) { pendingRoomLobby = msg; break; }
      roomLobbyNow = false;
      ui.showLobby(code, msg.mode, msg.players, you, msg.hostId, msg.maxPlayers, msg.minPlayers, msg.open === true, msg.settings);
      // 0.9.9.9.9.9 (round 13): Rapid has no study phase to build its arena in - it is built here, once the opponent is in the room
      // (it was built as the battle began: the eyes stayed shut for 3 s, over the first word too)
      clearTimeout(rapidPrime);
      // (round 14, the owner: "whenever you start your first battle on 3d arena on high settings, it lags out hardly … happens only first
      // games": for every battle, not only Rapid - started a second into the study phase, the arena was still being built)
      if (PRIMED.has(msg.mode) && msg.players.length >= msg.minPlayers) rapidPrime = window.setTimeout(() => { if (PRIMED.has(mode) && ui.currentScreen() === 'lobby') primeArena(mode, players, you); }, msg.mode === 'rapid' ? 250 : 700);
      // 0.9.9.9.4: the room's chat, once somebody else (a person) is here — or has already written
      if (msg.players.filter((p) => !p.bot).length > 1 || ui.$('lobbyChatLog').childElementCount) ui.$('lobbyChat').hidden = false;
      void renderLobbyInvites(true, msg.players.map((p) => p.id));
      // 0.9.9.9.6.6: the AI game from the queue: the AI (a party of three against the dragon), then Ready
      if (pendingAi && msg.hostId === you && msg.mode === pendingAi.mode) {
        const bots = msg.players.filter((p) => p.bot).length;
        if (bots < (pendingAi.mode === 'boss' ? 3 : 1)) socket.send({ type: 'add_bot', level: pendingAi.level });
        else { pendingAi = null; socket.send({ type: 'lobby_ready', ready: true }); }
      }
      // the tutorial's first battle: add a beginner AI, then start
      if (inTutorialBattle() && msg.hostId === you) {
        if (msg.players.length < 2) socket.send({ type: 'add_bot', level: 'BEGINNER' });
        else socket.send({ type: 'start' });
      }
      break;
    case 'prep':
      players = msg.players;
      ui.showPrep(msg.pool, msg.durationMs, mode);
      prefetchWords(msg.pool); // (0.9.9.9.9.7 round 4: your character's recordings of these words, while you study them)
      prepReady(msg.readyIds);
      primeArena(mode, players, you); // 0.9.9.9.7.3: the arena is built while you study (its fly-in fits the 3-2-1 then)
      break;
    case 'prep_ready':
      prepReady(msg.readyIds);
      break;
    case 'battle_start':
      rematchSeen.clear(); closeRematchAsk();
      players = msg.players;
      mode = msg.mode;
      if (!quiet) audio.warmBattle(myStaff()); // (round 15)
      if (msg.resume && ui.currentScreen() === 'battle') { ui.resumeBattle(players, msg.boss, you, msg.durationMs); break; }
      pendingMissed = null;
      if (watching() !== 'live') ui.setWatchers(0); // (0.9.9.9.9: a new battle: the count comes again if anyone watches)
      {
        const at = performance.now(), start = msg;
        const go = () => ui.showBattle(start.mode, players, start.boss, you, start.countdownMs > 0 ? Math.max(1, start.countdownMs - (performance.now() - at)) : 0, start.durationMs,
          (n) => { if (!quiet) { if (n > 0) audio.sfx.tick(); else audio.sfx.go(); } });
        // 0.9.9.9.9.9 (round 13): your eyes close on the study phase and open in the battle (a replay, or a battle come back to, opens at once)
        if (!quiet && !watching() && !start.resume && start.countdownMs >= 2000 && ui.currentScreen() !== 'battle') void blink(go); else go();
      }
      break;
    case 'challenge':
      challengeId = msg.id;
      arena()?.channel(0);
      ui.showChallenge({ kanji: msg.kanji, answer: msg.answer, timeLimitMs: msg.timeLimitMs, meaning: msg.meaning, reading: msg.reading, charCount: msg.charCount, flashMs: msg.flashMs, from: msg.from, hint: msg.hint, leftMs: msg.leftMs });
      tutorialChallenge(); // 0.9.9.9.6: the first word of the tutorial's battle: the tour of the battle screen
      gameKbReset();
      sendTyping(false); // a new word: nothing typed yet
      arena()?.oppChannel(true); // a word is up: the AI's staff traces ∞, a player's only while they type (0.9.9.7.2)
      if (msg.answer === 'writing') { flashMs = msg.flashMs ?? 3500; beginWriting(msg.id, msg.kanji); }
      break;
    case 'answer_result':
      if (msg.challengeId !== challengeId) break;
      if (!msg.retry) sendTyping(false); // answered: the staff rests until the next word
      if (msg.retry) { // rapid: wrong, keep going
        ui.setFeedback(msg);
        audio.sfx.wrong();
        arena()?.fizzle('me'); // the gem shatters; typing again builds a new one
        const input = ui.$<HTMLInputElement>('answer');
        ui.setAnswerLocked(false); input.value = ''; input.focus();
        break;
      }
      ui.lockInput();
      if (mode === 'writing') ui.setCharSlots(charCount, written.map(() => ''), false, writeShape);
      ui.setFeedback(msg);
      if (quiet) break; // (0.9.9.9.9.1: a replay rebuilding a moment: the answer shows, without its sounds)
      if (msg.correct) {
        // say the word first (romaji answers at the kana level: say the kana itself), then the success chime
        const kana = /[a-z]/i.test(msg.reading) ? msg.kanji : msg.reading;
        // (0.9.9.9.8: the sound of your staff — each has its own; 0.9.9.9.9.1: the enemy's HP decides how fierce)
        lastCombo = msg.combo;
        // (0.9.9.9.9.7 round 4: in your character's own voice — its recording — when there is one)
        if (!withSwing()) void castSoundAfter(voice.speakWord(kana), msg.combo);
        else void voice.speakWord(kana); // (the sword's slash plays with the swing, a book's spell with what it does)
        if (mode !== 'deck') comboMilestone(msg.combo, profile?.unlocks); // "On Fire" / "Inferno" / "Unstoppable" right away
      } else { audio.sfx.wrong(); arena()?.fizzle('me'); }
      break;
    case 'battle_update':
      players = msg.players;
      onBattleEvent(msg);
      break;
    case 'deck_state':
      renderDeck(msg.view);
      break;
    case 'deck_event':
      deckEvent(msg.event);
      break;
    case 'deck_ink':
      deckInk(msg.castId, msg.strokes, msg.cells);
      break;
    case 'game_over': {
      if (!watching()) lastReplay = null; // (0.9.9.9.9.5: this match's replay comes with the 'progress' after this)
      rematchSeen.clear();
      pendingLobby = null; lobbyRequested = false; ui.$('resultLobby').classList.remove('pulse');
      players = msg.players;
      ui.lockInput();
      stopWriting();
      const loud = !quiet;
      if (msg.mode !== 'deck') {
        overTimers.push(window.setTimeout(() => {
          ui.renderFighters(players, you, msg.boss);
          if (msg.mode === 'boss' && msg.teamWon) ui.knockOut('boss');
          if (msg.reason !== 'forfeit') for (const p of players) if (p.hp <= 0) ui.knockOut(actorOf(p.id));
        }, 450));
      }
      if (watching() === 'replay') break; // (0.9.9.9.9.5: a replay stops on the fall — no results screen)
      overTimers.push(afterBattle(() => {
        const won = msg.mode === 'boss' ? msg.teamWon : msg.winnerId === you;
        // (0.9.9.9.9.1: a replay jumping past the end shows the results without the fanfare)
        if (loud && won) audio.sfx.win();
        else if (loud && (msg.mode === 'boss' || msg.winnerId)) audio.sfx.lose();
        resetDeck();
        ui.showResults(msg.mode, msg.players, you, msg.winnerId, msg.teamWon, msg.reason, msg.stats);
        if (lastReplay) showReplayRow(lastReplay, false); // (0.9.9.9.9.5: it usually came before the screen, which greyed it again)
        if (pendingMissed) { showMissedSave(pendingMissed); pendingMissed = null; } // the words you missed: untick to keep them out of the deck
      }, msg.reason === 'forfeit' ? 400 : 2000));
      break;
    }
    case 'paused':
      setPaused(msg.on);
      break;
    case 'progress':
      // the server's report usually arrives before the results screen is up: keep it until then
      if (msg.missed?.length) { if (ui.currentScreen() === 'results') showMissedSave(msg.missed); else pendingMissed = msg.missed; }
      lastReplay = msg.replay ?? null; showReplayRow(lastReplay, false); // 0.9.9.9.9
      afterBattle(() => { // (round 12: after the finisher)
        ui.showXp(msg.gained, msg.level, msg.levelUp);
        if (msg.rating) ui.showRating(msg.rating); // 0.9.9.9.9: a ranked match moved your rating
        if (msg.levelUp) ui.toast(`Level ${msg.level}! Check Customize for new unlocks.`, 5000);
        for (const id of msg.achievements ?? []) celebrate(id);
      }, 2100);
      void refreshProfile();
      break;
    case 'rematch_status': {
      ui.setRematchStatus(msg.votes, you, players.length, minPlayers);
      // 0.9.9.8.1: someone asked for a rematch and you haven't answered — a card like an invite
      const asker = msg.votes.find((id) => id !== you && !rematchSeen.has(id) && !players.find((p) => p.id === id)?.bot);
      for (const id of msg.votes) rematchSeen.add(id);
      if (msg.votes.includes(you) || !msg.votes.length) closeRematchAsk();
      else if (asker && ui.currentScreen() === 'results') onRematchAsk(players.find((p) => p.id === asker)?.name ?? 'Your opponent', () => ui.$('rematch').click());
      break;
    }
    case 'error':
      createDone();
      if (inRoom) { ui.$('lobbyStatus').textContent = msg.message; ui.toast(msg.message); }
      else if (ui.currentScreen() === 'queue') ui.toast(msg.message);
      else { ui.setError(msg.message); ui.show('menu'); }
      break;
  }
}

/**
 * 0.9.9.9.9.9 (round 10, the owner: "the hit sound of the staff should play the moment the branches under the arena pop up,
 * when i played the audio played a bit early"): your staff's sound came as soon as the word had been said, and a short word
 * ("byu") is said before the spell has flown across - the sound came before the vines burst out of the ground. Now it waits
 * for both: the word said, and the spell landed (whichever is later), so it is never over the word and never early. The
 * answer and the hit come in either order (Rapid sends the hit first); a hit that never comes doesn't hold it for long.
 */
let myLanding: { at: number; done: Promise<void> } = { at: -1e9, done: Promise.resolve() };
/** (round 13) a weapon heard as it strikes - a sword's slash, a book's spell - not after the word is said */
const withSwing = () => isSwordId(myStaff()) || (isBookId(myStaff()) && mode !== 'deck' && !!arena());
async function castSoundAfter(said: Promise<void>, combo: number) {
  const since = performance.now();
  const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  await said;
  for (let i = 0; i < 6 && myLanding.at < since - 500; i++) await wait(50); // (its hit, if it hasn't come yet)
  if (myLanding.at >= since - 500) await Promise.race([myLanding.done, wait(finisherUntil ? 3500 : 2000)]);
  // (round 13: a book without its spell - Deck Duel, 2D - sounds as a beam: the ball's and the pillar's are timed to what you see)
  if (!quiet && ui.currentScreen() === 'battle') audio.sfx.cast(isBookId(myStaff()) && weaponOf(myStaff()) !== 'primer' ? 'codex' : myStaff(), combo); // (round 12: not over the results, when the finisher is skipped)
}

function onBattleEvent(msg: Extract<ServerMessage, { type: 'battle_update' }>) {
  const e = msg.event;
  const render = () => ui.renderFighters(players, you, msg.boss);
  switch (e.kind) {
    case 'hit': {
      const caster = actorOf(e.playerId);
      const target = actorOf(e.targetId);
      const friendly = caster !== 'opp';
      // 0.9.9.9.9.5: a sword's slash is heard as it swings (a staff's cast sound follows the word being said)
      // (round 12: the one that ends it is the finisher, when the 3D arena can play it)
      const fin = !quiet && lastHit(msg) ? ui.finisher(caster, target, e.kanji, e.damage, !!e.crit) : null;
      if (caster === 'me' && !quiet && withSwing()) setTimeout(() => { if (ui.currentScreen() === 'battle') audio.sfx.cast(myStaff(), lastCombo); }, fin ? fin.castIn : 0); // (round 13: in the finisher, as it is cast)
      if (fin) { sceneStarted(fin.ms - 250); /* (round 14: a replay plays on to its end) */ finisherUntil = performance.now() + fin.ms; audio.sfx.finisher(); setGameKb(false); (document.activeElement as HTMLElement | null)?.blur?.(); } // (the whole screen for it: no keyboard)
      const landed = (fin ? fin.hit : ui.castSpell(caster, target, e.kanji, e.damage, friendly, !!e.crit)).then(() => {
        render(); // HP bars update when the spell lands
        if (fin) audio.sfx.finalBlow();
        else if (target === 'me') audio.sfx.hurt();
        else if (caster === 'me') audio.sfx.impact();
      });
      if (caster === 'me') myLanding = { at: performance.now(), done: landed.catch(() => {}) }; // (round 10: castSoundAfter)
      if (e.playerId !== you) ui.logLine(`${nameOf(e.playerId)} cast for ${e.damage}${e.crit ? ' (CRIT!)' : ''}${e.combo >= 2 ? ` (×${e.combo})` : ''}:`, e.kanji);
      // 0.9.9.9.5.3: a 30× combo (Godlike) — the arena trembles, and everyone in it feels it
      if (e.combo === 30) {
        ui.arenaTremble(); audio.sfx.quake();
        ui.toast(e.playerId === you ? '30× combo - the arena trembles!' : `${nameOf(e.playerId)} reached a 30× combo - the arena trembles!`);
      }
      break;
    }
    case 'miss':
      ui.fizzle(actorOf(e.playerId));
      render();
      if (e.playerId !== you) ui.logLine(`${nameOf(e.playerId)} fumbled:`, e.kanji);
      break;
    case 'claw':
      ui.clawHit(actorOf(e.playerId), e.damage);
      if (e.playerId === you) audio.sfx.claw();
      setTimeout(render, 200);
      if (e.playerId !== you) ui.logLine(`The dragon claws ${nameOf(e.playerId)} for ${e.damage}`);
      break;
    case 'breath_warning':
      ui.breathWarning(e.inMs);
      audio.sfx.inhale();
      break;
    case 'breath': {
      const immune = e.immune ?? [];
      const victims = (e.victims ? players.filter((p) => e.victims!.includes(p.id)) : players.filter((p) => !immune.includes(p.id) && p.hp > 0)).map((p) => actorOf(p.id));
      ui.breathFire(e.damage, victims, immune.map((id) => actorOf(id)));
      if (immune.includes(you)) ui.toast('You are on fire - immune to dragon breath!');
      audio.sfx.fire();
      setTimeout(render, 450);
      ui.logLine(immune.length ? `Fire breath! ${e.damage} damage - ${immune.map(nameOf).join(', ')} immune (on fire)` : `Fire breath! Everyone takes ${e.damage}`);
      break;
    }
  }
}

// ── writing (handwriting pad + Japanese keyboard) ────────────────────────────
const pad = new HandwritingPad(ui.$<HTMLCanvasElement>('pad'), () => shareInk());
let twitchAt = 0;
pad.onDraw = () => {
  shareInk();
  if (mode !== 'deck') arena()?.channel(Math.min(1, 0.45 + pad.strokeCount * 0.12));
  ui.gemBack();
  sendTyping(true);
  if (Date.now() - twitchAt > 140) { twitchAt = Date.now(); arena()?.twitch(); } // the staff moves as you write
};
/** missed words reported before the results screen opened */
let pendingMissed: import('../shared/protocol').MissedWord[] | null = null;
// 3D mouse look: the arena tells us where you look (throttled there); the other players' models turn their heads
addEventListener('kw:look', (e) => { const d = (e as CustomEvent<{ yaw: number; pitch: number }>).detail; socket.send({ type: 'look', yaw: d.yaw, pitch: d.pitch }); });
/** Deck Duel: the opponent watches your pad live (throttled, the last state always goes out). */
let inkTimer = 0, inkAt = 0;
function shareInk() {
  if (mode !== 'deck' || !writing) return;
  const send = () => { inkTimer = 0; inkAt = Date.now(); socket.send({ type: 'deck_ink', castId: challengeId, strokes: pad.ink(), cells: pad.cellCount }); };
  if (inkTimer) return;
  const wait = 120 - (Date.now() - inkAt);
  if (wait <= 0) send(); else inkTimer = window.setTimeout(send, wait);
}

function beginWriting(id: number, kanji: string) {
  challengeId = id;
  writing = true;
  charCount = writeTargets(kanji).length; // only the kanji: the kana around them are written for you
  writeShape = writeTemplate(kanji);
  // the kana that are written for you, big, beside the typing box: お□ → [お][ input ], □ず → [ input ][ず]
  const m = /^([^□]*)□+([^□]*)$/.exec(writeShape);
  const pre = m ? m[1] : '', post = m ? m[2] : writeShape.includes('□') && /[^□]/.test(writeShape) ? `(${writeShape})` : '';
  ui.$('imePre').textContent = pre; ui.$('imePre').hidden = !pre;
  ui.$('imePost').textContent = post; ui.$('imePost').hidden = !post;
  written = [];
  // write the whole word at once; the kana are already in their cells (□り□ → [ ][り][ ])
  if (writeShape.includes('□') && /[^□]/.test(writeShape)) pad.setLayout(writeShape); else pad.setCells(charCount);
  setEraser(false);
  arena()?.channel(0.35); // the staff starts to glow; brighter with every stroke
  if (mode === 'deck') ui.mountWriteArea('dkWrite');
  ui.setCharSlots(charCount, [], true, writeShape);
  const ime = ui.$<HTMLInputElement>('imeInput');
  ime.value = '';
  if (mode === 'deck') { ime.disabled = false; return; }
  // Kanji Writing: look at the kanji, then CAST! (or the look time runs out) → it vanishes, then you write
  clearTimeout(castGoTimer);
  castGoTimer = window.setTimeout(castGo, flashMs);
  ui.$('castGo').focus();
}
let castGoTimer = 0;
let flashMs = 3500;
function castGo() {
  clearTimeout(castGoTimer);
  if (!writing || ui.$('castGo').hidden) return;
  ui.startWritingStep();
  if (!isSwordId(myStaff())) arena()?.thrust(); // (0.9.9.9.9.6: a sword's thrust is the whole slash — pressing CAST! swung it)
  ui.$<HTMLInputElement>('imeInput').focus();
}
ui.$('castGo').onclick = () => castGo();

function stopWriting() {
  writing = false;
  if (mode !== 'deck') arena()?.channel(0);
  ui.lockInput();
  if (mode === 'deck') ui.hideWriteArea();
}

function submitDrawing() {
  socket.send({ type: 'write', challengeId, chars: written });
  ui.lockInput();
  writing = false;
}

ui.$('padUndo').onclick = () => pad.undo();
const setEraser = (on: boolean) => { pad.setEraser(on); ui.$('padErase').setAttribute('aria-pressed', String(on)); ui.$('padErase').classList.toggle('on', on); };
ui.$('padErase').onclick = () => setEraser(!pad.eraser);
ui.$('padClear').onclick = () => pad.clear();
// typing a reading: the staff glows a little more with each letter
// 0.9.9.7.2: the others see your staff trace ∞ only while you type or write — tell them when that starts / stops
let typingSent = false;
function sendTyping(on: boolean) { if (on !== typingSent) { typingSent = on; socket.send({ type: 'typing', on }); } }
ui.$<HTMLInputElement>('answer').addEventListener('input', (e) => { const v = (e.target as HTMLInputElement).value; sendTyping(v.length > 0); arena()?.channel(Math.min(0.8, v.length * 0.15)); arena()?.twitch(); ui.gemBack(); });
ui.$<HTMLInputElement>('imeInput').addEventListener('input', () => { sendTyping(true); arena()?.channel(0.6); arena()?.twitch(); ui.gemBack(); });
ui.$('padSkip').onclick = () => skip();
ui.$('padNext').onclick = () => {
  if (pad.strokeCount === 0) return;
  written = [pad.take()]; // the whole word; the server splits it into characters
  ui.noteInk(written[0]); // (0.9.9.9.9.6: a miss shows where the strokes went wrong)
  submitDrawing();
};
// typed kanji with a Japanese IME (the first Enter confirms the conversion, the next one sends)
for (const id of ['imeInput', 'answer']) {
  for (const ev of ['paste', 'drop'] as const) ui.$(id).addEventListener(ev, (e) => { e.preventDefault(); ui.toast('Pasting is off - write it yourself!'); });
}
ui.$<HTMLInputElement>('imeInput').addEventListener('keydown', (e) => {
  const input = e.currentTarget as HTMLInputElement;
  if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229 || input.disabled) return;
  e.stopPropagation();
  const text = input.value.trim();
  if (!text) return;
  socket.send({ type: 'answer', challengeId, text });
  ui.lockInput();
  writing = false;
});
addEventListener('keydown', (e) => {
  if (writing && !ui.$('castGo').hidden && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); castGo(); return; }
  if (!writing || e.target === ui.$('imeInput') || ui.$<HTMLButtonElement>('padNext').disabled) return;
  if (e.key === 'Enter') ui.$('padNext').click();
  else if (e.key === 'Escape') skip();
  else if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); pad.undo(); }
  else if (e.key === 'e' || e.key === 'E') setEraser(!pad.eraser);
});

// ── auth screen ──────────────────────────────────────────────────────────────
let authTab: 'login' | 'register' = 'login';
ui.$('tabLogin').onclick = () => { authTab = 'login'; ui.setAuthTab('login'); };
ui.$('tabRegister').onclick = () => { authTab = 'register'; ui.setAuthTab('register'); };
ui.$('authForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = ui.$<HTMLInputElement>('authUser').value.trim();
  const password = ui.$<HTMLInputElement>('authPass').value;
  const btn = ui.$<HTMLButtonElement>('authSubmit');
  btn.disabled = true;
  ui.$('authError').textContent = '';
  try {
    const res = authTab === 'login' ? await api.login(username, password) : await api.register(username, password, ui.$<HTMLInputElement>('authEmail').value.trim());
    setToken(res.token);
    ui.$<HTMLInputElement>('authPass').value = '';
    signedIn(res.user);
    void refreshProfile();
    // 0.9.9.9.7: a new account — the code that went to its email
    const pending = (res as { pending?: string }).pending;
    if (pending) { emailAsked = true; codeDialog({ to: pending, onDone: emailSaved, onChange: changeEmail }); }
  } catch (err) {
    ui.$('authError').textContent = err instanceof Error ? err.message : 'Something went wrong';
  } finally {
    btn.disabled = false;
  }
});
/**
 * 0.9.9.9.9.8 (round 6, the owner: "when you press log out or other important actions like deleting account and etc it
 * should ask once more if they are sure"): Log out asks first — everyone now, not only a guest (whose progress would be
 * gone: 0.9.9.9.6.9)
 */
async function askLogout() {
  const guest = !!user?.guest;
  const sure = await ui.confirmBox(guest ? 'Log out of the guest account?' : 'Log out?',
    guest ? 'You are playing as a guest. If you log out now, this progress is gone - save it first (Save progress at the top).' : 'You can sign back in any time with your login and password.', 'Log out', 'Stay', guest);
  if (sure) logout();
}
ui.$('logout').onclick = () => void askLogout();
// 0.9.9.9.9.5: delete your own account — everything in it, at once (your password; a guest has none)
ui.$('accDelete').onclick = () => {
  const d = document.createElement('dialog');
  d.className = 'friend-dialog pw-dialog';
  const f = document.createElement('form');
  const h3 = document.createElement('h3'); h3.textContent = tr('Delete my account');
  const note = document.createElement('p'); note.className = 'hint'; note.textContent = tr('Your progress, cards, match history, friends, messages and picture are removed for good. This can’t be undone.');
  const l = document.createElement('label'); l.className = 'pw-field';
  const i = document.createElement('input'); i.type = 'password'; i.autocomplete = 'current-password'; i.required = !user?.guest; i.maxLength = 72;
  l.append(tr('Your password'), i); l.hidden = !!user?.guest;
  const msg = document.createElement('p'); msg.className = 'hint pw-msg'; msg.setAttribute('role', 'status');
  const row = document.createElement('div'); row.className = 'fb-actions';
  const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'pill'; cancel.textContent = tr('Cancel'); cancel.onclick = () => d.close();
  const ok = document.createElement('button'); ok.type = 'submit'; ok.className = 'big danger'; ok.textContent = tr('Delete for good');
  row.append(cancel, ok);
  f.append(h3, note, l, msg, row);
  f.onsubmit = async (e) => {
    e.preventDefault();
    ok.disabled = true;
    // (round 6: once more — it can't be undone)
    if (!(await ui.confirmBox('Delete your account for good?', 'Your progress, decks, friends and messages are removed and can’t be brought back.', 'Delete for good', 'Keep my account'))) { ok.disabled = false; return; }
    try { await api.deleteMe(i.value); d.close(); logout(tr('Your account was deleted.')); }
    catch (err) { msg.textContent = (err as Error).message; ok.disabled = false; }
  };
  d.append(f);
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
};
// ── 0.9.9.9.6.9: guests — play at once; save the account later ──
ui.$('guestPlay').onclick = async () => {
  const btn = ui.$<HTMLButtonElement>('guestPlay');
  // 0.9.9.9.9.9 (round 15, the owner: "make the orange textbox appear as a window only after you press play now without logging in, state that clearly")
  const no = new AbortController();
  ui.$('confirmNo').addEventListener('click', () => ui.$('tabRegister').click(), { once: true, signal: no.signal });
  const play = await ui.confirmBox('You are playing as a guest', 'Your progress is deleted if you don\'t play for 7 days. To keep it, press "Save progress" in the menu: it makes this your account.', 'Play', 'Register instead', false);
  no.abort();
  if (!play) return;
  btn.disabled = true;
  ui.$('authError').textContent = '';
  try {
    const res = await api.guest();
    setToken(res.token);
    signedIn(res.user);
    void refreshProfile();
  } catch (err) {
    ui.$('authError').textContent = err instanceof Error ? err.message : 'Something went wrong';
  } finally { btn.disabled = false; }
};
function saveGuest(why?: string) {
  claimDialog({ why, onDone: (_t, u) => { user = u; ui.setUser(u); setMentionSelf(u.id, u.username, u.name); emailLabel(); ui.toast(tr('Saved - this is your account now'), 3500); } });
}
ui.$('guestSave').onclick = () => saveGuest();
ui.$('guestWarnSave').onclick = () => saveGuest(); // (0.9.9.9.9.9 round 10: the menu's guest warning)
// messages and friends need an account: a guest is offered to save it first
ui.$('inboxBtn').addEventListener('click', (e) => {
  if (!user?.guest) return;
  e.preventDefault(); e.stopImmediatePropagation();
  saveGuest(tr('Messages and friends need an account. Save your progress - it takes a moment, and everything you have done so far stays.'));
}, true);
// 0.9.9.9.6.6: "Forgot password?" — a code by email; your email (added once by older accounts, changed in your profile)
ui.$('authForgot').onclick = () => forgotDialog(ui.$<HTMLInputElement>('authUser').value.trim(), (_t, u) => { ui.$<HTMLInputElement>('authPass').value = ''; signedIn(u); void refreshProfile(); ui.toast(tr('Password changed - you are signed in'), 3500); });
let emailAsked = false, emailTimer = 0;
function emailLabel() { ui.$('emailChange').textContent = user?.email ? `${tr('Email')}: ${user.email}${user.emailVerified ? '' : ` (${tr('not confirmed')})`}` : tr('Add your email'); }
// 0.9.9.9.7: an email is confirmed with a code before it's the account's
function emailSaved(u: PublicUser) { if (user) user = { ...user, email: u.email, emailVerified: u.emailVerified }; emailLabel(); ui.toast(tr('Email confirmed'), 2500); }
function changeEmail() { emailDialog({ required: false, current: user?.email ?? null, onDone: emailSaved }); }
function askEmail() {
  clearTimeout(emailTimer);
  emailLabel();
  if (!user || user.guest || emailAsked || offline.isOffline()) return; // (0.9.9.9.6.9: a guest saves the account instead)
  // (0.9.9.9.9.7: not over the tutorial or a page tour — a new player got the email window on top of Master Fumi's
  // first card; it waits until they are done)
  // (0.9.9.9.9.9 round 14: only at the menu, and not over another window - a moment after the menu it came up over the page you had already opened)
  if (ui.currentScreen() !== 'menu' || !document.getElementById('tutorial')?.hidden || document.querySelector('.tut-spot, dialog[open]')) { emailTimer = window.setTimeout(askEmail, 4000); return; }
  // an email from before 0.9.9.9.7, never confirmed: ask (once a session) — the code goes out only if they want it
  if (user.email && !user.emailVerified) { emailAsked = true; codeDialog({ to: user.email, ask: true, onDone: emailSaved, onChange: changeEmail }); return; }
  if (user.email) return;
  emailAsked = true;
  emailDialog({ required: true, onDone: emailSaved, onLogout: () => { emailAsked = false; void askLogout(); } });
}
ui.$('emailChange').onclick = () => user?.email && !user.emailVerified ? codeDialog({ to: user.email, ask: true, onDone: emailSaved, onChange: changeEmail }) : emailDialog({ required: false, current: user?.email ?? null, onDone: emailSaved });
// 0.9.9.9.6.5: change your password (the current one first) — every other device is signed out
ui.$('pwChange').onclick = () => {
  const d = document.createElement('dialog');
  d.className = 'friend-dialog pw-dialog';
  const f = document.createElement('form');
  const field = (label: string, ac: AutoFill) => {
    const l = document.createElement('label'); l.className = 'pw-field';
    const i = document.createElement('input'); i.type = 'password'; i.autocomplete = ac; i.required = true; i.maxLength = 72;
    l.append(tr(label), i); return { l, i };
  };
  const cur = field('Current password', 'current-password'), nw = field('New password', 'new-password'), again = field('New password again', 'new-password');
  nw.i.minLength = 8; again.i.minLength = 8; // (0.9.9.9.8: 8)
  const msg = document.createElement('p'); msg.className = 'hint pw-msg'; msg.setAttribute('role', 'status');
  const note = document.createElement('p'); note.className = 'hint'; note.textContent = tr('You stay signed in here; every other device is signed out.');
  const row = document.createElement('div'); row.className = 'fb-actions';
  const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'pill'; cancel.textContent = tr('Cancel'); cancel.onclick = () => d.close();
  const ok = document.createElement('button'); ok.type = 'submit'; ok.className = 'big'; ok.textContent = tr('Change password');
  row.append(cancel, ok);
  const h3 = document.createElement('h3'); h3.textContent = tr('Change password');
  // 0.9.9.9.8: or keep the password and only sign the other devices out (a lost phone, a shared computer)
  const others = document.createElement('button'); others.type = 'button'; others.className = 'link pw-others'; others.textContent = tr('Sign out on all other devices');
  others.onclick = async () => {
    others.disabled = true;
    try { setToken((await api.signOutOthers()).token); d.close(); ui.toast(tr('Signed out on all other devices. You stay signed in here.'), 4000); }
    catch (err) { msg.textContent = (err as Error).message; others.disabled = false; }
  };
  f.append(h3, cur.l, nw.l, again.l, note, msg, row, others);
  f.onsubmit = async (e) => {
    e.preventDefault();
    if (nw.i.value !== again.i.value) { msg.textContent = tr('The new passwords don’t match'); return; }
    ok.disabled = true;
    try {
      const r = await api.changePassword(cur.i.value, nw.i.value);
      setToken(r.token);
      d.close();
      ui.toast(tr('Password changed'), 3000);
    } catch (err) { msg.textContent = (err as Error).message; ok.disabled = false; }
  };
  d.append(f);
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
  cur.i.focus();
};
// 0.9.9.6: change your nickname (the name others see; your login stays for signing in)
ui.$('ppRename').onclick = () => {
  const f = ui.$('ppRenameForm');
  f.hidden = !f.hidden;
  if (!f.hidden) { const i = ui.$<HTMLInputElement>('ppRenameInput'); i.value = user?.nickname ?? ''; i.focus(); }
};
ui.$('ppRenameForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const i = ui.$<HTMLInputElement>('ppRenameInput');
  try {
    const r = await api.setNickname(i.value);
    user = r.user;
    setMentionSelf(r.user.id, r.user.username, r.user.name);
    ui.setUser(r.user);
    ui.$('ppRenameForm').hidden = true;
    ui.toast(r.user.nickname ? `${tr('Your nickname')}: ${r.user.nickname}` : tr('Nickname cleared - others see your login'));
  } catch (err) { ui.toast((err as Error).message, 5000); }
});

// ── menu ─────────────────────────────────────────────────────────────────────
ui.$('studyLockBtn').onclick = () => void openStudy();
ui.$('create').onclick = () => { ui.setError(''); ui.show('modes'); };
// 0.9.9.8.2: Private game is a page of its own; offline, it says what still works (the AI)
ui.$('privateBtn').onclick = () => { ui.setError(''); ui.$('pvOffline').hidden = !offline.isOffline(); ui.show('private'); };
ui.$('privateBack').onclick = () => ui.show('games'); // (0.9.9.9.9.6: back to Games, where it opens from)
// 0.9.9.9.9.6 (round 2): the Games page — the online queue, private games, and the games to come
ui.$('gamesBtn').onclick = () => { ui.setError(''); ui.show('games'); };
ui.$('gamesBack').onclick = () => ui.show('menu');
for (const t of document.querySelectorAll<HTMLElement>('#games .game-tile[data-go]')) t.onclick = () => (t.dataset.go === 'chessOpen' ? openChess() : t.dataset.go === 'songsOpen' ? openSongs() : document.getElementById(t.dataset.go!)?.click());
initSongs(); // 0.9.9.9.9.7 (round 2): Song lyrics
setSongLink((m) => socket.send(m)); // (0.9.9.9.9.8: your song, live, for friends who watch)
// 0.9.9.9.9.6: Kanji chess
initChess((m) => socket.send(m));
initClash((m) => socket.send(m)); // 0.9.9.9.9.6 (round 4): Grammar Clash
ui.$('queueBtn').onclick = () => { ui.setError(''); openQueue(); };
initQueue((m) => socket.send(m), () => user?.id ?? '');
// 0.9.9.9.6.6: nobody in the queue yet → an AI game while you wait: a room of that mode, the AI in it, Ready
let pendingAi: { mode: GameMode; level: string } | null = null;
setPlayAi((m, level, levels) => {
  if (!canPlay(m)) { ui.toast(lockText(m), 5000); return; }
  pendingAi = { mode: m, level };
  ui.holdLobby(8000); // 0.9.9.9.9.8 (round 15): the AI game starts by itself — no lobby on the way
  socket.send({ type: 'create', mode: m, levels: levels.length ? levels : savedLevels() });
});
// 0.9.9.6: picking a mode shows that it's working; if the server doesn't answer (a dead connection on a phone)
// the app reconnects and asks again, and says so if that doesn't help either
let creating: { timers: number[] } | null = null;
function createDone() {
  if (!creating) return;
  creating.timers.forEach(clearTimeout);
  creating = null;
  for (const c of document.querySelectorAll<HTMLButtonElement>('.mode-card')) c.classList.remove('busy');
}
for (const card of document.querySelectorAll<HTMLButtonElement>('.mode-card')) {
  card.onclick = () => {
    const m = card.dataset.mode as GameMode;
    if (!canPlay(m)) return ui.toast(lockText(m), 5000);
    if (offline.isOffline() && !OFFLINE_MODES.includes(m)) return ui.toast(tr('This mode needs internet - offline you can play Kanji Reading, Rapid or Boss Elimination against bots.'), 5000);
    if (creating) return; // already on its way
    if (m === 'deck') askNotifyPermission(); // "your turn" while you look at another tab
    const msg: ClientMessage = { type: 'create', mode: m, levels: savedLevels() };
    card.classList.add('busy');
    creating = { timers: [] };
    socket.send(msg);
    creating.timers.push(
      window.setTimeout(() => { if (creating && ui.currentScreen() === 'modes') socket.restart(msg); }, 4000),
      window.setTimeout(() => { if (!creating) return; createDone(); if (ui.currentScreen() === 'modes') ui.toast(tr('Couldn’t reach the game server - check your connection and try again.'), 5000); }, 12_000),
    );
  };
}
// new menu pages
ui.$('dailyBtn').onclick = () => { if (user) void openDaily(user.id); };
// ── challenge a friend: make a room for the mode you picked and invite them into it ──
let pendingChallenge: { friendId: string; name: string; mode: GameMode; sent?: boolean } | null = null;
function challengeFriend(friendId: string, name: string, mode: GameMode) {
  if (!canPlay(mode)) { ui.toast(lockText(mode), 5000); return; }
  pendingChallenge = { friendId, name, mode };
  if (inRoom) socket.send({ type: 'leave' }); // the room is made once you're out of this one ('left')
  else { pendingChallenge.sent = true; socket.send({ type: 'create', mode, levels: savedLevels() }); }
}

ui.$('progressBtn').onclick = () => void openProgress(profile?.unlocks ?? [], profile?.badges ?? [], (b) => { if (profile) { profile = { ...profile, badges: b }; ui.setBadges(b); } });
/**
 * 0.9.9.9.5: "Join" on an invite notification opens the app at …/?join=CODE: once signed in, straight into that room
 * (the link is cleared first, so a reload doesn't join again).
 */
/** 0.9.9.9.9.6 (round 6): a notification's link is used once a page load — every reconnect read it again (and from a
 * chat you had opened, back to the conversation the notification was about: the team's) */
let linkDone = false;
function joinFromLink() {
  if (linkDone) return;
  linkDone = true;
  let c = '';
  // 0.9.9.9.6: a message notification tapped → that conversation
  const ib = startLink.inbox;
  if (ib) {
    if (!inRoom) void openInbox(/^(g:)?[\w-]{1,64}$/.test(ib) && ib !== '1' ? ib : undefined); // (0.9.9.9.6.4: or a group)
    return;
  }
  if (replayFromLink()) return; // 0.9.9.9.9
  c = startLink.join;
  if (!c) return;
  if (!/^[A-Za-z0-9]{4}$/.test(c)) return;
  joinRoom(c.toUpperCase());
}
function joinRoom(c: string) {
  askNotifyPermission();
  if (!inRoom) return socket.send({ type: 'join', code: c, levels: savedLevels() });
  // in another room's lobby / results: leave it, then join (when the server says we've left)
  pendingJoin = c;
  socket.send({ type: 'leave' });
}
initFriends({
  send: (m) => socket.send(m),
  join: (c) => joinRoom(c),
  inRoom: () => inRoom,
});
initSelects();
initApp({
  // a new version is ready: reload when you're on the menu (or signed out), not in a room or a study session
  canReload: () => !inRoom && ['menu', 'auth'].includes(ui.currentScreen() ?? ''),
  backOnline: () => { ui.setError(''); void refreshProfile(); },
  netStatus: showNetStatus,
});
initMotion(); // 0.9.9.9.5: buttons give and spring back, new list items slide in
initMenuCarousel(); // 0.9.9.9.5.1: the menu's cards as a carousel on computers
initKanjiDay(); // 0.9.9.9.9.8 (round 18): the kanji of the day under the cards
initQuizzes(); // 0.9.9.9.5.2: the Quizzes screen
initGrammarQuiz(); // 0.9.9.9.9.8 (round 10)
initInbox(); // 0.9.9.9.6: Messages
setInboxSocket((m) => socket.send(m)); // 0.9.9.9.6.4: "typing…"
setInviteJoin((c) => joinRoom(c), () => (inRoom && code ? code : null)); // 0.9.9.9.6.5: Join on an invite in the chat
ui.setModePicker((m) => { if (!canPlay(m)) { ui.toast(lockText(m), 5000); return; } socket.send({ type: 'set_mode', mode: m }); }); // 0.9.9.9.6.5: the host changes the room's mode
onLeagueEquip((p) => applyProfile(p)); // 0.9.9.9.6: the league-up screen's Equip buttons
onAdminSelfTest((p) => applyProfile(p)); // 0.9.9.9.6.3: the admin's test tools (streak, record)
// 0.9.9.9.8: Settings → Notifications → "Invites and messages" (on the phone app and in browsers; the tests are gone)
{
  const btn = ui.$<HTMLButtonElement>('alertsBtn');
  const draw = () => { const on = alertsOn(); btn.textContent = tr(on ? 'On' : 'Off'); btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', String(on)); };
  draw();
  btn.onclick = async () => {
    const r = await setAlerts(!alertsOn(), user?.id ?? '');
    draw();
    if (r === 'blocked') ui.toast(tr('Notifications are blocked for this game. Allow them in your phone or browser settings.'), 6000);
    else ui.toast(tr(r === 'on' ? 'Invite and message notifications on' : 'Invite and message notifications off'));
  };
}
initTutorial({
  firstBattle: () => socket.send({ type: 'create', mode: 'reading', levels: ui.kanaBeginner() ? ['KANA'] : ['KANA', 'N5'], tutorial: true }),
  kana: async (mastered) => {
    try { applyProfile((await api.setKana(mastered)).profile); } catch (e) { ui.toast((e as Error).message); }
    if (!mastered) store.set('kb:levels', JSON.stringify(['KANA']));
  },
  pause: (on) => socket.send({ type: 'pause', on }), // 0.9.9.9.6: the battle screen's tour
  skipBattle: () => { socket.send({ type: 'leave' }); }, // 0.9.9.9.9.6 (round 4): Skip the battle
  // 0.9.9.9.9.9 (round 10): after the first battle Master Fumi goes on round the menu, and asks a guest to save
  toMenu: () => ui.$('leave').click(),
  guest: () => !!user?.guest,
  saveGuest: () => saveGuest(),
});
ui.$('modesBack').onclick = () => ui.show('private');
const join = () => {
  const c = ui.$<HTMLInputElement>('joinCode').value.trim();
  if (c.length !== 4) return ui.setError('Room codes have 4 letters');
  socket.send({ type: 'join', code: c, levels: savedLevels() });
};
ui.$('join').onclick = join;
ui.$<HTMLInputElement>('joinCode').addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
ui.$('howBtn').onclick = () => ui.$<HTMLDialogElement>('howDialog').showModal();
ui.$('toursAgain').onclick = () => { resetPageTours(); ui.$<HTMLDialogElement>('howDialog').close(); ui.toast(tr('Master Fumi will show you round each page again as you open it.'), 4000); }; // 0.9.9.9.9.6 (round 6)
ui.$('studyBtn').onclick = () => {
  // 0.9.9.9.5.1: kanji words only — a かな beginner learns kana first
  if (ui.kanaBeginner()) {
    ui.toast('Master hiragana first - in Kana', 4000);
    const k = ui.$('kanaBtn');
    k.classList.remove('nudge'); void k.offsetWidth; k.classList.add('nudge');
    return;
  }
  void openStudy();
};
ui.$('quizzesBtn').onclick = () => ui.show('quizzes');
ui.$('grammarBtn').onclick = () => openGrammar(); // 0.9.9.9.9.6 (round 4)
// 0.9.9.9.9.6 (round 7): a "new" badge goes once you have opened it (Grammar's stayed, visit after visit)
{
  const seen = (k: string) => { try { return localStorage.getItem(`kw:seen:${k}`) === '1'; } catch { return false; } };
  for (const b of document.querySelectorAll<HTMLElement>('[data-new]')) {
    const k = b.dataset.new!;
    if (seen(k)) { b.hidden = true; continue; }
    b.closest('button')?.addEventListener('click', () => { try { localStorage.setItem(`kw:seen:${k}`, '1'); } catch { /* private mode */ } b.hidden = true; });
  }
}
ui.$('grammarBack').onclick = () => { const r = takeGrammarReturn(); if (r) r.back(); else ui.show('menu'); }; // (0.9.9.9.9.8: a lesson opened from Song lyrics goes back there)
ui.$('quizzesBack').onclick = () => ui.show('menu');
// 0.9.9.9.5: the Kana section (a kana mastered for the first time gives XP: the level bar follows)
ui.$('kanaBtn').onclick = () => openKana();
initKana({
  saved: async () => {
    const was = ui.kanaBeginner();
    await refreshProfile();
    // all 46 basic hiragana mastered: the server lifted the beginner lock
    if (was && !ui.kanaBeginner()) { ui.toast('All basic hiragana mastered - kanji battles unlocked!', 5000); audio.sfx.win(); }
  },
});
ui.$('studyBack').onclick = () => ui.show('menu');
// (0.9.9.9.9.5: at once — it waited for the profile from the server first, a second or so on a slow line; the menu
// refreshes the profile each time it's shown anyway)
ui.$('customizeBtn').onclick = () => { if (profile) openCustomize(profile, user?.role === 'admin', () => applyBackground(true)); };
ui.$('customizeBack').onclick = () => ui.show('menu');

// ── admin ────────────────────────────────────────────────────────────────────
async function openAdmin() {
  try {
    const { users, storage, persistent } = await api.users();
    ui.showAdmin(users, user!, { storage, persistent }, async (u) => {
      try { await api.setBanned(u.id, !u.banned); await openAdmin(); } catch (e) { ui.$('adminInfo').textContent = (e as Error).message; }
    }, async (u) => {
      const promote = u.role !== 'admin';
      if (!confirm(promote ? `Make ${u.username} an admin? They will see the Admin page (users, inbox, stats) and can ban players.` : `Remove admin from ${u.username}?`)) return;
      try { await api.setRole(u.id, promote ? 'admin' : 'user'); await openAdmin(); } catch (e) { ui.$('adminInfo').textContent = (e as Error).message; }
    }, async (u) => {
      if (!confirm(`Delete the account “${u.username}” for good? Its XP, study cards, match history and friends are deleted too. This can’t be undone.`)) return;
      try { await api.deleteUser(u.id); ui.toast(`${u.username} deleted`); await openAdmin(); } catch (e) { ui.$('adminInfo').textContent = (e as Error).message; }
    }, (u) => giveDialog({ id: u.id, name: u.username }, () => void openAdmin())); // (round 14)
  } catch (e) {
    ui.setError((e as Error).message);
  }
}
ui.$('adminBtn').onclick = () => { setAdminTab('users'); void openAdmin(); void refreshInboxBadge(); };
ui.$('adminRefresh').onclick = () => { if (adminTab() === 'users') void openAdmin(); else setAdminTab(adminTab()); };
// the Users page keeps itself up to date (who is online) while it's open
setInterval(() => { if (ui.currentScreen() === 'admin' && user?.role === 'admin' && adminTab() === 'users' && !idle()) void openAdmin(); }, 15_000);
ui.$('adminBack').onclick = () => ui.show('menu');

// ── lobby ────────────────────────────────────────────────────────────────────
// (0.9.9.9.9.9 round 12: levelbar.ts keeps at least one)
addEventListener('kw:my-levels', (e) => { const levels = (e as CustomEvent<Level[]>).detail; store.set('kb:levels', JSON.stringify(levels)); socket.send({ type: 'levels', levels }); });
addEventListener('kw:room-set', (e) => socket.send({ type: 'room_settings', ...(e as CustomEvent<Record<string, unknown>>).detail } as ClientMessage));
// 0.9.9.9.5.5: "← Leave room" asks first
ui.$('leaveLobby').onclick = async () => {
  if (inTutorialBattle() || await ui.confirmBox('Leave the room?', players.filter((p) => !p.bot).length > 1 ? 'The others stay in the lobby without you.' : 'The room closes when you leave.')) socket.send({ type: 'leave' });
};
ui.$('lobbyOpen').onclick = () => {
  const sw = ui.$<HTMLButtonElement>('lobbyOpen');
  if (sw.disabled) return;
  socket.send({ type: 'set_open', open: !sw.classList.contains('on') });
};
ui.$('start').onclick = () => socket.send({ type: 'start' });
ui.$('addBotBtn').onclick = () => socket.send({ type: 'add_bot', level: ui.$<HTMLSelectElement>('botLevel').value });
ui.$('lobbyPlayers').addEventListener('click', (e) => {
  const id = (e.target as HTMLElement).closest<HTMLElement>('[data-remove-bot]')?.dataset.removeBot;
  if (id) socket.send({ type: 'remove_bot', id });
});
ui.$('readyBtn').onclick = () => socket.send({ type: 'lobby_ready', ready: !ui.$('readyBtn').dataset.ready });
ui.$('copyCode').onclick = async () => {
  // (0.9.9.9.9.5: the label only — the button has an icon now)
  const label = ui.$('copyCode').querySelector('span') ?? ui.$('copyCode');
  try { await navigator.clipboard.writeText(code); label.textContent = 'Copied!'; } catch { label.textContent = code; }
  setTimeout(() => (label.textContent = 'Copy'), 1500);
};

// ── prep / battle ────────────────────────────────────────────────────────────
ui.$('ready').onclick = () => socket.send({ type: 'ready' });
ui.$('prepBack').onclick = () => socket.send({ type: 'back_to_lobby' });

function skip() {
  socket.send({ type: 'skip', challengeId });
  ui.lockInput();
  writing = false;
}
ui.$('skip').onclick = () => { if (!ui.answerLocked()) skip(); };

ui.$<HTMLInputElement>('answer').addEventListener('keydown', (e) => {
  const input = e.currentTarget as HTMLInputElement;
  if (ui.answerLocked()) { if (e.key === 'Enter') e.preventDefault(); return; }
  if (e.key === 'Escape' && !e.isComposing) { e.preventDefault(); return skip(); }
  // With a Japanese IME, the first Enter confirms the conversion — don't submit on that one.
  if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
  const text = input.value.trim();
  if (!text) return;
  if (ui.currentAnswerMode() === 'romaji' && !/^[a-z' -]+$/i.test(text.normalize('NFKC'))) {
    ui.setInputHint('Use romaji for hiragana spells (switch your IME off)', true);
    return; // don't burn the attempt on a format slip
  }
  socket.send({ type: 'answer', challengeId, text: input.value });
  ui.lockInput(); // one attempt per challenge (rapid re-enables it on a wrong guess)
});

// Forfeit (two taps; no blocking confirm() dialogs) → everyone goes to the results screen
// 0.9.9.8: only you in the room (against AI, or a solo Boss run): it's a Leave button — straight back to the lobby
function armForfeit(btnId: string) {
  let armed = 0;
  ui.$(btnId).onclick = () => {
    const quiet = leaveOnly(), label = quiet ? 'Leave' : 'Forfeit';
    if (Date.now() - armed < 3000) { socket.send(quiet ? { type: 'leave_game' } : { type: 'forfeit' }); return; }
    armed = Date.now();
    ui.$(btnId).textContent = quiet ? 'Tap again to leave' : 'Tap again to forfeit';
    setTimeout(() => (ui.$(btnId).textContent = label), 3000);
  };
}
/** (round 7) Leave, quietly back to the lobby: a private game against bots — one from the queue is forfeited, with results */
const leaveOnly = () => soloVsAi && !fromQueue;
function forfeitLabels() {
  for (const id of ['forfeit', 'dkForfeit']) {
    const b = ui.$(id);
    b.textContent = leaveOnly() ? 'Leave' : 'Forfeit';
    b.classList.toggle('leave', leaveOnly());
  }
}
armForfeit('forfeit');
armForfeit('dkForfeit');

// ── deck duel ────────────────────────────────────────────────────────────────
ui.$('version').textContent = `v${VERSION}`;
document.documentElement.dataset.v = VERSION;
// 3D arena switch (in the sound/settings panel)
{
  const t = ui.$<HTMLSelectElement>('arena3dMode');
  const sync = () => {
    t.value = arenaQuality();
    t.disabled = !hasWebgl(); // you can pick it while holding a phone upright: it applies once you turn it sideways
    ui.$('arena3dInfo').textContent = tr(!hasWebgl() ? 'Your browser has no WebGL - the classic 2D view is used.' // (round 12: in Russian too)
      : arenaSupported() ? 'First-person duel arena (move the mouse to look around). Low is lighter on phones and older computers; Off uses the classic 2D view.'
      : 'This screen is too small for the 3D arena - the classic 2D view is used.');
  };
  sync();
  t.onchange = () => { setArenaQuality(t.value as ArenaQuality); sync(); };
  addEventListener('kw:arena-lite', (e) => {
    const { lowRes } = (e as CustomEvent<{ lowRes: boolean }>).detail;
    ui.toast(lowRes ? '3D was slow - lowered its resolution. Settings → Graphics → 3D graphics → Off for the 2D view.' : '3D was slow on this device - switched to Low (Settings → Graphics).', 5000);
    sync();
  });
  ui.$('volBtn').addEventListener('click', sync);
}
// Phones: the compact battle keyboard, or the phone's own
{
  const sel = ui.$<HTMLSelectElement>('gameKbSel');
  ui.$('gameKbRow').hidden = !gameKbAvailable();
  sel.value = gameKbPref() ? 'game' : 'system';
  sel.onchange = () => { setGameKbPref(sel.value === 'game'); setGameKb(ui.currentScreen() === 'battle' && mode !== 'writing'); };
}
// Pause (only you against the AI): the server stops the clock; the overlay waits for Resume
function setPaused(on: boolean) {
  ui.$('pauseOverlay').hidden = !on || tutorialTouring(); // (the tutorial's tour pauses quietly)
  document.body.classList.toggle('paused', on);
  ui.setClocksPaused(on); // 0.9.9.7: the timers on screen stop too, and the arena freezes (arena3d checks the class)
}
for (const b of document.querySelectorAll<HTMLElement>('[data-pause]')) b.onclick = () => socket.send({ type: 'pause', on: true });
ui.$('resumeBtn').onclick = () => socket.send({ type: 'pause', on: false });
// "I've mastered hiragana": opens N5–N1 for a player who started as a かな beginner
ui.$<HTMLInputElement>('kanaMastered').onchange = async (e) => {
  const box = e.target as HTMLInputElement;
  try {
    applyProfile((await api.setKana(box.checked)).profile);
    ui.toast(box.checked ? 'Kanji battles unlocked - pick N5 when you queue!' : 'Back to かな only in battles.', 5000);
    if (!box.checked) store.set('kb:levels', JSON.stringify(['KANA']));
  } catch (err) { box.checked = !box.checked; ui.toast((err as Error).message); }
};
// 0.9.9.7: Theme — dark (as before) or light: light panels and buttons, dark text
// 0.9.9.9.9.8 (round 12, the owner: "turn off the light mode for now, it needs a thorough work and is not complete yet"):
// dark for everyone; the choice is gone from Settings (its styles stay for when it's finished)
{
  // 0.9.9.7.1: battles stay dark — over the 3D arena, dark text and light boxes were hard to see
  const DARK_SCREENS = new Set(['battle', 'deck']);
  let pref = 'dark';
  const apply = (t: string) => {
    pref = t;
    const light = t === 'light' && !DARK_SCREENS.has(document.body.dataset.screen ?? '');
    if (light) document.documentElement.dataset.theme = 'light'; else delete document.documentElement.dataset.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#eef0fb' : '#0b0a1c');
  };
  new MutationObserver(() => apply(pref)).observe(document.body, { attributes: true, attributeFilter: ['data-screen'] });
  apply('dark');
}
// 0.9.9.9.9.1: the menu's weather — by itself (the place and the season, every 2 hours), or the one you like
{
  const sel = ui.$<HTMLSelectElement>('weatherSel');
  sel.value = weatherPref();
  sel.onchange = () => { setWeatherPref(sel.value as Weather | 'auto'); applyBackground(); };
}
// 0.9.9.9.9.8 (round 19): the menu's magic circle and floating kanji, off unless turned on; the Android app's kanji wallpaper
initMenuDecorSettings(tr);
initLockKanji();
// Language (English / Russian): reloads the page in the new language
{
  const sel = ui.$<HTMLSelectElement>('langSel');
  sel.value = lang();
  sel.onchange = () => setLang(sel.value === 'ru' ? 'ru' : 'en');
}
// (UI size: 80% for everyone since round 12 — zoom.ts)
ui.$('pad').style.cursor = brushCursor(); // pixel hand + brush; the ink tip draws

initDeck({
  send: (m) => socket.send(m),
  me: () => you,
  beginWriting: (castId, kanji) => { mode = 'deck'; beginWriting(castId, kanji); },
  stopWriting: () => stopWriting(),
});

// ── results ──────────────────────────────────────────────────────────────────
ui.$('rematch').onclick = () => socket.send({ type: 'rematch' });
// results → back to this room's lobby (same players, pick the next mode together)
let rapidPrime = 0;
/** (0.9.9.9.9.9 round 14) the modes fought in the arena: it is built while their players gather in the room */
const PRIMED = new Set<string>(['reading', 'writing', 'rapid', 'boss']);
/** (round 14) while you wait in the queue: your arena, your hand and your weapon - all of the battle but the opponent */
function primeMine() {
  clearTimeout(rapidPrime);
  rapidPrime = window.setTimeout(() => {
    if (!user || !profile || ui.currentScreen() === 'battle') return;
    const me = { id: user.id, name: user.username, avatar: characterOf(profile.unlocks), staff: profile.staff, pose: poseOf(profile.unlocks), flame: profile.flame, bot: null } as unknown as PlayerView;
    primeArena('reading', [me], user.id);
  }, 700);
}
let lobbyRequested = false;
let pendingLobby: Extract<ServerMessage, { type: 'lobby' }> | null = null;
ui.$('resultLobby').onclick = () => {
  lobbyRequested = true;
  if (pendingLobby) { const m = pendingLobby; pendingLobby = null; onMessage(m); }
  else socket.send({ type: 'back_to_lobby' });
};
ui.$('leave').onclick = () => socket.send({ type: 'leave' });
// 0.9.9.9.9.6 (round 5): the host's settings for chess / Grammar Clash in the lobby
ui.$('roomSettings').onclick = (e) => { const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-set]'); if (b && !b.disabled) socket.send({ type: 'room_settings', ...JSON.parse(b.dataset.set!) }); };
addEventListener('kw:room-lobby', () => backToRoomLobby());
// the chess page: a room of the private game for chess, or the online queue for it
addEventListener('kw:room', (e) => { ui.show('modes'); document.querySelector<HTMLButtonElement>(`.mode-card[data-mode="${(e as CustomEvent<string>).detail}"]`)?.click(); });
addEventListener('kw:queue', (e) => searchOnly((e as CustomEvent<GameMode>).detail));
/** a chess / Grammar Clash game over: the room's lobby, held until the player presses Back to lobby */
let pendingRoomLobby: Extract<ServerMessage, { type: 'lobby' }> | null = null;
let roomLobbyNow = false;
function backToRoomLobby() {
  const m = pendingRoomLobby;
  pendingRoomLobby = null;
  roomLobbyNow = true;
  try { if (m) onMessage(m); else { ui.show('lobby'); socket.send({ type: 'back_to_lobby' }); } } finally { if (m) roomLobbyNow = false; }
}

// ── match history ────────────────────────────────────────────────────────────
async function openHistory() {
  historyTab('matches');
  ui.showHistory(null, openMatch);
  try { ui.showHistory((await api.matches()).matches, openMatch); }
  catch (err) { ui.toast((err as Error).message); ui.show('menu'); }
  void loadSaved(false);
}
// 0.9.9.9.9.5: match history's two tabs: your last matches, and the replays saved to your account
function historyTab(tab: 'matches' | 'saved' | 'chess' | 'clash') {
  for (const b of ui.$('historyTabs').querySelectorAll<HTMLElement>('button')) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
  ui.$('historyList').hidden = tab !== 'matches';
  ui.$('savedList').hidden = tab !== 'saved';
  ui.$('chessHistList').hidden = tab !== 'chess';
  ui.$('clashHistList').hidden = tab !== 'clash'; // 0.9.9.9.9.6 (round 4): your Kanji chess games
}
async function loadChessHistory() {
  showChessHistory(ui.$('chessHistList'), null);
  try { showChessHistory(ui.$('chessHistList'), (await api.chessGames()).games); }
  catch (err) { ui.toast((err as Error).message); showChessHistory(ui.$('chessHistList'), []); }
}
async function loadSaved(show: boolean) {
  if (show) ui.showSavedReplays(null, 0, () => {}, () => {});
  try {
    const r = await api.savedReplays();
    savedCache = { ids: new Set(r.saved.map((x) => x.id)), n: r.saved.length, max: r.max };
    ui.showSavedReplays(r.saved, r.max, (id) => void openReplay(id), (id) => void unsave(id));
  } catch (err) { if (show) ui.toast((err as Error).message); }
}
async function unsave(id: string) {
  if (!(await ui.confirmBox('Remove this replay?', 'It goes back to being kept for a week from its match, so it may be gone right away.', 'Remove', 'Keep'))) return;
  try {
    const r = await api.unsaveReplay(id);
    savedCache = { ids: new Set(r.saved.map((x) => x.id)), n: r.saved.length, max: r.max };
    ui.showSavedReplays(r.saved, r.max, (x) => void openReplay(x), (x) => void unsave(x));
  } catch (err) { ui.toast((err as Error).message); }
}
for (const b of ui.$('historyTabs').querySelectorAll<HTMLElement>('button')) b.onclick = () => { const t = b.dataset.tab === 'saved' ? 'saved' : b.dataset.tab === 'chess' ? 'chess' : b.dataset.tab === 'clash' ? 'clash' : 'matches'; historyTab(t); if (t === 'saved') void loadSaved(true); if (t === 'chess') void loadChessHistory(); if (t === 'clash') void loadClashHistory(); };
// 0.9.9.9.9.6 (round 7): Grammar Clash games — no replay, the rounds and the standings
async function loadClashHistory() {
  showClashHistory(ui.$('clashHistList'), null);
  try { showClashHistory(ui.$('clashHistList'), (await api.clashGames()).games); } catch (err) { ui.toast((err as Error).message); }
}
async function openMatch(id: string) {
  try {
    const m = (await api.match(id)).match;
    ui.showResults(m.mode, m.players, m.you, m.winnerId, m.teamWon, m.reason, m.stats, { history: { at: m.at } });
    showReplayRow(m.replay ?? null, true, m.you); // 0.9.9.9.9: watch it again (two weeks)
  } catch (err) { ui.toast((err as Error).message); }
}
ui.$('historyBtn').onclick = () => void openHistory();
ui.$('historyBack').onclick = () => ui.show('menu');
ui.$('resultHistoryBack').onclick = () => void openHistory();
// 0.9.9.9.9.2: ← Back on the results: out of a replay, to the match history (an old match), to the room's lobby, or to
// the menu — whichever the results were opened from (the phone's back button presses it too)
ui.$('resultBack').onclick = () => {
  if (watching()) return stopWatching();
  if (!ui.$('historyBackRow').hidden) return void openHistory();
  if (inRoom && fromQueue) return ui.$('leave').click(); // (round 7: a match from the queue: back to the queue)
  const lobby = ui.$('resultLobby');
  if (inRoom && lobby.getClientRects().length && !(lobby as HTMLButtonElement).disabled) return lobby.click();
  if (inRoom) return ui.$('leave').click();
  ui.show('menu');
};

// ── 0.9.9.9.9: replays and watching ───────────────────────────────────────────
let lastReplay: string | null = null;
/** the results' Replay tile (a fresh match: once the server says it's kept; history: kept a week, or for good if saved).
 *  0.9.9.9.9.5: the link button went (the replay itself has one — the owner: "no need for it there as well") */
function showReplayRow(id: string | null, _history: boolean, side?: string) {
  const w = ui.$<HTMLButtonElement>('replayWatch');
  if (!id) { w.hidden = true; return; }
  w.hidden = false; w.disabled = false;
  w.onclick = () => void watchSaved(id, side ?? you, ui.$('resultMode').textContent?.trim() ?? '');
}
// ── 0.9.9.9.9.5: replays are kept a week; one saved to your account stays for good (a few at most). Watching one from
// the results or history saves it first — the owner: "before you visit a replay it should make you download it (to the
// account, not the PC), and after that you can watch it". A shared link still plays for anyone. ──
let savedCache: { ids: Set<string>; n: number; max: number } | null = null;
async function savedState() {
  // (asked each time: one small request, and never another account's list after a sign-out)
  const r = await api.savedReplays(); savedCache = { ids: new Set(r.saved.map((x) => x.id)), n: r.saved.length, max: r.max };
  return savedCache;
}
async function watchSaved(id: string, side?: string, label = '') {
  if (!user) return openReplay(id, side);
  try {
    const st = await savedState();
    if (!st.ids.has(id)) {
      if (st.n >= st.max) { ui.toast(tr(`You can keep ${st.max} saved replays - remove one in Match history → Saved first`), 5000); return; }
      const ok = await ui.confirmBox('Save this replay?', `Replays are kept for a week. Saved to your account, this one stays for good, and you can watch it any time from Match history → Saved (${st.n + 1} of ${st.max}).`, 'Save and watch', 'Cancel', false);
      if (!ok) return;
      const r = await api.saveReplay(id, label);
      savedCache = { ids: new Set(r.saved.map((x) => x.id)), n: r.saved.length, max: r.max };
    }
  } catch (e) { ui.toast((e as Error).message, 5000); return; }
  return openReplay(id, side);
}
async function openReplay(id: string, side?: string) {
  try {
    const r = (await api.replay(id)).replay;
    // 0.9.9.9.9.1: from the results you're still in the room — leave it first. The replay began at once, and the
    // server's "you left" came a moment later and cleared you out of it: you were in it without your HP, as the
    // default character with the default staff, until the next message put you back.
    if (inRoom && !watching()) {
      await new Promise<void>((done) => {
        afterLeft = done;
        socket.send({ type: 'leave' });
        setTimeout(() => { if (afterLeft === done) { afterLeft = null; backToMenu(); done(); } }, 2500);
      });
    }
    playReplay(id, r, side);
  } catch (e) { ui.toast((e as Error).message, 5000); }
}
/** 0.9.9.9.9.1: a replay jumped to a moment: the battle as it stood then, built quietly */
function restoreReplay(s: ReplayState) {
  quiet = true;
  try {
    stopOver();
    ui.stopCountdown();
    onMessage(s.start); // the battle screen, the arena and the clocks as they were then
    players = s.players;
    ui.renderFighters(players, you, s.boss);
    if (mode === 'boss') for (const p of players) if (p.hp <= 0) ui.knockOut(actorOf(p.id));
    if (s.challenge) onMessage(s.challenge);
    if (s.answer) onMessage(s.answer);
    if (s.over) onMessage(s.over);
  } finally { quiet = false; }
}
/** ?replay=<id>: a shared link — it plays (signed in or not) */
function replayFromLink(): boolean {
  let id = '';
  try { id = new URLSearchParams(location.search).get('replay') ?? ''; } catch { /* no URL */ }
  if (!/^[\w-]{16}$/.test(id)) return false;
  try { history.replaceState(history.state, '', location.pathname + location.hash); } catch { /* fine */ }
  void openReplay(id);
  return true;
}
initReview({ watch: async (id, side) => { await openReplay(id, side); return !!watching(); } });
initWatch({
  feed: (m) => onMessage(m),
  restore: restoreReplay,
  // (0.9.9.9.9.9 round 13: a replay watched from a report goes back to the report)
  leave: () => { backToMenu(); if (!user) showAuth(); else if (reviewWaits()) { backToReport(); void openAdmin(); } },
  unwatch: () => { watchedFriend = ''; socket.send({ type: 'unwatch' }); },
  toast: (s) => ui.toast(s, 3000),
});
// (0.9.9.9.9.5: remembered — back from the background the connection is new, and the watching is asked for again; the
// battle stood still)
let watchedFriend = '';
/** 0.9.9.9.9.5: your weapon in this battle, and your last combo (for the sword's slash sound) */
const myStaff = () => players.find((p) => p.id === you)?.staff ?? profile?.staff;
let lastCombo = 1;
function watchFriend(id: string) { ui.hideProfileCard(); watchedFriend = id; socket.send({ type: 'watch', userId: id }); }
addEventListener('kw:screenin', (e) => { if ((e as CustomEvent<string>).detail === 'queue') void renderRankBox(); });

// ── other players' profiles: click (or Enter on) any name marked with data-profile ──
// 0.9.9.9.6: the card opens at once — a profile seen in the last minutes (or fetched while the pointer was on the
// name) is shown straight away and refreshed behind it; the friends list is the rail's (it waited for both before)
{
  let shownFor = '';
  const cache = new Map<string, { p: PublicProfile; at: number }>();
  const inflight = new Map<string, Promise<PublicProfile>>();
  const fetchProfile = (id: string) => {
    let f = inflight.get(id);
    if (!f) {
      f = api.player(id).then((r) => { cache.set(id, { p: r.profile, at: Date.now() }); return r.profile; }).finally(() => inflight.delete(id));
      inflight.set(id, f);
    }
    return f;
  };
  const friendsNow = async (): Promise<Friend[]> => {
    const k = knownFriends();
    if (k && Date.now() - k.at < 60_000) return k.friends;
    try { return (await api.friends()).friends; } catch { return k?.friends ?? []; }
  };
  // (the pointer on a name, or a finger down on it: start fetching before the click)
  const warm = (e: Event) => {
    const el = (e.target as HTMLElement | null)?.closest?.<HTMLElement>('[data-profile]');
    const id = el?.dataset.profile;
    if (!id || el?.dataset.bot || /\((?:AI|Bot) /.test(el?.textContent ?? '')) return;
    const c = cache.get(id);
    if (!c || Date.now() - c.at > 60_000) void fetchProfile(id).catch(() => {});
  };
  addEventListener('pointerover', warm, { passive: true });
  addEventListener('pointerdown', warm, { passive: true });
  const open = async (el: HTMLElement) => {
    // 0.9.9.9.6.3: "@login" in a chat we hadn't met yet — find them by their login first
    if (!el.dataset.profile && el.dataset.mention) {
      const login = el.dataset.mention;
      shownFor = '@' + login;
      ui.showProfileCard(el, 'loading');
      try {
        const p = (await api.playerByLogin(login)).profile;
        cache.set(p.id, { p, at: Date.now() });
        knowPlayer(p.id, login, p.name);
        el.dataset.profile = p.id;
        if (shownFor !== '@' + login) return; // (closed meanwhile)
        shownFor = '';
      } catch { if (shownFor === '@' + login) { ui.hideProfileCard(); shownFor = ''; ui.toast(`${tr('No such player')}: @${login}`, 2500); } return; }
    }
    const id = el.dataset.profile!;
    if (shownFor === id && !ui.$('otherPop').hidden) { ui.hideProfileCard(); shownFor = ''; return; }
    shownFor = id;
    const name = el.dataset.name ?? el.textContent ?? '';
    const bot = el.dataset.bot ?? /\((?:AI|Bot) (N\d)\)$/.exec(name)?.[1];
    if (bot) return ui.showProfileCard(el, { bot, name });
    const cached = cache.get(id);
    if (cached) show(el, id, cached.p, knownFriends()?.friends ?? []);
    else ui.showProfileCard(el, 'loading');
    try {
      const fresh = !cached || Date.now() - cached.at > 20_000;
      const [p, friends] = await Promise.all([fresh ? fetchProfile(id) : Promise.resolve(cached.p), friendsNow()]);
      if (shownFor === id && (!cached || fresh)) show(el, id, p, friends);
    } catch { if (shownFor === id && !cached) ui.showProfileCard(el, 'missing'); }
  };
  const show = (el: HTMLElement, id: string, p: PublicProfile, friends: Friend[]) => {
      const link = friends.find((f) => f.id === id);
      const relation = id === you || id === user?.id ? 'self' : link?.status === 'accepted' ? 'friend' : link?.status ?? 'none';
      if (shownFor === id) ui.showProfileCard(el, p, {
        relation,
        // (0.9.9.9.9.6: by their login — the card's name is their nickname, which the server didn't find: no request went)
        addFriend: async () => { const r = await api.addFriend(p.login ?? p.name); if (r.result === 'exists') throw new Error(tr('Already friends, or a request is waiting')); void refreshRail(); },
        accept: async () => { await api.acceptFriend(id); void refreshRail(); },
        challenge: (m) => challengeFriend(id, p.name, m),
        canChallenge: !['prep', 'battle', 'deck'].includes(ui.currentScreen() ?? ''),
        remove: async () => { await api.removeFriend(id); void refreshRail(); },
        view: () => showPlayer(p),
        safety: safetyRow(p), // (0.9.9.9.9.2: Block and Report on the card)
        // 0.9.9.9.6: Messages, at this friend
        message: link?.status === 'accepted' ? () => { ui.hideProfileCard(); void openInbox(id); } : undefined,
        // 0.9.9.9.5.5: their lobby is open (and has room): join it
        // 0.9.9.9.9: a friend in a game: watch it
        watch: link?.status === 'accepted' && link.online && /^Playing /.test(link.activity ?? '') && !/Deck Duel/.test(link.activity ?? '') && !inRoom ? () => watchFriend(id) : undefined,
        join: link?.status === 'accepted' && link.party?.code && link.party.code !== (inRoom ? code : '') && !['prep', 'battle', 'deck'].includes(ui.currentScreen() ?? '')
          ? { label: `${link.party.size}/${link.party.max}`, mode: link.party.mode, go: () => joinRoom(link.party!.code!) } : undefined,
      });
  };
  addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-profile], [data-mention]');
    if (el) { e.stopPropagation(); void open(el); return; }
    if (!ui.$('otherPop').contains(e.target as Node)) { ui.hideProfileCard(); shownFor = ''; }
  }, true);
  addEventListener('keydown', (e) => {
    const el = (e.target as HTMLElement).closest?.<HTMLElement>('[data-profile], [data-mention]');
    if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); void open(el); }
    else if (e.key === 'Escape') ui.hideProfileCard();
  });
}

// ── audio ────────────────────────────────────────────────────────────────────
ui.$('radioBtn').onclick = () => { audio.setRadio(!audio.isRadioOn()); ui.setAudioButtons(audio.isRadioOn(), audio.isSfxOn()); };
ui.$('sfxBtn').onclick = () => { audio.setSfx(!audio.isSfxOn()); ui.setAudioButtons(audio.isRadioOn(), audio.isSfxOn()); };
// profile chip → stats popover, profile picture
{
  const pop = ui.$('profilePop');
  ui.$('whoBtn').onclick = (e) => { e.stopPropagation(); pop.hidden = !pop.hidden; ui.$('whoBtn').setAttribute('aria-expanded', String(!pop.hidden)); if (!pop.hidden) void refreshProfile(); };
  addEventListener('click', (e) => { if (!pop.hidden && !pop.contains(e.target as Node) && !ui.$('whoBtn').contains(e.target as Node)) pop.hidden = true; });
  ui.$<HTMLInputElement>('picInput').onchange = async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    (e.target as HTMLInputElement).value = '';
    if (!file) return;
    try {
      const { profile } = await api.setAvatar(await squarePicture(file));
      ui.setProfile(profile);
      ui.toast('Profile picture updated');
    } catch (err) { ui.toast((err as Error).message || 'Could not use that picture'); }
  };
  ui.$('picRemove').onclick = async () => {
    if (!(await ui.confirmBox('Remove your profile picture?', 'You can add one again any time.', 'Remove', 'Keep it'))) return; // (round 6)
    try { ui.setProfile((await api.removeAvatar()).profile); } catch (err) { ui.toast((err as Error).message); }
  };
}

/** Crop to a centred square and shrink to 128×128 (WebP, or JPEG where WebP can't be encoded). */
async function squarePicture(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Please pick an image');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((ok, fail) => { img.onload = () => ok(); img.onerror = () => fail(new Error('Could not read that image')); img.src = url; });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    c.getContext('2d')!.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 128, 128);
    const webp = c.toDataURL('image/webp', 0.85);
    return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/jpeg', 0.85);
  } finally { URL.revokeObjectURL(url); }
}

// volume sliders (saved in this browser)
{
  const panel = ui.$('volPanel');
  const music = ui.$<HTMLInputElement>('musicVol'), fx = ui.$<HTMLInputElement>('sfxVol'), vo = ui.$<HTMLInputElement>('voiceVol'), sv = ui.$<HTMLInputElement>('songVol');
  ui.$('voiceGet').onclick = () => {
    if (!voice.installAndroidVoice()) { ui.$('voiceHelp').textContent = voice.voiceHelp(); ui.$('voiceGet').hidden = true; }
  };
  // back in the app after installing it: say so
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !ui.$('volPanel').closest('[hidden]')) setTimeout(show, 600); });
  const show = () => {
    const vp = voice.getVoicePrefs();
    vo.value = String(Math.round(vp.vol * 100));
    ui.$('voiceVolVal').textContent = `${vo.value}%`;
    // 0.9.9.9.5.5: the app said "no Japanese voice" even when Android's speaks Japanese; and with none, it can be downloaded
    const av = voice.androidVoice();
    const noVoice = av ? av === 'missing' : !vp.name;
    ui.$('voiceInfo').textContent = av === 'ready' ? 'Voice: Android text-to-speech (Japanese)' : !voice.voiceAvailable() ? 'This browser has no speech voice.' : vp.name ? `Voice: ${vp.name}${vp.male ? '' : ' (pitched down)'}` : 'No Japanese voice found on this device.';
    ui.$('voiceFix').hidden = !noVoice || !voice.voiceAvailable();
    ui.$('voiceGet').hidden = !av;
    ui.$('voiceHelp').textContent = av ? 'Downloads the Japanese voice for Android\'s text-to-speech (like the offline dictionary). Come back to the app when it\'s done.' : voice.voiceHelp();
    const v = audio.getVolumes();
    music.value = String(Math.round(v.music * 100)); fx.value = String(Math.round(v.sfx * 100));
    ui.$('musicVolVal').textContent = `${music.value}%`; ui.$('sfxVolVal').textContent = `${fx.value}%`;
    sv.value = String(Math.round(getSongVolume() * 100)); ui.$('songVolVal').textContent = `${sv.value}%`; // (0.9.9.9.9.8 round 15: the songs' own)
    for (const r of [music, fx, vo, sv]) r.style.setProperty('--p', `${r.value}%`); // (the filled part of the track)
    ui.setAudioButtons(audio.isRadioOn(), audio.isSfxOn());
  };
  // 0.9.9.9: Settings is a window with tabs. In a game against the AI only it pauses the game while open; with other
  // players the game goes on behind it (it can't be paused).
  let pausedBySettings = false;
  const inGame = () => GAME_SCREENS.has(ui.currentScreen() ?? '');
  const open = (on: boolean) => {
    if (panel.hidden === !on) return;
    panel.hidden = !on;
    document.body.classList.toggle('settings-open', on); // (0.9.9.9.6.2: phones stop drawing what's behind it)
    ui.$('volBtn').setAttribute('aria-expanded', String(on));
    if (on) {
      show();
      if (inGame() && soloVsAi && !document.body.classList.contains('paused')) { pausedBySettings = true; socket.send({ type: 'pause', on: true }); }
      ui.$('setPaused').hidden = !(inGame() && soloVsAi);
      (panel.querySelector<HTMLElement>('.set-tab[aria-selected="true"]'))?.focus({ preventScroll: true });
    } else if (pausedBySettings) {
      pausedBySettings = false;
      socket.send({ type: 'pause', on: false });
    }
  };
  ui.$('volBtn').onclick = (e) => { e.stopPropagation(); open(panel.hidden !== false); };
  ui.$('setClose').onclick = () => open(false);
  // the menu's Settings tile
  ui.$('menuSettingsBtn').onclick = (e) => { e.stopPropagation(); open(true); };
  for (const tab of panel.querySelectorAll<HTMLElement>('.set-tab')) {
    tab.onclick = () => {
      for (const t of panel.querySelectorAll<HTMLElement>('.set-tab')) t.setAttribute('aria-selected', String(t === tab));
      for (const sec of panel.querySelectorAll<HTMLElement>('.set-sec')) sec.hidden = sec.dataset.sec !== tab.dataset.tab;
    };
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { e.stopPropagation(); open(false); } }, true);
  music.oninput = () => { audio.setMusicVolume(Number(music.value) / 100); show(); };
  fx.oninput = () => { audio.setSfxVolume(Number(fx.value) / 100); show(); };
  fx.onchange = () => audio.previewSfx();
  vo.oninput = () => { voice.setVoiceVolume(Number(vo.value) / 100); show(); };
  vo.onchange = () => voice.say('かんじ');
  sv.oninput = () => { setSongVolume(Number(sv.value) / 100); show(); }; // (round 15: a song playing is heard at the new volume at once)
  // a tap on the dimmed backdrop closes it
  panel.addEventListener('click', (e) => { if (e.target === panel) open(false); });
}
// Browsers only allow sound after a user gesture.
const firstGesture = () => audio.unlock();
addEventListener('pointerdown', firstGesture, { once: true });
addEventListener('keydown', firstGesture, { once: true });
audio.warmMusic(); // (0.9.9.9.9.9 round 12: made ready behind the loading screen, so it comes in with the menu)

initI18n();
void boot();
setTimeout(() => ui.hideBootScreen(true), 20_000); // (never stuck behind the loading screen)
