import { useState } from "react";
import "./CalendarView.css";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MEALS = ["Breakfast", "Lunch", "Dinner", "Snacks"];

//maps a slot name like "Mon-Lunch" to the recipe name placed there
type Plan = Record<string, string>;

export default function CalendarView() {
  const [plan, setPlan] = useState<Plan>({});

  function addMeal(day: string, meal: string) {
    const name = window.prompt(`Recipe for ${meal} on ${day}?`);
    if (name) setPlan({ ...plan, [`${day}-${meal}`]: name });
  }

  function removeMeal(key: string) {
    const updated = { ...plan };
    delete updated[key];
    setPlan(updated);
  }

  return (
    <div className="calendar">
      <div className="calendar-cell header"></div>
      {DAYS.map((day) => (
        <div key={day} className="calendar-cell header">{day}</div>
      ))}

      {MEALS.map((meal) => (
        <>
          <div key={meal} className="calendar-cell header">{meal}</div>
          {DAYS.map((day) => {
            const key = `${day}-${meal}`;
            return (
              <div key={key} className="calendar-cell slot" onClick={() => addMeal(day, meal)}>
                {plan[key] && (
                  <span>
                    {plan[key]}{" "}
                    <button onClick={(e) => { e.stopPropagation(); removeMeal(key); }}>x</button>
                  </span>
                )}
              </div>
            );
          })}
        </>
      ))}
    </div>
  );
}