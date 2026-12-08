// Home's progress bars: how much of Lessons, Flashcards and Quiz the user has done at
// their level. Pure (reads UserData, writes nothing), so it is unit tested.
import { type ContentStore, type LevelSetting, NON_CARD_SOURCES, levelIncludes, store } from "./content";
import { quizCards } from "./quiz";
import type { UserData } from "./userData";

/** Share of a lesson's practice questions to get right for the lesson to count as done. */
export const LESSON_DONE_SHARE = 0.9;

export interface ProgressRow {
  key: "lessons" | "cards" | "quiz";
  label: string;
  done: number;
  total: number;
}

/** Ids of a lesson's practice questions, numbered like quiz.ts's lessonQuestions ("<id>#1", …). */
export function lessonQuestionIds(lessonId: string, content: ContentStore = store()): string[] {
  const blocks = content.lessons.get(lessonId)?.blocks ?? [];
  return blocks.filter((b) => b.type === "question").map((_, i) => `${lessonId}#${i + 1}`);
}

export function lessonDone(lessonId: string, rightIds: Set<string>, content: ContentStore = store()): boolean {
  const ids = lessonQuestionIds(lessonId, content);
  if (!ids.length) return false;
  const right = ids.filter((id) => rightIds.has(id)).length;
  return right >= Math.ceil(LESSON_DONE_SHARE * ids.length);
}

const countIn = (ids: string[], have: Set<string>) => ids.filter((id) => have.has(id)).length;

export function progressSummary(user: UserData, level: LevelSetting, content: ContentStore = store()): ProgressRow[] {
  const p = user.progress;
  const inLevel = (lvl: string | undefined) => levelIncludes(level, lvl ?? "calc1");

  const lessons = [...content.lessons.keys()].filter((id) => inLevel(content.levelOfLesson(id)) && lessonQuestionIds(id, content).length);
  const lessonRight = new Set(p.lessonQs);

  const cardIds = [
    ...content.topics.filter((t) => !NON_CARD_SOURCES.has(t.source ?? "") && inLevel(t.level)).map((t) => t.id),
    ...user.userCards.map((c) => c.id),
  ];

  const quizIds = [
    ...lessons.flatMap((id) => lessonQuestionIds(id, content)),
    ...quizCards(content).filter((c) => inLevel(c.level)).map((c) => `card:${c.id}`),
  ];

  return [
    { key: "lessons", label: "Lessons", done: lessons.filter((id) => lessonDone(id, lessonRight, content)).length, total: lessons.length },
    { key: "cards", label: "Flashcards", done: countIn(cardIds, new Set(p.cards)), total: cardIds.length },
    { key: "quiz", label: "Quiz questions", done: countIn(quizIds, new Set(p.quiz)), total: quizIds.length },
  ];
}
