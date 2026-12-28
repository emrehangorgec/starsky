// Draws the sky. No dependencies and no clock: the same number of stars gives the same sky.
import constellations from "./constellations.js";

export const WIDTH = 1200;
export const HEIGHT = 720;

// Where each constellation hangs: center and size. In the order of the list.
const PLACES = [
  [590, 262, 1.95], [404, 160, 1.05], [806, 128, 1.15], [292, 300, 1.12], [990, 262, 1.18],
  [590, 72, 0.95], [140, 182, 1.2], [812, 380, 1.18], [420, 420, 1.1], [1088, 96, 1.05],
  [262, 84, 0.95], [130, 372, 1.1], [958, 92, 0.85], [1072, 418, 1.05], [424, 52, 0.78], [700, 470, 0.8],
];

const COLORS = ["#ffffff", "#cfe0ff", "#a9c7ff", "#fff1d6", "#ffd9a3", "#ffc0a0"];

/** A number from 0 to 1 that depends only on its arguments. */
function chance(n, salt) {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(salt + 1, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

const round = (n) => Math.round(n * 10) / 10;

function place(index) {
  const known = PLACES[index];
  if (known) return known;
  // Constellations that were added later find a place of their own.
  return [90 + chance(index, 21) * 1020, 60 + chance(index, 22) * 380, 0.7];
}

const slots = constellations.flatMap((figure, index) => {
  const [x, y, size] = place(index);
  return figure.points.map(([px, py], point) => ({
    figure: index, point, x: round(x + (px - 50) * size), y: round(y + (py - 40) * size),
  }));
});

/** Everything about star number `n`, counted from 1. */
export function star(n) {
  const color = COLORS[Math.floor(chance(n, 1) ** 1.4 * COLORS.length)];
  const slot = slots[n - 1];
  if (slot) return { n, ...slot, name: constellations[slot.figure].name, color, r: round(2.3 + chance(n, 2) * 1.5) };
  const size = chance(n, 3);
  const r = round(size > 0.985 ? 2.1 : size > 0.9 ? 1.5 : size > 0.55 ? 1 : 0.7);
  // Two out of three join the Milky Way, which rises from the left to the right.
  if (chance(n, 4) < 0.66) {
    const along = chance(n, 5);
    const bell = (chance(n, 6) + chance(n, 7) + chance(n, 8) + chance(n, 9) - 2) * 125;
    const x = round(along * 1300 - 50 + bell * 0.35), y = round(520 - along * 470 + bell);
    // Nobody ends up outside of the picture or behind the hills.
    if (x > 8 && x < WIDTH - 8 && y > 8 && y < 580) return { n, x, y, color, r, name: "The Milky Way" };
  }
  return { n, x: round(8 + chance(n, 10) * (WIDTH - 16)), y: round(8 + chance(n, 11) ** 0.9 * 552), color, r, name: "The Milky Way" };
}

/** The constellation that is being filled, or null when all of them are complete. */
export function current(count) {
  let first = 0;
  for (const [index, figure] of constellations.entries()) {
    const total = figure.points.length;
    if (count < first + total) return { index, name: figure.name, lit: count - first, total, first };
    first += total;
  }
  return null;
}

export const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** `names` maps the number of a star to the name its owner gave it, `mark` points at one star, `lost` is how many have left. */
export function draw(count, { names = {}, title = "", mark = 0, lost = 0 } = {}) {
  count = Math.max(0, Math.floor(Number(count) || 0));
  const figure = current(count);
  const done = figure ? figure.index : constellations.length;
  const out = [];

  // The more stars, the brighter the Milky Way.
  const rest = Math.max(0, count - slots.length);
  const glow = rest && Math.min(0.55, 0.1 + Math.log10(rest + 1) * 0.12);
  if (glow) out.push(`<g opacity="${round(glow * 100) / 100}"><ellipse cx="600" cy="285" rx="760" ry="105" transform="rotate(-20 600 285)" fill="url(#way)"/><ellipse cx="640" cy="262" rx="560" ry="46" transform="rotate(-20 640 262)" fill="url(#way)"/></g>`);

  // Beyond a few thousand, single dots add weight to the file and nothing to the picture.
  const drawn = Math.min(count, slots.length + 9000);
  const dust = new Map();
  for (let n = slots.length + 1; n <= drawn; n++) {
    const s = star(n);
    const key = `${s.color} ${s.r} ${n % 3}`;
    dust.set(key, (dust.get(key) ?? "") + `M${s.x} ${s.y}h0`);
  }
  for (const [key, path] of dust) {
    const [color, r, beat] = key.split(" ");
    out.push(`<path class="t${beat}" stroke="${color}" stroke-width="${round(r * 2)}" d="${path}"/>`);
  }

  // Lines between stars that are both there.
  let lines = "", labels = "";
  let first = 0;
  for (const [index, { name, points, lines: joins }] of constellations.entries()) {
    if (first >= count && index !== done) break;
    for (const [a, b] of joins) {
      const from = slots[first + a], to = slots[first + b];
      const lit = first + a < count && first + b < count;
      if (lit || index === done) lines += `<path ${lit ? "" : 'class="wait" '}d="M${from.x} ${from.y}L${to.x} ${to.y}"/>`;
    }
    if (index < done) {
      const mine = slots.slice(first, first + points.length);
      const x = round((Math.min(...mine.map((s) => s.x)) + Math.max(...mine.map((s) => s.x))) / 2);
      labels += `<text x="${x}" y="${round(Math.max(...mine.map((s) => s.y)) + 19)}">${escape(name)}</text>`;
    }
    first += points.length;
  }
  out.push(`<g class="lines">${lines}</g><g class="labels">${labels}</g>`);

  for (let n = 1; n <= Math.min(count, slots.length); n++) {
    const s = star(n);
    out.push(`<g class="t${n % 3}"><circle cx="${s.x}" cy="${s.y}" r="${round(s.r * 6)}" fill="url(#c${COLORS.indexOf(s.color)})"/><circle cx="${s.x}" cy="${s.y}" r="${s.r}" fill="${s.color}"/></g>`);
  }

  // The places that are still free, and the one that is next.
  if (figure) {
    for (let n = count + 1; n <= figure.first + figure.total; n++) {
      const s = slots[n - 1];
      if (n > count + 1) out.push(`<circle class="free" cx="${s.x}" cy="${s.y}" r="3.4"/>`);
    }
    const s = slots[count];
    // One golden ring is enough.
    if (!(mark >= 1 && mark <= count)) out.push(`<g class="next"><circle cx="${s.x}" cy="${s.y}" r="5"/><circle class="ping" cx="${s.x}" cy="${s.y}" r="5"/></g><text class="you" x="${s.x}" y="${s.y - 16}">you?</text>`);
  }

  // Whoever leaves does so as a shooting star, from the place that is free again.
  for (let i = 0; i < Math.min(lost, 5); i++) {
    const s = star(count + i + 1);
    const side = s.x < WIDTH / 2 ? 1 : -1;
    const [x, y] = [side * 430, 610 - s.y];
    const part = -130 / Math.hypot(x, y);
    out.push(`<g class="leave" style="--x:${x}px;--y:${round(y)}px;animation-delay:${1.2 + i * 1.1}s"><path d="M${s.x} ${s.y}l${round(x * part)} ${round(y * part)}" stroke="url(#${side > 0 ? "liat" : "tail"})"/><circle cx="${s.x}" cy="${s.y}" r="2.6" fill="#fff"/></g>`);
  }

  // The newest star falls into place.
  if (count && !lost) {
    const s = star(count);
    const side = s.x < WIDTH / 2 ? 1 : -1;
    out.push(`<g class="fall" style="--x:${side * 420}px;--y:-260px"><path d="M${s.x} ${s.y}l${side * 120} -74" stroke="url(#${side > 0 ? "tail" : "liat"})"/></g><circle class="land" cx="${s.x}" cy="${s.y}" r="${round(Math.max(s.r, 1.6) * 2)}"/>`);
  }

  if (mark >= 1 && mark <= count) {
    const s = star(mark);
    out.push(`<g class="next"><circle cx="${s.x}" cy="${s.y}" r="11"/><circle class="ping" cx="${s.x}" cy="${s.y}" r="11"/></g><text class="you" x="${Math.min(Math.max(s.x, 60), WIDTH - 60)}" y="${s.y < 50 ? s.y + 38 : s.y - 20}">#${mark.toLocaleString("en-US")}</text>`);
  }

  // Constellations keep all their names. In the Milky Way there is only room for the newest.
  let tags = "";
  const named = Object.keys(names).map(Number).filter((n) => n >= 1 && n <= count).sort((a, b) => a - b);
  const room = new Set(named.filter((n) => n > slots.length).slice(-60));
  for (const n of named) {
    if (n > slots.length && !room.has(n)) continue;
    const name = names[n];
    const s = star(n);
    // Away from the middle of its constellation, unless the picture ends there.
    const width = String(name).length * 8 + 12;
    const middle = n > slots.length ? 0 : place(s.figure)[0];
    const left = s.x < middle ? s.x > width : s.x > WIDTH - width;
    tags += `<text${left ? ' class="left"' : ""} x="${round(s.x + (left ? -11 : 11))}" y="${round(s.y + 5)}">${escape(name)}</text>`;
  }

  const said = count === 1 ? "1 star" : `${count.toLocaleString("en-US")} stars`;
  const wish = lost === 1 ? ". A star fell. Make a wish." : lost > 1 ? `. ${lost.toLocaleString("en-US")} stars fell. Make a wish.` : count ? "" : ".";
  const next = (!count ? "The sky is dark. Be the first star" : figure ? `${figure.name}: ${figure.lit} of ${figure.total}` : "Every constellation is complete") + wish;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${escape(title ? title + ": " : "")}a night sky with ${said}. ${escape(next)}">
<defs>
<linearGradient id="night" x2="0" y2="1"><stop stop-color="#04060f"/><stop offset=".45" stop-color="#0b1130"/><stop offset=".72" stop-color="#232357"/><stop offset=".86" stop-color="#5a3d72"/><stop offset="1" stop-color="#b8697a"/></linearGradient>
<radialGradient id="way"><stop stop-color="#c9d4ff" stop-opacity=".5"/><stop offset=".5" stop-color="#9a8fe0" stop-opacity=".2"/><stop offset="1" stop-color="#6a62b8" stop-opacity="0"/></radialGradient>
<radialGradient id="lamp"><stop stop-color="#ffcf7a" stop-opacity=".55"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient>
${COLORS.map((c, i) => `<radialGradient id="c${i}"><stop stop-color="${c}" stop-opacity=".6"/><stop offset=".35" stop-color="${c}" stop-opacity=".2"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join("")}
<linearGradient id="tail"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="liat" x1="1" x2="0"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
</defs>
<style>
text{font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Helvetica,Arial,sans-serif}
path{stroke-linecap:round;fill:none}
.lines{stroke:#9fb4f0;stroke-width:1.1;opacity:.5}.wait{stroke-dasharray:1 6;opacity:.75}
.labels text{fill:#a9b6e6;font-size:12px;letter-spacing:.04em;text-anchor:middle;opacity:.8}
.tags text{fill:#fff;font-size:14px;opacity:.9;stroke:#0a1030;stroke-width:3px;paint-order:stroke}.tags .left{text-anchor:end}
.free{fill:none;stroke:#9fb4f0;stroke-width:1;opacity:.55}
.next circle{fill:none;stroke:#ffd27a;stroke-width:1.8}.ping{transform-box:fill-box;transform-origin:center;animation:ping 2.4s ease-out infinite}
.you{fill:#ffd27a;font-size:24px;font-weight:600;text-anchor:middle;stroke:#0a1030;stroke-width:4px;paint-order:stroke}
.t0{animation:tw 5s ease-in-out infinite}.t1{animation:tw 7s ease-in-out -2s infinite}.t2{animation:tw 9s ease-in-out -5s infinite}
.fall path{stroke-width:2.4}.fall{opacity:0;animation:fall 1.1s cubic-bezier(.3,.1,.6,1) .9s 1}
.leave path{stroke-width:2.6}.leave{opacity:0;animation:leave 11s ease-in infinite}
.land{fill:none;stroke:#fff;stroke-width:1.4;opacity:0;transform-box:fill-box;transform-origin:center;animation:land 1.8s ease-out 1.9s 1}
@keyframes tw{50%{opacity:.62}}
@keyframes ping{from{opacity:.9}to{opacity:0;transform:scale(4)}}
@keyframes fall{0%{opacity:0;transform:translate(var(--x),var(--y))}15%{opacity:1}85%{opacity:1}100%{opacity:0;transform:none}}
@keyframes leave{0%{opacity:0;transform:none}2%{opacity:1}11%{opacity:.9}14%,100%{opacity:0;transform:translate(var(--x),var(--y))}}
@keyframes land{from{opacity:1}to{opacity:0;transform:scale(5)}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#night)"/>
${out.join("\n")}
<g class="tags">${tags}</g>
${ground()}
<text x="36" y="${HEIGHT - 54}" fill="#fff" font-size="42" font-weight="700">${said}</text>
<text x="36" y="${HEIGHT - 24}" fill="#d5cce8" font-size="21">${escape(next)}</text>
</svg>
`;
}

/** Hills, trees, a hut with its light on, and somebody with a telescope. */
function ground() {
  const hill = (base, height, salt, color) => {
    let d = `M0 ${HEIGHT}`;
    for (let x = 0; x <= WIDTH; x += 40) {
      const y = base - height * (Math.sin(x / 210 + salt) * 0.5 + Math.sin(x / 97 + salt * 2.3) * 0.22);
      d += `L${x} ${round(y)}`;
    }
    return `<path d="${d}L${WIDTH} ${HEIGHT}Z" style="fill:${color}"/>`;
  };
  let trees = "";
  for (let i = 0; i < 34; i++) {
    const x = i < 20 ? 880 + chance(i, 31) * 330 : chance(i, 31) * 330 - 10;
    const h = 26 + chance(i, 32) * 44;
    const y = 660 + chance(i, 33) * 22;
    const w = h * 0.24;
    trees += `M${round(x)} ${round(y - h)}l${round(w)} ${round(h * 0.45)}h${round(-w * 0.45)}l${round(w * 0.75)} ${round(h * 0.55)}h${round(-w * 2.6)}l${round(w * 0.75)} ${round(-h * 0.55)}h${round(-w * 0.45)}z`;
  }
  return `${hill(612, 44, 0.6, "#2a2450")}${hill(652, 34, 2.4, "#17153a")}
<path d="${trees}" style="fill:#0c0b22"/>${hill(690, 16, 4.1, "#090819")}
<circle cx="790" cy="664" r="58" fill="url(#lamp)"/><path d="M764 688v-26l26-18 26 18v26z" style="fill:#0b0a1e"/><path d="M783 664h14v13h-14z" style="fill:#ffd27a"/>
<g transform="translate(600 672)"><path d="M0 22L10 -2 20 22M10 -2v24" style="stroke:#05040f;stroke-width:2.6"/><path d="M-6 6L32 -17" style="stroke:#05040f;stroke-width:8"/><path d="M29 -15L36 -19" style="stroke:#05040f;stroke-width:11;stroke-linecap:butt"/><circle cx="-17" cy="-3" r="6.4" fill="#05040f"/><path d="M-19 4C-24 10 -24 16 -22 24M-19 4C-14 10 -14 16 -15 24M-18 8L-6 7" style="stroke:#05040f;stroke-width:6"/></g>`;
}
