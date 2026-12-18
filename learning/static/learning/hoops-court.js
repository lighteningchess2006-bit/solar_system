import { clamp, rims, teams } from './hoops.js';

const ink = '#0b1728';
const aqua = '#24e8d3';
const gold = '#ffdf61';
const kits = [
  { base: '#102e47', edge: aqua, trim: '#ecfffd', shoe: '#30dfc6' },
  { base: '#e33736', edge: '#ffb04e', trim: '#fff6e5', shoe: '#fef3df' },
];
const tau = Math.PI * 2;

function surface(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext('2d');
}

function oval(c, x, y, rx, ry, fill, stroke, width = 1) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, tau);
  paint(c, fill, stroke, width);
}

function paint(c, fill, stroke, width) {
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(); }
}

function path(c, points, stroke, width = 1, fill) {
  c.beginPath();
  points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  if (fill) c.closePath();
  paint(c, fill, stroke, width);
}

function text(c, label, x, y, size, color = '#fff', weight = 800) {
  c.font = weight + ' ' + size + 'px system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(label, x, y);
}

function box(c, x, y, w, h, color, radius = 0) {
  c.fillStyle = color;
  if (!radius) return c.fillRect(x, y, w, h);
  c.beginPath();
  c.roundRect(x, y, w, h, radius);
  c.fill();
}

// Build the maple and markings once, then project horizontal strips toward the camera.
function parquet() {
  const c = surface(1920, 1080);
  box(c, 0, 0, 1920, 1080, '#15263a');
  c.translate(120, 90);
  const tones = ['#e1ac74', '#eab881', '#e6b17c', '#edc28e', '#e9b781', '#e6b780'];
  for (let y = 0; y < 900; y += 15) {
    for (let x = -Math.random() * 180; x < 1680; x += 180) {
      const start = Math.max(0, x);
      const w = Math.min(x + 180, 1680) - start;
      box(c, start, y, w, 15, tones[Math.floor(Math.random() * tones.length)]);
      box(c, start, y, w, 1, '#582b1217');
      for (let i = 0; i < 10; i++) {
        box(c, start + Math.random() * w * .4, y + Math.random() * 15, w * Math.random() * .6, .65, '#73380814');
      }
    }
  }
  const light = c.createLinearGradient(0, 0, 0, 900);
  light.addColorStop(0, '#cc641522');
  light.addColorStop(.36, '#fff3e04a');
  light.addColorStop(.85, '#fff5c711');
  light.addColorStop(1, '#8238082a');
  box(c, 0, 0, 1680, 900, light);
  const line = '#fff9dd';
  c.lineWidth = 5;
  c.strokeStyle = line;
  c.strokeRect(0, 0, 1680, 900);
  path(c, [[840, 0], [840, 900]], line, 5);
  for (let i = 0; i < 2; i++) {
    c.save();
    c.translate(i ? 1680 : 0, 450);
    c.scale(i ? -1 : 1, 1);
    const accent = kits[i].edge;
    const bend = Math.acos(396 / 405);
    const edge = 96 + Math.sin(bend) * 405;
    c.beginPath();
    c.moveTo(0, -396);
    c.lineTo(edge, -396);
    c.arc(96, 0, 405, bend - Math.PI / 2, Math.PI / 2 - bend);
    c.lineTo(0, 396);
    paint(c, '#ffe7b429', line, 5);
    box(c, 0, -147, 348, 294, '#10293cf5');
    box(c, 0, -147, 348, 12, accent);
    box(c, 0, 135, 348, 12, accent);
    c.strokeStyle = line;
    c.lineWidth = 4;
    c.strokeRect(0, -147, 348, 294);
    for (let j = -1; j <= 1; j += 2) {
      for (const x of [108, 172, 232, 292]) box(c, x, 148 * j - (j < 0 ? 16 : 0), 5, 16, line);
    }
    for (const [x, r] of [[96, 75], [348, 108]]) {
      c.beginPath();
      c.arc(x, 0, r, -Math.PI / 2, Math.PI / 2);
      paint(c, null, line, 4);
    }
    c.setLineDash([17, 16]);
    c.beginPath();
    c.arc(348, 0, 108, Math.PI / 2, Math.PI * 1.5);
    paint(c, null, '#ffffffaa', 4);
    c.setLineDash([]);
    box(c, -78, -450, 60, 900, '#071b2b');
    box(c, -14, -450, 7, 900, accent);
    c.rotate(-Math.PI / 2);
    c.scale(i ? -1 : 1, 1);
    text(c, i ? 'B L A Z E' : 'T I D E', 0, -48, 39, accent);
    c.restore();
  }
  oval(c, 840, 450, 134, 134, ink, line, 5);
  oval(c, 840, 450, 108, 108, null, aqua, 4);
  path(c, [[742, 458], [826, 389], [939, 389], [853, 447], [905, 447], [760, 532], [816, 458]], null, 0, aqua);
  path(c, [[828, 467], [811, 489], [884, 467]], null, 0, '#fef9e7');
  text(c, 'H A R B O R    A R E N A', 840, 819, 24, '#6c412b');
  for (const x of [230, 1450]) text(c, 'S T U D Y   H U B', x, 946, 29, '#dbf4ff');
  return c.canvas;
}

function stands() {
  const c = surface(1280, 720);
  box(c, 0, 0, 1280, 720, '#08111f');
  for (let row = 0; row < 5; row++) {
    for (let x = -10; x < 1310; x += 22) {
      const y = row * 22 + Math.random() * 7 - 5;
      const center = x + row % 2 * 10;
      const color = ['#116061', '#a0443c', '#c99c68', '#243e62', '#afbace', '#475679'][Math.floor(Math.random() * 6)];
      box(c, center - 10, y + 7, 20, 24, color, 6);
      oval(c, center, y + 2, 6.5, 8.5, Math.random() > .5 ? '#975b47' : '#deb185');
      oval(c, center, y - 2, 7, 5, '#191926');
    }
  }
  const shade = c.createLinearGradient(0, 0, 0, 130);
  shade.addColorStop(0, '#030b19ed');
  shade.addColorStop(1, '#030b1944');
  box(c, 0, 0, 1280, 112, shade);
  box(c, 0, 99, 1280, 43, '#081627');
  box(c, 0, 99, 1280, 2, '#66f9dc');
  for (let i = 0; i < 5; i++) {
    const x = 128 + 256 * i;
    text(c, i % 2 ? '◆   FULL COURT   ◆' : 'H A R B O R   /   02', x, 121, 18, i % 2 ? aqua : '#e0eeff');
    box(c, x + 127, 105, 2, 30, '#344357');
  }
  return c.canvas;
}

function athlete(c, p, match, controlled) {
  const kit = kits[p.team];
  const facing = p.face;
  const running = clamp(Math.hypot(p.vx, p.vy) / 5, 0, 1);
  const stride = Math.sin(p.stride) * running;
  const jumping = Math.sin(Math.PI * p.jump / .62);
  const lift = jumping * 26 + Math.abs(stride) * 3;
  const held = match.owner === p && !match.flight;
  const gathering = held && match.hold !== null;
  const shooting = p.follow > .3 || (gathering && match.meter > .48);
  const guarding = p.team !== match.owner.team && !match.flight;
  const bend = (guarding ? 6 : 0) + (gathering ? 7 * (1 - match.meter) : 0);
  const dark = '#07101ed9';
  const limb = (points, color, thickness) => {
    path(c, points, dark, thickness + 2.5);
    path(c, points, color, thickness);
  };
  c.save();
  c.lineCap = c.lineJoin = 'round';
  c.scale(facing, 1);
  c.translate(0, -lift);
  for (const side of [-1, 1]) {
    const hip = side * 7;
    const knee = side * (10 + stride * 12) + 3;
    const foot = side * (11 + stride * 17 + (guarding ? 5 : 0)) - running * 4;
    const y = -5 - Math.max(0, side * stride) * 14;
    limb([[hip, -41 + bend], [knee, -23 + bend * .5], [foot, y]], p.skin, 8.5);
    path(c, [[foot, y], [(foot * 2 + knee) / 3, y - 7]], '#fff', 8);
    limb([[foot - 2, y], [foot + 6, y + 1]], kit.shoe, 7.5);
    path(c, [[foot - 4, y + 3], [foot + 9, y + 4]], ink, 2);
    limb([[hip, -43 + bend], [hip + 2 * side, -32 + bend]], kit.base, 14);
    path(c, [[hip - 4, -29 + bend], [hip + 5, -29 + bend]], kit.edge, 2.5);
  }
  c.translate(running * 3, bend);
  const arm = side => {
    const shoulder = [side * 13, -67];
    let elbow = [side * 19, -53];
    let hand = [side * 16 - stride * side * 12, -41];
    if (shooting || (p.jump && !held)) {
      elbow = [side * 14 + 6, -84]; hand = [side * 7 + 13, -100];
    } else if (p.reach || p.follow) {
      elbow = [16, -61]; hand = [33, -62];
    } else if (guarding) {
      elbow = [side * 22, -58]; hand = [side * 30, -65];
    } else if (held && side === 1) {
      elbow = [21, -57]; hand = [21, gathering ? -71 : -36 - match.ball().z * 13];
    }
    limb([shoulder, elbow, hand], p.skin, 7.5);
    if (side < 0) path(c, [shoulder, elbow], kit.trim, 7);
    oval(c, hand[0], hand[1], 4.7, 4.7, p.skin);
  };
  arm(-1);
  path(c, [[-16,-70],[-8,-74],[7,-74],[15,-69],[12,-43],[-13,-43]], dark, 2, kit.base);
  path(c, [[-13,-68],[-11,-47],[-9,-45]], kit.edge, 3);
  path(c, [[-6,-73],[0,-66],[7,-73]], kit.edge, 3);
  path(c, [[-12,-44],[11,-44]], kit.trim, 2);
  c.save();
  c.scale(facing, 1);
  text(c, p.number, 1, -55, 15, kit.trim);
  c.restore();
  arm(1);
  oval(c, 2, -83, 11.5, 13.5, p.skin, dark, 1.8);
  oval(c, -8, -81, 3, 4, p.skin);
  const hair = '#201b23';
  oval(c, 1, -93, 12, p.hair === 1 ? 9 : 5.8, hair);
  box(c, -10, -94, 6, 12, hair, 2);
  if (p.hair === 3) oval(c, -9, -96, 7, 7, hair);
  if (p.hair === 2) path(c, [[-5,-79],[1,-73],[10,-76]], hair, 4);
  if (p.hair === 1 || p.hair === 3) path(c, [[-10,-89],[12,-89]], kit.edge, 3.5);
  path(c, [[4,-85],[10,-84]], dark, 1.8);
  oval(c, 8, -82, 1.6, 1.8, ink);
  c.restore();
  if (controlled || held) {
    const color = controlled ? gold : kit.edge;
    const name = p.name.split(' ')[1].toUpperCase();
    box(c, -46, 13, 92, 26, '#071325ec', 6);
    text(c, name, 0, 26, 16, color);
    if (controlled) {
      box(c, -35, 37, 70, 4, '#283246');
      box(c, -35, 37, 70 * p.energy, 4, aqua);
      path(c, [[-9,-119-lift],[9,-119-lift],[0,-109-lift]], ink, 1, gold);
    }
  }
}

function basket(c, side) {
  c.save();
  c.scale(side, 1);
  const post = '#243c57';
  path(c, [[-97, 4],[-97,-77],[-24,-104]], '#071627', 16);
  path(c, [[-97, 4],[-97,-77],[-24,-104]], '#849db2', 7);
  box(c, -112, -70, 31, 72, post, 4);
  box(c, -86, -69, 4, 69, aqua);
  path(c, [[-33,-181],[-13,-166],[-13,-104],[-33,-119]], '#edfbff', 3, '#d5f8ff66');
  path(c, [[-28,-148],[-18,-139],[-18,-121],[-28,-129]], '#fff', 1.8, '#ffffff33');
  for (let x = -12; x < 14; x += 4) {
    path(c, [[x,-123],[x * .53 + 3,-102]], '#fffefa', 1.4);
    path(c, [[x,-123],[x * .53 - 3,-102]], '#fffefa', 1.2);
  }
  oval(c, 0, -102, 8, 2.5, null, '#f1f1e8', 1.6);
  oval(c, 0, -124, 14, 5, null, '#841d10', 5);
  oval(c, 0, -125, 14, 5, null, '#ff642f', 3);
  c.restore();
}

export function makeCourt(canvas) {
  const c = canvas.getContext('2d');
  const floor = parquet();
  const crowd = stands();
  let camera = 16;
  const scale = y => 51 / (1 - (y - 7.5) * .021);
  const projectX = (x, y) => 640 + (x - camera) * scale(y);
  const projectY = y => 352 + (y - 7.5) * scale(y) * .64;
  function at(p, draw) {
    c.save();
    c.translate(projectX(p.x, p.y), projectY(p.y));
    c.scale(scale(p.y) / 51, scale(p.y) / 51);
    draw();
    c.restore();
  }

  return function draw(match, dt, banner) {
    const ball = match.ball();
    const focus = clamp(ball.x + (match.onOffense ? 2.65 : -2.65), 8, 20);
    camera += (focus - camera) * (dt ? 1 - Math.exp(-dt * 6) : 1);
    c.drawImage(crowd, 0, 0);
    for (let row = 0; row < 1080; row += 4) {
      const y = row / 60 - 1.5;
      const top = Math.floor(projectY(y));
      if (top < 141) continue;
      const bottom = Math.ceil(projectY(y + 4 / 60));
      c.drawImage(floor, 0, row, 1920, 4, projectX(-2, y), top, 32 * scale(y), bottom - top);
    }
    const selected = match.cpu ? -1 : match.control;
    const layers = [];
    rims.forEach((rim, i) => layers.push({ y: rim.y, draw: () => at(rim, () => basket(c, i ? 1 : -1)) }));
    for (const p of match.players) {
      const chosen = p.index === selected;
      at(p, () => {
        oval(c, -6, 0, 33, 10, '#140b0845');
        oval(c, 0, 0, 26, 9, chosen ? '#ffdf6144' : null, chosen ? gold : kits[p.team].edge, chosen ? 4 : 2);
      });
      layers.push({ y: p.y, draw: () => at(p, () => athlete(c, p, match, chosen)) });
    }
    layers.sort((a, b) => a.y - b.y).forEach(layer => layer.draw());
    at(ball, () => {
      oval(c, 0, 1, 9, 3.5, '#180e0a4f');
      c.translate(0, -ball.z * 41);
      c.rotate(match.elapsed * (match.flight ? 11 : 5));
      oval(c, 0, 0, 10, 10, '#fc7925', '#371609', 2.2);
      path(c, [[-10,0],[10,0]], '#47210b', 1.5);
      oval(c, 0, 0, 4.6, 9.5, null, '#47210b', 1.35);
      oval(c, -3, -5, 3.5, 2, '#fff7af88');
    });
    if (match.hold !== null) {
      at(match.owner, () => {
        box(c, 41,-122,20,123,ink,8);
        box(c, 46,-116,10,112,'#ffffff40',4);
        box(c, 46,-4-match.meter*112,10,match.meter*112,'#f8f7e5',3);
        const zone = 112 * match.window;
        box(c, 42,-94-zone,18,zone*2,'#26ec78dd',3);
        box(c, 38,-6-match.meter*112,26,4,gold,2);
      });
    }
    const dir = match.onOffense ? '   ►' : '◄   ';
    const possession = teams[match.owner.team].toUpperCase();
    box(c, 24, 22, 184, 46, '#061327e8', 9);
    text(c, match.onOffense ? possession + dir : dir + possession, 116, 45, 22, kits[match.owner.team].edge);
    if (match.noticeTime > 0 && !banner) {
      box(c, 308, 18, 664, 54, '#060f21ee', 12);
      text(c, match.notice, 640, 45, 25, match.notice.includes('Perfect') ? '#5dff9c' : '#fff');
    }
    if (banner) {
      box(c, 337, 554, 606, 75, '#061327ed', 14);
      text(c, banner, 640, 591, 32, '#fff');
    }
  };
}
