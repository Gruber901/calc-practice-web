// Quiz: setup → questions → results with a review of every answer.
// Two styles: multiple choice (lesson and flashcard questions) and "Type your answer"
// (generated problems, checked by lib/check.ts), which can check each answer as you go.
import { Component, type ReactNode, Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Figure, Rich, Tex } from "../components/Math";
import { levelIncludes, levelLabel, store } from "../lib/content";
import { AskAIButton } from "../components/AskAIDialog";
import { explainMistakePrompt } from "../lib/askAI";
import type { Verdict } from "../lib/check";
import { quizQuestionReport, retryOutbox, sendReport } from "../lib/feedback";
import { generateQuiz, generatedUnits, generatorsFor } from "../lib/generate";
import {
  type Answer, type Question, type Step, LENGTHS, allQuestions, buildQuiz, checkAnswers, grade, isCorrect, isExpr, reshuffle, unitScores, weakTopics,
} from "../lib/quiz";
import { type QuizResult, currentLevel, saveQuiz, useUserData } from "../lib/userData";
import { topicPath } from "./Learn";

const DEFAULT_LENGTH = 10;
const letter = (i: number) => String.fromCharCode(65 + i);

// MathLive and the checker load only for typed answers, in a chunk of their own.
const loadAnswerBox = () => import("../components/MathAnswer");
const MathAnswer = lazy(() => loadAnswerBox().catch(() => ({ default: AnswerBoxOffline })));
const warmUp = () => {
  loadAnswerBox().catch(() => {});
  import("../lib/check").catch(() => {});
};
const CHECKER_OFFLINE = "The answer checker couldn't load. It needs a connection the first time: check yours and try again.";

type Style = "choice" | "typed";

interface Run {
  questions: Question[];
  units: string[];
  practice: boolean; // check each answer as you go
}

type Stage =
  | { name: "setup" }
  | ({ name: "question"; answers: Answer[]; checked: (Verdict | null)[]; index: number } & Run)
  | ({ name: "results"; answers: Answer[]; verdicts: (Verdict | null)[]; results: QuizResult[] } & Run);

export default function Quiz() {
  const user = useUserData();
  const level = currentLevel(user);
  const content = store();
  const [params, setParams] = useSearchParams();
  const questions = useMemo(() => allQuestions(), []);
  const unitLevels = useMemo(() => content.unitLevels(), [content]);
  const typedUnits = useMemo(() => new Set(generatedUnits(content)), [content]);
  const inLevelUnit = (u: string) => [...(unitLevels.get(u) ?? [])].some((l) => levelIncludes(level, l));

  const [checked, setChecked] = useState<Set<string>>(() => new Set(content.units.filter(inLevelUnit)));
  const [length, setLength] = useState(DEFAULT_LENGTH);
  const [weakOn, setWeakOn] = useState(false);
  const [style, setStyle] = useState<Style>("choice");
  const [practice, setPractice] = useState(true);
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
  useEffect(() => {
    if (style === "typed") warmUp();
  }, [style]);

  const units = content.units.filter((u) => checked.has(u));
  // The user's level, widened to Calc 2 (everything) if they ticked an out-of-level unit.
  const levelFor = (us: string[]) => (us.some((u) => !inLevelUnit(u)) ? "calc2" : level);
  const quizLevel = levelFor(units);
  const available = style === "typed"
    ? generatorsFor(units, quizLevel).length
    : questions.filter((q) => units.includes(q.unit) && levelIncludes(quizLevel, q.level)).length;

  const begin = (qs: Question[], run: Omit<Run, "questions">) => {
    if (qs.length) setStage({ name: "question", questions: qs, answers: qs.map(() => null), checked: qs.map(() => null), index: 0, ...run });
  };
  const start = (us = units, weakBias = weakOn, len = length, typed = style === "typed", asYouGo = practice) => {
    const opts = { weakBias, history: user.quizHistory };
    const qs = typed ? generateQuiz(us, len, levelFor(us), opts) : buildQuiz(us, len, levelFor(us), { ...opts, questions });
    begin(qs, { units: us, practice: typed && asYouGo });
  };

  // Home's "Quiz these": the units of the weak topics, weak focus on, 10 questions.
  useEffect(() => {
    if (params.get("weak") && weak.length) {
      const us = [...new Set(weak.map((w) => w.unit))];
      setChecked(new Set(us));
      setWeakOn(true);
      setLength(DEFAULT_LENGTH);
      setStyle("choice");
      start(us, true, DEFAULT_LENGTH, false);
    }
    if (params.get("weak")) setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  if (stage.name === "question") return <QuestionPage stage={stage} setStage={setStage} onFinish={async (answers) => {
    const verdicts = await checkAnswers(stage.questions, answers);
    const results = grade(stage.questions, answers, verdicts);
    saveQuiz(level, stage.units, results);
    setStage({ name: "results", questions: stage.questions, answers, verdicts, results, units: stage.units, practice: stage.practice });
  }} />;
  if (stage.name === "results")
    return (
      <ResultsPage
        stage={stage}
        onNew={() => setStage({ name: "setup" })}
        onRetake={(missed) => begin(reshuffle(missed), { units: stage.units, practice: stage.practice })}
        onMore={stage.questions.some((q) => q.source === "generated") ? () => start(stage.units, weakOn, stage.questions.length, true, stage.practice) : undefined}
      />
    );

  const typed = style === "typed";
  return (
    <div className="paper">
      <div className="page">
        <h1>Quiz</h1>
        <div>
          {typed
            ? "Exam-style practice: new problems every time, and you type the answer. Missed one? Its worked steps are there to look at."
            : "A mixed review: questions from the lessons plus formula questions from the flashcards. Your score and the answers come at the end."}
        </div>
        <div className="card-box" data-tour="quiz-setup">
          <span className="topic-name">Question style</span>
          <div className="row">
            <button className={!typed ? "checked" : ""} onClick={() => setStyle("choice")}>Multiple choice</button>
            <button className={typed ? "checked" : ""} onClick={() => setStyle("typed")}>Type your answer</button>
          </div>
          {typed && (
            <>
              <span className="topic-name" style={{ marginTop: 6 }}>Check answers</span>
              <div className="row">
                <button className={practice ? "checked" : ""} onClick={() => setPractice(true)}>As I go</button>
                <button className={!practice ? "checked" : ""} onClick={() => setPractice(false)}>At the end</button>
              </div>
            </>
          )}
          <div className="row" style={{ marginTop: 6 }}>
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
              {typed && !typedUnits.has(u) && <span style={{ fontSize: 15, color: "var(--paper-muted)" }}>multiple choice only</span>}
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
          <span style={{ fontSize: 17 }}>
            {!units.length
              ? "Pick at least one unit"
              : typed
                ? available ? "New problems every time" : `Typed problems cover ${[...typedUnits].join(", ")}`
                : `${available} questions to draw from`}
          </span>
        </div>
      </div>
    </div>
  );
}

function QuestionPage({ stage, setStage, onFinish }: {
  stage: Extract<Stage, { name: "question" }>;
  setStage: (s: Stage) => void;
  onFinish: (answers: Answer[]) => Promise<void>;
}) {
  const { questions, answers, checked, index, practice } = stage;
  const q = questions[index];
  const n = questions.length;
  const answer = answers[index];
  const verdict = checked[index];
  const locked = practice && (verdict === "right" || verdict === "wrong");
  const [reportOpen, setReportOpen] = useState(false);
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    setReportOpen(false);
    setNote("");
    setStatus("");
    setError("");
  }, [index]);

  const go = (step: number) => setStage({ ...stage, index: Math.max(0, Math.min(n - 1, index + step)) });
  const setAnswer = (a: Answer) => {
    if (locked) return;
    setStage({ ...stage, answers: answers.map((x, j) => (j === index ? a : x)), checked: checked.map((v, j) => (j === index ? null : v)) });
  };
  const blank = answer === null || answer === "";

  const check = async () => {
    if (blank || locked || busy) return;
    setBusy(true);
    setError("");
    try {
      const v: Verdict = isExpr(q) ? (await checkAnswers([q], [answer]))[0]! : answer === q.answer ? "right" : "wrong";
      setStage({ ...stage, checked: checked.map((x, j) => (j === index ? v : x)) });
    } catch {
      setError(CHECKER_OFFLINE);
    } finally {
      setBusy(false);
    }
  };
  const next = async () => {
    if (index < n - 1) return go(1);
    setBusy(true);
    setError("");
    try {
      await onFinish(answers);
    } catch {
      setError(CHECKER_OFFLINE);
      setBusy(false);
    }
  };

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
          {isExpr(q) ? (
            <>
              <AnswerBoxBoundary>
              <Suspense fallback={<div style={{ fontSize: 16, color: "var(--paper-muted)" }}>Loading the answer box...</div>}>
                <MathAnswer
                  key={q.id}
                  value={typeof answer === "string" ? answer : ""}
                  onChange={setAnswer}
                  onEnter={practice ? check : next}
                  locked={locked}
                  label="Your answer"
                />
              </Suspense>
              </AnswerBoxBoundary>
              {!locked && (
                <div style={{ fontSize: 15, color: "var(--paper-muted)" }}>
                  Type it like you'd write it: <b>^</b> for powers, <b>/</b> for fractions, <b>sqrt</b>, <b>sin</b>, <b>ln</b>, <b>e^x</b>, <b>pi</b>. For an integral, the <b>+ C</b> is optional.
                </div>
              )}
            </>
          ) : (
            <div role="radiogroup">
              {q.choices.map((c, i) => (
                <label
                  key={`${q.id}-${i}`}
                  className={`choice ${locked ? `locked ${i === q.answer ? "answer" : i === answer ? "wrong" : ""}` : answer === i ? "selected" : ""}`}
                >
                  <input type="radio" name={q.id} checked={answer === i} disabled={locked} onChange={() => setAnswer(i)} />
                  <span className="letter">{letter(i)}.</span>
                  <Rich text={c} as="span" />
                </label>
              ))}
            </div>
          )}
          {practice && !locked && (
            <div className="row">
              <button className="primary" disabled={blank || busy} onClick={check}>{busy ? "Checking..." : "Check"}</button>
              <span aria-live="polite" style={{ fontSize: 17 }}>{verdict === "unparsable" && "I couldn't read that as math in x. Check for a missing bracket or a stray letter."}</span>
            </div>
          )}
          <div aria-live="polite" className="live">
            {error && <div className="feedback wrong">{error}</div>}
            {locked && <Solution q={q} answer={answer} correct={verdict === "right"} />}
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
                const report = quizQuestionReport(q, note, answer);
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
          <button className="primary" disabled={busy} onClick={next}>{index === n - 1 ? (busy ? "Checking..." : "Finish") : "Next"}</button>
        </div>
      </div>
    </div>
  );
}

function ResultsPage({ stage, onNew, onRetake, onMore }: {
  stage: Extract<Stage, { name: "results" }>;
  onNew: () => void;
  onRetake: (missed: Question[]) => void;
  onMore?: () => void;
}) {
  const { questions, answers, verdicts, results } = stage;
  const right = results.filter((r) => r.correct).length;
  const total = results.length;
  const missed = questions.filter((_, i) => !results[i].correct);
  const score = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo({ top: 0 });
    score.current?.focus({ preventScroll: true }); // screen readers announce the score
  }, []);

  return (
    <div className="paper">
      <div className="page">
        <h1 ref={score} tabIndex={-1}>Score: {right} / {total} ({Math.round((100 * right) / total)}%)</h1>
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
          {onMore && <button onClick={onMore}>More problems</button>}
          <button onClick={onNew}>New quiz</button>
        </div>
        <h2 className="lesson-heading">{missed.length ? "Review your answers" : "No misses. Nice work!"}</h2>
        {questions.map((q, i) => <ReviewCard key={i} index={i} q={q} answer={answers[i]} verdict={verdicts[i]} />)}
      </div>
    </div>
  );
}

/** MathLive spells a few things KaTeX doesn't know. */
const displayable = (latex: string) =>
  latex.replace(/\\exponentialE/g, "e").replace(/\\imaginaryI/g, "i").replace(/\\differentialD/g, "d").replace(/\\placeholder(\[[^\]]*\])?\{\}/g, "");

function ReviewCard({ index, q, answer, verdict }: { index: number; q: Question; answer: Answer; verdict: Verdict | null }) {
  const correct = isCorrect(q, answer, verdict);
  const unanswered = answer === null || answer === "";
  const label = correct ? "Correct" : unanswered ? "Not answered" : verdict === "unparsable" ? "Couldn't read it" : "Incorrect";
  return (
    <div className={`card-box review ${correct ? "right" : "wrong"}`}>
      <div className="row">
        <span className="grow" style={{ fontSize: 17 }}>Question {index + 1}</span>
        <span className={`verdict ${correct ? "right" : "wrong"}`}>{label}</span>
      </div>
      <Rich text={q.prompt} />
      <Figure image={q.figure} />
      {isExpr(q) ? (
        !unanswered && (
          <div className="row typed-answer">
            <span style={{ fontSize: 16 }}>Your answer:</span>
            <Tex tex={displayable(answer as string)} display={false} />
          </div>
        )
      ) : (
        q.choices.map((c, i) => (
          <div key={i} className={`choice locked ${i === q.answer ? "answer" : i === answer ? "wrong" : ""}`}>
            <span className="letter">{letter(i)}.</span>
            <Rich text={c} as="span" className="grow" />
            <span className="mark">{(i === q.answer ? "✓" : i === answer ? "✗" : "") + (i === answer ? " Your answer" : "")}</span>
          </div>
        ))
      )}
      {!correct && unanswered && <div>You didn't answer this one.</div>}
      {!correct && <Solution q={q} answer={answer} correct={false} />}
    </div>
  );
}

/** After an answer is checked: the right answer, feedback, worked steps, Ask AI, the lesson. */
function Solution({ q, answer, correct }: { q: Question; answer: Answer; correct: boolean }) {
  const lessonOk = q.lessonId && store().lessonExists(q.lessonId);
  return (
    <>
      {isExpr(q) && q.expr && (
        <div className={`feedback ${correct ? "right" : "reveal"} row typed-answer`}>
          <span>{correct ? "Correct:" : "Answer:"}</span>
          <Tex tex={q.expr.answer} display={false} />
        </div>
      )}
      {!isExpr(q) && correct && <div className="feedback right">Correct!</div>}
      {q.feedback && (!correct || !isExpr(q)) && <Rich className="feedback reveal" text={q.feedback} />}
      {!correct && q.steps && <WorkedSteps steps={q.steps} />}
      {!correct && (
        <AskAIButton
          label={answer === null || answer === "" ? "Ask AI how to solve this" : "Explain why I got this wrong"}
          prompt={explainMistakePrompt(q, answer)}
        />
      )}
      {!correct && lessonOk && <Link to={`/learn/${q.lessonId}`} style={{ fontSize: 18 }}>Open lesson: {store().titles.get(q.lessonId!)}</Link>}
    </>
  );
}

/** "Show steps": a generated problem's solution, each rule linked to its card. */
function WorkedSteps({ steps }: { steps: Step[] }) {
  const [open, setOpen] = useState(false);
  const topics = store().topicsById;
  return (
    <>
      <div><button className={open ? "checked" : ""} onClick={() => setOpen(!open)}>{open ? "Hide steps" : "Show steps"}</button></div>
      {open && (
        <ol className="steps">
          {steps.map((s, i) => {
            const topic = s.topicId && s.topicId !== steps[i - 1]?.topicId ? topics.get(s.topicId) : undefined;
            return (
              <li key={i}>
                <div>
                  <Rich text={s.rule} as="span" />
                  {topic && <Link className="step-topic" to={topicPath(topic.id)}>{topic.name}</Link>}
                </div>
                {s.latex && <div className="step-math"><Tex tex={s.latex} /></div>}
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}

function AnswerBoxOffline() {
  return <div className="feedback wrong">The answer box couldn't load. It needs a connection the first time: check yours and reload the page.</div>;
}

/** If the answer box breaks, say so in its place instead of losing the whole quiz. */
class AnswerBoxBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <AnswerBoxOffline /> : this.props.children;
  }
}
