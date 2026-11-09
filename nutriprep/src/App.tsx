import { Routes, Route } from "react-router-dom";
import NavBar from "./NavBar/NavBar";
import CalendarView from "./calendar_view/CalendarView";
import GroceryPage from "./pages/GroceryPage";
import "./App.css";
import RecipeFinder from "./RecipeFinder";

export default function App() {
  return (
    <>
      <NavBar />
      <Routes>
        <Route path="/" element={<h1>Home</h1>} />
        <Route path="/calendar" element={<CalendarView />} />
        <Route path="/grocery" element={<h1>Grocery List (coming soon)</h1>} />
        <Route path="/recipe" element={<RecipeFinder />} />
        <Route path="/grocery" element={<GroceryPage />} />
        <Route path="/recipe" element={<h1>recipe planner (coming soon)</h1>} />
      </Routes>
    </>
  );
}
