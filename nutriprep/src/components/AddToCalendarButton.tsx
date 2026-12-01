import { useState } from "react";
import "./AddToGroceryButton.css";

interface Props {
    recipe: { idMeal: string; strMeal: string;[key: string]: string };
}

const MEALS = ["Breakfast", "Lunch", "Dinner", "Snacks"] as const;
const PLAN_KEY = "mealPlan"; // must match PLAN_KEY in CalendarView.tsx

// Today as YYYY-MM-DD in local time (not UTC, which can show tomorrow)
function todayString() {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${d.getFullYear()}-${mm}-${dd}`;
}

function loadPlan(): Record<string, string> {
    try {
        const raw = localStorage.getItem(PLAN_KEY);
        if (!raw) return {};
        const parsed: unknown = JSON.parse(raw);
        return parsed && typeof parsed === "object" && !Array.isArray(parsed)
            ? (parsed as Record<string, string>)
            : {};
    } catch {
        return {};
    }
}

export function AddToCalendarButton({ recipe }: Props) {
    const [open, setOpen] = useState(false);
    const [day, setDay] = useState(todayString());
    const [meal, setMeal] = useState<(typeof MEALS)[number]>("Dinner");
    const [status, setStatus] = useState("");

    function openPopup() {
        setStatus(""); // clear the old message each time it opens
        setOpen(true);
    }

    function save() {
        if (!day) return;

        const plan = loadPlan();
        const slot = `${day}|${meal}`;

        // The calendar holds one recipe per slot, so ask before replacing
        if (plan[slot] && plan[slot] !== recipe.strMeal) {
            const ok = window.confirm(
                `${meal} on ${day} already has "${plan[slot]}". Replace it?`
            );
            if (!ok) return;
        }

        try {
            plan[slot] = recipe.strMeal;
            localStorage.setItem(PLAN_KEY, JSON.stringify(plan));
            setStatus(`Added to ${meal} on ${day}`); // shows in the popup
        } catch {
            setStatus("Could not save to calendar. Browser storage may be full.");
        }
    }

    return (
        <>
            <button type="button" className="add-grocery-btn" onClick={openPopup}>
                📅 Add to calendar
            </button>

            {open && (
                <div className="atg-overlay" onClick={() => setOpen(false)}>
                    <div
                        className="atg-modal"
                        role="dialog"
                        aria-label="Add to calendar"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            className="atg-close"
                            onClick={() => setOpen(false)}
                            aria-label="Close"
                        >
                            ×
                        </button>

                        {status.startsWith("Added") ? (
                            <div className="atg-done">
                                <div className="atg-done-check">✓</div>
                                <h3>Added to your calendar!</h3>
                                <p>{status}. Open the Calendar to see it.</p>
                                <button
                                    type="button"
                                    className="atg-primary"
                                    onClick={() => setOpen(false)}
                                >
                                    Done
                                </button>
                            </div>
                        ) : (
                            <>
                                <h3>Add to calendar</h3>

                                <div className="atc-fields">
                                    <label>
                                        Day
                                        <input
                                            type="date"
                                            value={day}
                                            onChange={(e) => setDay(e.target.value)}
                                        />
                                    </label>

                                    <label>
                                        Meal
                                        <select
                                            value={meal}
                                            onChange={(e) =>
                                                setMeal(e.target.value as (typeof MEALS)[number])
                                            }
                                        >
                                            {MEALS.map((m) => (
                                                <option key={m}>{m}</option>
                                            ))}
                                        </select>
                                    </label>
                                </div>

                                {status && <p className="atg-note">{status}</p>}

                                <div className="atg-actions">
                                    <button
                                        type="button"
                                        className="atg-primary"
                                        onClick={save}
                                        disabled={!day}
                                    >
                                        Add to {meal}
                                    </button>
                                    <button
                                        type="button"
                                        className="atg-secondary"
                                        onClick={() => setOpen(false)}
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}
        </>
    );
}