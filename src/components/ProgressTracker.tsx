// Home's progress card: one gold bar per section with done/total and a percent.
import { useMemo } from "react";
import { progressSummary } from "../lib/progress";
import { currentLevel, resetProgress, useUserData } from "../lib/userData";

export default function ProgressTracker() {
  const user = useUserData();
  const level = currentLevel(user);
  const rows = useMemo(() => progressSummary(user, level), [user, level]);
  const anyDone = rows.some((r) => r.done > 0);

  const reset = () => {
    if (window.confirm("Reset your progress? Lessons, flashcards and quiz questions go back to 0. Your quiz history and cards stay.")) resetProgress();
  };

  return (
    <section className="progress-tracker">
      <div className="row">
        <h3 className="grow">Your progress</h3>
        <button className="link" disabled={!anyDone} onClick={reset}>Reset progress</button>
      </div>
      {rows.map((r) => {
        const pct = r.total ? Math.round((100 * r.done) / r.total) : 0;
        return (
          <div key={r.key} className="progress-row">
            <span className="progress-label">{r.label}</span>
            <div className="progress-bar" role="progressbar" aria-label={r.label} aria-valuemin={0} aria-valuemax={r.total} aria-valuenow={r.done}>
              <div className="progress-fill" style={{ width: `${r.total ? (100 * r.done) / r.total : 0}%` }} />
            </div>
            <span className="progress-count">{r.done}/{r.total} · {pct}%</span>
          </div>
        );
      })}
      <p className="hint">
        Lessons count once you get 90% of their practice questions right.<br />
        Flashcards count once you grade them Correct.<br />
        Quiz questions count once you answer them right on the Quiz tab.
      </p>
    </section>
  );
}
