const bookCursor = document.querySelector(".book-cursor");
const bookCursorMotion = window.matchMedia("(prefers-reduced-motion: no-preference)");

function hideBookCursor() {
  bookCursor.hidden = true;
}

window.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse" || !bookCursorMotion.matches) {
    hideBookCursor();
    return;
  }

  const bookWidth = 34;
  const bookHeight = 28;
  const gap = 12;
  const x = event.clientX + gap + bookWidth <= document.documentElement.clientWidth
    ? event.clientX + gap
    : event.clientX - gap - bookWidth;
  const y = event.clientY + gap + bookHeight <= document.documentElement.clientHeight
    ? event.clientY + gap
    : event.clientY - gap - bookHeight;

  bookCursor.style.transform = `translate(${x}px, ${y}px)`;
  bookCursor.hidden = false;
}, { passive: true });

document.documentElement.addEventListener("pointerleave", hideBookCursor);
window.addEventListener("blur", hideBookCursor);
bookCursorMotion.addEventListener("change", hideBookCursor);
