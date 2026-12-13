// Home: level switch, Continue, weak topics, section cards, progress.
import ProgressTracker from "../components/ProgressTracker";
import InstallApp from "../components/InstallApp";
import { startTour } from "../lib/tour";
import { Link, useNavigate } from "react-router-dom";
import { type LevelSetting, LEVEL_LABELS, store } from "../lib/content";
import { weakTopics } from "../lib/quiz";
import { currentLevel, setLevel, useUserData } from "../lib/userData";

const SECTIONS = [
  ["/learn", "Learn", "Short lessons with worked examples and practice questions."],
  ["/flashcards", "Flashcards", "Flip through derivative, integral, trig and series rules and grade yourself."],
  ["/graphs", "Graphs", "Interactive visuals: tangent lines, the unit circle, area, Riemann sums, series."],
  ["/quiz", "Quiz", "A mixed review quiz. Your results show which topics need work."],
];

export default function Home() {
  const user = useUserData();
  const level = currentLevel(user);
  const navigate = useNavigate();
  const content = store();
  const started = !!user.lastLesson && content.lessonExists(user.lastLesson);
  const lessonId = started ? user.lastLesson! : content.firstLessonId(level);
  const weak = weakTopics(user.quizHistory, level);

  return (
    <div className="home">
      <h1>Calculus Practice</h1>
      <p className="intro">Study derivatives, integrals, trig and series.</p>
      <div className="row" style={{ gap: 8 }}>
        <span className="hint">Level:</span>
        <span className="row" style={{ gap: 8 }} data-tour="level">
        {(Object.keys(LEVEL_LABELS) as LevelSetting[]).map((k) => (
          <button key={k} className={user.level === k ? "checked" : ""} onClick={() => setLevel(k)}>
            {LEVEL_LABELS[k]}
          </button>
        ))}
        </span>
        <span className="grow" />
        <InstallApp />
        <button onClick={startTour}>Take a tour</button>
      </div>
      <button className="primary continue" data-tour="continue" onClick={() => navigate(`/learn/${lessonId}`)}>
        {started ? "Continue" : "Start learning"}: {content.titles.get(lessonId)}
      </button>
      {user.quizHistory.length > 0 && (
        <div className="weak-card">
          <div className="grow">
            <h3>{weak.length ? `Review: ${weak.map((w) => w.name).join(", ")}` : "No weak topics yet"}</h3>
            <p>
              {weak.length
                ? "Your lowest scores over the last 30 days of quizzes."
                : "A topic shows up here once you've missed it in a few quiz questions."}
            </p>
          </div>
          <button onClick={() => navigate(weak.length ? "/quiz?weak=1" : "/quiz")}>{weak.length ? "Quiz these" : "Take a quiz"}</button>
        </div>
      )}
      <div className="cards">
        {SECTIONS.map(([to, title, desc]) => (
          <Link key={to} to={to} className="card">
            <h2>{title}</h2>
            <p>{desc}</p>
          </Link>
        ))}
      </div>
      <ProgressTracker />
    </div>
  );
}
