(() => {
  const game = document.querySelector("[data-basketball-game]");
  const court = game.querySelector("[data-court]");
  const ctx = court.getContext("2d");
  if (!ctx) return;

  const message = game.querySelector("[data-message]");
  const matchupForm = game.querySelector("[data-matchup-form]");
  const offenseInput = matchupForm.querySelector("[data-offense]");
  const defenseInput = matchupForm.querySelector("[data-defense]");
  const teammateInput = matchupForm.querySelector("[data-teammate]");
  const helpInput = matchupForm.querySelector("[data-help-defender]");
  const roster = new Map([...offenseInput.options, ...defenseInput.options].map((option) => {
    const portrait = new Image();
    portrait.src = `https://cdn.nba.com/headshots/nba/latest/260x190/${option.dataset.nbaId}.png`;
    return [option.value, { number: option.dataset.number, portrait }];
  }));

  function pairSelectors(first, second) {
    second.replaceChildren(...Array.from(first.options, (option) => option.cloneNode(true)));
    function updateOptions() {
      for (const option of second.options) option.disabled = option.value === first.value;
      if (second.value === first.value) second.value = Array.from(second.options).find((option) => !option.disabled).value;
    }
    first.addEventListener("change", updateOptions);
    updateOptions();
  }
  pairSelectors(offenseInput, teammateInput);
  pairSelectors(defenseInput, helpInput);
  const hoop = { x: 360, y: 74 };
  const spawn = { x: 360, y: 260 };
  const defenderSpawn = { x: 360, y: 160 };
  const teammateSpawn = { x: 475, y: 145 };
  const helpSpawn = { x: 429, y: 118 };
  let player = { ...spawn };
  const defender = { ...defenderSpawn };
  let teammate = { ...teammateSpawn };
  const helpDefender = { ...helpSpawn };
  let startingOffense = offenseInput.value;
  let startingTeammate = teammateInput.value;
  let offenseName;
  let defenseName = defenseInput.value;
  let teammateName;
  let helpName = helpInput.value;
  const keys = new Set();
  const movementKeys = ["arrowup", "arrowleft", "arrowdown", "arrowright", "w", "a", "s", "d"];
  const dribbleKey = "r";
  const statFields = ["score", "shots", "accuracy", "threes", "dribbles", "oops", "contests", "blocks"];
  const statElements = Object.fromEntries(statFields.map((name) => [name, game.querySelector(`[data-${name}]`)]));
  let stats;
  let elapsed = 0;
  let previousFrame = null;
  let frame = null;
  let shot = null;
  let chargeStarted = null;
  let nextDribble = 0;

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const distance = () => Math.hypot(player.x - hoop.x, player.y - hoop.y);
  const charge = () => clamp((elapsed - chargeStarted) / 980, 0, 1);
  const isDribbling = () => keys.has(dribbleKey) && !shot && chargeStarted === null;
  const separation = (first, second) => Math.hypot(first.x - second.x, first.y - second.y);

  function setLineup() {
    offenseName = startingOffense;
    teammateName = startingTeammate;
    game.querySelector("[data-offense-name]").textContent = `${offenseName} & ${teammateName}`;
    game.querySelector("[data-defense-name]").textContent = `${defenseName} & ${helpName}`;
  }

  function showStats() {
    const values = {
      score: stats.score,
      shots: `${stats.makes}/${stats.attempts}`,
      accuracy: stats.attempts ? `${Math.round(stats.makes / stats.attempts * 100)}%` : "—",
      threes: `${stats.threesMade}/${stats.threesAttempted}`,
      dribbles: stats.dribbles,
      oops: stats.oops,
      contests: stats.contests,
      blocks: stats.blocks,
    };
    for (const name of statFields) statElements[name].textContent = values[name];
  }

  function reset() {
    setLineup();
    Object.assign(player, spawn);
    Object.assign(defender, defenderSpawn);
    Object.assign(teammate, teammateSpawn);
    Object.assign(helpDefender, helpSpawn);
    stats = { score: 0, makes: 0, attempts: 0, threesMade: 0, threesAttempted: 0, dribbles: 0, oops: 0, contests: 0, blocks: 0 };
    keys.clear();
    elapsed = 0;
    nextDribble = 0;
    shot = null;
    chargeStarted = null;
    showStats();
    draw();
  }

  function circle(x, y, radius, color) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function drawPlayer(position, name, color, height) {
    const { number, portrait } = roster.get(name);
    ctx.beginPath();
    ctx.ellipse(position.x, position.y + 3, 19, 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    if (portrait.naturalWidth) {
      const width = height * portrait.naturalWidth / portrait.naturalHeight;
      ctx.drawImage(portrait, position.x - width / 2, position.y - height, width, height);
      return;
    }
    circle(position.x, position.y - 12, 15, color);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 14px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(number, position.x, position.y - 12);
  }

  function drawShotArrow() {
    const x = clamp(player.x + 45, 34, court.width - 20);
    const base = Math.max(115, player.y + 14);
    const tip = base - 15 - charge() * 81;
    ctx.strokeStyle = "#fef3c7";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 9, base - 96);
    ctx.lineTo(x + 9, base - 96);
    ctx.moveTo(x, base);
    ctx.lineTo(x, tip);
    ctx.lineTo(x - 7, tip + 8);
    ctx.moveTo(x, tip);
    ctx.lineTo(x + 7, tip + 8);
    ctx.stroke();
  }

  function draw() {
    ctx.fillStyle = "#152237";
    ctx.fillRect(0, 0, court.width, court.height);
    ctx.fillStyle = "#a75e37";
    ctx.fillRect(28, 26, 664, 350);
    for (let x = 28; x < 692; x += 32) {
      ctx.fillStyle = "#ffffff0e";
      ctx.fillRect(x, 26, 16, 350);
    }

    ctx.strokeStyle = "#ffe7ce";
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 34, 648, 334);
    ctx.strokeRect(286, 34, 148, 146);
    ctx.beginPath();
    ctx.arc(hoop.x, 180, 45, 0, Math.PI);
    ctx.stroke();
    const arcEdge = Math.asin((hoop.y - 34) / 205);
    ctx.beginPath();
    ctx.arc(hoop.x, hoop.y, 205, -arcEdge, Math.PI + arcEdge);
    ctx.stroke();

    ctx.fillStyle = "#f7faff";
    ctx.fillRect(hoop.x - 30, 53, 60, 5);
    circle(hoop.x, hoop.y, 17, "#ffad6f");
    circle(hoop.x, hoop.y, 13, "#532817");

    const players = [
      [defender, defenseName, "#292f3b", 58],
      [helpDefender, helpName, "#292f3b", 58],
      [teammate, teammateName, "#4081df", 51],
      [player, offenseName, "#ffd663", 51],
    ];
    players.sort(([first], [second]) => first.y - second.y);
    for (const appearance of players) drawPlayer(...appearance);

    let ballX = player.x + 17;
    let ballY = player.y - 5 + (isDribbling() ? 15 * Math.abs(Math.sin(elapsed * Math.PI / 270)) : 0);
    if (shot) {
      const progress = clamp((elapsed - shot.started) / shot.duration, 0, 1);
      const flight = shot.alleyOop ? Math.min(progress / .78, 1) : progress;
      ballX = shot.x + (shot.targetX - shot.x) * flight;
      ballY = shot.y + (shot.targetY - shot.y) * flight - Math.sin(flight * Math.PI) * shot.arc;
      if (shot.alleyOop && progress >= .78) {
        ballX = hoop.x;
        ballY = hoop.y - 26 + (progress - .78) / .22 * 36;
      }
    }
    circle(ballX, ballY, 8, "#251510");
    circle(ballX, ballY, 6, "#ff9a43");

    if (chargeStarted !== null) drawShotArrow();
  }

  function moveToward(position, x, y, maxStep) {
    const dx = x - position.x;
    const dy = y - position.y;
    const step = Math.min(1, maxStep / (Math.hypot(dx, dy) || 1));
    position.x += dx * step;
    position.y += dy * step;
  }

  function guard(position, target, delta) {
    moveToward(position, hoop.x + (target.x - hoop.x) * .78,
      hoop.y + (target.y - hoop.y) * .78, delta * .085);
  }

  function update(timestamp) {
    const delta = previousFrame === null ? 0 : Math.min(timestamp - previousFrame, 40);
    previousFrame = timestamp;
    elapsed += delta;
    const dribbling = isDribbling();
    const dx = Number(keys.has("arrowright") || keys.has("d")) - Number(keys.has("arrowleft") || keys.has("a"));
    const dy = Number(keys.has("arrowdown") || keys.has("s")) - Number(keys.has("arrowup") || keys.has("w"));
    const speed = chargeStarted === null ? (dribbling ? .34 : .24) : .14;
    const step = delta * speed / (Math.hypot(dx, dy) || 1);
    player.x = clamp(player.x + dx * step, 53, 667);
    player.y = clamp(player.y + dy * step, 106, 351);
    if (shot?.alleyOop) {
      moveToward(teammate, hoop.x, hoop.y + 18, delta * .65);
    } else if (!shot?.pass) {
      const wing = player.x <= hoop.x ? 1 : -1;
      moveToward(teammate, hoop.x + wing * (106 + 16 * Math.sin(elapsed / 550)), 153, delta * .19);
    }
    guard(defender, player, delta);
    guard(helpDefender, teammate, delta);

    if (dribbling && elapsed >= nextDribble) {
      stats.dribbles += 1;
      nextDribble = elapsed + 270;
      showStats();
    }

    if (shot && elapsed - shot.started >= shot.duration) {
      if (shot.pass) {
        [player, teammate] = [teammate, player];
        [offenseName, teammateName] = [teammateName, offenseName];
      }
      if (shot.points) {
        stats.score += shot.points;
        stats.makes += 1;
        if (shot.points === 3) stats.threesMade += 1;
        if (shot.alleyOop) stats.oops += 1;
      }
      message.textContent = shot.result;
      shot = null;
      showStats();
    }
    draw();
    frame = requestAnimationFrame(update);
  }

  function pass() {
    if (shot || chargeStarted !== null) return;
    shot = {
      x: player.x + 17,
      y: player.y - 5,
      targetX: teammate.x + 17,
      targetY: teammate.y - 5,
      arc: 12,
      started: elapsed,
      duration: 330,
      pass: true,
      result: `${teammateName} has the ball.`,
    };
  }

  function lob() {
    if (shot || chargeStarted !== null) return;
    stats.attempts += 1;
    shot = {
      x: player.x + 17,
      y: player.y - 5,
      targetX: hoop.x,
      targetY: hoop.y - 26,
      arc: 48,
      started: elapsed,
      duration: 900,
      points: 2,
      alleyOop: true,
      result: `${teammateName} dunks the alley-oop! +2 points.`,
    };
    showStats();
  }

  function shoot() {
    if (chargeStarted === null) return;
    const release = charge();
    chargeStarted = null;
    const defenders = [
      { position: defender, name: defenseName },
      { position: helpDefender, name: helpName },
    ];
    const contested = defenders.some(({ position }) => separation(player, position) < 92);
    const blocker = defenders.find(({ position }) =>
      separation(player, position) < 42 && position.y < player.y && Math.abs(player.x - position.x) < 24);
    const mistimed = release < .88 || release > .98;
    const blocked = blocker && mistimed && Math.random() < .35;
    const made = !blocked && release >= (contested ? .88 : .82) && release <= .98;
    const points = distance() > 205 ? 3 : 2;
    stats.attempts += 1;
    if (points === 3) stats.threesAttempted += 1;
    if (contested) stats.contests += 1;
    if (blocked) stats.blocks += 1;
    shot = {
      x: player.x + 17,
      y: player.y - 5,
      targetX: blocked ? blocker.position.x : hoop.x + (made ? 0 : release < .88 ? -43 : 43),
      targetY: blocked ? blocker.position.y : hoop.y,
      arc: blocked ? 22 : 64,
      started: elapsed,
      duration: 700,
      points: made ? points : 0,
      result: blocked ? `Blocked by ${blocker.name}!` : made ? `Basket! +${points} points.` : release < .88 ? "Short. Hold Q a little longer." : "Long. Release Q before the arrow reaches the top.",
    };
    showStats();
  }

  function pause() {
    keys.clear();
    chargeStarted = null;
    cancelAnimationFrame(frame);
    frame = null;
    previousFrame = null;
    draw();
  }

  function resume() {
    if (frame === null) frame = requestAnimationFrame(update);
  }

  court.addEventListener("click", () => court.focus());
  court.addEventListener("focus", resume);
  court.addEventListener("blur", pause);
  window.addEventListener("blur", pause);
  window.addEventListener("focus", () => {
    if (document.activeElement === court) resume();
  });
  court.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (movementKeys.includes(key) || key === dribbleKey) {
      keys.add(key);
    } else if (key === "q") {
      if (!event.repeat && !shot && chargeStarted === null) chargeStarted = elapsed;
    } else if (key === "e") {
      if (!event.repeat) lob();
    } else if (key === "c") {
      if (!event.repeat) pass();
    } else {
      return;
    }
    event.preventDefault();
  });
  court.addEventListener("keyup", (event) => {
    const key = event.key.toLowerCase();
    keys.delete(key);
    if (key === "q") shoot();
  });
  game.querySelector("[data-reset]").addEventListener("click", () => {
    reset();
    message.textContent = "Game reset.";
    court.focus();
  });
  matchupForm.addEventListener("submit", (event) => {
    event.preventDefault();
    startingOffense = offenseInput.value;
    startingTeammate = teammateInput.value;
    defenseName = defenseInput.value;
    helpName = helpInput.value;
    reset();
    message.textContent = "Matchup ready.";
    court.focus();
  });

  message.textContent = "Click or tab to the court to play.";
  reset();
  for (const { portrait } of roster.values()) portrait.addEventListener("load", draw);
  game.hidden = false;
})();
