// "Ask AI" prompts: the student picks ChatGPT or Claude (components/AskAIDialog.tsx) and that site opens
// in a new tab with the prompt already written. Nothing is sent from this site; it's only a link.
// (Web only: the desktop app has no equivalent.)
import { levelLabel, store } from "./content";
import type { Question } from "./quiz";

const SITE = "the Calculus Practice website";

export const AI_SITES = [
  { name: "ChatGPT", url: (prompt: string) => "https://chatgpt.com/?q=" + encodeURIComponent(prompt) },
  { name: "Claude", url: (prompt: string) => "https://claude.ai/new?q=" + encodeURIComponent(prompt) },
];

/** Where a lesson sits, e.g. `Calc 1, unit "Derivatives", lesson "The chain rule"`. */
function lessonPlace(lessonId: string): string {
  const content = store();
  const unit = content.lessonUnit.get(lessonId);
  const parts = [levelLabel(content.levelOfLesson(lessonId))];
  if (unit) parts.push(`unit "${unit}"`);
  parts.push(`lesson "${content.titles.get(lessonId) ?? lessonId}"`);
  return parts.join(", ");
}

/** Prompt for one new practice problem on a lesson. */
export function anotherExamplePrompt(lessonId: string): string {
  const content = store();
  const topics = content
    .lesson(lessonId)
    .blocks.flatMap((b) => (b.type === "topic" ? [content.topicsById.get(b.id)?.name] : []))
    .filter((n): n is string => !!n);
  return [
    `I'm studying calculus on ${SITE} (${lessonPlace(lessonId)}).`,
    topics.length ? `The lesson covers: ${topics.join("; ")}.` : "",
    "Give me one new practice problem like the examples in this lesson, and tell me which of those topics it practices.",
    "Don't show the solution yet: let me try it first, and give it when I ask (or a hint if I'm stuck).",
  ].filter(Boolean).join(" ");
}

/** Prompt asking why a quiz answer was wrong (or how to solve it, if it wasn't answered). */
export function explainMistakePrompt(q: Question, answer: number | null): string {
  const letter = (i: number) => String.fromCharCode(65 + i);
  const lines = [
    `I'm taking a calculus quiz on ${SITE}${q.lessonId && store().lessonExists(q.lessonId) ? ` (${lessonPlace(q.lessonId)})` : ""}.`,
    "",
    `Question: ${q.prompt}`,
    ...(q.figure ? ["(The question has a figure I can't show you.)"] : []),
    ...q.choices.map((c, i) => `${letter(i)}. ${c}`),
    "",
    answer === null ? "I didn't answer it." : `I answered ${letter(answer)}.`,
    `The correct answer is ${letter(q.answer)}.`,
    "",
    answer === null
      ? "Walk me through how to solve it step by step."
      : `Explain why ${letter(answer)} is wrong (what mistake would lead to it) and how to get ${letter(q.answer)}, step by step.`,
  ];
  return lines.join("\n");
}
