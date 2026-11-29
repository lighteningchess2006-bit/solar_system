(() => {
  const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
  const plane = document.createElement("div");
  plane.className = "plane-cursor";
  plane.setAttribute("aria-hidden", "true");
  plane.hidden = true;
  plane.innerHTML = `
    <span class="plane-cursor__wing plane-cursor__wing--left"></span>
    <span class="plane-cursor__wing plane-cursor__wing--right"></span>
    <span class="plane-cursor__body"></span>
  `;
  document.body.append(plane);

  const followingDistance = 22;
  let pointerX;
  let pointerY;
  let planeX;
  let planeY;
  let heading;
  let frameId = null;
  let lastFrameTime = null;

  function drawPlane() {
    plane.style.transform = `translate(${planeX}px, ${planeY}px) translate(-50%, -50%) rotate(${heading}rad)`;
  }

  function flyTowardPointer(time) {
    const elapsed = lastFrameTime === null ? 16 : Math.min(time - lastFrameTime, 40);
    const dx = pointerX - planeX;
    const dy = pointerY - planeY;
    const distance = Math.hypot(dx, dy);
    const remaining = distance - followingDistance;
    let turn = 0;

    if (distance > 1) {
      const targetHeading = Math.atan2(dy, dx) + Math.PI / 2;
      const difference = targetHeading - heading;
      turn = Math.atan2(Math.sin(difference), Math.cos(difference));
      heading += turn * (1 - Math.exp(-elapsed / 55));
    }

    if (remaining > 0.5) {
      const step = remaining * (1 - Math.exp(-elapsed / 120));
      planeX += (dx / distance) * step;
      planeY += (dy / distance) * step;
    }

    drawPlane();
    if (remaining > 0.5 || Math.abs(turn) > 0.015) {
      lastFrameTime = time;
      frameId = requestAnimationFrame(flyTowardPointer);
    } else {
      frameId = null;
      lastFrameTime = null;
    }
  }

  function hidePlane() {
    if (frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }
    lastFrameTime = null;
    plane.hidden = true;
  }

  window.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || !motion.matches) {
      hidePlane();
      return;
    }

    pointerX = event.clientX;
    pointerY = event.clientY;
    if (plane.hidden) {
      const roomBelow = pointerY + followingDistance + 17 < document.documentElement.clientHeight;
      planeX = pointerX;
      planeY = pointerY + (roomBelow ? followingDistance : -followingDistance);
      heading = roomBelow ? 0 : Math.PI;
      drawPlane();
      plane.hidden = false;
    }

    if (frameId === null) {
      frameId = requestAnimationFrame(flyTowardPointer);
    }
  }, { passive: true });

  document.documentElement.addEventListener("pointerleave", hidePlane);
  window.addEventListener("blur", hidePlane);
  motion.addEventListener("change", hidePlane);
})();
