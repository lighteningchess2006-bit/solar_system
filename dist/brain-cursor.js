(() => {
  const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
  const root = document.documentElement;
  const layer = document.createElement("div");
  const brain = document.createElement("span");
  const supportsPopover = typeof layer.showPopover === "function";
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const digits = "0123456789";
  let lastBurst = -Infinity;
  let pointerX;
  let pointerY;

  layer.className = "brain-cursor";
  layer.setAttribute("aria-hidden", "true");
  if (supportsPopover) layer.setAttribute("popover", "manual");
  layer.hidden = true;

  brain.className = "brain-cursor__icon";
  brain.textContent = "\u{1F9E0}";
  layer.append(brain);
  document.body.append(layer);

  function emitCharacter(characters, direction) {
    const particle = document.createElement("span");
    const distance = 26 + Math.random() * 22;
    particle.className = "brain-cursor__particle";
    particle.textContent = characters[Math.floor(Math.random() * characters.length)];
    particle.style.left = `${pointerX + 15}px`;
    particle.style.top = `${pointerY + 11}px`;
    particle.style.setProperty("--fly-x", `${Math.cos(direction) * distance}px`);
    particle.style.setProperty("--fly-y", `${Math.sin(direction) * distance}px`);
    particle.addEventListener("animationend", () => particle.remove(), { once: true });
    layer.append(particle);
  }

  function hideBrain() {
    if (layer.hidden) return;
    root.classList.remove("brain-cursor-active");
    if (supportsPopover && layer.matches(":popover-open")) layer.hidePopover();
    layer.hidden = true;
    layer.replaceChildren(brain);
    lastBurst = -Infinity;
  }

  window.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" ||
        (!supportsPopover && event.target.closest?.("dialog[open]"))) {
      hideBrain();
      return;
    }

    const moved = pointerX !== event.clientX || pointerY !== event.clientY;
    pointerX = event.clientX;
    pointerY = event.clientY;
    brain.style.transform = `translate(${pointerX}px, ${pointerY}px)`;

    if (layer.hidden) {
      layer.hidden = false;
      if (supportsPopover) layer.showPopover();
      root.classList.add("brain-cursor-active");
    }

    if (motion.matches && moved && event.timeStamp - lastBurst >= 65) {
      const direction = Math.random() * Math.PI * 2;
      emitCharacter(letters, direction);
      emitCharacter(digits, direction + Math.PI);
      lastBurst = event.timeStamp;
    }
  }, { passive: true });

  root.addEventListener("pointerleave", hideBrain);
  window.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse") hideBrain();
  }, { passive: true });
  window.addEventListener("blur", hideBrain);
  motion.addEventListener("change", hideBrain);
})();
