(() => {
  const game = document.querySelector("[data-basketball-game]");
  const court = game.querySelector("[data-court]");
  const ctx = court.getContext("2d");
  if (!ctx) return;

  const scoreOutput = game.querySelector("[data-score]");
  const shotOutput = game.querySelector("[data-shots]");
  const message = game.querySelector("[data-message]");
  const hoop = { x: 360, y: 74 };
  const player = { x: 360, y: 245 };
  const keys = new Set();
  const movementKeys = ["w", "a", "s", "d"];
  let elapsed = 0;
  let previousFrame = null;
  let frame = null;
  let shot = null;
  let score = 0;
  let attempts = 0;

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const distance = () => Math.hypot(player.x - hoop.x, player.y - hoop.y);
  const timing = () => 1 - Math.abs(1 - (elapsed / 800) % 2);
  const windowSize = () => clamp(.24 - distance() / 1700, .065, .20);

  function circle(x, y, radius, color) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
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

    circle(player.x, player.y + 4, 16, "#0005");
    circle(player.x, player.y, 15, "#c8f2ff");
    circle(player.x, player.y, 11, "#17638a");

    let ballX = player.x + 17;
    let ballY = player.y - 5;
    if (shot) {
      const progress = clamp((elapsed - shot.started) / 700, 0, 1);
      ballX = shot.x + (shot.targetX - shot.x) * progress;
      ballY = shot.y + (hoop.y - shot.y) * progress - Math.sin(progress * Math.PI) * 64;
    }
    circle(ballX, ballY, 8, "#251510");
    circle(ballX, ballY, 6, "#ff9a43");

    const meterX = 160;
    const meterWidth = 400;
    const zoneWidth = windowSize();
    ctx.fillStyle = "#38455c";
    ctx.fillRect(meterX, 397, meterWidth, 19);
    ctx.fillStyle = "#72e4a0";
    ctx.fillRect(meterX + meterWidth * (.5 - zoneWidth), 397, meterWidth * zoneWidth * 2, 19);
    ctx.fillStyle = "#fff";
    ctx.fillRect(meterX + meterWidth * (shot ? shot.timing : timing()) - 2, 393, 4, 27);
  }

  function update(timestamp) {
    const delta = previousFrame === null ? 0 : Math.min(timestamp - previousFrame, 40);
    previousFrame = timestamp;
    elapsed += delta;
    const dx = Number(keys.has("d")) - Number(keys.has("a"));
    const dy = Number(keys.has("s")) - Number(keys.has("w"));
    const step = delta * .24 / (Math.hypot(dx, dy) || 1);
    player.x = clamp(player.x + dx * step, 53, 667);
    player.y = clamp(player.y + dy * step, 106, 351);

    if (shot && elapsed - shot.started >= 700) {
      score += shot.points;
      scoreOutput.value = score;
      message.textContent = shot.points ? `Basket! +${shot.points} points.` : "Missed. Aim for the green zone.";
      shot = null;
    }
    draw();
    frame = requestAnimationFrame(update);
  }

  function shoot() {
    if (shot) return;
    const releaseTiming = timing();
    const accuracy = releaseTiming - .5;
    const made = Math.abs(accuracy) <= windowSize();
    const points = distance() > 205 ? 3 : 2;
    attempts += 1;
    shotOutput.value = attempts;
    shot = {
      x: player.x + 17,
      y: player.y - 5,
      targetX: hoop.x + (made ? 0 : Math.sign(accuracy) * 43),
      started: elapsed,
      timing: releaseTiming,
      points: made ? points : 0,
    };
  }

  function pause() {
    keys.clear();
    cancelAnimationFrame(frame);
    frame = null;
    previousFrame = null;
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
    if (movementKeys.includes(key)) {
      keys.add(key);
    } else if (key === "q") {
      if (!event.repeat) shoot();
    } else {
      return;
    }
    event.preventDefault();
  });
  court.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
  game.querySelector("[data-reset]").addEventListener("click", () => {
    player.x = 360;
    player.y = 245;
    score = 0;
    attempts = 0;
    elapsed = 0;
    shot = null;
    scoreOutput.value = score;
    shotOutput.value = attempts;
    message.textContent = "Game reset.";
    draw();
    court.focus();
  });

  message.textContent = "Click or tab to the court to play.";
  draw();
  game.hidden = false;
})();
