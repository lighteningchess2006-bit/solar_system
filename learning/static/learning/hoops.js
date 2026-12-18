// Court coordinates are metres. The home team attacks the right basket.
export const rims = [{ x: 26.4, y: 7.5 }, { x: 1.6, y: 7.5 }];
export const teams = ['Tide', 'Blaze'];
export const roster = [
  // Name, jersey, pace, shooting, finishing, defence, skin, hair
  ['Kai Vale', 4, 94, 95, 73, 78, '#a56240', 1],
  ['Leon Cross', 21, 79, 75, 96, 92, '#75452f', 2],
  ['Noah Park', 8, 89, 89, 81, 83, '#e4a477', 0],
  ['Eli Ford', 12, 86, 80, 84, 96, '#905336', 3],
  ['Jay Ellis', 7, 96, 89, 80, 74, '#75452f', 3],
  ['Drew Stone', 32, 76, 77, 95, 95, '#cf8e63', 1],
  ['Max Reed', 14, 82, 96, 77, 80, '#da9767', 0],
  ['Trey Banks', 10, 90, 81, 88, 89, '#8f5132', 2],
].map(([name, number, pace, shot, finish, defence, skin, hair]) =>
  ({ name, number, pace, shot, finish, defence, skin, hair }));

export const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const isThree = (p, rim) => distance(p, rim) > 6.75 || Math.abs(p.y - rim.y) > 6.6;
const direction = team => team === 0 ? 1 : -1;
const partner = p => p.index ^ 1;
const opponent = p => p.index ^ 2;
const speed = p => 4.6 + (p.pace - 75) * .068;
const periodLength = n => n <= 4 ? 60 : 30;
const shotClock = 24;
const freshStats = () => ({ pts: 0, fg: 0, attempts: 0, threes: 0, assists: 0,
  boards: 0, steals: 0, blocks: 0, losses: 0 });

function steer(p, dx, dy, pace, dt) {
  const scale = pace / Math.max(1, Math.hypot(dx, dy));
  const response = 1 - Math.exp(-dt * (p.stun > 0 ? 2 : 11));
  p.vx += (dx * scale - p.vx) * response;
  p.vy += (dy * scale - p.vy) * response;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.stride += Math.hypot(p.vx, p.vy) * dt * 3;
  if (Math.abs(p.vx) > .8) p.face = Math.sign(p.vx);
}

function player(definition, index) {
  return { ...definition, index, team: index >> 1, stats: freshStats(), energy: 1,
    jump: 0, stun: 0, cooldown: 0, stride: index, reach: 0, follow: 0 };
}

export class Match {
  constructor(lineup = [0, 1, 4, 5], cpu = false) {
    this.lineup = lineup;
    this.players = lineup.map((id, i) => player(roster[id], i));
    this.cpu = cpu;
    this.score = [0, 0];
    this.period = 1;
    this.time = 60;
    this.elapsed = 0;
    this.phase = 'live';
    this.notice = '';
    this.noticeTime = 0;
    this.checkBall(0, true);
  }

  get owner() { return this.players[this.handler]; }
  get rim() { return rims[this.owner.team]; }
  get onOffense() { return this.owner.team === 0; }
  get meter() { return this.hold === null ? null : Math.min(1, this.hold / .95); }
  get window() {
    return .086 + (this.owner.shot - 80) * .001 - .026 * this.pressure(this.owner);
  }

  announce(message, duration = 1.7) {
    this.notice = message;
    this.noticeTime = duration;
  }

  possession(index, reset = true) {
    const p = this.players[index];
    this.handler = index;
    this.control = p.team ? opponent(p) : index;
    this.recover = p.team === 1;
    this.flight = null;
    this.hold = null;
    this.aiWait = .5 + Math.random() * .75;
    this.handTime = 0;
    if (reset) {
      this.clock = shotClock;
      this.passer = null;
      this.passes = 0;
      this.lane = Math.random() < .5 ? 1 : -1;
    }
  }

  checkBall(team, front = false) {
    const dir = direction(team);
    this.possession(team * 2);
    for (const p of this.players) {
      const mate = p.index % 2;
      const attacking = team === p.team;
      const x = front ? (attacking ? 16 : 20) + mate * 4 : (attacking ? 2.5 : 10) + mate * 4;
      p.x = team ? 28 - x : x;
      p.y = mate ? 3.6 : 9;
      p.face = attacking ? dir : -dir;
      p.vx = p.vy = p.jump = p.stun = p.cooldown = p.reach = p.follow = 0;
    }
  }

  pressure(p) {
    let worst = 0;
    const rim = rims[p.team];
    for (const d of this.players) {
      if (d.team === p.team) continue;
      const behind = distance(d, rim) > distance(p, rim) + .3;
      const coverage = clamp((2.85 - distance(p, d)) / 2.25, 0, 1);
      worst = Math.max(worst, coverage * (behind ? .4 : 1) * d.defence / 95 + (d.jump && coverage * .48));
    }
    return Math.min(1, worst);
  }

  action(key) {
    if (this.cpu || this.phase !== 'live') return;
    const p = this.players[this.control];
    if (!this.onOffense) {
      if (key === 'pass') {
        this.control = partner(p);
        this.recover = true;
      } else if (key === 'shoot' && !p.cooldown) {
        p.jump = .58;
        p.cooldown = .85;
      } else if (key === 'steal' && !this.flight && !p.cooldown) {
        p.reach = .32;
        p.cooldown = 1.1;
        if (distance(p, this.owner) < 1.55 && Math.random() < .36 + (p.defence - 80) * .011) {
          this.takeaway(p);
        } else {
          p.stun = .45;
          this.announce('Missed reach', .75);
        }
      }
      return;
    }
    if (this.flight || this.hold !== null) return;
    if (key === 'shoot') this.hold = 0;
    if (key === 'pass') this.pass();
    if (key === 'lob') {
      const cutter = this.players[partner(p)];
      if (distance(cutter, this.rim) > 6 || distance(p, this.rim) > 11) {
        this.announce('Move closer and wait for the cut');
      } else this.pass(true);
    }
  }

  release() {
    if (this.hold !== null && !this.cpu) this.shoot();
  }

  takeaway(p) {
    this.owner.stats.losses++;
    p.stats.steals++;
    this.possession(p.index);
    this.announce(p.name + ' • Steal');
  }

  launch(kind, target, duration, height, z, extra = {}) {
    const p = this.owner;
    const from = { x: p.x + .32 * p.face, y: p.y, z: kind === 'shot' ? 2.45 : 1.4 };
    this.flight = { kind, from, to: { x: target.x, y: target.y, z },
      age: 0, duration, height, ...extra };
  }

  pass(lob = false) {
    const p = this.owner;
    const receiver = this.players[partner(p)];
    const target = lob ? { x: this.rim.x - .38 * direction(p.team), y: 7.5 } : receiver;
    const duration = lob ? .48 + distance(receiver, target) * .12 : .14 + distance(p, receiver) / 20;
    p.follow = .27;
    this.launch(lob ? 'lob' : 'pass', target, duration, lob ? 1.45 : .28, lob ? 3.22 : 1.32, { receiver });
  }

  shoot(dunk = false) {
    const p = this.owner;
    const range = distance(p, this.rim);
    const three = isThree(p, this.rim) && !dunk;
    const contest = this.pressure(p);
    const release = this.meter;
    const error = release === null ? null : release - .8;
    const green = error !== null && Math.abs(error) <= this.window;
    const quality = range < 3 ? p.finish : p.shot;
    const base = (dunk ? .96 : range < 2 ? .86 : three ? .49 : .62) + (quality - 85) * .007;
    const penalty = contest * .32 + (1 - p.energy) * .16 + Math.max(0, range - 7.5) * .085;
    const odds = error === null ? base - penalty : green ? 1 - Math.max(0, penalty - .22)
      : base + .16 - Math.abs(error) * 1.65 - penalty;
    const defender = this.players.filter(d => d.team !== p.team)
      .sort((a, b) => distance(a, p) - distance(b, p))[0];
    const close = distance(defender, p) < 1.6 && distance(defender, this.rim) < range + .25;
    if (close && (this.cpu || defender.index !== this.control) && Math.random() < .48) defender.jump = .55;
    const blocked = close && defender.jump > .08 && Math.random() < (green ? .08 : .45) * defender.defence / 85;
    const made = !blocked && Math.random() < clamp(odds, 0, 1);
    if (blocked) defender.stats.blocks++;
    p.stats.attempts++;
    p.jump = dunk ? .39 : .62;
    p.follow = .72;
    this.hold = null;
    const timing = error === null ? '' : green ? 'Perfect release' : error < 0 ? 'Early' : 'Late';
    const move = dunk ? 'Alley-oop' : range < 2 ? 'Layup' : three ? 'Three' : 'Jumper';
    const coverage = contest > .65 ? 'Smothered' : contest > .28 ? 'Contested' : 'Open';
    this.announce([timing || move, coverage].join(' • '));
    const target = blocked ? defender : this.rim;
    this.launch('shot', target, blocked ? .23 : dunk ? .21 : .42 + range * .055,
      blocked ? .18 : dunk ? .18 : .52 + range * .19, blocked ? 2.45 : 3.05,
      { made, blocked, points: three ? 3 : 2, timing, move, coverage });
    if (dunk) this.flight.from.z = 3.33;
  }

  ball() {
    const f = this.flight;
    if (f) {
      const t = Math.min(1, f.age / f.duration);
      return {
        x: f.from.x + (f.to.x - f.from.x) * t,
        y: f.from.y + (f.to.y - f.from.y) * t,
        z: f.from.z + (f.to.z - f.from.z) * t + 4 * f.height * t * (1 - t),
      };
    }
    const p = this.owner;
    const bounce = (this.elapsed * (p.boost ? 3.6 : 2.5)) % 1;
    return { x: p.x + p.face * .39, y: p.y + .19,
      z: this.hold === null ? .13 + 3.8 * bounce * (1 - bounce) : 1.22 + .97 * this.meter };
  }

  resolveFlight() {
    const f = this.flight;
    const p = this.owner;
    if (f.kind === 'pass' || f.kind === 'lob') {
      this.passer = p;
      this.passes++;
      this.possession(f.receiver.index, false);
      if (f.kind === 'lob') this.shoot(true);
      return;
    }
    if (f.kind === 'rebound') {
      const value = q => distance(q, f.to) - q.defence / 125 - (q.jump ? .45 : 0) + Math.random() * .3;
      const rebounder = this.players.map(q => ({ q, rank: value(q) })).sort((a, b) => a.rank - b.rank)[0].q;
      rebounder.stats.boards++;
      rebounder.jump = .37;
      this.possession(rebounder.index);
      if (rebounder.team === p.team) this.clock = 14;
      this.announce(rebounder.name + ' • Rebound', 1.2);
      return;
    }
    if (f.kind === 'net') {
      this.checkBall(1 - p.team);
      return;
    }
    const detail = f.timing || f.move;
    if (f.made) {
      this.score[p.team] += f.points;
      p.stats.pts += f.points;
      p.stats.fg++;
      if (f.points === 3) p.stats.threes++;
      if (this.passer && this.handTime < 3) this.passer.stats.assists++;
      this.announce(p.name + ' +' + f.points + ' • ' + detail, 2.2);
      this.launch('net', this.rim, .53, .05, .15, { from: f.to });
    } else {
      this.announce(f.blocked ? 'Blocked!' : detail + ' • ' + f.coverage + ' • Miss', 1.3);
      const target = {
        x: clamp(f.to.x - direction(p.team) * (1 + Math.random() * 3.2), .55, 27.45),
        y: clamp(f.to.y + (Math.random() - .5) * 6, .55, 14.45),
      };
      this.launch('rebound', target, .82, f.blocked ? .2 : .72, 1.66, { from: f.to });
    }
  }

  think(dt) {
    const p = this.owner;
    const mate = this.players[partner(p)];
    const range = distance(p, this.rim);
    const contested = this.pressure(p);
    const openMate = this.pressure(mate) < contested - .18;
    this.aiWait -= dt;
    if (this.aiWait > 0 && Math.min(this.time, this.clock) > .5) return;
    if (Math.min(this.time, this.clock) < 1.15 || range < 1.9) {
      this.shoot();
    } else if (this.passes < 3 && distance(mate, this.rim) < 9 &&
      (openMate || Math.random() < .29)) {
      this.pass(distance(mate, this.rim) < 3 && openMate && range < 9);
    } else if (range < 8.1 && (contested < .48 || this.handTime > 3 || Math.random() < .26)) {
      this.shoot();
    } else {
      this.aiWait = .43 + Math.random() * .57;
    }
  }

  move(p, dt, input) {
    const attacking = this.owner.team === p.team;
    const dir = direction(this.owner.team);
    const f = this.flight;
    const controlled = !this.cpu && this.control === p.index;
    const moving = input.x || input.y;
    const sprint = controlled && moving && input.boost && p.energy > .05;
    p.boost = sprint;
    p.energy = clamp(p.energy + dt * (sprint ? -.23 : .095), 0, 1);
    const pace = speed(p) * (sprint ? 1.28 : 1) * (p.stun ? .32 : 1);
    const target = (x, y, factor = 1) => steer(p, (x - p.x) * 1.4, (y - p.y) * 1.4, pace * factor, dt);
    // Recover in transition until the user takes over or comes back into view.
    if (controlled && !attacking) {
      if (moving) this.recover = false;
      if (Math.abs(this.owner.x - p.x) > 8) this.recover = true;
    }
    if (f?.receiver === p) {
      target(f.to.x, f.to.y, 1.28);
      if (f.kind === 'lob' && f.duration - f.age < .25) p.jump = .5;
    } else if (controlled && (attacking || !this.recover || f?.kind === 'rebound')) {
      steer(p, input.x || 0, input.y || 0, pace * (this.hold !== null ? .2 : 1), dt);
    } else if (f?.kind === 'rebound' || f?.kind === 'shot') {
      target(f.to.x, f.to.y, p === this.owner && p.jump ? .1 : .87);
    } else if (attacking && p === this.owner) {
      const range = distance(p, this.rim);
      const lane = this.lane * clamp((range - 2) * .48, 0, 3.7);
      target(this.rim.x - dir * .8, 7.5 + lane + Math.sin(this.handTime * 3) * .9, .93);
    } else if (attacking) {
      const side = this.owner.y > 7.5 ? -1 : 1;
      const cut = this.handTime % 5 > 2.4 && distance(this.owner, this.rim) < 11;
      const advance = Math.max(cut ? 1.2 : 4.7, Math.abs(this.owner.x - this.rim.x) - 6);
      target(this.rim.x - dir * advance, 7.5 + side * (cut ? 1.25 : 5.25));
    } else {
      const mark = this.players[opponent(p)];
      const gap = clamp(distance(mark, this.rim) * .17, .55, 2.35);
      target(mark.x + dir * gap, mark.y * .84 + 1.2, .89);
      p.face = mark.x > p.x ? 1 : -1;
    }
  }

  separate() {
    for (const p of this.players) {
      for (let i = p.index + 1; i < 4; i++) {
        const q = this.players[i];
        const gap = distance(p, q);
        if (gap >= .92) continue;
        const push = (.92 - gap) / (gap || 1) * .5;
        const dx = (p.x - q.x) * push;
        const dy = (p.y - q.y) * push;
        p.x += dx; p.y += dy;
        q.x -= dx; q.y -= dy;
      }
      p.x = clamp(p.x, .45, 27.55);
      p.y = clamp(p.y, .45, 14.55);
    }
  }

  endPeriod() {
    const final = this.period >= 4 && this.score[0] !== this.score[1];
    this.phase = final ? 'final' : 'break';
    this.hold = this.flight = null;
    this.breakTime = 2.2;
    this.announce(final ? teams[this.score[0] > this.score[1] ? 0 : 1] + ' win' :
      this.period >= 4 ? 'Overtime' : 'End of quarter ' + this.period, 3);
  }

  step(dt, input = {}) {
    if (this.phase === 'final') return;
    this.elapsed += dt;
    this.noticeTime = Math.max(0, this.noticeTime - dt);
    if (this.phase === 'break') {
      this.breakTime -= dt;
      if (this.breakTime <= 0) {
        this.period++;
        this.time = periodLength(this.period);
        this.phase = 'live';
        this.checkBall((this.period - 1) % 2, true);
        for (const p of this.players) p.energy = 1;
        this.noticeTime = 0;
      }
      return;
    }
    this.time = Math.max(0, this.time - dt);
    this.handTime += dt;
    const clockRuns = !this.flight || this.flight.kind === 'pass' || this.flight.kind === 'lob';
    if (clockRuns) this.clock = Math.max(0, this.clock - dt);
    if (!this.time && this.flight?.kind !== 'shot') return this.endPeriod();
    if (!this.clock && clockRuns) {
      this.owner.stats.losses++;
      this.checkBall(1 - this.owner.team, true);
      this.announce('Shot clock violation');
      return;
    }
    if (this.hold !== null) {
      this.hold += dt;
      if (this.hold >= 1.15) this.shoot();
    }
    if (!this.flight && (this.cpu || !this.onOffense)) this.think(dt);
    for (const p of this.players) {
      for (const key of ['jump', 'stun', 'cooldown', 'reach', 'follow']) p[key] = Math.max(0, p[key] - dt);
      this.move(p, dt, input);
    }
    this.separate();
    if (!this.flight) return;
    this.flight.age += dt;
    if (this.flight.kind === 'pass' && this.flight.age > .07) {
      const ball = this.ball();
      const thief = this.players.find(d => d.team !== this.owner.team && distance(d, ball) < .56);
      if (thief && !this.flight.checked) {
        this.flight.checked = true;
        if (Math.random() < .26 + (thief.defence - 85) * .009) return this.takeaway(thief);
      }
    }
    if (this.flight.age >= this.flight.duration) this.resolveFlight();
  }
}
