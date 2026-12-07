(() => {
  const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
  const root = document.documentElement;
  const picker = document.querySelector("[data-study-cursor]");
  const layer = document.createElement("div");
  const icon = document.createElement("span");
  const glyph = document.createElement("span");
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  const supportsPopover = typeof layer.showPopover === "function";
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const digits = "0123456789";
  const burstInterval = 40;
  const flightDuration = 360;
  let particles = [];
  let frameId;
  let lastFrame;
  let elapsedSinceBurst;
  let pointerX;
  let pointerY;
  let cursorStyle = "brain";
  let clickAudio;
  let clickBuffer;

  layer.className = "brain-cursor";
  layer.setAttribute("aria-hidden", "true");
  if (supportsPopover) layer.setAttribute("popover", "manual");
  layer.hidden = true;

  icon.className = "brain-cursor__icon";
  glyph.textContent = "\u{1F9E0}";
  icon.append(glyph);
  canvas.className = "brain-cursor__particles";
  layer.append(canvas, icon);
  document.body.append(layer);

  function emitCharacter(characters, color, direction, born) {
    const distance = 42 + Math.random() * 78;
    particles.push({
      text: characters[Math.floor(Math.random() * characters.length)],
      color,
      x: pointerX - 5,
      y: pointerY - 11,
      dx: Math.cos(direction) * distance,
      dy: Math.sin(direction) * distance,
      born
    });
  }

  function drawParticles(time) {
    const elapsed = lastFrame === undefined ? burstInterval : Math.min(time - lastFrame, 34);
    lastFrame = time;
    elapsedSinceBurst += elapsed;
    while (elapsedSinceBurst >= burstInterval) {
      elapsedSinceBurst -= burstInterval;
      const direction = Math.random() * Math.PI * 2;
      const born = time - elapsedSinceBurst;
      emitCharacter(letters, "#ffd3ed", direction, born);
      emitCharacter(digits, "#bdefff", direction + Math.PI, born);
    }

    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(canvas.clientWidth * scale);
    const height = Math.round(canvas.clientHeight * scale);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, width / scale, height / scale);
    context.font = "bold 13px monospace";
    context.textAlign = "center";
    context.textBaseline = "middle";

    particles = particles.filter((particle) => time - particle.born < flightDuration);
    for (const particle of particles) {
      const age = (time - particle.born) / flightDuration;
      const travel = 1 - (1 - age) ** 2;
      context.globalAlpha = 0.9 * (1 - age);
      context.fillStyle = particle.color;
      context.fillText(particle.text, particle.x + particle.dx * travel, particle.y + particle.dy * travel);
    }
    frameId = requestAnimationFrame(drawParticles);
  }

  function updateParticles() {
    cancelAnimationFrame(frameId);
    particles = [];
    lastFrame = undefined;
    elapsedSinceBurst = 0;
    if (context) {
      context.resetTransform();
      context.clearRect(0, 0, canvas.width, canvas.height);
      if (!layer.hidden && cursorStyle === "brain" && motion.matches) {
        frameId = requestAnimationFrame(drawParticles);
      }
    }
  }

  function hideBrain() {
    if (layer.hidden) return;
    root.classList.remove("brain-cursor-active");
    if (supportsPopover && layer.matches(":popover-open")) layer.hidePopover();
    layer.hidden = true;
    updateParticles();
  }

  function makeIceCrackSound(audio) {
    const buffer = audio.createBuffer(1, Math.round(audio.sampleRate * 0.105), audio.sampleRate);
    const samples = buffer.getChannelData(0);
    const fractures = [
      { time: 0, strength: 1, pitch: 2200 },
      { time: 0.012, strength: 0.48, pitch: 3300 },
      { time: 0.027, strength: 0.24, pitch: 4700 },
      { time: 0.041, strength: 0.12, pitch: 5500 },
    ];
    let previousNoise = 0;
    for (let i = 0; i < samples.length; i++) {
      const time = i / audio.sampleRate;
      const noise = 2 * Math.random() - 1;
      const grit = noise - previousNoise;
      previousNoise = noise;
      for (const fracture of fractures) {
        const age = time - fracture.time;
        if (age < 0) break;
        const crack = grit * Math.exp(-age * 500);
        const ring = Math.sin(2 * Math.PI * fracture.pitch * age) * Math.exp(-age * 190);
        samples[i] += fracture.strength * (0.16 * crack + 0.09 * ring);
      }
    }
    return buffer;
  }

  async function playIceCrackSound() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    try {
      clickAudio ??= new AudioContext();
      if (clickAudio.state === "suspended") await clickAudio.resume();
      if (layer.hidden || clickAudio.state !== "running") return;
      clickBuffer ??= makeIceCrackSound(clickAudio);
      const source = clickAudio.createBufferSource();
      source.buffer = clickBuffer;
      source.connect(clickAudio.destination);
      source.start();
    } catch {
      // Audio can be blocked by browser or device settings.
    }
  }

  function positionIcon() {
    const hotspot = cursorStyle === "book" ? "-10%, -12%" : "-70%, -95%";
    icon.style.transform = `translate(${pointerX}px, ${pointerY}px) translate(${hotspot})`;
  }

  function selectCursor(value) {
    cursorStyle = value === "book" || value === "standard" ? "book" : "brain";
    glyph.textContent = cursorStyle === "book" ? "\u{1F4D6}" : "\u{1F9E0}";
    glyph.classList.toggle("brain-cursor__book", cursorStyle === "book");
    if (!layer.hidden) positionIcon();
    updateParticles();
  }

  if (picker) {
    const storageKey = "study-hub-cursor";
    try {
      selectCursor(localStorage.getItem(storageKey));
    } catch {
      // The current page can still switch cursors when storage is unavailable.
    }
    picker.value = cursorStyle;
    picker.disabled = false;
    picker.addEventListener("change", () => {
      selectCursor(picker.value);
      try {
        localStorage.setItem(storageKey, cursorStyle);
      } catch {
        // The selected cursor still applies for the current page.
      }
    });
  }

  window.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" ||
        (!supportsPopover && event.target.closest?.("dialog[open]"))) {
      hideBrain();
      return;
    }

    pointerX = event.clientX;
    pointerY = event.clientY;
    positionIcon();

    if (layer.hidden) {
      layer.hidden = false;
      if (supportsPopover) layer.showPopover();
      root.classList.add("brain-cursor-active");
      updateParticles();
    }
  }, { passive: true });

  root.addEventListener("pointerleave", hideBrain);
  window.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse") {
      hideBrain();
    } else if (event.button === 2 && !layer.hidden) {
      void playIceCrackSound();
    }
  }, { passive: true });
  window.addEventListener("click", (event) => {
    if (!layer.hidden && event.button === 0 && event.detail > 0 &&
        (!event.pointerType || event.pointerType === "mouse")) {
      void playIceCrackSound();
    }
  }, { capture: true, passive: true });
  window.addEventListener("blur", hideBrain);
  motion.addEventListener("change", updateParticles);
})();
