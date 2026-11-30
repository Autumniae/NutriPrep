import { Link, NavLink } from "react-router-dom";
import "./NavBar.css";

export default function NavBar() {
  return (
    <nav className="navbar">
      <Link to="/" className="navbar-logo">NutriPrep</Link>
      <NavLink to="/calendar">Calendar</NavLink>
      <NavLink to="/recipe">Recipe Planner</NavLink>
      <NavLink to="/grocery">Grocery List</NavLink>
      <NavLink to="/fridge">Fridge View</NavLink>
    </nav>
  );
}