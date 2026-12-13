import { lazy, Suspense, useEffect, useState } from "react";
import { NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import SearchBar from "./components/SearchBar";
import Home from "./screens/Home";
import Learn from "./screens/Learn";
import Flashcards from "./screens/Flashcards";
import Quiz from "./screens/Quiz";
import AccountButton from "./components/Account";
import LevelBanner from "./components/LevelBanner";
import AboutDialog from "./components/AboutDialog";
import Tour from "./components/Tour";
import MoreMenu from "./components/MoreMenu";
import UpdatePrompt from "./components/UpdatePrompt";
import { startTour, useTourActive } from "./lib/tour";
import { retryFeedbackOutbox } from "./lib/feedback";
import { update, useUserData } from "./lib/userData";
import { countPage } from "./lib/analytics";
import { shouldOfferTour } from "./lib/firstVisit";

const Graphs = lazy(() => import("./screens/Graphs")); // Plotly is big: load it with the Graphs screen

const TABS = [
  ["/", "Home"],
  ["/learn", "Learn"],
  ["/flashcards", "Flashcards"],
  ["/quiz", "Quiz"],
  ["/graphs", "Graphs"],
] as const;

// The phone tab bar's short labels and icons (24×24 strokes).
const PHONE_TABS: Record<(typeof TABS)[number][0], [string, React.ReactNode]> = {
  "/": ["Home", <path d="M3 11l9-7 9 7M5 9.5V20h5v-6h4v6h5V9.5" />],
  "/learn": ["Learn", <path d="M12 6.5C10 5 7 4.5 3 5v14c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5V5c-4-.5-7 0-9 1.5zm0 0V20" />],
  "/flashcards": ["Cards", <><rect x="3" y="7" width="14" height="13" rx="2" /><path d="M7 4h12a2 2 0 0 1 2 2v10" /></>],
  "/quiz": ["Quiz", <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 9l2 2 4-4M8 16h8" /></>],
  "/graphs": ["Graphs", <path d="M4 3v17h17M6 16c3-9 6-9 8-4s4 4 6-3" />],
};

const SearchIcon = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l5 5" /></svg>
);

export default function App() {
  const user = useUserData();
  const { pathname } = useLocation();
  useEffect(() => countPage(pathname), [pathname]); // one GoatCounter view per screen opened
  useEffect(() => { retryFeedbackOutbox(); }, []); // feedback that couldn't be sent last time
  const [about, setAbout] = useState(false);
  const [phoneSearch, setPhoneSearch] = useState(false);
  const touring = useTourActive();
  // Offer the tour once, to a first-time visitor after they pick a level (see lib/firstVisit.ts).
  const [askedLevel, setAskedLevel] = useState(false);
  useEffect(() => { if (user.level === null) setAskedLevel(true); }, [user.level]);
  const [bannerClosed, setBannerClosed] = useState(false);
  const [screens] = useState(() => new Set<string>());
  screens.add(pathname);
  const offerTour = shouldOfferTour({
    level: user.level, tourSeen: user.tourSeen, touring, choseLevelThisVisit: askedLevel, screensSeen: screens.size, path: pathname,
  });
  useEffect(() => { if (touring && !user.tourSeen) update({ tourSeen: true }); }, [touring, user.tourSeen]);
  return (
    <>
      <a className="skip-link" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }}>Skip to content</a>
      <header className="nav">
        <span className="brand">Calculus Practice</span>
        {TABS.map(([to, label]) => (
          <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `tab ${isActive ? "active" : ""}`}>
            {label}
          </NavLink>
        ))}
        <span className="spacer" />
        <SearchBar />
        <button className="nav-link" data-tour="about" onClick={() => setAbout(true)}>About / Feedback</button>
        <AccountButton />
        <button className="icon-button phone-only" data-tour="search" aria-label="Search" onClick={() => setPhoneSearch(true)}><SearchIcon /></button>
        <MoreMenu onAbout={() => setAbout(true)} />
        {phoneSearch && <SearchBar overlay onClose={() => setPhoneSearch(false)} />}
      </header>
      <main className="main" id="main" tabIndex={-1}>
        {user.level === null && !bannerClosed && !touring && pathname !== "/" && <LevelBanner onDismiss={() => setBannerClosed(true)} />}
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
      <nav className="tabbar" aria-label="Screens">
        {TABS.map(([to]) => (
          <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => (isActive ? "active" : "")}>
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{PHONE_TABS[to][1]}</svg>
            <span>{PHONE_TABS[to][0]}</span>
          </NavLink>
        ))}
      </nav>
      {about && <AboutDialog onClose={() => setAbout(false)} />}
      {offerTour && (
        <div className="backdrop">
          <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="offer-heading" style={{ width: "min(400px, 100%)" }}>
            <h2 id="offer-heading">Welcome</h2>
            <div>Take a quick tour of the app?</div>
            <div className="buttons">
              <button onClick={() => update({ tourSeen: true })}>Not now</button>
              <button className="primary" autoFocus onClick={startTour}>Yes</button>
            </div>
          </div>
        </div>
      )}
      {touring && <Tour />}
      <UpdatePrompt />
    </>
  );
}
