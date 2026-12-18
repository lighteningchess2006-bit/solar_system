import { Match, roster } from './hoops.js';
import { makeCourt } from './hoops-court.js';

const arena = document.querySelector('[data-arena]');
const get = selector => arena.querySelector(selector);
const canvas = get('[data-floor]');
const draw = makeCourt(canvas);
const toggle = get('[data-toggle]');
const mode = get('[data-mode]');
const speed = get('[data-speed]');
const box = get('[data-box]');
const pad = get('[data-pad]');
const stick = get('[data-stick]');
const actions = [...pad.querySelectorAll('[data-action]')];
const sound = get('[data-sound]');
const fields = [...arena.querySelectorAll('.lineups select')];
const keys = new Set();
const touch = { x: 0, y: 0, boost: false };
const initial = [0, 1, 4, 5];
let game = new Match(initial);
let running = false;
let started = false;
let rate = 1;
let frame = null;
let last = 0;
let remaining = 0;
let audio;

sound.hidden = !window.AudioContext;
sound.onclick = () => {
  audio ??= new AudioContext();
  const enabled = sound.getAttribute('aria-pressed') !== 'true';
  if (enabled) audio.resume();
  else audio.suspend();
  sound.setAttribute('aria-pressed', String(enabled));
  write(sound, enabled ? 'Sound on' : 'Sound off');
  canvas.focus({ preventScroll: true });
};

function tone(hz, endHz, seconds, volume, type = 'sine') {
  const t = audio.currentTime;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(hz, t);
  oscillator.frequency.exponentialRampToValueAtTime(endHz, t + seconds);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(.0001, t + seconds);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(t);
  oscillator.stop(t + seconds);
}

function courtSounds(lastKind, wasLive, ballHeight) {
  if (wasLive && game.phase !== 'live') tone(155, 150, .95, .085, 'sawtooth');
  else if (game.flight?.kind === 'net' && lastKind !== 'net') {
    tone(620, 1050, .34, .06);
    tone(930, 1575, .34, .03);
  } else if (game.flight?.kind === 'rebound' && lastKind !== 'rebound') {
    tone(435, 355, .21, .085, 'triangle');
  } else if (!game.flight && rate === 1 && ballHeight > .38 && game.ball().z <= .38) {
    tone(165, 48, .14, .19);
  }
}

fields.forEach((select, i) => {
  const offset = i < 2 ? 0 : 4;
  roster.slice(offset, offset + 4).forEach((p, j) => select.add(new Option(p.name, offset + j)));
  select.value = initial[i];
  select.onchange = () => {
    const partner = fields[i ^ 1];
    if (select.value === partner.value) partner.value = [...partner.options].find(o => o.value !== select.value).value;
    ratings();
  };
});

function ratings() {
  for (const select of fields) {
    const p = roster[select.value];
    select.nextElementSibling.textContent =
      'Pace ' + p.pace + ' · Shot ' + p.shot + ' · Finish ' + p.finish + ' · D ' + p.defence;
  }
}

const rows = game.players.map(() => {
  const row = get('tbody').insertRow();
  return Array.from({ length: 9 }, () => row.insertCell());
});

function write(node, value) {
  const next = String(value);
  if (node.textContent !== next) node.textContent = next;
}

function boxScore() {
  game.players.forEach((p, i) => {
    const s = p.stats;
    const cells = [p.name, s.pts, s.fg + '/' + s.attempts, s.threes, s.assists, s.boards, s.steals, s.blocks, s.losses];
    cells.forEach((v, j) => write(rows[i][j], v));
  });
}

function display(dt = 0) {
  const done = game.phase === 'final';
  const secs = Math.ceil(game.time);
  write(get('[data-home]'), game.score[0]);
  write(get('[data-away]'), game.score[1]);
  write(get('[data-period]'), done ? 'FT' : game.period > 4 ? 'OT' + (game.period - 4) : 'Q' + game.period);
  write(get('[data-time]'), Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'));
  const clock = get('[data-clock]');
  write(clock, game.time < game.clock || done ? '–' : Math.ceil(game.clock));
  clock.classList.toggle('urgent', !done && game.time >= game.clock && game.clock <= 5);
  write(toggle, done ? 'Rematch' : running ? 'Pause' : started ? 'Resume' : game.cpu ? 'Start sim' : 'Play game');
  write(mode, game.cpu ? 'Take control' : 'Watch CPU');
  write(speed, rate + '× speed');
  if (speed.hidden === game.cpu) speed.hidden = !game.cpu;
  if (pad.hidden !== game.cpu) pad.hidden = game.cpu;
  if (mode.disabled !== done) mode.disabled = done;
  const labels = game.onOffense ? ['Sprint', 'Pass', 'Lob', 'Shoot'] : ['Sprint', 'Switch', 'Steal', 'Block'];
  actions.forEach((button, i) => write(button, labels[i]));
  const caption = game.phase !== 'live' ? game.notice : !started ? 'Play as Tide or watch both teams compete.' :
    !running ? 'Paused' : game.noticeTime > 0 ? game.notice :
    game.cpu ? 'CPU vs CPU  ·  ' + game.owner.name : game.onOffense ? game.owner.name + '  ·  Attack right' :
    game.players[game.control].name + '  ·  Defend the left basket';
  write(get('[data-call]'), caption);
  if (box.open) boxScore();
  const banner = done ? 'FINAL   /   ' + game.notice : !started ? 'TAP TO PLAY   /   TIDE  vs  BLAZE' :
    !running ? 'PAUSED' : game.phase === 'break' ? game.notice : '';
  draw(game, dt, banner);
}

function loop(now) {
  const dt = Math.max(0, Math.min(.08, (now - last) / 1000));
  last = now;
  const down = (a, b) => Number(keys.has(a) || keys.has(b));
  const input = {
    x: touch.x + down('d', 'arrowright') - down('a', 'arrowleft'),
    y: touch.y + down('s', 'arrowdown') - down('w', 'arrowup'),
    boost: touch.boost || keys.has('r'),
  };
  remaining += dt * rate;
  const audible = audio?.state === 'running';
  const kind = game.flight?.kind;
  const live = game.phase === 'live';
  const height = audible && game.ball().z;
  while (remaining >= 1 / 60) {
    game.step(1 / 60, input);
    remaining -= 1 / 60;
  }
  if (audible) courtSounds(kind, live, height);
  if (game.phase === 'final') {
    box.open = true;
    pause();
    return;
  }
  display(dt * rate);
  frame = requestAnimationFrame(loop);
}

function clearInput() {
  keys.clear();
  touch.x = touch.y = 0;
  touch.boost = false;
  game.hold = null;
  actions.forEach(button => button.classList.remove('is-down'));
  stick.firstElementChild.style.transform = '';
}

function pause() {
  cancelAnimationFrame(frame);
  running = false;
  clearInput();
  display();
}

function play() {
  if (running) return;
  if (game.phase === 'final') return restart();
  running = started = true;
  last = performance.now();
  canvas.focus({ preventScroll: true });
  frame = requestAnimationFrame(loop);
  display();
  const bounds = canvas.getBoundingClientRect();
  if (bounds.bottom > innerHeight || bounds.top < 0) {
    const fits = bounds.bottom - arena.getBoundingClientRect().top <= innerHeight;
    (fits ? arena : get('.score-strip')).scrollIntoView({ block: 'start' });
  }
}

function restart(lineup = game.lineup) {
  pause();
  game = new Match(lineup, game.cpu);
  remaining = 0;
  box.open = false;
  get('[data-roster]').open = false;
  play();
}

function toggleGame() {
  if (running) pause();
  else play();
}
toggle.onclick = canvas.onclick = toggleGame;
get('[data-new]').onclick = () => restart();
mode.onclick = () => {
  clearInput();
  game.cpu = !game.cpu;
  rate = 1;
  play();
  canvas.focus({ preventScroll: true });
  display();
};
speed.onclick = () => {
  rate = rate === 4 ? 1 : rate * 2;
  canvas.focus({ preventScroll: true });
  display();
};
get('[data-roster]').ontoggle = event => {
  if (event.target.open && running) pause();
};
get('[data-roster] form').onsubmit = event => {
  event.preventDefault();
  restart(fields.map(field => Number(field.value)));
};
box.ontoggle = boxScore;

const commands = { q: 'shoot', c: 'pass', e: 'lob', f: 'steal' };
const movement = ['r', 'a', 'd', 's', 'w', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'];
arena.addEventListener('keydown', event => {
  if (event.ctrlKey || event.altKey || event.metaKey || event.target !== canvas) return;
  const key = event.key.toLowerCase();
  if (['enter', 'p', ' '].includes(key)) {
    if (!event.repeat) toggleGame();
  } else if (!game.cpu && (movement.includes(key) || Object.hasOwn(commands, key))) {
    if (!event.repeat) {
      if (!started) play();
      if (running) {
        keys.add(key);
        if (commands[key]) game.action(commands[key]);
      }
    }
  } else return;
  event.preventDefault();
});
window.addEventListener('keyup', event => {
  const key = event.key.toLowerCase();
  if (keys.delete(key) && key === 'q') game.release();
});

function pointerControl(element, press, release, move) {
  let active = null;
  element.addEventListener('pointerdown', event => {
    if (active !== null || game.phase === 'final') return;
    event.preventDefault();
    if (!running) play();
    active = event.pointerId;
    element.setPointerCapture(active);
    press(event);
  });
  if (move) element.addEventListener('pointermove', event => {
    if (active === event.pointerId) move(event);
  });
  element.addEventListener('lostpointercapture', event => {
    if (active !== event.pointerId) return;
    active = null;
    release();
  });
}

function moveStick(event) {
  const rect = stick.getBoundingClientRect();
  const dx = event.clientX - rect.left - rect.width / 2;
  const dy = event.clientY - rect.top - rect.height / 2;
  const radius = rect.width * .31;
  const length = Math.max(radius, Math.hypot(dx, dy));
  touch.x = dx / length;
  touch.y = dy / length;
  stick.firstElementChild.style.transform = 'translate(' + touch.x * radius + 'px,' + touch.y * radius + 'px)';
}

pointerControl(stick, moveStick, () => {
  touch.x = touch.y = 0;
  stick.firstElementChild.style.transform = '';
}, moveStick);
for (const button of actions) {
  const key = button.dataset.action;
  pointerControl(button, () => {
    button.classList.add('is-down');
    if (key === 'boost') touch.boost = true;
    else game.action(key === 'lob' && !game.onOffense ? 'steal' : key);
  }, () => {
    button.classList.remove('is-down');
    if (key === 'boost') touch.boost = false;
    if (key === 'shoot') game.release();
  });
}

window.addEventListener('blur', () => { if (running) pause(); });
new IntersectionObserver(entries => {
  if (!entries[0].isIntersecting && running) pause();
}).observe(canvas);
document.addEventListener('visibilitychange', () => { if (document.hidden && running) pause(); });
arena.addEventListener('focusout', event => {
  if (running && event.relatedTarget && !arena.contains(event.relatedTarget)) pause();
});
ratings();
display();
