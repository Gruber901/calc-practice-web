// Quiz: setup → questions → results with a review of every answer (port of app/screens/quiz.py).
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Figure, Rich } from "../components/Math";
import { levelIncludes, levelLabel, store } from "../lib/content";
import { askClaudeUrl, explainMistakePrompt } from "../lib/askClaude";
import { quizQuestionReport, retryOutbox, sendReport } from "../lib/feedback";
import { type Question, LENGTHS, allQuestions, buildQuiz, grade, reshuffle, unitScores, weakTopics } from "../lib/quiz";
import { type QuizResult, currentLevel, saveQuiz, useUserData } from "../lib/userData";

const DEFAULT_LENGTH = 10;
const letter = (i: number) => String.fromCharCode(65 + i);

type Stage =
  | { name: "setup" }
  | { name: "question"; questions: Question[]; answers: (number | null)[]; index: number; units: string[] }
  | { name: "results"; questions: Question[]; answers: (number | null)[]; results: QuizResult[]; units: string[] };

export default function Quiz() {
  const user = useUserData();
  const level = currentLevel(user);
  const content = store();
  const [params, setParams] = useSearchParams();
  const questions = useMemo(() => allQuestions(), []);
  const unitLevels = useMemo(() => content.unitLevels(), [content]);
  const inLevelUnit = (u: string) => [...(unitLevels.get(u) ?? [])].some((l) => levelIncludes(level, l));

  const [checked, setChecked] = useState<Set<string>>(() => new Set(content.units.filter(inLevelUnit)));
  const [length, setLength] = useState(DEFAULT_LENGTH);
  const [weakOn, setWeakOn] = useState(false);
  const [stage, setStage] = useState<Stage>({ name: "setup" });
  const weak = weakTopics(user.quizHistory, level);

  // Level changes reset the unit ticks to the new level.
  useEffect(() => {
    setChecked(new Set(content.units.filter(inLevelUnit)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level]);
  useEffect(() => {
    if (!weak.length) setWeakOn(false);
  }, [weak.length]);
  useEffect(() => {
    retryOutbox();
  }, []);

  const units = content.units.filter((u) => checked.has(u));
  // The user's level, widened to Calc 2 (everything) if they ticked an out-of-level unit.
  const quizLevel = units.some((u) => !inLevelUnit(u)) ? "calc2" : level;
  const available = questions.filter((q) => units.includes(q.unit) && levelIncludes(quizLevel, q.level)).length;

  const begin = (qs: Question[], us: string[]) => {
    if (qs.length) setStage({ name: "question", questions: qs, answers: qs.map(() => null), index: 0, units: us });
  };
  const start = (us = units, weakBias = weakOn, len = length) => {
    const lvl = us.some((u) => !inLevelUnit(u)) ? "calc2" : level;
    begin(buildQuiz(us, len, lvl, { weakBias, history: user.quizHistory, questions }), us);
  };

  // Home's "Quiz these": the units of the weak topics, weak focus on, 10 questions.
  useEffect(() => {
    if (params.get("weak") && weak.length) {
      const us = [...new Set(weak.map((w) => w.unit))];
      setChecked(new Set(us));
      setWeakOn(true);
      setLength(DEFAULT_LENGTH);
      start(us, true, DEFAULT_LENGTH);
    }
    if (params.get("weak")) setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  if (stage.name === "question") return <QuestionPage stage={stage} setStage={setStage} onFinish={(answers) => {
    const results = grade(stage.questions, answers);
    saveQuiz(level, stage.units, results);
    setStage({ name: "results", questions: stage.questions, answers, results, units: stage.units });
  }} />;
  if (stage.name === "results")
    return <ResultsPage stage={stage} onNew={() => setStage({ name: "setup" })} onRetake={(missed) => begin(reshuffle(missed), stage.units)} />;

  return (
    <div className="paper">
      <div className="page">
        <h1>Quiz</h1>
        <div>A mixed review: questions from the lessons plus formula questions from the flashcards. Your score and the answers come at the end.</div>
        <div className="card-box" data-tour="quiz-setup">
          <div className="row">
            <span className="topic-name">Units</span>
            <button className="link" onClick={() => setChecked(new Set(content.units))}>All</button>
            <button className="link" onClick={() => setChecked(new Set())}>None</button>
          </div>
          {content.units.map((u) => (
            <label key={u} className="row" style={{ gap: 10 }}>
              <input type="checkbox" checked={checked.has(u)} onChange={(e) => {
                const n = new Set(checked);
                e.target.checked ? n.add(u) : n.delete(u);
                setChecked(n);
              }} />
              {inLevelUnit(u) ? u : `${u} (${[...(unitLevels.get(u) ?? [])].sort().map(levelLabel).join(" / ")})`}
            </label>
          ))}
          <span className="topic-name" style={{ marginTop: 6 }}>Questions</span>
          <div className="row">
            {LENGTHS.map((n) => (
              <button key={n} className={length === n ? "checked" : ""} style={{ minWidth: 70 }} onClick={() => setLength(n)}>{n}</button>
            ))}
          </div>
          <label className="row" style={{ gap: 10, marginTop: 6 }}>
            <input type="checkbox" checked={weakOn} disabled={!weak.length} onChange={(e) => setWeakOn(e.target.checked)} />
            Focus on weak topics
          </label>
          <div style={{ fontSize: 17 }}>
            {weak.length ? `Questions on these come up twice as often: ${weak.map((w) => w.name).join(", ")}` : "Weak topics show up after a few quizzes."}
          </div>
        </div>
        <div className="row">
          <button className="primary" disabled={!units.length || !available} onClick={() => start()}>Start quiz</button>
          <span style={{ fontSize: 17 }}>{units.length ? `${available} questions to draw from` : "Pick at least one unit"}</span>
        </div>
      </div>
    </div>
  );
}

function QuestionPage({ stage, setStage, onFinish }: {
  stage: Extract<Stage, { name: "question" }>;
  setStage: (s: Stage) => void;
  onFinish: (answers: (number | null)[]) => void;
}) {
  const { questions, answers, index } = stage;
  const q = questions[index];
  const n = questions.length;
  const [reportOpen, setReportOpen] = useState(false);
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("");
  useEffect(() => {
    setReportOpen(false);
    setNote("");
    setStatus("");
  }, [index]);

  const go = (step: number) => setStage({ ...stage, index: Math.max(0, Math.min(n - 1, index + step)) });
  const choose = (i: number) => setStage({ ...stage, answers: answers.map((a, j) => (j === index ? i : a)) });

  return (
    <div className="paper">
      <div className="page">
        <div className="row">
          <h1>{index + 1} / {n}</h1>
          <span className="grow" style={{ fontSize: 17 }}>{q.unit}</span>
          <button onClick={() => setStage({ name: "setup" })}>Quit</button>
        </div>
        <div className="card-box">
          <Rich text={q.prompt} />
          <Figure image={q.figure} />
          <div role="radiogroup">
            {q.choices.map((c, i) => (
              <label key={`${q.id}-${i}`} className={`choice ${answers[index] === i ? "selected" : ""}`}>
                <input type="radio" name={q.id} checked={answers[index] === i} onChange={() => choose(i)} />
                <span className="letter">{letter(i)}.</span>
                <Rich text={c} as="span" />
              </label>
            ))}
          </div>
        </div>
        <div className="row">
          <button className="link" style={{ fontSize: 15, color: "var(--paper-muted)" }} onClick={() => { setStatus(""); setReportOpen(true); }}>
            Report an error or give feedback
          </button>
          <span style={{ fontSize: 17 }}>{status}</span>
        </div>
        {reportOpen && (
          <div className="card-box">
            <textarea rows={3} autoFocus placeholder="What's wrong with this question, or how could it be better?" value={note} onChange={(e) => setNote(e.target.value)} />
            <div className="row" style={{ justifyContent: "flex-end" }}>
              <button onClick={() => { setReportOpen(false); setNote(""); }}>Cancel</button>
              <button disabled={!note.trim()} onClick={async () => {
                const report = quizQuestionReport(q, note, answers[index]);
                setReportOpen(false);
                setNote("");
                setStatus("Sending...");
                setStatus((await sendReport(report)) ? "Thanks! Your report was sent." : "Saved. It will be sent next time you're online.");
              }}>Send</button>
            </div>
          </div>
        )}
        <div className="row">
          <button disabled={index === 0} onClick={() => go(-1)}>Back</button>
          <span className="grow" />
          <button className="primary" onClick={() => (index < n - 1 ? go(1) : onFinish(answers))}>{index === n - 1 ? "Finish" : "Next"}</button>
        </div>
      </div>
    </div>
  );
}

function ResultsPage({ stage, onNew, onRetake }: {
  stage: Extract<Stage, { name: "results" }>;
  onNew: () => void;
  onRetake: (missed: Question[]) => void;
}) {
  const { questions, answers, results } = stage;
  const right = results.filter((r) => r.correct).length;
  const total = results.length;
  const missed = questions.filter((_, i) => !results[i].correct);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  return (
    <div className="paper">
      <div className="page">
        <h1>Score: {right} / {total} ({Math.round((100 * right) / total)}%)</h1>
        <div className="card-box">
          {[...unitScores(results)].map(([unit, [r, t]]) => (
            <div key={unit} className="row" style={{ flexWrap: "nowrap", fontSize: 18 }}>
              <span style={{ minWidth: 140 }}>{unit}</span>
              <progress className="grow" max={t} value={r} />
              <span style={{ minWidth: 60, textAlign: "right" }}>{r} / {t}</span>
            </div>
          ))}
        </div>
        <div className="row">
          <button className="primary" disabled={!missed.length} onClick={() => onRetake(missed)}>Retake missed</button>
          <button onClick={onNew}>New quiz</button>
        </div>
        <h2 className="lesson-heading">{missed.length ? "Review your answers" : "No misses. Nice work!"}</h2>
        {questions.map((q, i) => <ReviewCard key={i} index={i} q={q} answer={answers[i]} />)}
      </div>
    </div>
  );
}

function ReviewCard({ index, q, answer }: { index: number; q: Question; answer: number | null }) {
  const correct = answer === q.answer;
  const lessonOk = q.lessonId && store().lessonExists(q.lessonId);
  return (
    <div className={`card-box review ${correct ? "right" : "wrong"}`}>
      <div className="row">
        <span className="grow" style={{ fontSize: 17 }}>Question {index + 1}</span>
        <span className={`verdict ${correct ? "right" : "wrong"}`}>{correct ? "Correct" : answer === null ? "Not answered" : "Incorrect"}</span>
      </div>
      <Rich text={q.prompt} />
      <Figure image={q.figure} />
      {q.choices.map((c, i) => (
        <div key={i} className={`choice locked ${i === q.answer ? "answer" : i === answer ? "wrong" : ""}`}>
          <span className="letter">{letter(i)}.</span>
          <Rich text={c} as="span" className="grow" />
          <span style={{ fontSize: 16 }}>{(i === q.answer ? "✓" : i === answer ? "✗" : "") + (i === answer ? " Your answer" : "")}</span>
        </div>
      ))}
      {!correct && answer === null && <div>You didn't answer this one.</div>}
      {!correct && q.feedback && <Rich className="feedback reveal" text={q.feedback} />}
      {!correct && (
        <a className="ask-claude" href={askClaudeUrl(explainMistakePrompt(q, answer))} target="_blank" rel="noopener noreferrer">
          {answer === null ? "Ask Claude how to solve this ↗" : "Explain why I got this wrong ↗"}
        </a>
      )}
      {!correct && lessonOk && <Link to={`/learn/${q.lessonId}`} style={{ fontSize: 18 }}>Open lesson: {store().titles.get(q.lessonId!)}</Link>}
    </div>
  );
}
