// 0.9.9.9.9.8 (round 2, the owner: "when you login, there should be an eye icon on passwords to see your password"):
// every password field, the sign-in form's and the ones the account dialogs make (email, new password, delete), gets an
// eye at its right end that shows what you typed and hides it again. Fields added later are found as they appear.
import { tr } from './i18n';

const SVG = (inner: string) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const EYE = SVG('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>');
const EYE_OFF = SVG('<path d="M3 3l18 18"/><path d="M10.6 5.1A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1M6.6 6.6C3.9 8.4 2 12 2 12s3.6 7 10 7c1.9 0 3.6-.6 5-1.5"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>');

function attach(i: HTMLInputElement) {
  if (i.dataset.eye) return;
  i.dataset.eye = '1';
  const wrap = document.createElement('span');
  wrap.className = 'pw-wrap';
  i.replaceWith(wrap);
  wrap.append(i);
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'pw-eye';
  const show = (on: boolean) => {
    i.type = on ? 'text' : 'password';
    b.innerHTML = on ? EYE_OFF : EYE;
    b.setAttribute('aria-label', tr(on ? 'Hide password' : 'Show password'));
    b.title = tr(on ? 'Hide password' : 'Show password');
    b.setAttribute('aria-pressed', String(on));
  };
  b.addEventListener('mousedown', (e) => e.preventDefault()); // (the caret stays in the field)
  b.onclick = () => {
    const a = i.selectionStart, z = i.selectionEnd;
    show(i.type === 'password');
    i.focus();
    try { if (a !== null && z !== null) i.setSelectionRange(a, z); } catch { /* fine */ }
  };
  show(false);
  wrap.append(b);
  // hidden again when the form is sent (a password manager saves a password field) or the dialog closes
  i.form?.addEventListener('submit', () => show(false), true);
  i.closest('dialog')?.addEventListener('close', () => show(false));
}

function scan(root: ParentNode) {
  for (const i of root.querySelectorAll<HTMLInputElement>('input[type="password"]')) attach(i);
}

export function passwordEyes() {
  scan(document);
  new MutationObserver((list) => {
    for (const m of list) for (const n of m.addedNodes) {
      if (n instanceof HTMLInputElement) { if (n.type === 'password') attach(n); }
      else if (n instanceof Element) scan(n);
    }
  }).observe(document.body, { childList: true, subtree: true });
}
