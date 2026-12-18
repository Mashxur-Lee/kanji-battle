// (0.9.9.9.9.9 round 14: from study.ts - the shop shows the poses too)
/**
 * 0.9.9.7.1: a little drawing of each combo pose (it was an emoji) — a robed wizard with a glowing staff:
 * standing, floating with a bent leg, side-on aiming the staff, the staff upright in both hands.
 */
export function poseArt(id: string): string {
  const robe = '#a58bff', robeLo = '#7a5ce6', skin = '#ffe2cc', wood = '#c08850', gem = '#8ff0ff';
  const glow = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="7" fill="${gem}" opacity=".28"/><circle cx="${x}" cy="${y}" r="3.6" fill="${gem}"/>`;
  const shadow = (y: number, w: number) => `<ellipse cx="40" cy="${y}" rx="${w}" ry="3" fill="#000" opacity=".22"/>`;
  const head = (x: number, y: number, tilt = 0) => `<g transform="rotate(${tilt} ${x} ${y})"><path d="M${x - 11} ${y - 5} L${x + 11} ${y - 5} L${x + 2} ${y - 25} Z" fill="${robeLo}"/><rect x="${x - 13}" y="${y - 7}" width="26" height="4" rx="2" fill="${robeLo}"/><circle cx="${x}" cy="${y + 3}" r="6.5" fill="${skin}"/></g>`;
  let art = '';
  if (id === 'float') {
    art = `${shadow(74, 10)}<path d="M33 30 L47 30 L52 54 L28 54 Z" fill="${robe}"/><path d="M34 54 L33 64" stroke="${robeLo}" stroke-width="4" stroke-linecap="round"/><path d="M45 54 L48 60 L42 63" stroke="${robeLo}" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      ${head(40, 24)}<path d="M33 34 L24 42" stroke="${robe}" stroke-width="4" stroke-linecap="round"/><path d="M47 34 L54 40" stroke="${robe}" stroke-width="4" stroke-linecap="round"/><path d="M57 14 L54 62" stroke="${wood}" stroke-width="3" stroke-linecap="round"/>${glow(57, 13)}
      <path d="M20 60 q4 -4 8 0 M52 66 q4 -4 8 0" stroke="${gem}" stroke-width="1.5" fill="none" opacity=".7"/>`;
  } else if (id === 'aim') {
    art = `${shadow(72, 12)}<path d="M30 34 L42 34 L46 68 L26 68 Z" fill="${robe}"/>${head(36, 28, -4)}<path d="M40 38 L54 40" stroke="${robe}" stroke-width="4" stroke-linecap="round"/><circle cx="55" cy="40" r="2.6" fill="${skin}"/>
      <path d="M46 41 L70 39" stroke="${wood}" stroke-width="3" stroke-linecap="round"/>${glow(71, 39)}<path d="M74 34 l4 -3 M75 39 h5 M74 44 l4 3" stroke="${gem}" stroke-width="1.5" stroke-linecap="round"/>`;
  } else if (id === 'twohand') {
    art = `${shadow(72, 12)}<path d="M31 34 L49 34 L54 68 L26 68 Z" fill="${robe}"/>${head(40, 28)}<path d="M40 10 L40 70" stroke="${wood}" stroke-width="3" stroke-linecap="round"/>${glow(40, 9)}
      <path d="M32 38 L38 46 M48 38 L42 52" stroke="${robe}" stroke-width="4" stroke-linecap="round"/><circle cx="40" cy="46" r="2.8" fill="${skin}"/><circle cx="40" cy="52" r="2.8" fill="${skin}"/>`;
  } else {
    art = `${shadow(72, 12)}<path d="M31 34 L49 34 L54 68 L26 68 Z" fill="${robe}"/>${head(40, 28)}<path d="M32 38 L28 52 M48 38 L54 46" stroke="${robe}" stroke-width="4" stroke-linecap="round"/><path d="M58 16 L54 70" stroke="${wood}" stroke-width="3" stroke-linecap="round"/>${glow(58, 15)}`;
  }
  return `<svg viewBox="4 4 78 74" aria-hidden="true">${art}</svg>`;
}
