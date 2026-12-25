// The week at the top of "Hoy", and the calendar of the month that it opens.
import { SOURCE } from "../content.js";
import { bestStreak, missedDay, streak, weekOf } from "../days.js";
import { addDays } from "../schedule.js";
import { button, fill, h, icon, plural } from "../ui.js";

const LETTERS = ["L", "M", "X", "J", "V", "S", "D"];
const noon = (day) => new Date(`${day}T12:00:00`);
const say = (day, options) => new Intl.DateTimeFormat("es", options).format(noon(day));
export const weekday = (day) => say(day, { weekday: "long" });

function summary(history, today) {
  const length = streak(history, today);
  if (length > 1) return `${length} días seguidos`;
  return history.practised[today] ? "Hoy has practicado" : "Tu semana";
}

const stateOf = ({ practised, recovered }, day) => (practised[day] ? "on" : recovered[day] ? "recovered" : "");

export function week(app) {
  const history = app.history();
  const today = app.today();
  const days = weekOf(today);
  const done = days.filter((day) => stateOf(history, day)).map(weekday);
  return h("button", { type: "button", class: "week", "aria-haspopup": "dialog", onclick: () => calendar(app) },
    h("span", { class: "week-title" }, h("strong", {}, summary(history, today)), " ", h("span", {}, "Ver el mes")),
    h("span", { class: "hidden" }, done.length > 0 ? `. Esta semana: ${new Intl.ListFormat("es").format(done)}.` : ". Esta semana, todavía ninguno."),
    h("span", { class: "week-days", "aria-hidden": "true" }, days.map((day, index) =>
      h("span", { class: day === today ? "now" : null }, h("small", {}, LETTERS[index]),
        h("span", { class: `stamp ${stateOf(history, day)}` }, String(noon(day).getDate()))))));
}

function calendar(app) {
  const history = app.history();
  const today = app.today();
  const first = [...Object.keys(history.practised), today].sort()[0].slice(0, 7);
  let month = today.slice(0, 7);
  const name = h("h2", { id: "days-title", "aria-live": "polite" });
  const table = h("table", { "aria-labelledby": "days-title" });
  const total = h("p", {});

  const cell = (day) => {
    if (!day.startsWith(month)) return h("td", {});
    const ids = history.practised[day] ?? history.practised[history.recovered[day]] ?? [];
    return h("td", { class: [stateOf(history, day), day === today && "now"].filter(Boolean).join(" ") || null },
      h("span", {}, String(noon(day).getDate())),
      h("span", { class: "flags" }, app.languages.filter(({ id }) => ids.includes(id)).map(({ id, names }) =>
        h("img", { src: `icons/flags/${id}.svg`, alt: names[SOURCE], title: names[SOURCE], width: "24", height: "16" }))));
  };
  const draw = () => {
    const weeks = [];
    for (let day = weekOf(`${month}-01`)[0]; day.slice(0, 7) <= month; day = addDays(day, 7)) weeks.push(weekOf(day));
    name.textContent = say(`${month}-01`, { month: "long", year: "numeric" });
    fill(table, h("thead", {}, h("tr", {}, weekOf(today).map((day, index) => h("th", { scope: "col", abbr: weekday(day) }, LETTERS[index])))),
      h("tbody", {}, weeks.map((days) => h("tr", {}, days.map(cell)))));
    const count = Object.keys(history.practised).filter((day) => day.startsWith(month)).length;
    total.textContent = `${plural(count, "día", "días")} con práctica este mes.${bestStreak(history) > 1 ? ` Tu mejor racha: ${bestStreak(history)} días.` : ""}`;
    before.disabled = month <= first;
    after.disabled = month >= today.slice(0, 7);
  };
  const move = (days) => {
    month = addDays(`${month}-15`, days).slice(0, 7);
    draw();
  };
  const arrow = (label, className, days) => h("button", { type: "button", class: `button ${className}`, "aria-label": label, onclick: () => move(days) }, icon("back"));
  const before = arrow("Mes anterior", "before", -30);
  const after = arrow("Mes siguiente", "after", 30);

  const missed = missedDay(history, today);
  const dialog = h("dialog", { class: "choose days", "aria-labelledby": "days-title", onclose: () => dialog.remove() },
    h("header", {}, before, name, after), table, total,
    missed && h("p", { class: "note" }, `Puedes recuperar el ${weekday(missed)} con una actividad extra cuando termines la sesión de hoy.`),
    Object.keys(history.recovered).length > 0 && h("p", { class: "note" }, "Los días con borde de puntos son días recuperados."),
    button("Cerrar", () => dialog.close(), { kind: "quiet" }));
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
  draw();
  document.body.append(dialog);
  dialog.showModal();
}
