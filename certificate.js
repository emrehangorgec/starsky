// Draws the certificate for a star that got a name.
import constellations from "./constellations.js";
import { escape, star } from "./sky.js";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const [X, Y, R] = [905, 352, 208];

/** "2026-12-28T05:43:09Z" as "28 December 2026". */
function day(date) {
  const at = new Date(date);
  return Number.isNaN(at.getTime()) || !date ? "" : `${at.getUTCDate()} ${MONTHS[at.getUTCMonth()]} ${at.getUTCFullYear()}`;
}

/** A round map with the star in question: its constellation, or its corner of the Milky Way. */
function map(mine) {
  const figure = constellations[mine.figure];
  const dust = Array.from({ length: figure ? 90 : 420 }, (_, i) => star(5000 + mine.n * 97 + i))
    .map((s) => `M${X - R + (s.x / 1200) * 2 * R} ${Y - R + (s.y / 560) * 2 * R}h0`).join("");
  let out = `<path d="${dust}" stroke="#aebbe8" stroke-width="1.8" opacity="${figure ? 0.55 : 0.8}"/>`;
  let at = [X, Y];
  if (figure) {
    const points = figure.points.map(([x, y]) => [X + (x - 50) * 2.7, Y + (y - 40) * 2.7]);
    out += `<path d="${figure.lines.map(([a, b]) => `M${points[a]}L${points[b]}`).join("")}" stroke="#9fb4f0" stroke-width="1.6" opacity=".7"/>`;
    out += points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.5" fill="#e6ecff"/>`).join("");
    at = points[mine.point];
  }
  const [x, y] = at;
  return `${out}<circle cx="${x}" cy="${y}" r="34" fill="url(#shine)"/><path d="M${x} ${y - 21}l5 16 16 5-16 5-5 16-5-16-16-5 16-5z" fill="#ffd27a"/><circle cx="${x}" cy="${y}" r="29" stroke="#ffd27a" stroke-width="1.8" stroke-dasharray="3 5"/>`;
}

export function certificate({ n, name, date, repo }) {
  const mine = star(n);
  const figure = constellations[mine.figure];
  const from = day(date);
  // The longest name on GitHub has 39 letters.
  const size = Math.min(74, Math.floor(1010 / Math.max(1, String(name).length)));
  const notch = (x, y, a, b) => `M${x} ${y + 46 * b}V${y}H${x + 46 * a}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 720" role="img" aria-label="Certificate: star number ${n} in ${escape(mine.name)} is called ${escape(name)}">
<defs>
<linearGradient id="paper" x2=".4" y2="1"><stop stop-color="#0a0f2a"/><stop offset=".6" stop-color="#171a45"/><stop offset="1" stop-color="#392a5c"/></linearGradient>
<radialGradient id="shine"><stop stop-color="#ffd27a" stop-opacity=".7"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
<clipPath id="lens"><circle cx="${X}" cy="${Y}" r="${R}"/></clipPath>
</defs>
<style>text{font-family:Georgia,"Times New Roman",serif;fill:#cfd6f3}path,circle{stroke-linecap:round}.gold{fill:#ffd27a}</style>
<rect width="1200" height="720" fill="url(#paper)"/>
<g fill="none" stroke="#ffd27a"><rect x="26" y="26" width="1148" height="668" stroke-width="1.4" opacity=".75"/><path stroke-width="4" d="${notch(40, 40, 1, 1)}${notch(1160, 40, -1, 1)}${notch(40, 680, 1, -1)}${notch(1160, 680, -1, -1)}"/></g>
<text class="gold" x="92" y="146" font-size="58">Star certificate</text>
<text x="94" y="214" font-size="27">Let it be known that star number ${n.toLocaleString("en-US")},</text>
<text x="94" y="252" font-size="27">${figure ? `the ${nth(mine.point + 1)} of ${figure.points.length} in ${escape(mine.name)},` : `somewhere in ${escape(mine.name)},`}</text>
<text x="94" y="290" font-size="27">shall from now on be called</text>
<text x="90" y="${Math.round(355 + size * 0.36)}" font-size="${size}" font-weight="700" style="fill:#fff">${escape(name)}</text>
${from ? `<text x="94" y="466" font-size="27">First light: ${from}</text>` : ""}
<text x="94" y="${from ? 504 : 466}" font-size="27">Price: free, as stars should be</text>
<g fill="none"><circle cx="${X}" cy="${Y}" r="${R}" fill="#060a1f"/><g clip-path="url(#lens)">${map(mine)}</g><circle cx="${X}" cy="${Y}" r="${R}" stroke="#ffd27a" stroke-width="2.5"/><circle cx="${X}" cy="${Y}" r="${R + 11}" stroke="#ffd27a" stroke-width="1" opacity=".6"/></g>
<text class="gold" x="${X}" y="${Y + R + 52}" font-size="25" text-anchor="middle">${escape(mine.name)}</text>
<text x="94" y="622" font-size="19" opacity=".85">Not recognized by any astronomer, government or telescope.</text>
<text x="94" y="650" font-size="19" opacity=".85">github.com/${escape(repo)}</text>
</svg>
`;
}

function nth(n) {
  const end = n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th";
  return n + end;
}
