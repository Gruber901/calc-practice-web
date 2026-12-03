import { lazy, Suspense, useEffect, useState } from "react";
import { NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import SearchBar from "./components/SearchBar";
import Home from "./screens/Home";
import Learn from "./screens/Learn";
import Flashcards from "./screens/Flashcards";
import Quiz from "./screens/Quiz";
import AccountButton from "./components/Account";
import LevelDialog from "./components/LevelDialog";
import AboutDialog from "./components/AboutDialog";
import { retryFeedbackOutbox } from "./lib/feedback";
import { useUserData } from "./lib/userData";
import { countPage } from "./lib/analytics";

const Graphs = lazy(() => import("./screens/Graphs")); // Plotly is big: load it with the Graphs screen

const TABS = [
  ["/", "Home"],
  ["/learn", "Learn"],
  ["/flashcards", "Flashcards"],
  ["/quiz", "Quiz"],
  ["/graphs", "Graphs"],
] as const;

export default function App() {
  const user = useUserData();
  const { pathname } = useLocation();
  useEffect(() => countPage(pathname), [pathname]); // one GoatCounter view per screen opened
  useEffect(() => { retryFeedbackOutbox(); }, []); // feedback that couldn't be sent last time
  const [about, setAbout] = useState(false);
  return (
    <>
      <header className="nav">
        <span className="brand">Calculus Practice</span>
        {TABS.map(([to, label]) => (
          <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `tab ${isActive ? "active" : ""}`}>
            {label}
          </NavLink>
        ))}
        <span className="spacer" />
        <SearchBar />
        <button className="nav-link" onClick={() => setAbout(true)}>About / Feedback</button>
        <AccountButton />
      </header>
      <main className="main">
        <Suspense fallback={<div className="hint" style={{ padding: 24 }}>Loading…</div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/learn" element={<Learn />} />
            <Route path="/learn/topic/:topicId" element={<Learn />} />
            <Route path="/learn/:lessonId" element={<Learn />} />
            <Route path="/flashcards" element={<Flashcards />} />
            <Route path="/quiz" element={<Quiz />} />
            <Route path="/graphs" element={<Graphs />} />
            <Route path="/graphs/:graphId" element={<Graphs />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
      {user.level === null && <LevelDialog />}
      {about && <AboutDialog onClose={() => setAbout(false)} />}
    </>
  );
}
