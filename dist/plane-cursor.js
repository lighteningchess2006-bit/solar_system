(() => {
  const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
  const root = document.documentElement;
  const plane = document.createElement("div");
  const supportsPopover = typeof plane.showPopover === "function";
  plane.className = "plane-cursor";
  plane.setAttribute("aria-hidden", "true");
  if (supportsPopover) plane.setAttribute("popover", "manual");
  plane.hidden = true;
  plane.innerHTML = `
    <span class="plane-cursor__wing plane-cursor__wing--left"></span>
    <span class="plane-cursor__wing plane-cursor__wing--right"></span>
    <span class="plane-cursor__body"></span>
  `;
  document.body.append(plane);

  let pointerX;
  let pointerY;
  let heading = 0;
  let targetHeading = 0;
  let frameId = null;
  let lastFrameTime = null;

  function drawPlane() {
    plane.style.transform = `translate(${pointerX}px, ${pointerY}px) translateX(-50%) rotate(${heading}rad)`;
  }

  function turnPlane(time) {
    const elapsed = lastFrameTime === null ? 16 : Math.min(time - lastFrameTime, 40);
    const difference = targetHeading - heading;
    const turn = Math.atan2(Math.sin(difference), Math.cos(difference));
    if (Math.abs(turn) > 0.015) {
      heading += turn * (1 - Math.exp(-elapsed / 55));
      lastFrameTime = time;
      frameId = requestAnimationFrame(turnPlane);
    } else {
      heading = targetHeading;
      frameId = null;
      lastFrameTime = null;
    }
    drawPlane();
  }

  function hidePlane() {
    if (plane.hidden) return;
    if (frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }
    lastFrameTime = null;
    root.classList.remove("plane-cursor-active");
    if (supportsPopover) plane.hidePopover();
    plane.hidden = true;
  }

  window.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || !motion.matches ||
        (!supportsPopover && event.target.closest?.("dialog[open]"))) {
      hidePlane();
      return;
    }

    if (!plane.hidden) {
      const dx = event.clientX - pointerX;
      const dy = event.clientY - pointerY;
      if (dx || dy) {
        targetHeading = Math.atan2(dy, dx) + Math.PI / 2;
        if (frameId === null) frameId = requestAnimationFrame(turnPlane);
      }
    } else {
      heading = targetHeading = event.clientY + 28 > root.clientHeight ? Math.PI : 0;
    }
    pointerX = event.clientX;
    pointerY = event.clientY;
    drawPlane();

    if (plane.hidden) {
      plane.hidden = false;
      if (supportsPopover) plane.showPopover();
      root.classList.add("plane-cursor-active");
    }
  }, { passive: true });

  root.addEventListener("pointerleave", hidePlane);
  window.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse") hidePlane();
  }, { passive: true });
  window.addEventListener("blur", hidePlane);
  motion.addEventListener("change", hidePlane);
})();
