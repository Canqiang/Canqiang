// "node scripts/profile.mjs" redraws assets/ and rewrites the cards in README.md. No dependencies.
import {readFileSync, writeFileSync} from 'node:fs';

// ---------- Words and links. Edit these and rerun. ----------

const intro = {
  href: 'https://canqiang.github.io/', tag: 'Portfolio',
  headline: ['From algorithms', 'to agent runtimes.'],
  // At most four.
  facts: [
    ['Core AI', '#2 contributor, 900+ commits'],
    ['Security', 'working note on agent attack surfaces'],
    ['Kaggle', 'Notebooks Master (6 gold, 4 silver)'],
    ['Paper', 'co-first author, npj Genomic Medicine'],
  ],
};

const channel = {
  href: 'https://space.bilibili.com/255230761',
  name: '过拟合青年', gloss: 'Overfitting Youth', reach: '29K on Bilibili',
  alt: '过拟合青年, Overfitting Youth: my Bilibili channel, about 29,000 followers. A curve that passes through every job since 2017, from bioinformatics algorithms to medical AI, LLMs and agents.',
};

// The fields on canqiang.github.io, with the number of jobs in each.
const eras = [
  {icon: 'dna', year: '2017', name: 'Bioinfo Algo', jobs: 1},
  {icon: 'monitor', year: '2018', name: 'Medical AI', jobs: 3},
  {icon: 'chat', year: '2023', name: 'LLMs', jobs: 2},
  {icon: 'chip', year: '2025', name: 'Agents', jobs: 1},
];

const work = {
  href: 'https://github.com/chancetop-com/core-ai#readme',
  name: 'Core AI', gloss: 'ChanceTop’s agent platform', link: 'Public on GitHub',
  caption: 'Model routing, sandboxes, cross-pod recovery',
  alt: 'Core AI, ChanceTop’s agent platform, public on GitHub. Model routing, sandboxes, cross-pod recovery. The picture shows a request passing a router to three servers; one is down, and its session moves to the next.',
};

const log = {
  href: 'https://canqiang.github.io/projects/core-ai/#my-contributions', tag: 'My contributions',
  // Real commits in chancetop-com/core-ai, newest first. Four to seven, at most 38 characters each.
  commits: [
    ['f58f3d0', 'session ownership for cross-pod RPC'],
    ['a3523e0', 'route tool turns by model capability'],
    ['084310c', 'configurable snapshot retention'],
    ['09bffd9', 'fix the cancel/save persistence race'],
    ['51e811e', 'fix mid-turn chat display wipe'],
  ],
  total: '900+ commits',
};

// ---------- Look. Colours are the ones on canqiang.github.io. ----------

const themes = {
  dark: {panel: '#20243a', text: '#fff5dc', muted: '#d0cfdd', dim: '#afafc6', accent: '#ffd36c', label: '#83e1d5', rule: '#515470', shadow: '#0b0c19'},
  light: {panel: '#fffaec', text: '#25243b', muted: '#494858', dim: '#615e70', accent: '#835000', label: '#146860', rule: '#a9a396', shadow: '#c8bea9'},
};
// Shown on both page colours to visitors who prefer reduced motion.
themes.still = {...themes.dark, shadow: '#00000033'};

const ink = {
  void: '#0e1426', night: '#171e3a', grid: '#1d2647', plum: '#332c50', mauve: '#4e3e64', dusk: '#746084',
  steel: '#41496b', slate: '#647094', silver: '#9499b4', screen: '#152d3c', mesh: '#1b3747', sea: '#498e91',
  mint: '#76d9cd', foam: '#a7eacc', gold: '#ffd36c', brass: '#75683f', amber: '#e18b64', coral: '#f68f82', brick: '#c35d61', cream: '#fff4dc',
};
const sans = "-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,'PingFang SC','Microsoft YaHei',sans-serif";
const mono = "ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,'Liberation Mono',monospace";

// Two cards sit side by side in windows from about 1260px and stack below that.
// Phones shrink them to about 75%, so 15px text shows at 11px. When a visitor
// has pinned a GitHub theme, GitHub drops every other condition from a <source>
// that mentions the colour scheme, so one drawing has to serve every width.
const W = 411, PANEL = 404, HEIGHT = 300, GAP = 8, RIGHT = 387;

// ---------- Pixels ----------

const art = JSON.parse(readFileSync(new URL('./pixels.json', import.meta.url)));
const iconInk = Object.fromEntries(art.iconColors.map((c, i) => [String.fromCharCode(97 + i), c]));

function sheet(w, h, fill = null) {
  const cells = new Array(w * h).fill(fill);
  const api = {
    w, h, cells,
    set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < w && y < h) cells[y * w + x] = c; },
    rect(x, y, rw, rh, c) { for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) api.set(x + i, y + j, c); },
    box(x, y, rw, rh, edge, inner) { api.rect(x, y, rw, rh, edge); api.rect(x + 1, y + 1, rw - 2, rh - 2, inner); },
    stamp(rows, x, y, colours) { rows.forEach((row, j) => [...row].forEach((k, i) => { if (k !== '.') api.set(x + i, y + j, colours[k]); })); },
  };
  return api;
}

// Merge equal neighbours into rectangles so the files stay small.
function paint(s, x, y, k, attrs = '') {
  const paths = new Map(), done = new Uint8Array(s.w * s.h);
  for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) {
    const c = s.cells[j * s.w + i];
    if (!c || done[j * s.w + i]) continue;
    let w = 1, h = 1;
    while (i + w < s.w && !done[j * s.w + i + w] && s.cells[j * s.w + i + w] === c) w++;
    grow: while (j + h < s.h) {
      for (let q = 0; q < w; q++) if (done[(j + h) * s.w + i + q] || s.cells[(j + h) * s.w + i + q] !== c) break grow;
      h++;
    }
    for (let a = 0; a < h; a++) done.fill(1, (j + a) * s.w + i, (j + a) * s.w + i + w);
    paths.set(c, (paths.get(c) ?? '') + `M${i} ${j}h${w}v${h}h-${w}z`);
  }
  return `<g transform="translate(${x} ${y}) scale(${k})" shape-rendering="crispEdges"${attrs}>` +
    [...paths].map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join('') + '</g>';
}

function pixelText(text, x, baseline, k, colour) {
  const missing = [...text].filter(ch => !art.glyphs[ch]);
  if (missing.length) throw new Error(`"${text}": pixels.json has no ${missing.join(' ')}`);
  const wide = [...text].reduce((n, ch) => n + art.glyphs[ch][0], 0), over = x + wide * k - RIGHT;
  if (over > 0) throw new Error(`"${text}" is ${over}px too long`);
  const s = sheet(wide + 4, 18);
  let at = 0;
  for (const ch of text) {
    const [advance, ...rows] = art.glyphs[ch];
    rows.forEach((bits, j) => { for (let i = 0; i < 16; i++) if (bits >> i & 1) s.set(at + i, j, colour); });
    at += advance;
  }
  return paint(s, x, baseline - 12 * k, k);
}

const esc = s => s.replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
const words = (x, y, size, fill, text, more = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}"${more}>${esc(text)}</text>`;
const bold = ' font-weight="600"';
// Chinese characters are twice as wide as Latin ones.
const cells = text => [...text].reduce((n, ch) => n + (ch > '\u2e80' ? 2 : 1), 0);

// A small arrow says that the card opens something.
function arrow(x, baseline, colour) {
  const s = sheet(5, 5);
  s.stamp(['.xxxx', '...xx', '..x.x', '.x..x', 'x....'], 0, 0, {x: colour});
  return paint(s, x, baseline - 10, 2);
}
const tag = (text, baseline, colour) => words(RIGHT - 16, baseline, 15, colour, text, ` text-anchor="end"${bold}`) + arrow(RIGHT - 10, baseline, colour);
// The same on the left. The text is set to a rough natural width, so the arrow follows it in any system font.
function link(text, x, baseline, colour) {
  const letter = ch => ch > '\u2e80' ? 15 : /[ijlI.,:'’ ]/.test(ch) ? 4.1 : /[frt()-]/.test(ch) ? 5.6 : /[mwMW]/.test(ch) ? 13 : /[A-Z]/.test(ch) ? 10.1 : 9;
  const wide = Math.round([...text].reduce((n, ch) => n + letter(ch), 0));
  return words(x, baseline, 15, colour, text, `${bold} textLength="${wide}"`) + arrow(x + wide + 6, baseline, colour);
}

// ---------- Cards ----------

function card(name, theme, title, body, style = '') {
  const t = themes[theme], tall = HEIGHT + 4 + GAP;
  writeFileSync(new URL(`../assets/${name}-${theme}.svg`, import.meta.url),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${tall}" width="${W}" height="${tall}" font-family="${sans}" role="img">` +
    `<title>${esc(title)}</title>${style}` +
    `<path fill="${t.shadow}" d="M5 4h${PANEL}v${HEIGHT}H5z"/><path fill="${t.rule}" d="M1 0h${PANEL}v${HEIGHT}H1z"/><path fill="${t.panel}" d="M3 2h${PANEL - 4}v${HEIGHT - 4}H3z"/>` +
    body + '</svg>\n');
}

// Monospace fonts differ in width, so terminal text gets a fixed length.
const CELL = 8.4;
const typed = (x, y, colour, text) => words(x, y, 14, colour, text, ` font-family="${mono}" textLength="${cells(text) * CELL}"`);
const prompt = (t, y, command) => typed(24, y, t.dim, '$') + typed(24 + 2 * CELL, y, t.muted, command);

function introCard(theme) {
  const t = themes[theme], next = 'cd ~/core-ai';
  card('intro', theme, 'Xander Xu. ' + intro.headline.join(' '), [
    prompt(t, 36, 'whoami'), tag(intro.tag, 36, t.label),
    ...intro.headline.map((line, i) => pixelText(line, 24, 82 + i * 38, 3, t.text)),
    ...intro.facts.map(([key, value], i) => words(24, 160 + i * 26, 15, t.label, key, bold) + words(102, 160 + i * 26, 15, t.muted, value)),
    prompt(t, 275, next), `<path fill="${t.accent}" d="M${28 + (next.length + 2) * CELL} 263h8v15h-8z"/>`,
  ].join(''));
}

// Every job sits near a sensible straight line. The curve hits all of them
// and goes wild in between, which is what overfitting looks like.
function fitCard(theme) {
  const tall = (HEIGHT - 4) / 2, floor = 94, era = 200 / eras.length, moving = theme !== 'still';
  const s = sheet(200, tall, ink.night);
  for (let x = 9; x < 200; x += 10) s.rect(x, 0, 1, floor, ink.grid);
  for (let y = floor - 10; y > 0; y -= 10) s.rect(0, y, 200, 1, ink.grid);
  s.rect(0, floor, 200, 1, ink.steel);
  const trend = x => 86 - (x - 1) / 3;
  for (let x = 4; x < 196; x++) if (x % 9 < 6) s.set(x, trend(x), ink.slate);

  const jobs = eras.flatMap((e, i) => Array.from({length: e.jobs}, (_, j) => i * era + era * (j + 1) / (e.jobs + 1)))
    .map((x, i) => [Math.round(x), Math.round(trend(x)) + (i % 2 ? -3 : 3)]);
  const path = [[3, 90]];
  jobs.forEach(([x, y], i) => {
    path.push([x, y]);
    const next = jobs[i + 1];
    if (!next) return;
    const mid = (x + next[0]) / 2, swing = (y + next[1]) / 2 + (i % 2 ? 1 : -1) * (13 + (next[0] - x) * .42);
    path.push([mid, Math.min(floor - 6, Math.max(mid < 70 ? 50 : 20, swing))]); // stay below the title
  });
  path.push([191, 13]);
  const trail = [];
  for (let i = 0; i + 1 < path.length; i++) {
    const p1 = path[i], p2 = path[i + 1], p0 = path[i - 1] ?? p1, p3 = path[i + 2] ?? p2;
    for (let q = 0; q < 90; q++) {
      const u = q / 90, at = k => (2 * u ** 3 - 3 * u * u + 1) * p1[k] + (u ** 3 - 2 * u * u + u) * (p2[k] - p0[k]) / 2 +
        (3 * u * u - 2 * u ** 3) * p2[k] + (u ** 3 - u * u) * (p3[k] - p1[k]) / 2;
      trail.push([Math.round(at(0)), Math.round(at(1))]);
    }
  }
  // The dim curve is always there. The bright one is drawn over it once, so
  // the picture is complete even where animations never run.
  const layers = [], chunk = Math.ceil(trail.length / 60);
  if (moving) for (const [x, y] of trail) s.rect(x, y, 2, 2, ink.brass);
  for (let i = 0; i < trail.length; i += chunk) {
    const l = sheet(200, tall);
    for (const [x, y] of trail.slice(i, i + chunk)) l.rect(x, y, 2, 2, ink.gold);
    layers.push(paint(l, 3, 2, 2, moving ? ` class="d" style="animation-delay:${(.4 + layers.length * .05).toFixed(2)}s"` : ''));
  }
  const top = sheet(200, tall);
  for (const [x, y] of jobs) { top.box(x - 2, y - 2, 6, 6, ink.void, ink.coral); top.set(x - 1, y - 1, ink.cream); }
  const labels = eras.map((e, i) => {
    const mid = i * era + era / 2, centred = ' text-anchor="middle"';
    top.stamp(art.icons[e.icon], Math.round(mid) - 12, 100, iconInk);
    return words(3 + mid * 2, 266, 15, ink.cream, e.name, centred) + words(3 + mid * 2, 285, 15, ink.silver, e.year, centred);
  }).join('');
  card('fit', theme, channel.alt,
    paint(s, 3, 2, 2) + layers.join('') + paint(top, 3, 2, 2) + labels +
    pixelText(channel.name, 21, 42, 2, ink.gold) +
    words(22, 64, 15, ink.silver, channel.gloss) +
    link(channel.reach, 22, 85, ink.mint) +
    `<path class="n" fill="${ink.mint}" d="M389 20h8v16h-8z"/>`,
    moving ? '<style>.d{animation:d 1ms both}@keyframes d{from{opacity:0}}.n{animation:n 1.2s steps(1) 4}@keyframes n{50%{opacity:0}}</style>' : '');
}

// A git graph with the same dots as the curve.
function logCard(theme) {
  const t = themes[theme], n = log.commits.length, top = 76, step = 2 * Math.floor(95 / n), rail = 5 + n * step / 2, s = sheet(6, rail);
  s.rect(2, 0, 2, rail, t.rule);
  const rows = log.commits.map(([hash, what], i) => {
    if (cells(what) > 38) throw new Error(`"${what}" is too long for the log card`);
    const dot = 3 + i * step / 2, y = top + i * step;
    s.box(0, dot, 6, 6, ink.void, ink.coral); s.set(1, dot + 1, ink.cream);
    return typed(46, y, t.accent, hash.slice(0, 7)) + words(116, y, 15, t.muted, what);
  });
  card('log', theme, 'My commits in Core AI', [
    prompt(t, 36, 'git log --oneline'), tag(log.tag, 36, t.label),
    paint(s, 24, top - 17, 2), ...rows,
    typed(46, top + n * step, t.dim, `${n} of ${log.total}`),
  ].join(''));
}

function workCard(theme) {
  card('core-ai', theme, work.name, paint(runtime(), 3, 2, 2) +
    pixelText(work.name, 21, 42, 2, ink.cream) + words(22, 64, 15, ink.silver, work.gloss) +
    link(work.link, 22, 85, ink.mint) +
    words(3 + 200, 284, 15, ink.silver, work.caption, ' text-anchor="middle"'));
}

// 2:1 isometric drawing. (x, y) is the middle of a footprint on the floor.
function isometric(s) {
  // Every line runs 2:1, so y1 only says up or down.
  const line = (x0, y0, x1, y1, c, dash = 0) => {
    const right = Math.sign(x1 - x0), down = Math.sign(y1 - y0);
    for (let i = 0; i <= Math.abs(x1 - x0); i++) if (!dash || i % (2 * dash) < dash) s.set(x0 + right * i, y0 + down * (i >> 1), c);
  };
  // Returns pens that draw on the two visible sides.
  const block = (x, y, w, d, h, top, left, right) => {
    const x0 = x - w - d, y0 = y - h + (d - w >> 1);
    for (let c = 0; c < 2 * (w + d); c++) {
      const back = c < 2 * d ? y0 - (c >> 1) : y0 - d + 1 + (c - 2 * d >> 1), front = c < 2 * w ? y0 + (c >> 1) : y0 + w - 1 - (c - 2 * w >> 1);
      s.rect(x0 + c, back, 1, front - back + 1, top); s.rect(x0 + c, front + 1, 1, h, c < 2 * w ? left : right);
    }
    return {
      left(c, v, n, colour) { for (let q = c; q < c + n; q++) s.set(x0 + q, y0 + (q >> 1) + 1 + v, colour); },
      right(c, v, n, colour) { for (let q = c; q < c + n; q++) s.set(x0 + 2 * w + q, y0 + w - (q >> 1) + v, colour); },
    };
  };
  const cage = (x, y, r, h, c, dash = 0) => {
    for (const side of [-2 * r, 2 * r]) {
      line(x + side, y, x, y + r, c, dash); line(x + side, y - h, x, y - h + r, c, dash); line(x + side, y - h, x, y - h - r, c, dash);
      for (let q = 0; q <= h; q++) if (!dash || q % (2 * dash) < dash) s.set(x + side, y - h + q, c);
    }
    for (let q = 0; q <= h; q++) if (!dash || q % (2 * dash) < dash) s.set(x, y - h + r + q, c);
  };
  return {line, block, cage};
}

// A request passes the router. One server is down, and its session, the gold
// cube, moves to the next, which picks up its state from the store at the back.
function runtime() {
  const s = sheet(200, 148, ink.screen), {line, block, cage} = isometric(s), rule = 130, below = 40; // the scene starts this many pixels down, under the title
  // Floor tiles, one per server.
  for (let k = -7; k < 16; k++) { line(0, 16 * k - 4, 199, 16 * k + 96, ink.mesh); line(0, 16 * k - 6, 199, 16 * k - 106, ink.mesh); }
  s.rect(0, rule, 200, 18, ink.screen); s.rect(0, rule, 200, 1, ink.sea);

  const path = (x0, y0, x1, y1, c = ink.sea, dash = 0) => line(x0, below + y0, x1, below + y1, c, dash);
  path(20, 68, 60, 48); path(60, 48, 136, 86);
  path(72, 54, 94, 43); path(104, 70, 126, 59, ink.brick, 2); path(136, 86, 158, 75);
  path(158, 51, 184, 38);
  for (const [x, y] of [[39, 58], [92, 64], [126, 81]]) s.rect(x, below + y, 3, 2, ink.gold);

  for (const [y, lid] of [[34, ink.mint], [27, ink.mint], [20, ink.foam]]) for (const [dy, c] of [[4, ink.sea], [0, lid]])
    for (let j = -4; j <= 4; j++) { const r = Math.round(9 * Math.sqrt(1 - (j / 4.7) ** 2)); s.rect(184 - r, below + y + dy + j, 2 * r + 1, 1, c); }

  const server = (x, y, up) => {
    const b = up ? block(x, below + y, 7, 7, 24, ink.silver, ink.slate, ink.steel) : block(x, below + y, 7, 7, 24, ink.dusk, ink.mauve, ink.plum);
    for (const v of [3, 8, 13, 18]) {
      b.left(2, v, 10, ink.void); b.left(2, v + 1, 10, ink.void); b.left(3, v, 2, up ? ink.mint : ink.coral);
      if (up) b.left(6, v, v % 2 ? 4 : 3, ink.sea);
    }
    for (const v of [4, 7, 10, 13, 16]) b.right(2, v, 10, ink.void);
  };
  server(94, 43, true); cage(94, below + 19, 5, 12, ink.mint);
  server(126, 59, false); cage(126, below + 35, 5, 12, ink.coral, 2);
  server(158, 75, true); block(158, below + 51, 4, 4, 8, ink.cream, ink.gold, ink.amber); cage(158, below + 51, 5, 12, ink.mint);
  for (let i = 0; i < 8; i++) { const u = i / 8, x = (1 - u) ** 2 * 126 + 2 * u * (1 - u) * 146 + u * u * 158, y = (1 - u) ** 2 * 25 + 2 * u * (1 - u) * -5 + u * u * 28; s.rect(x, below + y, 2, 2, ink.gold); }
  s.stamp(['xxxxx', '.xxx.', '..x..'], 156, below + 27, {x: ink.gold});

  cage(60, below + 48, 5, 0, ink.gold);
  for (let r = 8; r >= 0; r--) for (let i = -r; i <= r; i++) { const v = Math.round((r - Math.abs(i)) * 1.25); s.rect(60 + i, below + 29 - v, 1, 2 * v + 1, i < 0 ? ink.gold : ink.amber); }
  for (let i = 0; i < 5; i++) s.set(58 - i, below + 24 + i, ink.cream);

  const terminal = block(22, below + 68, 11, 5, 20, ink.silver, ink.slate, ink.steel);
  for (let v = 3; v < 16; v++) terminal.left(3, v, 16, ink.void);
  s.stamp(['x..', '.x.', '..x', '.x.', 'x..'], 12, below + 54, {x: ink.mint}); terminal.left(10, 9, 5, ink.cream);
  return s;
}

// ---------- README ----------

function writeCards() {
  const cards = [
    {file: 'fit', href: channel.href, alt: channel.alt, still: true},
    {file: 'intro', href: intro.href, alt: `${intro.tag}. ${intro.headline.join(' ')} ${intro.facts.map(([k, v]) => `${k}: ${v}.`).join(' ')}`},
    {file: 'core-ai', href: work.href, alt: work.alt},
    {file: 'log', href: log.href, alt: `${log.tag}. ${log.commits.length} of ${log.total}: ${log.commits.map(([hash, what]) => `${hash} ${what}`).join('; ')}.`},
  ];
  const html = cards.map(c => `  <a href="${esc(c.href)}"><picture>\n` +
    (c.still ? `    <source media="(prefers-reduced-motion: reduce)" srcset="./assets/${c.file}-still.svg">\n` : '') +
    `    <source media="(prefers-color-scheme: dark)" srcset="./assets/${c.file}-dark.svg">\n` +
    `    <img src="./assets/${c.file}-light.svg" width="${W}" align="top" alt="${esc(c.alt)}"></picture></a>\n`).join('');
  const file = new URL('../README.md', import.meta.url), readme = readFileSync(file, 'utf8'), slot = /(<!-- cards -->\n)[\s\S]*?( *<!-- \/cards -->)/;
  if (!slot.test(readme)) throw new Error('README.md needs a <!-- cards --> line and a <!-- /cards --> line');
  writeFileSync(file, readme.replace(slot, (_, open, close) => open + html + close));
}

for (const theme of ['light', 'dark']) {
  introCard(theme);
  fitCard(theme);
  workCard(theme);
  logCard(theme);
}
fitCard('still');
writeCards();
