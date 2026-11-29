(() => {
  const picker = document.querySelector("[data-orbital-theme-picker]");
  if (!picker) return;

  const storageKey = "orbital-background-theme";
  const themes = {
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
    const theme = Object.hasOwn(themes, value) ? value : "space";
    document.documentElement.dataset.orbitalTheme = theme;
    select.value = theme;
  }

  let savedTheme;
  try {
    savedTheme = localStorage.getItem(storageKey);
  } catch {
    // The picker still works when the browser blocks storage.
  }
  applyTheme(savedTheme);

  select.addEventListener("change", () => {
    applyTheme(select.value);
    try {
      localStorage.setItem(storageKey, select.value);
    } catch {
      // The theme still applies to the current page.
    }
  });
})();
