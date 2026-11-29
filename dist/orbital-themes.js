(() => {
  const picker = document.querySelector("[data-orbital-theme-picker]");
  if (!picker) return;

  const storageKey = "orbital-background-theme";
  const themes = {
    default: "Default",
    space: "Deep Space",
    aurora: "Aurora Borealis",
    sunset: "Sunset",
    "jack-o-moon": "Jack-o-Moon",
    beach: "Beach Photo",
    "color-panels": "Color Panels",
  };

  const label = document.createElement("label");
  label.className = "orbital-theme-picker__label";
  label.textContent = "Background";

  const select = document.createElement("select");
  select.className = "orbital-theme-picker__select";
  for (const [theme, name] of Object.entries(themes)) {
    select.add(new Option(name, theme));
  }
  label.append(select);
  picker.append(label);

  function applyTheme(value) {
    const theme = Object.hasOwn(themes, value) ? value : "default";
    document.documentElement.dataset.orbitalTheme = theme;
    select.value = theme;
  }

  function restoreTheme() {
    try {
      applyTheme(localStorage.getItem(storageKey));
    } catch {
      // Keep the current choice when the browser blocks storage.
    }
  }

  applyTheme("default");
  restoreTheme();
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) restoreTheme();
  });
  window.addEventListener("storage", (event) => {
    if (event.key === storageKey || event.key === null) restoreTheme();
  });

  select.addEventListener("change", () => {
    applyTheme(select.value);
    try {
      localStorage.setItem(storageKey, select.value);
    } catch {
      // The theme still applies to the current page.
    }
  });
})();
