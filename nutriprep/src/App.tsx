
import { Routes, Route } from "react-router-dom";
import NavBar from "./NavBar/NavBar";
import CalendarView from "./calendar_view/CalendarView";
import GroceryList from "./pages/GroceryPage";
import HomePage from "./pages/HomePage";
import FridgeView from "./fridge/FridgeView";
import "./App.css";
import RecipeFinder from "./RecipeFinder";
import DataFileButton from "./DataFileButton";
import { useEffect, useState } from "react";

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
      <NavBar />
      <DataFileButton />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/calendar" element={<CalendarView />} />
        <Route path="/recipe" element={<RecipeFinder />} />
        <Route path="/grocery" element={<GroceryList />} />
        <Route path="/fridge" element={<FridgeView />} />
      </Routes>
    </>
  );
}
