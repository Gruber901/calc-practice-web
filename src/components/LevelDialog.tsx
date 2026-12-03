// First-visit prompt: Calc 1, Calc 2 or Both (port of app/widgets/level_dialog.py).
import { type LevelSetting } from "../lib/content";
import { setLevel } from "../lib/userData";

const OPTIONS: [LevelSetting, string, string][] = [
  ["calc1", "Calc 1", "Trig, derivatives, basic integrals, the FTC and trig integrals."],
  ["calc2", "Calc 2", "Integration techniques, approximation, improper integrals, applications, sequences and series."],
  ["both", "Both", "Everything, with nothing hidden."],
];

export default function LevelDialog() {
  return (
    <div className="backdrop">
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="level-heading">
        <h2 id="level-heading">Which class are you studying for?</h2>
        <div className="hint">
          Material outside your level is dimmed in Learn and left out of flashcards and quizzes. You can change this any time on Home.
        </div>
        {OPTIONS.map(([key, title, desc]) => (
          <button key={key} className="level-choice" onClick={() => setLevel(key)}>
            <strong>{title}</strong>
            <br />
            <span className="hint">{desc}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
