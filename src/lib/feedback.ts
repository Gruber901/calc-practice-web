// Feedback to Google Forms, two forms:
//  - About / Feedback: Type, Message, Where and Contact;
//  - "Report an error or give feedback" under a quiz question: one Message answer.
// Browsers can't read Google's reply (no CORS), so a post is fire-and-forget; anything that
// fails to leave is kept in an outbox in localStorage and retried on the next visit.
import { type Answer, type Question, isExpr } from "./quiz";

export const APP_VERSION = "web-0.1.0";
export const APP_TITLE = "Calculus Practice";
export const AUTHOR = "Alex Gruber";
export const REPO_URL = "https://github.com/Gruber901/calc-practice-web";
export const DESKTOP_URL = "https://github.com/Gruber901/calc-learning-app";

export const FEEDBACK_PREFILL_URL =
  "https://docs.google.com/forms/d/e/1FAIpQLSfmDr744JjQOM1ICgra452LvLUjMq2yqOltGeetira7Ti5kqA" +
  "/viewform?usp=pp_url&entry.1012283457=TYPE&entry.1925332064=WHERE" +
  "&entry.1834742546=MESSAGE&entry.248484953=CONTACT";
export const QUIZ_REPORT_PREFILL_URL =
  "https://docs.google.com/forms/d/e/1FAIpQLScW8H4gbWlgY0pRfZWNKyLJo6YL1WmwZI2YK2pyF4Sv3U-fUw/viewform?usp=pp_url&entry.1739302279=message";

const FIELDS = ["type", "message", "where", "contact"];
// Type and Where are multiple-choice questions in the form, so these must match its
// option labels exactly (Google rejects any other value).
export const TYPES = ["Bug", "New Feature", "Small Change", "Other"] as const;
export const WHERE_CHOICES: Record<string, string> = {
  home: "Home", learn: "Learn", flashcards: "Flashcard", quiz: "Quiz", graphs: "Graphs",
};
const OTHER = "Other"; // the form's Type uses Google's built-in "Other:" write-in option

const QUIZ_OUTBOX = "calc-practice/quiz-report-outbox";
const FEEDBACK_OUTBOX = "calc-practice/feedback-outbox";

type Report = Record<string, string>;

export function parsePrefillUrl(url: string): { postUrl: string; entries: Record<string, string> } | null {
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return null;
  }
  if (!u.hostname.includes("docs.google.com") || !u.pathname.includes("/forms/")) return null;
  const entries: Record<string, string> = {};
  for (const [key, value] of u.searchParams)
    if (key.startsWith("entry.") && FIELDS.includes(value.trim().toLowerCase())) entries[value.trim().toLowerCase()] = key;
  if (!entries.message) return null;
  const base = u.pathname.slice(0, u.pathname.lastIndexOf("/"));
  return { postUrl: `${u.origin}${base}/formResponse`, entries };
}

/** The form body: each field under its entry.<number>; "Other" as Google's write-in option. */
export function buildPayload(report: Report, entries: Record<string, string>): URLSearchParams {
  const body = new URLSearchParams();
  for (const k of FIELDS) if (entries[k]) body.set(entries[k], report[k] ?? "");
  if (entries.type && report.type === OTHER) {
    body.set(entries.type, "__other_option__");
    body.set(`${entries.type}.other_option_response`, OTHER);
  }
  return body;
}

export function quizQuestionReport(q: Question, note: string, chosen: Answer): Report {
  const letter = (i: Answer) =>
    i === null || i === "" ? "none" : typeof i === "string" ? i : `${String.fromCharCode(65 + i)}. ${q.choices[i]}`;
  const lines = [
    note.trim(), "", "---",
    `Quiz question ${q.id} (${q.unit}, ${q.level})`, // a generated id rebuilds the problem (generate/index.ts fromId)
    `Question: ${q.prompt}`,
    ...q.choices.map((c, i) => `${String.fromCharCode(65 + i)}. ${c}`),
    `Correct answer: ${isExpr(q) ? q.expr?.answer : letter(q.answer)}`,
    `User's answer: ${letter(chosen)}`,
    `v${APP_VERSION}`,
  ];
  return { type: "Bug", message: lines.join("\n") };
}

async function post(prefillUrl: string, report: Report): Promise<boolean> {
  const target = parsePrefillUrl(prefillUrl);
  if (!target) return false;
  try {
    await fetch(target.postUrl, { method: "POST", mode: "no-cors", body: buildPayload(report, target.entries) });
    return true; // an opaque reply: it left the browser, which is all we can know
  } catch {
    return false;
  }
}

function readOutbox(key: string): Report[] {
  try {
    const list = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

// Reports waiting offline: only the newest are kept, so the outbox can't fill localStorage.
const OUTBOX_CAP = 20;

async function sendVia(prefillUrl: string, outbox: string, report: Report): Promise<boolean> {
  const ok = await post(prefillUrl, report);
  if (!ok) localStorage.setItem(outbox, JSON.stringify([...readOutbox(outbox), report].slice(-OUTBOX_CAP)));
  return ok;
}

async function retryVia(prefillUrl: string, outbox: string) {
  const waiting = readOutbox(outbox);
  if (!waiting.length) return;
  localStorage.removeItem(outbox);
  for (const r of waiting) await sendVia(prefillUrl, outbox, r);
}

// --- quiz question reports ---
export const sendReport = (report: Report) => sendVia(QUIZ_REPORT_PREFILL_URL, QUIZ_OUTBOX, report);
export const retryOutbox = () => retryVia(QUIZ_REPORT_PREFILL_URL, QUIZ_OUTBOX);

// --- About / Feedback ---
export const sendFeedback = (report: Report) => sendVia(FEEDBACK_PREFILL_URL, FEEDBACK_OUTBOX, report);
export const retryFeedbackOutbox = () => retryVia(FEEDBACK_PREFILL_URL, FEEDBACK_OUTBOX);
