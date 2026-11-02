import { useEffect, useState } from "react";
import CalendarView from "./calendar_view/CalendarView";
import FridgeView from "./fridge/FridgeView";
import "./App.css";

export default function App() {
  const [path, setPath] = useState(window.location.pathname);

  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  function navigate(event: React.MouseEvent<HTMLAnchorElement>, destination: string) {
    event.preventDefault();
    window.history.pushState({}, "", destination);
    setPath(destination);
  }

  return (
    <>
      <nav className="navbar" aria-label="Main navigation">
        <a className="navbar-logo" href="/fridge" onClick={(event) => navigate(event, "/fridge")}>NutriPrep</a>
        <a href="/calendar" className={path === "/calendar" ? "active" : ""} onClick={(event) => navigate(event, "/calendar")}>Calendar</a>
        <a href="/recipe" onClick={(event) => navigate(event, "/recipe")}>Recipe Planner</a>
        <a href="/grocery" onClick={(event) => navigate(event, "/grocery")}>Grocery List</a>
        <a href="/fridge" className={path === "/fridge" || path === "/" ? "active" : ""} onClick={(event) => navigate(event, "/fridge")}>My Fridge</a>
      </nav>
      {path === "/calendar" ? <CalendarView /> : <FridgeView />}
    </>
  );
}
