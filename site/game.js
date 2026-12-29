'use strict';

const el = id => document.getElementById(id);
const sky = el('sky');
const ctx = sky.getContext('2d');
const panel = document.querySelector('main');
const heading = document.querySelector('h1');
const pauseButton = el('pause');
const action = el('action');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const month = new Intl.DateTimeFormat('en-US', {month: 'short', timeZone: 'UTC'});
const green = '#7ee787', gold = '#ffc45f';
const duration = 90;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const digits = n => String(n).padStart(6, '0');
const keys = new Set();
const ship = {x: .5, aim: .5, bank: 0, recoil: 0};
const stars = Array.from({length: 310}, () => [Math.random(), Math.random(), Math.random()]);
let width, height, topY, span, fieldX, fieldY, dx, dy, shipY, scale;
let state = 'loading', calendar, cells = [], waves = [], wave = 0;
let shots = [], sparks = [], flashes = [], labels = [], pointer = null;
let score = 0, best = 0, left = 0, time = duration, streak = 0, combo = 1;
let chainTime = 0, cooldown = 0, clock = 0, lastFrame = 0;
try { best = Number(localStorage.getItem('commit-orbit.best')) || 0; } catch {}

function layout() {
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  width = sky.clientWidth;
  height = sky.clientHeight;
  sky.width = Math.round(width * pixelRatio);
  sky.height = Math.round(height * pixelRatio);
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  topY = document.querySelector('header').getBoundingClientRect().bottom;
  span = document.querySelector('footer').getBoundingClientRect().top - topY;
  const cols = waves[wave]?.columns || 53;
  dx = Math.min((width - 2 * el('sector').getBoundingClientRect().left) / cols, 30);
  dy = Math.min(dx, span * .029);
  fieldX = (width - dx * cols) / 2;
  fieldY = topY + Math.max(21, span * .103);
  shipY = topY + span * (span < 470 ? .873 : .815);
  scale = Math.min(1.2, span / 565, width / 370);
  panel.style.top = topY + span * (span < 470 ? .56 : .535) + 'px';
}

function setText(id, value) {
  const node = el(id);
  if (node.textContent !== String(value)) node.textContent = value;
}

function hud() {
  const seconds = Math.max(0, Math.ceil(time));
  setText('timer', Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0'));
  el('timer').classList.toggle('low', seconds <= 10);
  setText('days', left);
  setText('score', digits(score));
  setText('combo', '×' + combo);
  setText('best', 'Best ' + digits(Math.max(best, score)));
}

function show(mode, title, text, label) {
  state = mode;
  keys.clear();
  pointer = null;
  ship.aim = ship.x;
  document.body.classList.toggle('flying', mode === 'play');
  panel.hidden = mode === 'play';
  pauseButton.disabled = mode !== 'play';
  sky.removeAttribute('title');
  if (panel.hidden) return;
  heading.textContent = title;
  el('message').textContent = text;
  action.disabled = false;
  action.textContent = label;
}

// Freeze the week ranges for a whole run, including across orientation changes.
function prepare() {
  const weeks = Math.ceil(calendar.counts.length / 7);
  const n = Math.ceil(weeks / Math.max(12, Math.floor(width * .9 / 14)));
  waves = [];
  for (let i = 0; i < n; i++) {
    const first = Math.round(weeks * i / n);
    const columns = Math.round(weeks * (i + 1) / n) - first;
    const days = calendar.counts.slice(first * 7, (first + columns) * 7);
    if (days.some(Boolean)) waves.push({first, columns, days});
  }
  left = calendar.counts.filter(Boolean).length;
  time = duration;
  score = streak = chainTime = wave = 0;
  combo = 1;
  loadWave();
  hud();
}

function loadWave() {
  const {first, days} = waves[wave];
  setText('sector', waves.length > 1
    ? 'Wave ' + (wave + 1) + ' / ' + waves.length
    : calendar.total.toLocaleString('en-US') + ' contributions');
  const peak = Math.max(...calendar.counts);
  cells = days.map((count, i) => ({
    count, col: Math.floor(i / 7), row: i % 7, live: count > 0,
    date: new Date(Date.parse(calendar.start) + (first * 7 + i) * 86400000),
    light: Math.log1p(count) / Math.log1p(peak)
  }));
  for (const cell of cells) {
    if (!cell.row) cell.month = month.format(cell.date);
  }
  shots = [];
  flashes = [];
  sparks = [];
  labels = [];
  cooldown = 0;
  Object.assign(ship, {x: .5, aim: .5, recoil: 0, bank: 0});
  layout();
}

function activate() {
  if (state === 'error') return load();
  if (state === 'loading') return;
  if (state === 'play') return show('pause', 'Paused', left + ' days left · ' + score + ' points', 'Resume');
  if (state === 'end') prepare();
  show('play');
}
function finish(won) {
  const record = score > best;
  best = Math.max(score, best);
  try { localStorage.setItem('commit-orbit.best', best); } catch {}
  show('end', won ? 'Orbit clear' : 'Time up',
    (record ? 'New best · ' : '') + score + ' points · ' +
    (won ? Math.ceil(time) + ' s to spare' : left + ' days left'), 'Play again');
}

action.addEventListener('click', activate);
pauseButton.addEventListener('click', activate);
window.addEventListener('resize', layout);
window.addEventListener('blur', () => { if (state === 'play') activate(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'play') activate();
});
window.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest('a')) return;
  if (['Space', 'KeyP', 'Escape', 'Enter'].includes(e.code)) {
    e.preventDefault();
    if (e.repeat || (e.code === 'Escape' && state !== 'play')) return;
    activate();
  } else if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) {
    e.preventDefault();
    if (state === 'ready') activate();
    if (state === 'play') keys.add(e.code);
  }
});
window.addEventListener('keyup', e => keys.delete(e.code));

function steer(e) {
  if (state !== 'play') {
    const col = Math.floor((e.clientX - fieldX) / dx);
    const row = Math.floor((e.clientY - fieldY) / dy);
    const cell = row >= 0 && row < 7 && cells[col * 7 + row];
    sky.title = cell ? cell.date.toISOString().slice(0, 10) + ' · ' + cell.count +
      (cell.count === 1 ? ' contribution' : ' contributions') : '';
    return;
  }
  if (pointer === e.pointerId) ship.aim = clamp((e.clientX - fieldX) / (width - fieldX * 2), 0, 1);
}
sky.addEventListener('pointerdown', e => {
  if (!e.isPrimary || state !== 'play') return;
  sky.setPointerCapture(e.pointerId);
  pointer = e.pointerId;
  steer(e);
});
sky.addEventListener('pointermove', steer);
sky.addEventListener('lostpointercapture', () => { pointer = null; });

function hit(cell) {
  cell.live = false;
  left--;
  chainTime = 1.05;
  combo = Math.min(5, 1 + Math.floor(++streak / 5));
  const value = cell.count * combo;
  score += value;
  const x = fieldX + dx * (cell.col + .5), y = fieldY + dy * (cell.row + .5);
  if (!reduced.matches) {
    flashes.push({x, y, age: 0});
    labels.push({x, y, text: '+' + value, age: 0});
    for (let i = 0; i < 11; i++) {
      const a = Math.random() * Math.PI * 2, v = 45 + 155 * Math.random();
      sparks.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, ink: i % 3 ? green : gold});
    }
  }
}

function update(dt) {
  time -= dt;
  if (time <= 0) { hud(); finish(false); return; }
  chainTime -= dt;
  if (chainTime <= 0) { streak = 0; combo = 1; }
  const dir = Number(keys.has('ArrowRight') || keys.has('KeyD')) -
              Number(keys.has('ArrowLeft') || keys.has('KeyA'));
  const cols = waves[wave].columns;
  if (dir) ship.aim = clamp(ship.x + dir * dt * Math.min(1, 27 / cols), 0, 1);
  const step = clamp(ship.aim - ship.x, -dt * 2.4, dt * 2.4);
  ship.x += step;
  ship.bank += (clamp(step / dt, -1, 1) - ship.bank) * Math.min(1, dt * 14);
  ship.recoil = Math.max(0, ship.recoil - dt * 15);
  cooldown -= dt;
  if (cooldown <= 0) {
    cooldown += .078;
    ship.recoil = 1;
    // Assist by up to one adjacent week so narrow columns stay playable.
    const origin = ship.x * cols;
    let aim = origin, distance = 1.51;
    for (const cell of cells) {
      const d = Math.abs(cell.col + .5 - origin);
      if (cell.live && d < distance) { distance = d; aim = cell.col + .5; }
    }
    shots.push({origin, aim, travel: 0});
  }
  for (const s of shots) {
    const prev = s.travel;
    s.travel += dt * 3.8;
    // Sweep the whole beam segment to avoid skipping rows on slow displays.
    for (let i = cells.length - 1; i >= 0; i--) {
      const cell = cells[i];
      if (!cell.live || cell.col + .5 !== s.aim) continue;
      const crossing = (shipY - 29 * scale - fieldY - (cell.row + 1) * dy) / span;
      if (prev <= crossing && s.travel >= crossing) {
        hit(cell);
        s.travel = 1;
        break;
      }
    }
  }
  shots = shots.filter(s => s.travel < 1);
  if (left === 0) finish(true);
  else if (!cells.some(c => c.live)) { wave++; loadWave(); }
  hud();
}

function line(x1, y1, x2, y2, color, size = 1) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineWidth = size;
  ctx.strokeStyle = color;
  ctx.stroke();
}
function glow(x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'transparent');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}

function space() {
  ctx.fillStyle = '#030a10';
  ctx.fillRect(0, 0, width, height);
  glow(width * .5, fieldY + 3 * dy, Math.max(width * .46, span * .65), '#06516d45');
  for (let x = width / 2; x < width; x += 54) {
    line(x, topY, x, topY + span, '#50d6fc08');
    if (x !== width / 2) line(width - x, topY, width - x, topY + span, '#50d6fc08');
  }
  for (let y = topY; y < topY + span; y += 54) line(0, y, width, y, '#50d6fc08');
  for (const [u, v, z] of stars) {
    const x = u * width, y = ((v + clock * (.003 + z * .011)) % 1) * height;
    ctx.globalAlpha = .18 + z * .55;
    line(x, y, x, y + 1 + (state === 'play' && !reduced.matches ? z * z * 5 : 0),
      z > .88 ? '#cdeeff' : '#83bee4', z * 1.3 + .3);
  }
  ctx.globalAlpha = 1;
  // A curved atmospheric rim falls away behind the engines.
  const r = Math.max(width * 1.45, 1000), y = topY + span * .95;
  const rim = ctx.createRadialGradient(width / 2, y + r, r - 50, width / 2, y + r, r + 155);
  for (const [offset, color] of [[0, '#030a10'], [.21, '#0d2442'], [.24, '#2975a5'], [.25, '#0f406d'], [.38, '#0c214672'], [1, 'transparent']]) rim.addColorStop(offset, color);
  ctx.fillStyle = rim;
  ctx.fillRect(0, y - 155, width, height);
}

function field() {
  let lastMonth = '', lastX = -80;
  ctx.font = '11px Menlo, monospace';
  for (const cell of cells) {
    const x = fieldX + cell.col * dx, y = fieldY + cell.row * dy;
    if (cell.row === 0) {
      const name = cell.month;
      if ((cell.col || cell.date.getUTCDate() < 19) && name !== lastMonth && x - lastX >= 34 && x < width - fieldX - 18) {
        ctx.fillStyle = '#94b8ca';
        ctx.fillText(name, x + 1, y - 9);
        lastX = x;
      }
      lastMonth = name;
    }
    const l = cell.light;
    const gap = Math.max(.8, Math.min(dx, dy) * .14);
    ctx.fillStyle = cell.live ? 'hsl(' + (151 - 27 * l) + ' 65% ' + (16 + 58 * l) + '%)' : '#0c2330';
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x + gap / 2, y + gap / 2, dx - gap, dy - gap, Math.min(2.7, gap * .8));
    } else {
      ctx.rect(x + gap / 2, y + gap / 2, dx - gap, dy - gap);
    }
    ctx.fill();
    if (cell.live) line(x + gap, y + gap / 2 + .5, x + dx - gap, y + gap / 2 + .5, '#bfffff3b');
  }
  if (state === 'play') {
    const x = fieldX + ship.x * (width - 2 * fieldX);
    ctx.setLineDash([4, 7]);
    line(x, fieldY, x, shipY, '#8dffff39');
    ctx.setLineDash([]);
    for (const s of shots) {
      const y = shipY - scale * 29 - s.travel * span;
      if (y < topY + 8) continue;
      const sx = fieldX + dx * (s.origin + (s.aim - s.origin) * Math.min(1, s.travel * 3));
      line(sx, y, sx, y + 22 * scale, '#ff982d40', 6);
      line(sx, y, sx, y + 19 * scale, gold, 2.4);
      line(sx, y, sx, y + 11 * scale, '#fffbd7', 1.3);
    }
    if (chainTime > 0) {
      const box = el('combo').getBoundingClientRect();
      line(box.left, box.bottom + 3, box.left + box.width * chainTime / 1.05, box.bottom + 3, gold, 2);
    }
  }
}

function polygon(ink, ...p) {
  ctx.beginPath();
  ctx.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
  ctx.closePath();
  ctx.fillStyle = ink;
  ctx.fill();
}
function fighter() {
  ctx.save();
  const x = fieldX + ship.x * (width - 2 * fieldX);
  ctx.translate(x, shipY + (reduced.matches ? 0 : 2.5 * Math.sin(clock * 3) + ship.recoil * 2));
  ctx.scale(scale, scale);
  ctx.rotate(ship.bank * .18);
  const tail = 58 + 5 * Math.sin(41 * clock) + 4 * Math.cos(23 * clock);
  glow(0, 29, 76, '#4265ff66');
  for (const side of [1, -1]) {
    ctx.save();
    ctx.scale(side, 1);
    glow(11, 22, 20, '#6253ffca');
    polygon('#552eff78', 4, 15, 17, 15, 10, tail + 9);
    polygon('#568dff', 6, 17, 15, 17, 10, tail - 8);
    polygon('#a5faff', 7, 17, 14, 17, 10, tail - 18);
    polygon('#30659b', 5,-19, 34,16, 35,25, 9,14);
    polygon('#8ccaf4', 5,-19, 34,16, 16,10);
    polygon('#ccf7ff', 6,-18, 33,15, 7,-10);
    polygon('#172d50', 5,-10, 30,18, 9,10);
    polygon('#4cdfff', 21,8, 32,16, 33,19, 24,14);
    polygon('#76a2cd', 5,-14, 15,-7, 17,18, 5,18);
    polygon('#182e55', 10,-10, 15,-5, 16,16, 10,11);
    line(7, 18, 15, 18, '#94feff', 2);
    polygon('#baf8ff', 0,-39, 10,-5, 8,10, 0,19);
    polygon(side === 1 ? '#4672a5' : '#8dc9ea', 0,-39, 7,-5, 7,12, 0,19);
    polygon('#082448', 0,-24, 5,-6, 3,3, 0,6);
    polygon('#20e6ff', 0,-19, 3,-7, 2,-2, 0,0);
    line(0, -38, 0, -24, '#fff');
    ctx.restore();
  }
  if (state === 'play' && ship.recoil) glow(0, -37, 14, '#ffd180cc');
  ctx.restore();
}

function effects(dt) {
  sparks = sparks.filter(p => (p.age += dt) < .42);
  for (const p of sparks) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += dt * 360;
    ctx.globalAlpha = 1 - p.age / .42;
    line(p.x, p.y, p.x - p.vx * .023, p.y - p.vy * .023, p.ink, 2);
  }
  flashes = flashes.filter(f => (f.age += dt) < .24);
  for (const f of flashes) {
    ctx.globalAlpha = 1 - f.age / .24;
    glow(f.x, f.y, 26, '#ceffff');
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.age * 120, 0, Math.PI * 2);
    ctx.strokeStyle = green;
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }
  labels = labels.filter(p => (p.age += dt) < .55);
  ctx.font = 'bold 13px Menlo, monospace';
  ctx.textAlign = 'center';
  for (const p of labels) {
    ctx.globalAlpha = 1 - p.age / .55;
    ctx.fillStyle = '#fff5bb';
    ctx.fillText(p.text, p.x, p.y - 18 - 75 * p.age);
  }
  ctx.textAlign = 'start';
  ctx.globalAlpha = 1;
}

function draw(now) {
  const dt = Math.min(.1, Math.max(.001, (now - lastFrame) / 1000));
  lastFrame = now;
  if (state === 'play') update(dt);
  if (!reduced.matches && state !== 'pause') clock += dt;
  space();
  if (cells.length) {
    field();
    fighter();
    effects(state === 'pause' ? 0 : dt);
  }
  requestAnimationFrame(draw);
}

async function load() {
  state = 'loading';
  action.disabled = true;
  try {
    const response = await fetch('./calendar.json');
    if (!response.ok) throw new Error('Calendar unavailable');
    calendar = await response.json();
    if (!calendar.counts.some(Boolean)) throw new Error('Calendar empty');
    prepare();
    show('ready', 'Commit Orbit', 'Clear every lit day in 90 seconds. Brighter days score more.', 'Launch');
  } catch (error) {
    console.error(error);
    show('error', 'Commit Orbit', 'Couldn’t load the contribution calendar.', 'Retry');
  }
}
layout();
load();
requestAnimationFrame(draw);
