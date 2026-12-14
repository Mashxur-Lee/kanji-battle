import * as voice from './voice';
import { zrect } from './zoom';
import { attention } from './notify';
import { CARD_COLORS, CARD_SPECS, CHARACTER_INFO, DECK_CHARACTERS, DECK_RULES, type CardColor, type DeckCardView, type DeckEvent, type DeckPlayerView, type DeckView } from '../shared/deck';
import * as audio from './audio';
import * as ui from './ui';
import type { ChatMessage } from '../shared/protocol';
import { locale, tr } from './i18n';
import { heroSvg } from './wizard';
import { arena, arenaForDeck, resetArenaDeck } from './arena';
import { flameColor } from '../shared/progress';
import { useGameKb } from './gamekb';
import { knowPlayer, mentionsMe, withMentions } from './mentions';
import { emojiPanel, insertAtCaret } from './emojis';
import { attachMentionSuggest, type Mentionable } from './mentionsuggest';
import { knownFriends } from './friendrail';

const $ = ui.$;
const COLOR_NAME: Record<CardColor, string> = { lightblue: 'Light blue', blue: 'Blue', yellow: 'Yellow', green: 'Green', red: 'Red' };

function h(tag: string, cls = '', text?: string | number): HTMLElement {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = String(text);
  return el;
}

export interface DeckHooks {
  send: (msg: { type: 'deck_character'; character: string } | { type: 'deck_pick'; cardId: string } | { type: 'deck_play'; cardId: string } | { type: 'deck_ability' } | { type: 'chat'; text: string } | { type: 'chat_typing'; on: boolean } | { type: 'back_to_lobby' } | { type: 'deck_cast_ready'; castId: number } | { type: 'deck_cast_go'; castId: number } | { type: 'answer'; challengeId: number; text: string }) => void;
  /** your player id (chat arrives before the first deck view) */
  me: () => string;
  /** It's your turn to write this card: set up the pad/IME. */
  beginWriting: (castId: number, kanji: string) => void;
  stopWriting: () => void;
}

let view: DeckView | null = null;
let hooks: DeckHooks;
let wasMyTurn = false;
let lastCastId = 0;
let writingCastId = 0;
let stuckId = '';
let otInput: HTMLInputElement | null = null; // overtime: the reading box
let inkCanvas: HTMLCanvasElement | null = null; // the opponent's pad, watched live
let inkCastId = 0;

/** Strokes from the opponent's pad (their own cast, while they write it). */
export function deckInk(castId: number, strokes: Array<Array<[number, number]>>, cells: number) {
  if (!inkCanvas || castId !== inkCastId || !inkCanvas.isConnected) return;
  if (inkCanvas.width !== 600 * cells) { inkCanvas.width = 600 * cells; inkCanvas.style.setProperty('--cols', String(cells)); }
  paintInk(inkCanvas, strokes);
}
function paintInk(cv: HTMLCanvasElement, strokes: Array<Array<[number, number]>>) {
  const ctx = cv.getContext('2d')!;
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.strokeStyle = 'rgba(60, 50, 110, .25)'; ctx.lineWidth = 3; ctx.setLineDash([18, 14]);
  for (let x = 600; x < cv.width; x += 600) { ctx.beginPath(); ctx.moveTo(x, 20); ctx.lineTo(x, 580); ctx.stroke(); }
  ctx.setLineDash([]);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 20; ctx.strokeStyle = '#1b1530';
  for (const s of strokes) { ctx.beginPath(); s.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); if (s.length === 1) ctx.lineTo(s[0][0] + 1, s[0][1] + 1); ctx.stroke(); }
}

export function initDeck(hk: DeckHooks) {
  hooks = hk;
  $('dkAbility').onclick = () => {
    const me = view?.players.find((p) => p.id === view!.you);
    // the Wizard's power is passive: the button explains it instead of firing anything
    if (me?.character && CHARACTER_INFO[me.character].passive) {
      const used = [me.wizardCardsUsed ? 'cards used' : '+2 cards ready', me.wizardManaUsed ? 'mana used' : '+30 mana ready'].join(' · ');
      return ui.toast(`${CHARACTER_INFO[me.character].power} (${used})`, 6000);
    }
    hooks.send({ type: 'deck_ability' });
  };
  // the Deck Duel's chat and (0.9.9.9.4) the private room's lobby chat: one room chat, two windows
  for (const [form, field] of [['dkChatForm', 'dkChatInput'], ['lobbyChatForm', 'lobbyChatInput']] as const) {
    $(form).addEventListener('submit', (e) => {
      e.preventDefault();
      const input = $<HTMLInputElement>(field);
      const text = input.value.trim();
      if (text) hooks.send({ type: 'chat', text });
      input.value = '';
      typingOff();
    });
    // 0.9.9.9.5.5: the others see "Ann is typing…" (on at most every 1.5 s; off after 3 s without a key, or when sent)
    $(field).addEventListener('input', () => {
      const v = $<HTMLInputElement>(field).value.trim();
      if (!v) return typingOff();
      const now = Date.now();
      if (!typingSent || now - typingSent > 1500) { typingSent = now; hooks.send({ type: 'chat_typing', on: true }); }
      clearTimeout(typingIdle);
      typingIdle = window.setTimeout(typingOff, 3000);
    });
    $(field).addEventListener('blur', typingOff);
  }
  // 0.9.9.9.6.4: emoji in the room's chat, and "@" suggests your friends and the players in the room
  const pick = $('lobbyEmojiPick');
  $('lobbyEmoji').onclick = (e) => {
    e.stopPropagation();
    if (!pick.childElementCount) pick.append(emojiPanel((em) => insertAtCaret($<HTMLInputElement>('lobbyChatInput'), em)));
    pick.hidden = !pick.hidden;
  };
  document.addEventListener('pointerdown', (e) => { if (!pick.hidden && !(e.target as Element).closest('#lobbyEmojiPick, #lobbyEmoji')) pick.hidden = true; });
  $('lobbyChatForm').addEventListener('submit', () => { pick.hidden = true; });
  const roomPeople = (): Mentionable[] => {
    const out: Mentionable[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('#lobbyPlayers [data-profile]')) {
      const name = (el.dataset.name || el.textContent || '').replace(/\s*\(you\)\s*$/i, '').trim();
      if (el.dataset.profile && el.dataset.profile !== hooks.me() && name && !/\s/.test(name) && !/^ai-/.test(el.dataset.profile)) out.push({ id: el.dataset.profile, name, login: name });
    }
    for (const f of knownFriends()?.friends ?? []) if (f.status === 'accepted') out.push({ id: f.id, name: f.name ?? f.username, login: f.username, pic: f.pic ?? null });
    return out;
  };
  for (const f of ['lobbyChatInput', 'dkChatInput'] as const) attachMentionSuggest($<HTMLInputElement>(f), roomPeople);
  renderGuide($('deckGuide'));
}

// ── chat ────────────────────────────────────────────────────────────────────
let typingSent = 0;
let typingIdle = 0;
function typingOff() {
  clearTimeout(typingIdle);
  if (!typingSent) return;
  typingSent = 0;
  hooks.send({ type: 'chat_typing', on: false });
}
/** 0.9.9.9.5.5: who is typing in the chat right now (each clears itself after 5 s with no news) */
const typers = new Map<string, { name: string; timer: number }>();
export function chatTyping(id: string, name: string, on: boolean) {
  const old = typers.get(id);
  if (old) clearTimeout(old.timer);
  if (on) typers.set(id, { name, timer: window.setTimeout(() => chatTyping(id, name, false), 5000) });
  else typers.delete(id);
  renderTyping();
}
function renderTyping() {
  const names = [...typers.values()].map((x) => x.name);
  const text = tr(!names.length ? '' : names.length === 1 ? `${names[0]} is typing…` : names.length === 2 ? `${names[0]} and ${names[1]} are typing…` : 'Several people are typing…');
  for (const log of [$('dkChatLog'), $('lobbyChatLog')]) {
    let el = log.nextElementSibling as HTMLElement | null;
    if (!el?.classList.contains('chat-typing')) { el = h('div', 'chat-typing'); el.setAttribute('aria-live', 'polite'); log.after(el); }
    el.classList.toggle('on', !!text);
    if (text) { el.replaceChildren(h('span', 'ct-dots', ''), document.createTextNode(text)); el.querySelector('.ct-dots')!.append(h('i'), h('i'), h('i')); }
  }
  if (text) $('lobbyChat').hidden = false;
}
const seenChat = new Set<number>();
/** when a chat message was sent, in the player's own clock: 14:05 */
const chatTime = (at: number) => { try { return new Date(at).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
export function chatMessages(msgs: ChatMessage[]) {
  const logs = [$('dkChatLog'), $('lobbyChatLog')];
  for (const m of msgs) {
    if (seenChat.has(m.id)) continue;
    seenChat.add(m.id);
    if (m.sys) {
      // 0.9.9.9.5.5: "Ann joined the lobby" / "Ann left the lobby" — from the game, not from a player
      if (m.sys === 'leave' && typers.has(m.from)) chatTyping(m.from, m.name, false);
      for (const log of logs) {
        const line = h('div', 'chat-line sys ' + m.sys);
        line.append(h('span', 'cl-text', tr(m.sys === 'leave' ? `${m.name} left the lobby` : `${m.name} joined the lobby`)), h('time', 'cl-time', chatTime(m.at)));
        log.append(line);
      }
      $('lobbyChat').hidden = false;
      continue;
    }
    // a message came: they stopped typing
    const tp = typers.get(m.from);
    if (tp) chatTyping(m.from, tp.name, false);
    knowPlayer(m.from, m.name);
    // 0.9.9.9.6.3: "@admin" — tap it for their card; a line that names you is marked
    const forMe = m.from !== hooks.me() && mentionsMe(m.text);
    for (const log of logs) {
      const line = h('div', 'chat-line' + (m.from === hooks.me() ? ' mine' : '') + (forMe ? ' to-me' : ''));
      // 0.9.9.9.5: "Name: message" with the time on the right (the colon comes from style.css)
      const time = h('time', 'cl-time', chatTime(m.at));
      const text = h('span', 'cl-text'); text.append(withMentions(m.text)); // text nodes and spans: never HTML
      time.setAttribute('datetime', new Date(m.at).toISOString());
      line.append(h('b', '', m.from === hooks.me() ? 'You' : m.name), text, time);
      log.append(line);
    }
    if (m.from !== hooks.me() && ((view && view.phase !== 'over') || !$('lobby').hidden)) audio.sfx.message(); // (0.9.9.9.6.3: a soft chime, not the noise burst)
    // a folded chat (narrow screens) shows a dot for a new message
    const panel = logs[0].closest('.dk-panel');
    if (m.from !== hooks.me() && panel && !panel.classList.contains('open')) { const hd = panel.querySelector('h4'); if (hd && !hd.querySelector('.dk-unread')) hd.append(h('span', 'dk-unread')); }
    if (m.from !== hooks.me()) $('lobbyChat').hidden = false; // someone wrote: the lobby's chat shows
  }
  for (const log of logs) {
    while (log.children.length > 60) log.firstElementChild!.remove();
    log.scrollTop = log.scrollHeight;
  }
}
export function clearChat() { seenChat.clear(); for (const t of typers.values()) clearTimeout(t.timer); typers.clear(); renderTyping(); $('dkChatLog').replaceChildren(); $('lobbyChatLog').replaceChildren(); $('lobbyChat').hidden = true; }

// ── lobby guide ─────────────────────────────────────────────────────────────
/** The Deck Duel instructions (lobby, and the online queue's "?"). */
export const renderDeckGuide = (el: HTMLElement) => renderGuide(el);
function renderGuide(el: HTMLElement) {
  const sec = (title: string, ...kids: (Node | string)[]) => { const s = h('section', 'g-sec'); s.append(h('h4', '', title), ...kids); return s; };
  const p = (t: string) => h('p', '', t);
  const heroes = h('div', 'g-heroes');
  for (const c of DECK_CHARACTERS) {
    const row = h('div', 'g-hero');
    const av = h('div', 'g-av'); av.innerHTML = heroSvg(c, 'me');
    const txt = h('div'); txt.append(h('b', '', CHARACTER_INFO[c].name), h('span', '', CHARACTER_INFO[c].power));
    row.append(av, txt);
    heroes.append(row);
  }
  const cards = h('div', 'g-cards');
  for (const col of CARD_COLORS) {
    const spec = CARD_SPECS[col];
    const fig = h('div', 'g-card');
    fig.append(cardEl({ cardId: '', color: col }), h('span', '', `${spec.kind === 'attack' ? `${spec.amount} damage` : spec.kind === 'heal' ? `heals ${spec.amount}` : `+${spec.amount} mana`} · ${spec.cost ? `${spec.cost} mana` : 'free'}`));
    cards.append(fig);
  }
  const flow = h('ol', 'g-flow');
  // (0.9.9.9.7.4: numbered — an emoji on every step was design by emoji)
  for (const [t] of [
    ['Pick a hero (30 s).'],
    ["Coin flip, then draft: take 2 face-down cards at a time (20 s for both) until you each have 10. You see colours, not kanji. The 20 cards come from both players' All spells: 4 of each level N5–N1, 2 of them yours and 2 your opponent's (a random word of that level if someone has none)."],
    [`Your turn: ${DECK_RULES.chooseMs / 1000} s to choose a card. Its mana is paid right away - even if you then miss.`],
    [`The card flips: read its reading and meaning (up to ${DECK_RULES.castReadMs / 1000} s), then press Ready to look at the kanji.`],
    [`Press CAST! - the kanji disappears and you write it from memory (pad with eraser, or Japanese keyboard). ${DECK_RULES.castMs / 60000} minute for all three steps. Your opponent watches you write.`],
    [`Right → the spell hits / heals / gives mana, and you get ${DECK_RULES.manaRefund * 100}% of its mana back. Wrong or too slow → the card rips. Either way the correct kanji shows for ${DECK_RULES.revealMs / 1000} s.`],
    ['While your opponent plays, you can read the list of kanji in your hand (not which card is which).'],
    ['Out of cards → Round 2 draft. HP, mana and powers stay.'],
    ['Omnipotence: once per cooldown, fire your hero\'s ultimate power with the button bottom-left. While it\'s active you burn in your flame colour (Customize → Omnipotence).'],
    [`After ${DECK_RULES.matchMs / 60000} min: overtime - the cards and Omnipotence are gone and it becomes a 1v1 Rapid duel with the HP you have: random kanji (N5–N1), the first to type the reading (hiragana or romaji) hits, harder words hit harder. ${DECK_RULES.overtimeMaxMs / 60000} min, then the higher HP wins.`],
    [`Letting the clock run out without playing a card costs ${DECK_RULES.skipPenaltyHp} HP.`],
  ] as const) { const li = h('li'); li.append(h('span', 'g-ic g-num', String(flow.children.length + 1)), h('span', '', t)); flow.append(li); }
  el.replaceChildren(
    h('h3', '', 'How Deck Duel works'),
    sec('Goal', p(`Both start with ${DECK_RULES.hp} HP and ${DECK_RULES.maxMana} mana (+${DECK_RULES.manaPerTurn} each turn). Bring your opponent to 0. No mana for any of your cards = your turn is skipped (−${DECK_RULES.skipPenaltyHp} HP).`)),
    sec('Cards', cards),
    sec('A turn', flow),
    sec(`Heroes and their Omnipotence - ${DECK_RULES.abilityCost} mana, then ${DECK_RULES.abilityCooldown} turns cooldown (Goblin ${DECK_RULES.goblinCooldown})`, heroes),
    sec('Rewards', p('Win 4000 XP · draw 2500 · lose 1500 · forfeit 0 (half against bots). Every kanji of the duel joins your All spells.')),
  );
}

/** A face-down or face-up card. */
function cardEl(c: DeckCardView, opts: { big?: boolean; button?: boolean; disabled?: boolean; costFactor?: number } = {}): HTMLElement {
  const base = CARD_SPECS[c.color];
  const spec = { ...base, cost: Math.ceil(base.cost * (opts.costFactor ?? 1)) }; // Goblin's Frenzy: the second card costs more
  const el = h(opts.button ? 'button' : 'div', `dkc c-${c.color}${opts.big ? ' big' : ''}${!c.kanji && !opts.big ? ' back' : ''}`);
  if (opts.button) (el as HTMLButtonElement).disabled = !!opts.disabled;
  el.title = `${COLOR_NAME[c.color]} - ${spec.label}: ${spec.kind === 'attack' ? `${spec.amount} damage` : spec.kind === 'heal' ? `heal ${spec.amount}` : `+${spec.amount} mana`}${spec.cost ? `, costs ${spec.cost} mana` : ''}`;
  if (opts.big) return el;
  el.append(h('span', 'dkc-cost', spec.cost ? `${spec.cost}◆` : 'free'));
  if (c.kanji) {
    const k = h('span', 'dkc-k', c.kanji); k.lang = 'ja';
    const r = h('span', 'dkc-r', c.reading ?? ''); r.lang = 'ja';
    el.append(k, r);
  } else {
    el.append(h('span', 'dkc-lbl', spec.label), h('span', 'dkc-amt', spec.kind === 'attack' ? `${spec.amount}` : spec.kind === 'heal' ? `+${spec.amount}♥` : `+${spec.amount}◆`));
  }
  return el;
}

/** A hero power in use (Bulwark, Sight, Frenzy): the hero is wrapped in their combo flames. */
const powered = (p: DeckPlayerView) => !!p.character && p.character !== 'wizard' && p.abilityActive > 0;

function playerPanel(el: HTMLElement, p: DeckPlayerView, mine: boolean) {
  ui.paintFlame(el, p.flame);
  el.classList.toggle('powered', powered(p));
  arena()?.onfire(mine ? 'me' : 'opp', powered(p), flameColor(p.flame));
  const av = h('div', 'dk-av');
  av.innerHTML = p.character ? heroSvg(p.character, mine ? 'me' : 'opp', p.staff) : '';
  const name = h('div', 'dk-name');
  const nm = h('span', '', mine ? `${p.name} (you)` : p.name);
  if (!mine) ui.markProfile(nm, { id: p.id, name: p.name, bot: /\(Bot (N\d)\)$/.exec(p.name)?.[1] ?? null });
  name.append(ui.picEl(p.pic), nm);
  if (p.character) name.append(h('span', 'tag', CHARACTER_INFO[p.character].name));
  if (p.abilityActive > 0 && p.character !== 'wizard') name.append(h('span', 'tag', `${p.character === 'goblin' ? 'Frenzy' : CHARACTER_INFO[p.character!].power.split(':')[0]} ×${p.abilityActive}`));
  name.append(ui.netBars(p.id));
  const bar = (cls: string, value: number, max: number, text: string, key?: string) => {
    const b = h('div', `dkbar ${cls}`);
    const pct = Math.max(0, Math.min(1, value / max)) * 100;
    const fill = h('div', 'fill'); fill.style.width = `${pct}%`;
    if (key) ui.drainGhost(b, pct, key); // (0.9.9.9.9.6: the HP a hit takes goes white, then slides)
    b.append(fill, h('span', 'dkbar-txt', text));
    return b;
  };
  const hp = bar('hp-bar' + (p.hp / p.maxHp <= 0.25 ? ' low' : ''), p.hp, p.maxHp, `♥ ${p.hp} / ${p.maxHp}`, `dk:${p.id}`);
  const mana = bar('mana-bar', p.mana, p.maxMana, `◆ ${p.mana} / ${p.maxMana}`);
  const counts = h('div', 'dk-counts');
  counts.append(h('span', 'cc total', `${p.handSize} card${p.handSize === 1 ? '' : 's'}`));
  for (const col of Object.keys(p.handCounts) as CardColor[]) {
    if (!p.handCounts[col]) continue;
    const cc = h('span', 'cc');
    const dot = h('span', `dot dkc c-${col}`); dot.style.width = '12px'; dot.style.height = '16px'; dot.style.padding = '0';
    cc.append(dot, `×${p.handCounts[col]}`);
    counts.append(cc);
  }
  el.replaceChildren(av, name, hp, mana, counts);
}

/** Whole-screen render from the server's view of the duel. */
export function renderDeck(v: DeckView) {
  view = v;
  const me = v.players.find((p) => p.id === v.you)!;
  const opp = v.players.find((p) => p.id !== v.you)!;
  if (opp.character) arenaForDeck(v); // the 3D arena (when it's on) shows the opponent's hero
  ui.show('deck');
  playerPanel($('dkMe'), me, true);
  playerPanel($('dkOpp'), opp, false);
  const overlay = $('dkOverlay');

  if (v.phase === 'characters' || v.phase === 'draft') {
    // a new draft round can interrupt the battle: clear the board's cast, pad and turn clock first
    renderCast(v);
    ui.stopCountdown('dkTurn');
    $('dkBanner').textContent = '';
    ui.hideTimer('dkTurn', $('dkTurnTimer'));
    return v.phase === 'characters' ? renderCharacters(v, me, opp) : renderDraft(v, me);
  }
  overlay.hidden = true;

  // clocks & banner
  if (v.phase === 'overtime') {
    ui.countdown('dkMatch', v.overtimeLeft, (left) => ($('dkClock').textContent = `OT ${clock(left)}`));
  } else {
    ui.countdown('dkMatch', v.matchLeftMs, (left) => ($('dkClock').textContent = clock(left)));
  }
  const banner = $('dkBanner');
  const myTurn = v.turn?.active === v.you;
  // your turn starts: a chime, and a blinking tab / notification if you're looking elsewhere
  if (myTurn && !v.casting && !wasMyTurn && v.phase !== 'over') { audio.sfx.yourTurn(); attention('Your turn!', 'Deck Duel - choose a card'); }
  if (!myTurn) wasMyTurn = false; else if (!v.casting) wasMyTurn = true;
  banner.classList.toggle('mine', myTurn || v.phase === 'overtime');
  const deadline = v.casting?.deadlineMs ?? v.turn?.deadlineMs ?? 0;
  const label = v.phase === 'overtime'
    ? 'Overtime - Rapid duel! First to type the reading hits'
    : myTurn
      ? (v.casting ? (v.casting.stage === 'read' ? 'Your spell - read it' : v.casting.stage === 'look' ? 'Your spell - memorise the kanji' : 'Write the kanji!') : `Your turn - choose a card${v.turn!.castsLeft > 1 ? ' (Frenzy: 2 cards)' : ''}`)
      : v.casting ? `${opp.name} is casting` : `${opp.name} is choosing a card`;
  banner.textContent = label;
  // the turn clock: big, by the banner, red in the last seconds (so nobody misses their turn)
  const total = v.casting ? (v.casting.overtime ? DECK_RULES.overtimeCardMs : DECK_RULES.castMs) : DECK_RULES.chooseMs;
  if (deadline > 0 && v.phase !== 'over') ui.bigTimer('dkTurn', $('dkTurnTimer'), deadline, total, myTurn || v.phase === 'overtime' ? 6000 : 3000);
  else ui.hideTimer('dkTurn', $('dkTurnTimer'));
  $('dkTurnTimer').classList.toggle('mine', myTurn || v.phase === 'overtime');
  // the turn log counts turns: a new one each time the other player is up
  if (v.turn && v.turn.active !== feedActive) {
    feedActive = v.turn.active;
    feedTurn++;
    logFeed('turn', v.turn.active === v.you ? 'Your turn' : `${opp.name}'s turn`, v.turn.active === v.you ? 'me' : 'opp');
  }

  // hands
  const canPlay = myTurn && !v.casting && Date.now() >= revealUntil;
  $('dkHand').replaceChildren(...v.hand.map((c) => {
    const costFactor = myTurn ? v.turn!.costFactor : 1;
    const el = cardEl(c, { button: true, costFactor, disabled: !canPlay || Math.ceil(CARD_SPECS[c.color].cost * costFactor) > me.mana });
    el.onclick = () => { audio.sfx.flip(); hooks.send({ type: 'deck_play', cardId: c.cardId }); };
    return el;
  }));
  $('dkOppHand').replaceChildren(...Array.from({ length: opp.handSize }, () => h('div', 'dkc back face-down'))); // hidden: just backs

  // Omnipotence: the hero's ultimate power (button bottom left)
  const ab = $<HTMLButtonElement>('dkAbility');
  const ch = me.character;
  ab.innerHTML = ch ? heroSvg(ch, 'me', me.staff) : '';
  const cd = me.abilityCooldown;
  if (ch) {
    const label = h('span', 'ab-name');
    label.append(h('b', '', 'Omnipotence'), h('small', '', CHARACTER_INFO[ch].passive ? 'passive · tap for info' : cd > 0 ? `ready in ${cd} turn${cd === 1 ? '' : 's'}` : `${DECK_RULES.abilityCost}◆`));
    ab.append(label);
  }
  if (ch && !CHARACTER_INFO[ch].passive && cd > 0) ab.append(h('span', 'ab-cd', String(cd)));
  ab.title = ch ? CHARACTER_INFO[ch].power : '';
  ab.classList.toggle('passive', !!ch && !!CHARACTER_INFO[ch].passive);
  ab.classList.toggle('active', me.abilityActive > 0);
  ab.disabled = !ch || (!CHARACTER_INFO[ch].passive && (cd > 0 || me.mana < DECK_RULES.abilityCost || !myTurn || !!v.casting || Date.now() < revealUntil));

  // the card being cast
  renderCast(v);
  renderList(v);
}

// narrow screens: your kanji, the turn log and the chat fold open / shut (style.css 0.9.9.3.1)
document.getElementById('deck')?.addEventListener('click', (e) => {
  const head = (e.target as Element).closest('.dk-panel > h4');
  if (!head) return;
  const panel = head.parentElement!;
  panel.classList.toggle('open');
  head.querySelector('.dk-unread')?.remove();
});

/** Off-turn study list: the kanji in your hand, sorted, without colours. */
function renderList(v: DeckView) {
  const box = $('dkList');
  const head = h('h4', '', 'Your kanji');
  if (!v.deckList) {
    box.replaceChildren(head, h('p', 'hint', v.phase === 'overtime' ? 'Overtime - the cards are gone: type the readings!' : 'Hidden on your turn. While your opponent plays, the kanji in your hand show up here.'));
    return;
  }
  const ul = h('ul', 'kanji-list');
  for (const k of v.deckList) {
    const li = h('li');
    const kj = h('span', 'kl-k', k.kanji); kj.lang = 'ja';
    const rd = h('span', 'kl-r', k.reading); rd.lang = 'ja';
    li.append(kj, rd, h('span', 'kl-m', k.meaning));
    ul.append(li);
  }
  box.replaceChildren(append(head, h('small', '', ` · ${v.deckList.length}`)), h('p', 'hint', "Which card is which stays secret."), ul);
}
const append = (el: HTMLElement, ...kids: Node[]) => { el.append(...kids); return el; };

/**
 * The card being cast. Your own cast goes in three steps within one minute:
 *   1. read — the card shows its reading + meaning (15 s, or press Ready)
 *   2. look — the kanji appears; study it and press CAST!
 *   3. write — the kanji disappears and you write it (pad or Japanese keyboard)
 * The opponent watches the same card (without being able to write).
 * Overtime is a Rapid race instead: only the kanji shows, both players type its reading.
 */
let castKey = '';
function renderCast(v: DeckView) {
  const box = $('dkCast');
  const c = v.casting;
  if (!c) {
    $('deck').classList.remove('dk-mycast', 'dk-writing');
    arena()?.channel(0);
    arena()?.oppChannel(false);
    castKey = '';
    ui.stopCountdown('dkRead');
    if (writingCastId) { hooks.stopWriting(); writingCastId = 0; }
    if (Date.now() < revealUntil) return; // the correct kanji is still being shown
    box.replaceChildren();
    $('dkFeedback').replaceChildren();
    return;
  }
  revealUntil = 0;
  clearTimeout(revealTimer);
  const mine = v.phase === 'overtime' || c.ownerId === v.you;
  const key = `${c.castId}:${c.stage}:${c.card.kanji ? 1 : 0}`;
  if (key !== castKey) {
    const fresh = c.castId !== lastCastId;
    lastCastId = c.castId;
    castKey = key;
    const card = cardEl(c.card, { big: true });
    if (!fresh) card.style.animation = 'none'; // only flip in once
    const top = h('div', 'dkc-half');
    const shown = c.card.kanji ?? '？'.repeat(Math.min(c.chars, 3));
    const k = h('span', `dkc-k l${Math.min(4, [...shown].length)}` + (c.card.kanji ? '' : ' unknown'), shown); k.lang = 'ja';
    top.append(k);
    const bottom = h('div', 'dkc-half bottom');
    if (c.overtime) bottom.append(h('span', 'dkc-r', c.rapid ? c.rapid.level : ''), h('span', 'dkc-m', c.rapid ? `Reading? · ${c.rapid.damage} damage` : 'Reading?'));
    else {
      const r = h('span', 'dkc-r', c.card.reading ?? ''); r.lang = 'ja';
      bottom.append(r, h('span', 'dkc-m', c.card.meaning ?? ''));
    }
    card.append(top, bottom);
    const actions = h('div', 'cast-actions');
    otInput = null;
    if (!c.overtime) useGameKb(null);
    if (c.overtime) {
      ui.stopCountdown('dkRead');
      const input = h('input', 'ot-input') as HTMLInputElement;
      input.lang = 'ja';
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.placeholder = c.answer === 'romaji' ? 'Type it in romaji…' : 'Reading (kana or romaji)…';
      input.addEventListener('input', () => arena()?.twitch());
      input.addEventListener('keydown', (e) => {
        // with a Japanese IME the first Enter confirms the conversion — don't send on that one
        if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
        e.preventDefault();
        const text = input.value.trim();
        if (text) hooks.send({ type: 'answer', challengeId: c.castId, text });
      });
      otInput = input;
      setTimeout(() => useGameKb(input), 0); // 0.9.9.7: phones: the game keyboard
      actions.append(input, h('div', 'cast-timer', 'First to type its reading hits · wrong? try again'));
      setTimeout(() => input.focus(), 30);
    } else if (mine && c.stage === 'read') {
      const t = h('div', 'cast-timer');
      ui.countdown('dkRead', c.readLeftMs ?? 0, (left) => (t.textContent = `Read the meaning - the kanji shows in ${Math.ceil(left / 1000)} s`));
      const b = h('button', 'big cast-btn', 'Ready ▸') as HTMLButtonElement;
      b.onclick = () => { b.disabled = true; hooks.send({ type: 'deck_cast_ready', castId: c.castId }); };
      actions.append(t, b);
    } else if (mine && c.stage === 'look') {
      ui.stopCountdown('dkRead');
      const b = h('button', 'big cast-btn go', 'CAST! ✦') as HTMLButtonElement;
      b.onclick = () => { b.disabled = true; audio.sfx.flip(); arena()?.thrust(); hooks.send({ type: 'deck_cast_go', castId: c.castId }); };
      actions.append(h('div', 'cast-timer', 'Memorise it - it disappears when you cast'), b);
    } else if (!mine) {
      ui.stopCountdown('dkRead');
      const who = v.players.find((p) => p.id === c.ownerId)?.name ?? 'Your opponent';
      actions.append(h('div', 'cast-timer', c.stage === 'read' ? 'Reading the spell…' : c.stage === 'look' ? 'Studying the kanji…' : `${who} is writing…`));
      if (c.stage === 'write') {
        // watch their pad live
        const cv = document.createElement('canvas');
        cv.className = 'ink-view';
        cv.width = 600 * Math.min(4, Math.max(1, c.chars)); cv.height = 600;
        cv.style.setProperty('--cols', String(Math.min(4, Math.max(1, c.chars))));
        inkCanvas = cv; inkCastId = c.castId;
        paintInk(cv, []);
        actions.append(cv);
      }
    } else ui.stopCountdown('dkRead');
    box.replaceChildren(card, actions);
    if (fresh) $('dkFeedback').replaceChildren();
  }
  const writeNow = mine && !c.overtime && c.stage === 'write';
  // your own cast: the hand shrinks to the bottom edge so the card, the pad and the clock all fit on screen
  $('deck').classList.toggle('dk-mycast', mine && !c.overtime && c.ownerId === v.you);
  $('deck').classList.toggle('dk-writing', writeNow);
  const a3 = arena();
  a3?.channel(writeNow ? 1 : mine && c.stage === 'look' ? 0.4 : c.overtime ? 0.5 : 0);
  a3?.oppChannel(!mine && c.stage === 'write');
  if (writeNow && writingCastId !== c.castId) {
    writingCastId = c.castId;
    hooks.beginWriting(c.castId, c.template ?? '□'.repeat(c.chars)); // the kanji stay hidden: □ず
  } else if (!writeNow && writingCastId) {
    hooks.stopWriting();
    writingCastId = 0;
  }
}

function renderCharacters(v: DeckView, me: DeckPlayerView, opp: DeckPlayerView) {
  const overlay = $('dkOverlay');
  overlay.hidden = false;
  const title = h('h2', '', me.character ? `Waiting for ${opp.name}…` : 'Choose your hero');
  const grid = h('div', 'char-pick');
  for (const c of DECK_CHARACTERS) {
    const b = h('button', 'char-card' + (me.character === c ? ' on' : '')) as HTMLButtonElement;
    b.disabled = !!me.character;
    const av = h('div', 'ch-av'); av.innerHTML = heroSvg(c, 'me');
    b.append(av, h('span', 'ch-name', CHARACTER_INFO[c].name), h('span', 'ch-power', CHARACTER_INFO[c].power));
    b.onclick = () => hooks.send({ type: 'deck_character', character: c });
    grid.append(b);
  }
  overlay.replaceChildren(backButton(v), title, grid); // the rules live in the Deck Duel guide, not here
}

let coinShown = false;
function renderDraft(v: DeckView, me: DeckPlayerView) {
  const d = v.draft!;
  const overlay = $('dkOverlay');
  overlay.hidden = false;
  const mine = d.picker === v.you;
  const head = h('div', 'center');
  if (!coinShown) { coinShown = true; head.append(h('div', 'coin')); }
  if (v.round > 1) head.append(h('p', 'round-tag', `Round ${v.round} - new cards! HP, mana and powers stay as they are.`));
  head.append(h('h2', '', d.coinWinner === v.you ? 'You won the coin flip - you pick first' : 'Your opponent won the coin flip'));
  const status = h('p', 'sub');
  const pickedNow = d.pool.filter((c) => c.takenBy === v.you).length;
  const kept = me.handSize - pickedNow;
  ui.countdown('dkDraft', d.deadlineMs, (left) => (status.textContent = `${mine ? `Your pick - ${d.picksLeft} left` : 'Opponent is picking'} · ${Math.ceil(left / 1000)}s · picked ${pickedNow}/10${kept > 0 ? ` (+${kept} kept)` : ''}`));
  const board = h('div', 'draft-board');
  for (const c of d.pool) {
    const el = cardEl({ cardId: c.cardId, color: c.color }, { button: true, disabled: !mine || !!c.takenBy });
    if (c.takenBy) el.classList.add('taken');
    el.onclick = () => { audio.sfx.flip(); hooks.send({ type: 'deck_pick', cardId: c.cardId }); };
    board.append(el);
  }
  overlay.replaceChildren(backButton(v), head, status, board, h('p', 'hint', 'You only see the colour - the kanji stays hidden until the card is played.'));
}

/** Hero pick and the first draft can still be called off: everyone goes back to the lobby. */
function backButton(v: DeckView): HTMLElement {
  const b = h('button', 'lobby-btn dk-back', 'Back to lobby') as HTMLButtonElement;
  b.hidden = v.round > 1; // a later draft happens mid-match: use Forfeit instead
  b.onclick = () => hooks.send({ type: 'back_to_lobby' });
  return b;
}

/** Animations for what just happened (the next state render redraws the board). */
// ── turn log: who did what, turn by turn ────────────────────────────────────
type FeedKind = 'turn' | 'cast' | 'hit' | 'heal' | 'mana' | 'miss' | 'power' | 'skip' | 'round' | 'overtime';
let feedTurn = 0;
let feedActive = '';
function logFeed(kind: FeedKind, text: string, who: 'me' | 'opp' | 'sys', color?: CardColor, extra?: string) {
  const list = $('dkFeed');
  const li = h('li', `feed-${kind} by-${who}`);
  if (kind === 'turn') { li.append(h('span', 'ft-turn', `Turn ${feedTurn}`), h('span', 'ft-who', text)); }
  else {
    li.append(h('span', `ft-dot${color ? ` c-${color}` : ''}`));
    const body = h('span', 'ft-text', text);
    li.append(body);
    if (extra) li.append(h('span', 'ft-extra', extra));
  }
  // oldest at the top, the newest at the bottom (kept in view unless you scrolled up to read)
  const atEnd = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
  list.append(li);
  while (list.children.length > 120) list.firstElementChild!.remove();
  if (atEnd) list.scrollTop = list.scrollHeight;
}

function resetFeed() { feedTurn = 0; feedActive = ''; $('dkFeed').replaceChildren(); }

/** One line per event, as plain and complete as possible. */
function feedEvent(e: DeckEvent) {
  if (!view) return;
  const me = view.you;
  const who = (id: string) => (id === me ? 'You' : view!.players.find((p) => p.id === id)?.name ?? 'Opponent');
  const whom = (id: string) => (id === me ? 'you' : view!.players.find((p) => p.id === id)?.name ?? 'the opponent');
  const side = (id: string): 'me' | 'opp' => (id === me ? 'me' : 'opp');
  switch (e.kind) {
    case 'coin': logFeed('round', `Round ${e.round}: ${who(e.winner)} won the coin flip and pick${e.winner === me ? '' : 's'} first`, 'sys'); break;
    case 'redraft': logFeed('round', `${who(e.playerId)} ran out of cards - Round ${e.round} draft (HP and mana stay)`, side(e.playerId)); break;
    case 'ability': logFeed('power', `${who(e.playerId)} used Omnipotence - ${CHARACTER_INFO[e.character].power.split(':')[0]}`, side(e.playerId), undefined, CHARACTER_INFO[e.character].power.split(':').slice(1).join(':').split('. ')[0].trim()); break;
    case 'wizard': logFeed('power', `${who(e.playerId)}: Arcane reserve - ${e.what === 'cards' ? '+2 random cards' : '+30 mana'}`, side(e.playerId)); break;
    case 'cast': { const s = CARD_SPECS[e.color]; logFeed('cast', `${who(e.playerId)} played a ${s.label} card${s.cost ? ` (−${s.cost}◆)` : ''}`, side(e.playerId), e.color); break; }
    case 'resolve': {
      const word = `${e.kanji} (${e.reading} · ${e.meaning})`;
      if (e.overtime) {
        if (e.ok) logFeed('hit', `${who(e.playerId)} read ${e.kanji} first - −${e.amount} HP to ${whom(e.targetId)}`, side(e.playerId), e.color, `${e.reading} · ${e.meaning}`);
        else logFeed('miss', `Nobody read ${e.kanji} in time`, 'sys', e.color, `${e.reading} · ${e.meaning}`);
        break;
      }
      const s = CARD_SPECS[e.color];
      if (!e.ok) { logFeed('miss', `${who(e.playerId)} missed ${e.kanji} - the ${s.label} fizzled`, side(e.playerId), e.color, `${e.reading} · ${e.meaning}${e.recognized && e.recognized !== '×' ? ` · wrote ${e.recognized}` : ''}`); break; }
      const what = s.kind === 'attack' ? `${s.label} hit ${whom(e.targetId)} for −${e.amount} HP` : s.kind === 'heal' ? `${s.label}: +${e.amount} HP` : `${s.label}: +${e.amount}◆ mana`;
      logFeed(s.kind === 'attack' ? 'hit' : s.kind === 'heal' ? 'heal' : 'mana', `${who(e.playerId)} cast ${e.kanji} ✓ - ${what}${e.refund ? ` (+${e.refund}◆ back)` : ''}`, side(e.playerId), e.color, word.slice(e.kanji.length + 1));
      break;
    }
    case 'overtime': logFeed('overtime', 'Overtime! The cards are gone - first to type the reading hits', 'sys'); break;
    case 'skip': logFeed('skip', `${who(e.playerId)} ${stuckId === e.playerId ? 'had no mana for any card' : 'ran out of time'} - turn skipped, −${e.damage} HP`, side(e.playerId)); break;
    case 'ot_miss': logFeed('miss', `${who(e.playerId)} guessed wrong`, side(e.playerId)); break;
  }
}

/** The eyes' colour per hero (as the 3D models' glowing eyes). */
const EYE_CSS: Record<string, string> = { goblin: '#ff3a24', witch: '#b86bff', wizard: '#49a8ff', knight: '#ff3030' };
/**
 * Your Omnipotence (0.9.9.3.1), ~1.6 s: your eyes close (lids from the top and bottom), 究極能力 ("ultimate
 * power") flashes in the dark, and your eyes open in your colour as the fire bursts up around you.
 */
function ultimateFx(character: string) {
  document.querySelector('.ult-fx')?.remove();
  const o = h('div', 'ult-fx');
  o.style.setProperty('--eye', EYE_CSS[character] ?? '#ffcf6a');
  o.append(h('div', 'ult-lid top'), h('div', 'ult-lid bot'), h('div', 'ult-eyes'), h('div', 'ult-text', '究極能力'), h('div', 'ult-burst'));
  (o.querySelector('.ult-eyes') as HTMLElement).append(h('i'), h('i'));
  (o.querySelector('.ult-text') as HTMLElement).lang = 'ja';
  document.body.append(o);
  audio.sfx.ultimate();
  setTimeout(() => o.remove(), 1750);
}

export function deckEvent(e: DeckEvent) {
  if (!view) return;
  feedEvent(e);
  const me = view.you;
  const name = (id: string) => view!.players.find((p) => p.id === id)?.name ?? 'Someone';
  switch (e.kind) {
    case 'coin': coinShown = false; break;
    case 'redraft': ui.toast(`${e.playerId === me ? 'You are' : `${name(e.playerId)} is`} out of cards - Round ${e.round} draft!`, 4000); break;
    case 'ability':
      if (e.playerId === me) ultimateFx(e.character); // eyes shut, 究極能力, eyes open in fire
      else arena()?.flashEyes('opp'); // their eyes blaze in their colour
      setTimeout(() => ui.toast(`${e.playerId === me ? 'You' : name(e.playerId)} used ${CHARACTER_INFO[e.character].power.split(':')[0]}!`), e.playerId === me ? 1300 : 0);
      break;
    case 'wizard': ui.toast(`${e.playerId === me ? 'Your' : `${name(e.playerId)}'s`} Arcane reserve: ${e.what === 'cards' ? '+2 cards' : '+30 mana'}`); break;
    case 'stuck': stuckId = e.playerId; break; // the 'skip' event right after explains it
    case 'overtime': ui.toast('Overtime! The cards are gone - it\'s a Rapid duel now: first to type the reading hits.', 5000); break;
    case 'skip':
      audio.sfx.hurt();
      ui.toast(stuckId === e.playerId
        ? `${e.playerId === me ? 'You have' : `${name(e.playerId)} has`} no mana for any card - turn skipped: −${e.damage} HP`
        : `${e.playerId === me ? 'You' : name(e.playerId)} skipped the turn: −${e.damage} HP`, 3500);
      stuckId = '';
      break;
    case 'ot_miss':
      if (e.playerId === me && otInput) {
        audio.sfx.wrong();
        otInput.classList.remove('shake'); void otInput.offsetWidth; otInput.classList.add('shake');
        otInput.select();
      }
      break;
    case 'resolve':
      // both players hear the spell's word first, then the spell's sound
      animateResolve(e, me, e.ok ? voice.speakWord(e.reading) : Promise.resolve()); // (0.9.9.9.9.7 round 4: your character's voice)
      showReveal(e);
      break;
  }
}

/** Bolt strikes with lightning, Frost freezes the target blue, Inferno sets it on fire. */
const CARD_FX: Partial<Record<CardColor, 'bolt' | 'frost' | 'fire'>> = { lightblue: 'bolt', blue: 'frost', red: 'fire' };

function animateResolve(e: Extract<DeckEvent, { kind: 'resolve' }>, me: string, spoken: Promise<void> = Promise.resolve()) {
  const card = $('dkCast').querySelector('.dkc.big') as HTMLElement | null;
  const fb = $('dkFeedback');
  const who = e.playerId === me ? 'You' : view!.players.find((p) => p.id === e.playerId)?.name ?? '';
  // overtime hits are plain attacks whatever colour the word's level has
  const spec = e.overtime ? { label: 'Rapid hit', kind: 'attack' as const, amount: e.amount, cost: 0 } : CARD_SPECS[e.color];
  if (!e.ok) {
    fb.className = 'feedback bad';
    fb.replaceChildren(h('span', 'big', e.overtime ? '✗ Nobody got it' : e.playerId === me ? '✗ The spell fizzles' : `✗ ${who} missed`), h('span', 'sub2', `${e.kanji} · ${e.reading} · ${e.meaning}${e.recognized ? ` - read: ${e.recognized}` : ''}`));
    audio.sfx.rip();
    arena()?.fizzle(e.playerId === me ? 'me' : 'opp');
    if (card) ripCard(card);
    return;
  }
  const a3 = arena();
  if (a3) {
    const from = e.playerId === me ? 'me' : 'opp';
    const to = spec.kind === 'attack' ? (e.targetId === me ? 'me' : 'opp') : from;
    void a3.cast(from, to, e.kanji, { damage: e.amount, kind: spec.kind, fx: e.overtime ? undefined : CARD_FX[e.color] });
  } else if (spec.kind === 'attack' && !e.overtime && CARD_FX[e.color]) {
    // 2D: the target's panel lights up with the card's effect
    const panel = $(e.targetId === me ? 'dkMe' : 'dkOpp');
    setTimeout(() => {
      panel.classList.remove('fx-bolt', 'fx-frost', 'fx-fire'); void panel.offsetWidth;
      panel.classList.add(`fx-${CARD_FX[e.color]}`);
      setTimeout(() => panel.classList.remove(`fx-${CARD_FX[e.color]}`), 1100);
    }, 500);
  }
  fb.className = 'feedback good';
  fb.replaceChildren(h('span', 'big', `✓ ${who}: ${spec.label} ${spec.kind === 'attack' ? `−${e.amount}` : spec.kind === 'heal' ? `+${e.amount} ♥` : `+${e.amount} ◆`}`));
  if (e.refund) fb.append(h('span', 'refund', ` +${e.refund}◆ back`));
  if (e.overtime) fb.append(h('span', 'sub2', `${e.kanji} · ${e.reading} · ${e.meaning}`));
  if (!card) return;
  const ghost = card.cloneNode(true) as HTMLElement;
  const r = zrect(card);
  Object.assign(ghost.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, zIndex: '30', margin: '0' });
  document.body.append(ghost);
  if (spec.kind === 'mana') {
    void spoken.then(() => audio.sfx.mana());
    ghost.classList.add('sparkle');
  } else {
    // attack flies to the target, heal flies back to its user
    const towardsMe = spec.kind === 'heal' ? e.playerId === me : e.targetId === me;
    const target = zrect($(towardsMe ? 'dkMe' : 'dkOpp'));
    ghost.style.setProperty('--fy', `${target.top + target.height / 2 - (r.top + r.height / 2)}px`);
    ghost.classList.add('fly-out');
    void spoken.then(() => { if (spec.kind === 'heal') audio.sfx.heal(); else audio.sfx.correct(1); });
    setTimeout(() => { if (spec.kind === 'attack') towardsMe ? audio.sfx.hurt() : audio.sfx.impact(); }, 500);
  }
  card.style.visibility = 'hidden';
  setTimeout(() => ghost.remove(), 900);
}

/**
 * After every cast — right or wrong — the card turns over to show the correct kanji with its reading and
 * meaning for 2 s (unless the next card is played sooner).
 */
export const REVEAL_MS = 2000;
let revealUntil = 0;
let revealTimer = 0;
function showReveal(e: Extract<DeckEvent, { kind: 'resolve' }>) {
  const card = h('div', `dkc c-${e.color} big reveal ${e.ok ? 'ok' : 'bad'}`);
  const top = h('div', 'dkc-half');
  const k = h('span', `dkc-k l${Math.min(4, [...e.kanji].length)}`, e.kanji); k.lang = 'ja';
  top.append(k);
  const bottom = h('div', 'dkc-half bottom');
  const r = h('span', 'dkc-r', e.reading); r.lang = 'ja';
  bottom.append(r, h('span', 'dkc-m', e.meaning));
  card.append(h('span', 'reveal-badge', e.ok ? '✓' : '✗'), top, bottom);
  const label = h('div', 'cast-timer', e.ok ? 'Correct!' : 'The correct kanji');
  const strokesBox = h('div', 'dk-reveal-strokes');
  $('dkCast').replaceChildren(card, label, strokesBox);
  // your own miss: the correct strokes play right away
  if (!e.ok && e.playerId === hooks.me()) ui.showWrongStrokes(strokesBox, e.kanji, { reading: e.reading, meaning: e.meaning });

  // overtime: the kanji, reading and meaning stay up until just before the next kanji (DECK_RULES.overtimeGapMs)
  const ms = e.overtime ? DECK_RULES.overtimeGapMs - 300 : REVEAL_MS;
  revealUntil = Date.now() + ms;
  clearTimeout(revealTimer);
  revealTimer = window.setTimeout(() => {
    revealUntil = 0;
    if (!view?.casting) { $('dkCast').replaceChildren(); $('dkFeedback').replaceChildren(); }
    if (view) renderDeck(view); // your cards become playable again
  }, ms);
}

function ripCard(card: HTMLElement) {
  const r = zrect(card);
  const wrap = h('div', 'rip');
  Object.assign(wrap.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, zIndex: '30' });
  for (const side of ['l', 'r']) {
    const half = card.cloneNode(true) as HTMLElement;
    half.classList.add('rip-half', side);
    Object.assign(half.style, { width: '100%', height: '100%', animation: undefined });
    wrap.append(half);
  }
  document.body.append(wrap);
  card.style.visibility = 'hidden';
  setTimeout(() => wrap.remove(), 1000);
}

const clock = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const resetDeck = () => { wasMyTurn = false; resetArenaDeck(); view = null; lastCastId = 0; writingCastId = 0; coinShown = false; resetFeed(); $('deck').classList.remove('dk-mycast', 'dk-writing'); ui.stopCountdown('dkMatch'); ui.hideTimer('dkTurn', $('dkTurnTimer')); ui.stopCountdown('dkDraft'); };

// ── 0.9.9.9: mana's own mark — a flame (it was a ◆ diamond). Every ◆ written on the Deck Duel screen (costs, the mana
// bar, the log, the Omnipotence button) is drawn as the flame icon, so the texts can keep using the one character.
const MANA_SVG = '<svg viewBox="0 0 16 20" width="0.8em" height="1em" aria-hidden="true"><path d="M8 1c.6 3-2.4 4.6-3.9 7.3C2.3 11.5 3.4 18 8 19c4.6-1 5.7-7.5 3.9-10.7-.7-1.3-1.6-2-2.1-3.5-.5 1.6-.4 2.8.2 4C8.2 7.3 7.5 4.3 8 1z" fill="currentColor"/><path d="M8 10.5c-1.6 1.9-2 3.6-1.2 5.1.5.9 2 .9 2.4 0 .8-1.5.4-3.2-1.2-5.1z" fill="#fff" opacity=".75"/></svg>';
function manaMarks(root: Node) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const hits: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if ((n as Text).data.includes('◆')) hits.push(n as Text);
  for (const t of hits) {
    const frag = document.createDocumentFragment();
    t.data.split('◆').forEach((part, i) => {
      if (i) { const ic = document.createElement('span'); ic.className = 'mana-ico'; ic.setAttribute('aria-label', 'mana'); ic.innerHTML = MANA_SVG; frag.append(ic); }
      if (part) frag.append(part);
    });
    t.replaceWith(frag);
  }
}
{
  const deckScreen = document.getElementById('deck');
  if (deckScreen) {
    manaMarks(deckScreen);
    new MutationObserver((ms) => {
      for (const m of ms) {
        if (m.type === 'characterData') { if ((m.target as Text).data.includes('◆') && m.target.parentNode) manaMarks(m.target.parentNode); }
        else for (const n of m.addedNodes) if (n.textContent?.includes('◆')) manaMarks(n);
      }
    })
      .observe(deckScreen, { childList: true, subtree: true, characterData: true });
  }
}
