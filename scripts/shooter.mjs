// node scripts/shooter.mjs calendar.json outputDir
// An SVG image on GitHub cannot run JavaScript. Plan all hits here, then
// render either declarative SVG animations or a snapshot of the same flight.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [, , input, outputDir] = process.argv;
const { counts, total, start, end } = JSON.parse(readFileSync(input, 'utf8'));
if (!Array.isArray(counts) || counts.length < 365 || counts.length > 372 ||
    new Date(start).getUTCDay() !== 0 || Date.parse(end) - Date.parse(start) !== (counts.length - 1) * 86400000 ||
    counts.some(n => !Number.isSafeInteger(n) || n < 0) || counts.reduce((a, b) => a + b, 0) !== total) {
  throw new Error('Expected a complete Sunday-first contribution calendar with matching total');
}

const weeks = Math.ceil(counts.length / 7);
const pitch = 936 / (weeks - 1);
const mid = Math.floor(weeks / 2);
const x = i => +(32 + i * pitch).toFixed(2);
const y = row => 84 + 18 * row;
const duration = 24;
const muzzle = 247;
const speed = 515; // SVG units per second
const step = 5.5 / weeks;
const flight = [];
const shots = [];
const hits = [];
const visits = Array(weeks).fill(0);
const columns = Array.from({ length: weeks }, () => []);
for (const [i, count] of counts.entries()) {
  if (count) columns[Math.floor(i / 7)].push({ row: i % 7, count });
}

// Each week is crossed four times. The first pass chips away at the
// bottom, leaving the larger chains for the return sweeps.
const sweep = [
  ...Array.from({ length: mid + 1 }, (_, i) => mid - i),
  ...Array.from({ length: weeks }, (_, i) => i),
  ...Array.from({ length: weeks }, (_, i) => weeks - 1 - i),
  ...Array.from({ length: weeks }, (_, i) => i),
  ...Array.from({ length: weeks - mid - 1 }, (_, i) => weeks - 1 - i),
];
for (const [i, col] of sweep.entries()) {
  const time = 0.23 + i * step;
  const stack = columns[col];
  const pass = visits[col]++;
  const n = pass < 2 ? 1 : pass === 2 ? Math.ceil(stack.length / 2) : stack.length;
  if (!i || i === sweep.length - 1 || col === 0 || col === weeks - 1) flight.push([time, x(col)]);
  if (!stack.length) continue;
  for (let k = 0; k < n; k++) {
    const { row, count } = stack.pop();
    const impact = time + (muzzle - y(row)) / speed;
    hits.push({ x: x(col), row, count, time: impact });
    if (k === n - 1) shots.push({ x: x(col), row, time });
  }
}
if (hits.length !== counts.filter(Boolean).length) throw new Error('Missed active day');
flight.unshift([0, x(mid)]);
flight.push([duration, x(mid)]);

const num = n => String(+n.toFixed(4));
const pct = t => num(100 * t / duration) + '%';
const level = n => n < 4 ? 0 : n < 11 ? 1 : n < 26 ? 2 : n < 56 ? 3 : n < 90 ? 4 : 5;
const colors = ['#125355', '#107970', '#0ba28c', '#12c4a4', '#26e7c0', '#8effdd'];
const palette = colors.map((color, i) => '.c' + i + '{fill:' + color + '}').join('');

// Reuse one sprite and keyframe sequence per possible bolt distance.
const shotRules = Array.from({ length: 7 }, (_, r) => {
  const distance = muzzle - y(r);
  return `.s${r}{animation-name:s${r}}
@keyframes s${r}{0%{opacity:1;transform:translateY(0)}${pct(distance / speed)}{opacity:1;transform:translateY(-${distance}px)}${pct(distance / speed + .025)},100%{opacity:0;transform:translateY(-${distance}px)}}`;
}).join('\n');
const motion = `
.fx,.bolt{opacity:0;animation:${duration}s linear infinite;animation-delay:var(--t)}
.fx{animation-name:burst}
@keyframes burst{0%{opacity:1;transform:scale(.24)}.28%{opacity:1;transform:scale(.85)}1.35%,100%{opacity:0;transform:scale(1.5)}}
${shotRules}
.ship{animation:fly ${duration}s linear infinite}
@keyframes fly{${flight.map(([t, pos]) => pct(t) + '{transform:translateX(' + pos + 'px)}').join('')}}
.plume{animation:thrust .13s ease-in-out alternate infinite}
@keyframes thrust{to{transform:scaleY(.76)}}
.board{animation:reset ${duration}s linear infinite}
@keyframes reset{0%{opacity:.6}1%,94%{opacity:1}96%,100%{opacity:0}}
`;

// A deterministic background, independent of the contribution counts.
let seed = 78;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
}
const stars = Array.from({ length: 90 }, (_, i) => {
  const a = Math.floor(random() * 990 + 5);
  const b = Math.floor(random() * 252 + 64);
  return i % 14 === 0 ? `<path d="M${a} ${b}m-4 0h8m-4-4v8" stroke="#739eff"/>` :
    `<circle cx="${a}" cy="${b}" r="${i % 3 ? .8 : 1.3}"/>`;
}).join('');

const defs = `<defs>
<clipPath id="clip"><rect width="1000" height="324" rx="14"/></clipPath>
<radialGradient id="sky"><stop stop-color="#123b56" stop-opacity=".55"/><stop offset="1" stop-color="#080d25" stop-opacity="0"/></radialGradient>
<radialGradient id="aura"><stop stop-color="#1beaff" stop-opacity=".45"/><stop offset="1" stop-color="#008aff" stop-opacity="0"/></radialGradient>
<radialGradient id="flare"><stop stop-color="#fff8ae"/><stop offset=".32" stop-color="#ffb536" stop-opacity=".65"/><stop offset="1" stop-color="#ff7d05" stop-opacity="0"/></radialGradient>
<linearGradient id="exhaust" x2="0" y2="1"><stop stop-color="#d6ffff"/><stop offset=".46" stop-color="#17edf0"/><stop offset="1" stop-color="#6d41ff" stop-opacity=".3"/></linearGradient>
<pattern id="grid" width="36" height="36" patternUnits="userSpaceOnUse"><path d="M0 36V0H36" fill="none" stroke="#2a667d" stroke-opacity=".29"/></pattern>
<g id="tile"><rect x="-7.5" y="-7.5" width="15" height="15" rx="2.5"/><path d="M-5-6H5" stroke="#fff" opacity=".19"/></g>
<g id="beam"><rect x="-5" y="0" width="10" height="25" rx="5" fill="#ff9800" opacity=".22"/><rect x="-2.4" width="4.8" height="23" rx="2" fill="#ffba37"/><path d="M0 1V19" stroke="#fffddb" stroke-width="2.4"/></g>
<g id="blast">
<circle r="23" fill="url(#flare)"/>
<path d="M-18 0L-4-3 0-17 3-3 18 0 3 3 0 17-3 3Z" fill="#fff6bd"/>
<path d="M-10-7l-6-5M9 8l6 5M-8 9l-5 6M10-9l4-5M-2 14v6M7-19v-4" stroke="#ffcb54" stroke-width="3"/>
<path d="M-16 5h-6M16-6h6M-6-14v-6" stroke="#59ffdb" stroke-width="3"/>
</g>
<g id="wing">
<path d="M5 13L14 23 25 28 28 19 31 22 34 41 15 36 9 42 4 39Z" fill="#5366e8" stroke="#101b41" stroke-width="2"/>
<path d="M5 11L14 21 26 28 28 19 31 22 33 37 15 32 9 38Z" fill="#83edff"/>
<path d="M10 20L25 30 29 35 16 31Z" fill="#1e50ac"/><path d="M14 24L24 29" stroke="white" stroke-width="2"/>
<path d="M27 21L29 14 31 21 31 29 27 27Z" fill="#e5ffff"/><path d="M17 35L24 37 23 41 17 40Z" fill="#12e5fc"/>
</g>
<g id="craft">
<ellipse cy="37" rx="66" ry="46" fill="url(#aura)"/>
<g transform="translate(0 39)"><g class="plume">
<path d="M-8 0L-6 16 -3 14 0 32 4 14 6 18 8 0Z M-22 0L-20 15 -17 0Z M17 0L20 15 22 0Z" fill="url(#exhaust)"/>
<path d="M-4 0L0 19 4 0Z" fill="white"/>
</g></g>
<use href="#wing"/><use href="#wing" transform="scale(-1 1)"/>
<path d="M0 0L5 10 11 34 6 41 -6 41 -11 34 -5 10Z" fill="#dcfbff" stroke="#1a4670" stroke-width="1.5"/>
<path d="M0 2L0 38 8 35 5 11Z" fill="#65d8ff"/>
<path d="M0 12L4 23 4 29 0 32 -4 29 -4 23Z" fill="#172c77"/><path d="M0 15L2 23 0 27 -2 23Z" fill="#1ff6ff"/>
<path d="M-7 36H7L6 41H-6Z" fill="#3c4db1"/><path d="M-5 41H5" stroke="#bbfffb" stroke-width="3"/>
</g>
</defs>`;

const header = `<rect width="1000" height="324" fill="#030a10"/>
<ellipse cx="515" cy="260" rx="760" ry="260" fill="url(#sky)"/>
<rect y="61" width="1000" height="263" fill="url(#grid)"/>
<g fill="#a7e3ff" opacity=".56">${stars}</g>
<path d="M24 60H976" stroke="#163446"/>
<g font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-weight="700">
<g transform="translate(41 31) rotate(-29)"><circle r="10" fill="#17edf0"/><ellipse rx="20" ry="5" fill="none" stroke="#030a10" stroke-width="3"/><ellipse rx="20" ry="5" fill="none" stroke="#17edf0" stroke-width="1.8"/></g>
<text x="74" y="40" font-size="26" letter-spacing="1" fill="#efffff">COMMIT ORBIT</text>
<path d="M302 19V43" stroke="#28526a" stroke-width="2"/>
<text x="327" y="39" font-size="23" fill="#4cf5da">${total.toLocaleString('en-US')} <tspan fill="#a6bfcc" font-size="20" font-weight="500">CONTRIBUTIONS</tspan></text>
<rect x="848" y="11" width="128" height="40" rx="9" fill="#17edf0"/>
<path d="M869 22V40L884 31Z" fill="#030a10"/>
<text x="895" y="39" font-size="24" letter-spacing="1" fill="#030a10">PLAY</text>
</g>`;

function render(still) {
  const frame = .62;
  const shipX = x(mid) - (frame - flight[1][0]) / step * pitch;
  const tiles = [];
  const effects = [];
  for (const hit of hits) {
    const pos = `translate(${hit.x} ${y(hit.row)})`;
    if (!still || hit.time > frame) {
      const vanish = still ? '' : `<animate attributeName="opacity" values="1;0" calcMode="discrete" keyTimes="0;${num(hit.time / duration)}" dur="${duration}s" repeatCount="indefinite"/>`;
      tiles.push(`<use href="#tile" class="c${level(hit.count)}" transform="${pos}">${vanish}</use>`);
    }
    const age = frame - hit.time;
    if (!still) effects.push(`<g transform="${pos}"><use href="#blast" class="fx" style="--t:${num(hit.time)}s"/></g>`);
    else if (age > 0 && age < .32) effects.push(`<use href="#blast" transform="${pos} scale(${num(.8 + age * 2)})" opacity="${num(1 - age / .32)}"/>`);
  }
  for (const shot of shots) {
    const top = muzzle - speed * (frame - shot.time);
    if (!still) effects.push(`<use href="#beam" class="bolt s${shot.row}" x="${shot.x}" y="${muzzle}" style="--t:${num(shot.time)}s"/>`);
    else if (top <= muzzle && top > y(shot.row)) effects.push(`<use href="#beam" x="${shot.x}" y="${num(top)}"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="324" viewBox="0 0 1000 324" role="img" aria-labelledby="title">
<title id="title">Commit Orbit · ${total.toLocaleString('en-US')} contributions · Play</title>
<style>${palette}${still ? '' : motion}</style>
${defs}
<g clip-path="url(#clip)">
${header}
<g class="board">${tiles.join('')}</g>
${effects.join('')}
<use href="#craft" ${still ? `x="${num(shipX)}"` : 'class="ship"'} y="${muzzle}"/>
</g>
</svg>\n`;
}
mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, 'orbit.svg'), render(false));
writeFileSync(join(outputDir, 'orbit-still.svg'), render(true));
