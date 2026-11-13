import { NavLink } from "react-router-dom";
import "./NavBar.css";

export default function NavBar() {
  return (
    <nav className="navbar">
      <span className="navbar-logo">NutriPrep</span>
      <NavLink to="/calendar">Calendar</NavLink>
      <NavLink to="/recipe">Recipe Planner</NavLink>
      <NavLink to="/grocery">Grocery List</NavLink>
      <NavLink to="/fridge">Fridge View</NavLink>
    </nav>
  );
}