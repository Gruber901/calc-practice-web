// Quiz questions, quiz building, grading and weak topics.
import { type ContentStore, type FigureImage, type LevelSetting, type Topic, levelIncludes, NON_CARD_SOURCES, store } from "./content";
import type { QuizEntry, QuizResult } from "./userData";
import type { CheckOptions, Verdict } from "./check";

export const LENGTHS = [5, 10, 20];
export const CARD_CHOICES = 4;
export const WEAK_DAYS = 30;
export const WEAK_MIN_ATTEMPTS = 3;
export const WEAK_SHARE = 0.3;
export const UNIT_KEY = "unit:";

/** One line of a worked solution: the math, the rule used (text with $math$), its card. */
export interface Step {
  latex: string;
  rule: string;
  topicId?: string;
}

export interface Question {
  id: string; // generated problems: "gen:<kind>:<seed>"
  unit: string;
  level: string;
  prompt: string; // text with $math$
  kind?: "choice" | "expr"; // "expr": the user types the answer (choices is empty, answer -1)
  choices: string[]; // texts with $math$
  answer: number; // index into choices
  expr?: CheckOptions & { answer: string }; // the answer as LaTeX, and how to compare
  steps?: Step[]; // a worked solution (generated problems)
  feedback: string;
  source: "lesson" | "card" | "generated";
  topicIds: string[];
  lessonId: string | null;
  figure?: FigureImage;
}

/** A choice index, typed LaTeX (free response), or nothing yet. */
export type Answer = number | string | null;

export const isExpr = (q: Question) => q.kind === "expr";
export const GENERATED_PREFIX = "gen:";

export type Rng = () => number;

export function statKeys(topicIds: string[], unit: string): string[] {
  return topicIds.length ? [...topicIds] : [UNIT_KEY + unit];
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

// --- building questions ---
export function lessonQuestions(content: ContentStore = store()): Question[] {
  const out: Question[] = [];
  for (const [lessonId, data] of content.lessons) {
    let n = 0;
    data.blocks.forEach((b, i) => {
      if (b.type !== "question") return;
      n += 1;
      out.push({
        id: `${lessonId}#${n}`, unit: content.lessonUnit.get(lessonId) ?? "Other",
        level: content.levelOfLesson(lessonId), prompt: b.prompt, choices: [...b.choices],
        answer: b.answer, feedback: b.feedback ?? "", source: "lesson", topicIds: [], lessonId,
        figure: b.figure ? content.figure(lessonId, i) : undefined,
      });
    });
  }
  return out;
}

function firstLine(latex: Topic["latex"]): string {
  if (typeof latex === "string") return latex;
  return latex && latex.length ? latex[0] : "";
}

/** Flashcards that can become questions: real cards (not reference files) with latex. */
export function quizCards(content: ContentStore = store()): Topic[] {
  return content.topics.filter((t) => !NON_CARD_SOURCES.has(t.source ?? "") && firstLine(t.latex));
}

export function cardQuestion(card: Topic, cards: Topic[], content: ContentStore = store(), rng: Rng = Math.random): Question {
  const right = firstLine(card.latex);
  const unit = content.cardUnit(card);
  const lvl = card.level ?? "calc1";
  const wrong: string[] = [];
  const take = (candidates: string[]) => {
    for (const tex of candidates) {
      if (wrong.length >= CARD_CHOICES - 1) return;
      if (tex && tex !== right && !wrong.includes(tex)) wrong.push(tex);
    }
  };
  take(card.distractors ?? []);
  const others = cards.filter((c) => c.id !== card.id && (c.level ?? "calc1") === lvl);
  take(shuffle(others.filter((c) => content.cardUnit(c) === unit).map((c) => firstLine(c.latex)), rng));
  take(shuffle(others.filter((c) => content.cardUnit(c) !== unit).map((c) => firstLine(c.latex)), rng));

  const name = card.name_latex ? `$${card.name_latex}$` : card.name;
  return {
    id: `card:${card.id}`, unit, level: lvl, prompt: `Which is the ${name}?`,
    choices: [right, ...wrong].map((t) => `$${t}$`), answer: 0, feedback: card.explanation ?? "",
    source: "card", topicIds: [card.id], lessonId: content.topicLesson.get(card.id) ?? null,
  };
}

export function cardQuestions(content: ContentStore = store(), rng: Rng = Math.random): Question[] {
  const cards = quizCards(content);
  return cards.map((c) => cardQuestion(c, cards, content, rng));
}

export function allQuestions(content: ContentStore = store(), rng: Rng = Math.random): Question[] {
  return [...lessonQuestions(content), ...cardQuestions(content, rng)];
}

export function shuffleChoices(q: Question, rng: Rng = Math.random): Question {
  if (!q.choices.length) return q;
  const order = shuffle(q.choices.map((_, i) => i), rng);
  return { ...q, choices: order.map((i) => q.choices[i]), answer: order.indexOf(q.answer) };
}

/** k items without repeats; heavier items are more likely (Efraimidis-Spirakis). */
function weightedSample<T>(items: T[], weights: number[], k: number, rng: Rng): T[] {
  return weights
    .map((w, i) => [rng() ** (1 / w), i] as const)
    .sort((a, b) => b[0] - a[0] || b[1] - a[1])
    .slice(0, k)
    .map(([, i]) => items[i]);
}

export function weakSet(history: QuizEntry[], now = new Date()): Set<string> {
  const acc = topicAccuracy(history, now);
  const ranked = [...acc.keys()].sort((a, b) => {
    const d = acc.get(a)![0] / acc.get(a)![1] - acc.get(b)![0] / acc.get(b)![1];
    return d || (a < b ? -1 : a > b ? 1 : 0);
  });
  return new Set(ranked.slice(0, Math.ceil(WEAK_SHARE * ranked.length)));
}

export interface BuildOptions {
  weakBias?: boolean;
  history?: QuizEntry[];
  rng?: Rng;
  content?: ContentStore;
  questions?: Question[];
  now?: Date;
}

/** `length` (or fewer) shuffled questions from `units` at `level`: half lessons, half cards. */
export function buildQuiz(units: Iterable<string>, length: number, level: LevelSetting, opts: BuildOptions = {}): Question[] {
  const rng = opts.rng ?? Math.random;
  const questions = opts.questions ?? allQuestions(opts.content, rng);
  const unitSet = new Set(units);
  const pool = questions.filter((q) => unitSet.has(q.unit) && levelIncludes(level, q.level));
  const weak = opts.weakBias ? weakSet(opts.history ?? [], opts.now) : new Set<string>();
  const weights = (qs: Question[]) => qs.map((q) => (statKeys(q.topicIds, q.unit).some((k) => weak.has(k)) ? 2 : 1));

  const lessons = pool.filter((q) => q.source === "lesson");
  const cards = pool.filter((q) => q.source !== "lesson");
  let nCards = Math.min(cards.length, Math.floor(length / 2));
  const nLessons = Math.min(lessons.length, length - nCards);
  nCards = Math.min(cards.length, length - nLessons); // cards fill in if lessons run short
  const picked = [
    ...weightedSample(lessons, weights(lessons), nLessons, rng),
    ...weightedSample(cards, weights(cards), nCards, rng),
  ];
  return shuffle(picked, rng).map((q) => shuffleChoices(q, rng));
}

/** The same questions in a new order with new choice orders ("Retake missed"). */
export function reshuffle(questions: Question[], rng: Rng = Math.random): Question[] {
  return shuffle([...questions], rng).map((q) => shuffleChoices(q, rng));
}

// --- grading ---
/**
 * Free-response verdicts (null for choice questions and blank answers). The checker and its
 * math engine are loaded only when there is something to check.
 */
export async function checkAnswers(questions: Question[], answers: Answer[]): Promise<(Verdict | null)[]> {
  if (!questions.some((q, i) => isExpr(q) && typeof answers[i] === "string" && answers[i])) return questions.map(() => null);
  const { equivalent } = await import("./check");
  return questions.map((q, i) => {
    const a = answers[i];
    if (!isExpr(q) || typeof a !== "string" || !a.trim() || !q.expr) return null;
    try {
      return equivalent(a, q.expr.answer, q.expr);
    } catch (e) {
      console.error(`Can't check ${q.id}`, e); // a generator bug (tests/generate.test.ts should catch these)
      return "wrong";
    }
  });
}

export function isCorrect(q: Question, answer: Answer, verdict?: Verdict | null): boolean {
  return isExpr(q) ? verdict === "right" : answer === q.answer;
}

/** Results for the quiz history; `verdicts` from `checkAnswers` for free-response questions. */
export function grade(questions: Question[], answers: Answer[], verdicts: (Verdict | null)[] = []): QuizResult[] {
  return questions.map((q, i) => ({
    question_id: q.id, topic_ids: [...q.topicIds], unit: q.unit, correct: isCorrect(q, answers[i], verdicts[i]),
  }));
}

export function unitScores(results: QuizResult[]): Map<string, [number, number]> {
  const out = new Map<string, [number, number]>();
  for (const r of results) {
    const [right, total] = out.get(r.unit) ?? [0, 0];
    out.set(r.unit, [right + (r.correct ? 1 : 0), total + 1]);
  }
  return out;
}

// --- history ---
export function topicAccuracy(history: QuizEntry[], now = new Date(), days = WEAK_DAYS, minAttempts = WEAK_MIN_ATTEMPTS) {
  const cutoff = now.getTime() - days * 86400_000;
  const counts = new Map<string, [number, number]>();
  for (const quiz of history) {
    const when = Date.parse(quiz.date);
    if (Number.isNaN(when) || when < cutoff) continue;
    for (const r of quiz.results ?? []) {
      for (const key of statKeys(r.topic_ids ?? [], r.unit ?? "")) {
        const [right, total] = counts.get(key) ?? [0, 0];
        counts.set(key, [right + (r.correct ? 1 : 0), total + 1]);
      }
    }
  }
  return new Map([...counts].filter(([, v]) => v[1] >= minAttempts));
}

export interface WeakTopic {
  key: string;
  name: string;
  unit: string;
  level: string;
  correct: number;
  attempts: number;
}

export function describeKey(key: string, content: ContentStore = store()): [string, string, string] {
  if (key.startsWith(UNIT_KEY)) {
    const unit = key.slice(UNIT_KEY.length);
    const levels = content.unitLevels().get(unit) ?? new Set(["calc1"]);
    return [unit, unit, levels.has("calc1") ? "calc1" : [...levels].sort()[0]];
  }
  const topic = content.topicsById.get(key);
  if (!topic) return [key, "", "calc1"];
  return [topic.name, content.cardUnit(topic), topic.level ?? "calc1"];
}

/** The `n` lowest-accuracy topics (below 100%) at `level`, lowest first. */
export function weakTopics(history: QuizEntry[], level: LevelSetting = "calc2", n = 3, now = new Date(), content: ContentStore = store()): WeakTopic[] {
  const out: WeakTopic[] = [];
  for (const [key, [right, total]] of topicAccuracy(history, now)) {
    if (right === total) continue;
    const [name, unit, lvl] = describeKey(key, content);
    if (levelIncludes(level, lvl)) out.push({ key, name, unit, level: lvl, correct: right, attempts: total });
  }
  out.sort((a, b) => a.correct / a.attempts - b.correct / b.attempts || b.attempts - a.attempts || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return out.slice(0, n);
}
