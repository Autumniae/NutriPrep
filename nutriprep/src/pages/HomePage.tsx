import { Link } from "react-router-dom";
import "./HomePage.css";

const STEPS = [
  {
    n: 1,
    title: "Find recipes you actually want to eat",
    body: "Head to the Recipe Planner, search for whatever you are craving, and save the ones that look good.",
  },
  {
    n: 2,
    title: "Let your grocery list build itself",
    body: "Everything you add from a recipe shows up on your Grocery List.",
  },
  {
    n: 3,
    title: "Skip what you already have",
    body: "NutriPrep peeks at your fridge and only adds the stuff you are actually missing.",
  },
  {
    n: 4,
    title: "Check things off as you shop",
    body: "Grab something, check it off, and it moves straight into your fridge so everything stays in sync.",
  },
];

const FEATURES = [
  {
    to: "/calendar",
    name: "Calendar",
    body: "Map out your meals for the week so you always know what is coming up.",
  },
  {
    to: "/recipe",
    name: "Recipe Planner",
    body: "Search through a ton of recipes, save your favorites, and line up what you want to cook.",
  },
  {
    to: "/grocery",
    name: "Grocery List",
    body: "A shopping list that puts itself together from your recipes and leaves off what you already own.",
  },
  {
    to: "/fridge",
    name: "Fridge View",
    body: "Keep tabs on what is really in your kitchen.",
  },
];

export default function HomePage() {
  return (
    <div className="home-screen">
      <section className="home-hero">
        <p className="home-kicker">Welcome to</p>
        <h1 className="home-title">NutriPrep</h1>
        <div className="home-chips">
          <span>Plan</span>
          <span>Shop</span>
          <span>Cook</span>
          <span>Repeat</span>
        </div>
      </section>

      <section className="home-section">
        <h2 className="home-h2">How it works</h2>
        <ol className="home-steps">
          {STEPS.map((step) => (
            <li className="home-step" key={step.n}>
              <span className="home-step-num">{step.n}</span>
              <div className="home-step-text">
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="home-section">
        <h2 className="home-h2">What is inside</h2>
        <div className="home-grid">
          {FEATURES.map((feature) => (
            <Link className="home-card" to={feature.to} key={feature.to}>
              <span className="home-card-name">{feature.name}</span>
              <p>{feature.body}</p>
              <span className="home-card-go">Open {feature.name}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
