import { Fragment, useEffect, useState } from "react";
import "./CalendarView.css";
import { RECIPES, type Recipe } from "./recipes";
import { loadPlannerRecipes, type PlannerRecipe } from "../plannerRecipes";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MEALS = ["Breakfast", "Lunch", "Dinner", "Snacks"];

type View = "month" | "week" | "day";

// maps a slot like "2026-10-25|Lunch" to the recipe name placed there
type Plan = Record<string, string>;

const PLAN_KEY = "mealPlan";

function loadPlan(): Plan {
  try {
    const saved = localStorage.getItem(PLAN_KEY);
    if (!saved) return {};
    const parsed: unknown = JSON.parse(saved);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Plan)
      : {};
  } catch {
    return {};
  }
}

/* ---------- date helpers (all local time, no timezone surprises) ---------- */

function toKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function fromKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

function addMonths(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}

// Monday-first: JS getDay() is 0 for Sunday, so shift it
function startOfWeek(d: Date): Date {
  const offset = (d.getDay() + 6) % 7;
  return addDays(d, -offset);
}

// 6 rows x 7 columns of dates that cover the month containing `d`
function monthGrid(d: Date): Date[] {
  const first = new Date(d.getFullYear(), d.getMonth(), 1);
  const start = startOfWeek(first);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

function sameMonth(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

const fmtMonth = (d: Date) =>
  d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
const fmtShort = (d: Date) =>
  d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
const fmtLong = (d: Date) =>
  d.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

/* ---------- component ---------- */

export default function CalendarView() {
  const today = new Date();

  const [plan, setPlan] = useState<Plan>(loadPlan);
  const [view, setView] = useState<View>("week");
  const [library, setLibrary] = useState<PlannerRecipe[]>(() => loadPlannerRecipes());
  const [selected, setSelected] = useState<Date>(today);
  // which month the mini calendar is showing (can differ from the main view)
  const [miniMonth, setMiniMonth] = useState<Date>(today);

  // add-meal form
  const [formOpen, setFormOpen] = useState(false);
  const [formDate, setFormDate] = useState(toKey(today));
  const [formMeal, setFormMeal] = useState(MEALS[0]);
  const [formName, setFormName] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(PLAN_KEY, JSON.stringify(plan));
    } catch {
      /* storage full or blocked: ignore */
    }
  }, [plan]);

  const slotKey = (d: Date, meal: string) => `${toKey(d)}|${meal}`;

  function selectDate(d: Date) {
    setSelected(d);
    setMiniMonth(d);
  }

  function openForm(d: Date, meal: string = MEALS[0]) {
    setLibrary(loadPlannerRecipes());
    setFormDate(toKey(d));
    setFormMeal(meal);
    setFormName("");
    setFormOpen(true);
  }

  function submitForm(e: React.FormEvent) {
    e.preventDefault();
    const name = formName.trim();
    if (!name) return;

    // only allow recipes that are in the saved list (favorites or custom)
    const match = library.find((r) => r.name === name);
    if (!match) return;

    setPlan({ ...plan, [`${formDate}|${formMeal}`]: match.name });
    selectDate(fromKey(formDate));
    setFormName("");
    setFormOpen(false);
  }

  const q = formName.trim().toLowerCase();

  const suggestions = q
    ? library
      .filter(
        (r) =>
          r.name !== formName &&
          (r.name.toLowerCase().includes(q) ||
            r.tags.some((t) => t.toLowerCase().includes(q)))
      )
      .slice(0, 6)
    : [];

  // true when the text box holds the exact name of a saved recipe
  const alreadyPicked = library.some((r) => r.name === formName.trim());

  function removeMeal(key: string) {
    const updated = { ...plan };
    delete updated[key];
    setPlan(updated);
  }

  // prev / next steps by a month, a week, or a day depending on the view
  function step(dir: 1 | -1) {
    const next =
      view === "month"
        ? addMonths(selected, dir)
        : addDays(selected, dir * (view === "week" ? 7 : 1));
    selectDate(next);
  }

  function title(): string {
    if (view === "month") return fmtMonth(selected);
    if (view === "day") return fmtLong(selected);
    const start = startOfWeek(selected);
    return `${fmtShort(start)} to ${fmtShort(addDays(start, 6))}`;
  }

  // how many meals are planned on a date (used for dots in the mini calendar)
  const mealsOn = (d: Date) => MEALS.filter((m) => plan[slotKey(d, m)]).length;

  /* ---------- pieces ---------- */

  function renderMini() {
    return (
      <div className="mini">
        <div className="mini-head">
          <button aria-label="Previous month" onClick={() => setMiniMonth(addMonths(miniMonth, -1))}>
            ‹
          </button>
          <span>{fmtMonth(miniMonth)}</span>
          <button aria-label="Next month" onClick={() => setMiniMonth(addMonths(miniMonth, 1))}>
            ›
          </button>
        </div>
        <div className="mini-grid">
          {DAYS.map((d) => (
            <span key={d} className="mini-dow">{d[0]}</span>
          ))}
          {monthGrid(miniMonth).map((d) => {
            const classes = ["mini-day"];
            if (!sameMonth(d, miniMonth)) classes.push("faded");
            if (toKey(d) === toKey(today)) classes.push("today");
            if (toKey(d) === toKey(selected)) classes.push("selected");
            return (
              <button key={toKey(d)} className={classes.join(" ")} onClick={() => selectDate(d)}>
                {d.getDate()}
                {mealsOn(d) > 0 && <i className="dot" />}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  function renderOverview() {
    const planned = MEALS.filter((m) => plan[slotKey(selected, m)]);
    return (
      <div className="overview">
        <h3>{fmtLong(selected)}</h3>
        {planned.length === 0 ? (
          <p className="muted">Nothing planned yet.</p>
        ) : (
          <ul>
            {planned.map((m) => (
              <li key={m}>
                <span className="meal-label">{m}</span>
                <span>{plan[slotKey(selected, m)]}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  function renderMealChip(d: Date, meal: string) {
    const key = slotKey(d, meal);
    if (!plan[key]) return null;
    return (
      <span className="chip">
        {plan[key]}
        <button
          aria-label={`Remove ${plan[key]}`}
          onClick={(e) => {
            e.stopPropagation();
            removeMeal(key);
          }}
        >
          x
        </button>
      </span>
    );
  }

  function renderMonth() {
    return (
      <div className="month">
        {DAYS.map((d) => (
          <div key={d} className="calendar-cell header">{d}</div>
        ))}
        {monthGrid(selected).map((d) => {
          const classes = ["calendar-cell", "month-cell"];
          if (!sameMonth(d, selected)) classes.push("faded");
          if (toKey(d) === toKey(selected)) classes.push("selected");
          const planned = MEALS.filter((m) => plan[slotKey(d, m)]);
          return (
            <div key={toKey(d)} className={classes.join(" ")} onClick={() => selectDate(d)}>
              <span className="date-num">{d.getDate()}</span>
              {planned.slice(0, 2).map((m) => (
                <span key={m} className="mini-chip">{plan[slotKey(d, m)]}</span>
              ))}
              {planned.length > 2 && <span className="more">+{planned.length - 2} more</span>}
            </div>
          );
        })}
      </div>
    );
  }

  function renderWeek() {
    const start = startOfWeek(selected);
    const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    return (
      <div className="calendar">
        <div className="calendar-cell header"></div>
        {days.map((d) => (
          <div
            key={toKey(d)}
            className={`calendar-cell header ${toKey(d) === toKey(selected) ? "selected" : ""}`}
            onClick={() => selectDate(d)}
          >
            {DAYS[(d.getDay() + 6) % 7]} {d.getDate()}
          </div>
        ))}

        {MEALS.map((meal) => (
          <Fragment key={meal}>
            <div className="calendar-cell header">{meal}</div>
            {days.map((d) => (
              <div
                key={slotKey(d, meal)}
                className="calendar-cell slot"
                onClick={() => openForm(d, meal)}
              >
                {renderMealChip(d, meal)}
              </div>
            ))}
          </Fragment>
        ))}
      </div>
    );
  }

  function renderDay() {
    return (
      <div className="day">
        {MEALS.map((meal) => (
          <div key={meal} className="day-row" onClick={() => openForm(selected, meal)}>
            <div className="calendar-cell header">{meal}</div>
            <div className="calendar-cell slot">
              {renderMealChip(selected, meal) ?? <span className="muted">Click to add</span>}
            </div>
          </div>
        ))}
      </div>
    );
  }

  /* ---------- layout ---------- */

  return (
    <div className="app">
      {/* left: mini calendar and day overview */}
      <aside className="left">
        {renderMini()}
        {renderOverview()}
      </aside>

      {/* center: view buttons over the main calendar */}
      <main className="center">
        <div className="toolbar">
          <div className="view-switch" role="group" aria-label="Calendar view">
            {(["month", "week", "day"] as View[]).map((v) => (
              <button
                key={v}
                className={view === v ? "active" : ""}
                aria-pressed={view === v}
                onClick={() => setView(v)}
              >
                {v[0].toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>
          <div className="nav">
            <button aria-label="Previous" onClick={() => step(-1)}>‹</button>
            <button onClick={() => selectDate(today)}>Today</button>
            <button aria-label="Next" onClick={() => step(1)}>›</button>
          </div>
          <h2>{title()}</h2>
        </div>

        {view === "month" && renderMonth()}
        {view === "week" && renderWeek()}
        {view === "day" && renderDay()}
      </main>

      {/* right: add a meal to a chosen day */}
      <aside className="right">
        <button className="add-btn" onClick={() => (formOpen ? setFormOpen(false) : openForm(selected))}>
          {formOpen ? "Close" : "+ Add meal"}
        </button>

        {formOpen && (
          <form className="add-form" onSubmit={submitForm}>
            <label>
              Day
              <input type="date" value={formDate} onChange={(e) => setFormDate(e.target.value)} required />
            </label>
            <label>
              Meal
              <select value={formMeal} onChange={(e) => setFormMeal(e.target.value)}>
                {MEALS.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <label>
              Recipe
              <input
                type="text"
                placeholder="Search recipes, e.g. vegan"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                autoFocus
              />
            </label>
            {suggestions.length > 0 && (
              <ul className="suggestions">
                {suggestions.map((r) => (
                  <li key={r.id}>
                    <button type="button" onClick={() => setFormName(r.name)}>
                      {r.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {q && !alreadyPicked && (
              <p className="muted">
                {suggestions.length === 0
                  ? "No saved recipes match. Favorite or add recipes in Recipe Finder first."
                  : "Pick a recipe from the list to save it."}
              </p>
            )}

            <button type="submit" className="save-btn" disabled={!alreadyPicked}>
              Save meal
            </button>
          </form>
        )}
      </aside>
    </div>
  );
}