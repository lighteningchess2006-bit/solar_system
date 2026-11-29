const planeCursor = document.querySelector(".plane-cursor");
const planeCursorMotion = window.matchMedia("(prefers-reduced-motion: no-preference)");

function hidePlaneCursor() {
  planeCursor.hidden = true;
}

window.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse" || !planeCursorMotion.matches) {
    hidePlaneCursor();
    return;
  }

  const planeWidth = 34;
  const planeHeight = 28;
  const gap = 12;
  const x = event.clientX + gap + planeWidth <= document.documentElement.clientWidth
    ? event.clientX + gap
    : event.clientX - gap - planeWidth;
  const y = event.clientY + gap + planeHeight <= document.documentElement.clientHeight
    ? event.clientY + gap
    : event.clientY - gap - planeHeight;

  planeCursor.style.transform = `translate(${x}px, ${y}px)`;
  planeCursor.hidden = false;
}, { passive: true });

document.documentElement.addEventListener("pointerleave", hidePlaneCursor);
window.addEventListener("blur", hidePlaneCursor);
planeCursorMotion.addEventListener("change", hidePlaneCursor);
