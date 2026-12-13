(() => {
  const calendar = document.querySelector("[data-home-calendar]");
  if (!calendar) return;

  const heading = calendar.querySelector("[data-calendar-month]");
  const days = calendar.querySelector("[data-calendar-days]");
  const locale = document.documentElement.lang || undefined;
  const monthFormat = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" });
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: "full" });
  const month = new Date();
  const timetable = calendar.querySelector("[data-timetable-form]");
  const timetablePanel = calendar.querySelector("[data-timetable]");
  const timetablePrompt = calendar.querySelector("[data-timetable-prompt]");
  const timetableDate = calendar.querySelector("[data-timetable-date]");
  const entries = calendar.querySelector("[data-timetable-entries]");
  const empty = calendar.querySelector("[data-timetable-empty]");
  const deleteDay = calendar.querySelector("[data-timetable-delete-day]");
  const status = calendar.querySelector("[data-timetable-status]");
  const dayInput = timetable?.elements.namedItem("day");
  const storageKey = "study-hub-timetable";
  let selectedDay = null;
  let activities = [];
  if (timetable) {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (Array.isArray(saved)) activities = saved.filter((item) =>
        item && typeof item.activity === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item.day) &&
        /^\d{2}:\d{2}$/.test(item.start) && Number.isInteger(item.duration) &&
        item.duration >= 1 && item.duration <= 1440 &&
        Number.isFinite(Date.parse(`${item.day}T${item.start}`)));
    } catch {
      status.textContent = "Your saved timetable could not be loaded.";
    }
  }
  month.setDate(1);

  function localDateKey(date) {
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
      .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, "0")).join("-");
  }

  function save(next, message) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      status.textContent = message;
    } catch {
      status.textContent = "Changes will last until you close or reload this page.";
    }
    activities = next;
    renderEntries();
    renderMonth();
  }

  function googleCalendarUrl(entry) {
    const start = new Date(`${entry.day}T${entry.start}`);
    const end = new Date(start.getTime() + entry.duration * 60_000);
    const formatInstant = (date) => date.toISOString().replace(/[-:]|\.\d{3}/g, "");
    const url = new URL("https://calendar.google.com/calendar/render");
    url.searchParams.set("action", "TEMPLATE");
    url.searchParams.set("text", entry.activity);
    url.searchParams.set("dates", `${formatInstant(start)}/${formatInstant(end)}`);
    return url.href;
  }

  function renderEntries() {
    timetableDate.textContent = dateFormat.format(new Date(`${selectedDay}T12:00`));
    if (!entries) return;
    const dayActivities = activities.filter((entry) => entry.day === selectedDay);
    dayActivities.sort((a, b) => a.start.localeCompare(b.start));
    empty.hidden = dayActivities.length > 0;
    deleteDay.hidden = dayActivities.length === 0;
    entries.replaceChildren();
    for (const entry of dayActivities) {
      const item = document.createElement("li");
      const description = document.createElement("span");
      description.textContent = `${entry.activity} · ${dateFormat.format(new Date(`${entry.day}T12:00`))} · ${entry.start} · ${entry.duration} min`;
      const actions = document.createElement("div");
      actions.className = "home-timetable__actions";
      const google = document.createElement("a");
      google.href = googleCalendarUrl(entry);
      google.target = "_blank";
      google.rel = "noopener noreferrer";
      google.textContent = "Add to Google Calendar";
      google.setAttribute("aria-label", `Add ${description.textContent} to Google Calendar (opens in a new tab)`);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Remove";
      remove.setAttribute("aria-label", `Remove ${description.textContent}`);
      remove.addEventListener("click", () => {
        save(activities.filter((activity) => activity !== entry), "Activity removed.");
        timetable.elements.namedItem("activity").focus();
      });
      actions.append(google, remove);
      item.append(description, actions);
      entries.append(item);
    }
  }

  function renderMonth() {
    const today = new Date();
    const year = month.getFullYear();
    const monthIndex = month.getMonth();
    const currentMonth = year === today.getFullYear() && monthIndex === today.getMonth();
    const firstDay = (month.getDay() + 6) % 7;
    const finalDate = new Date(month);
    finalDate.setMonth(monthIndex + 1, 0);
    const lastDay = finalDate.getDate();

    heading.textContent = monthFormat.format(month);
    days.replaceChildren();

    for (let offset = 0; offset < firstDay + lastDay; offset += 7) {
      const week = days.insertRow();
      for (let weekday = 0; weekday < 7; weekday++) {
        const cell = week.insertCell();
        const day = offset + weekday - firstDay + 1;
        if (day < 1 || day > lastDay) continue;

        const date = new Date(month);
        date.setDate(day);
        const key = localDateKey(date);
        const count = activities.filter((activity) => activity.day === key).length;
        const number = document.createElement("button");
        number.className = "home-calendar__day";
        number.textContent = day;
        number.setAttribute("aria-label", count ? `${dateFormat.format(date)}, ${count} scheduled` : dateFormat.format(date));
        if (count) number.classList.add("home-calendar__scheduled");
        if (currentMonth && day === today.getDate()) {
          number.classList.add("home-calendar__today");
          number.setAttribute("aria-current", "date");
        }
        number.type = "button";
        number.setAttribute("aria-pressed", String(key === selectedDay));
        number.addEventListener("click", () => {
          days.querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed", "false");
          number.setAttribute("aria-pressed", "true");
          selectedDay = key;
          if (dayInput) dayInput.value = key;
          if (status) status.textContent = "";
          timetablePanel.hidden = false;
          timetablePrompt.hidden = true;
          renderEntries();
        });
        cell.append(number);
      }
    }
  }

  function changeMonth(offset) {
    selectedDay = null;
    timetablePanel.hidden = true;
    timetablePrompt.hidden = false;
    month.setMonth(month.getMonth() + offset);
    renderMonth();
  }

  calendar.querySelector("[data-calendar-previous]").addEventListener("click", () => changeMonth(-1));
  calendar.querySelector("[data-calendar-next]").addEventListener("click", () => changeMonth(1));

  deleteDay?.addEventListener("click", () => {
    if (!window.confirm(`Delete all activities for ${timetableDate.textContent}?`)) return;
    save(activities.filter((entry) => entry.day !== selectedDay), "Activities deleted.");
    timetable.elements.namedItem("activity").focus();
  });

  timetable?.addEventListener("submit", (event) => {
    event.preventDefault();
    const activity = timetable.elements.namedItem("activity");
    if (!activity.value.trim()) {
      status.textContent = "Enter an activity name.";
      activity.focus();
      return;
    }
    const day = dayInput.value;
    const start = timetable.elements.namedItem("start").value;
    const duration = timetable.elements.namedItem("duration").valueAsNumber;
    const next = [...activities, { activity: activity.value.trim(), day, start, duration }];
    next.sort((a, b) => `${a.day}T${a.start}`.localeCompare(`${b.day}T${b.start}`));
    const selected = new Date(`${day}T12:00`);
    month.setFullYear(selected.getFullYear(), selected.getMonth(), 1);
    selectedDay = day;
    save(next, "Activity added.");
    activity.value = "";
    activity.focus();
  });

  renderMonth();
  calendar.hidden = false;
})();
