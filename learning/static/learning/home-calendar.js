(() => {
  const calendar = document.querySelector("[data-home-calendar]");
  if (!calendar) return;

  const heading = calendar.querySelector("[data-calendar-month]");
  const days = calendar.querySelector("[data-calendar-days]");
  const locale = document.documentElement.lang || undefined;
  const monthFormat = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" });
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: "full" });
  const month = new Date();
  month.setDate(1);

  function renderMonth() {
    const today = new Date();
    const year = month.getFullYear();
    const monthIndex = month.getMonth();
    const currentMonth = year === today.getFullYear() && monthIndex === today.getMonth();
    const firstDay = (month.getDay() + 6) % 7;
    const finalDate = new Date(month);
    finalDate.setMonth(monthIndex + 1, 0);
    const lastDay = finalDate.getDate();
    const datePrefix = `${String(year).padStart(4, "0")}-${String(monthIndex + 1).padStart(2, "0")}`;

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
        const number = document.createElement("time");
        number.dateTime = `${datePrefix}-${String(day).padStart(2, "0")}`;
        number.textContent = day;
        number.setAttribute("aria-label", dateFormat.format(date));
        if (currentMonth && day === today.getDate()) {
          number.className = "home-calendar__today";
          number.setAttribute("aria-current", "date");
        }
        cell.append(number);
      }
    }
  }

  calendar.querySelector("[data-calendar-previous]").addEventListener("click", () => {
    month.setMonth(month.getMonth() - 1);
    renderMonth();
  });
  calendar.querySelector("[data-calendar-next]").addEventListener("click", () => {
    month.setMonth(month.getMonth() + 1);
    renderMonth();
  });

  renderMonth();
  calendar.hidden = false;
})();
