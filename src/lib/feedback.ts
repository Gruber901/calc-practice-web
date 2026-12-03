// "Report an error or give feedback" under a quiz question (port of app/feedback.py).
// Posts to the same Google Form the desktop app uses. Browsers can't read Google's reply
// (no CORS), so the post is fire-and-forget; reports that fail to leave are kept in an
// outbox and retried on the next visit.
import type { Question } from "./quiz";

export const APP_VERSION = "web-0.1.0";
export const QUIZ_REPORT_PREFILL_URL =
  "https://docs.google.com/forms/d/e/1FAIpQLScW8H4gbWlgY0pRfZWNKyLJo6YL1WmwZI2YK2pyF4Sv3U-fUw/viewform?usp=pp_url&entry.1739302279=message";
const FIELDS = ["type", "message", "where", "contact"];
const OUTBOX_KEY = "calc-practice/quiz-report-outbox";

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

export function quizQuestionReport(q: Question, note: string, chosen: number | null): Record<string, string> {
  const letter = (i: number | null) => (i === null ? "none" : `${String.fromCharCode(65 + i)}. ${q.choices[i]}`);
  const lines = [
    note.trim(), "", "---",
    `Quiz question ${q.id} (${q.unit}, ${q.level})`,
    `Question: ${q.prompt}`,
    ...q.choices.map((c, i) => `${String.fromCharCode(65 + i)}. ${c}`),
    `Correct answer: ${letter(q.answer)}`,
    `User's answer: ${letter(chosen)}`,
    `v${APP_VERSION}`,
  ];
  return { type: "Bug", message: lines.join("\n") };
}

async function post(report: Record<string, string>): Promise<boolean> {
  const target = parsePrefillUrl(QUIZ_REPORT_PREFILL_URL);
  if (!target) return false;
  const body = new URLSearchParams();
  for (const k of FIELDS) if (target.entries[k]) body.set(target.entries[k], report[k] ?? "");
  try {
    await fetch(target.postUrl, { method: "POST", mode: "no-cors", body });
    return true; // an opaque reply: it left the browser, which is all we can know
  } catch {
    return false;
  }
}

function readOutbox(): Record<string, string>[] {
  try {
    return JSON.parse(localStorage.getItem(OUTBOX_KEY) ?? "[]");
  } catch {
    return [];
  }
}

export async function sendReport(report: Record<string, string>): Promise<boolean> {
  const ok = await post(report);
  if (!ok) localStorage.setItem(OUTBOX_KEY, JSON.stringify([...readOutbox(), report]));
  return ok;
}

export async function retryOutbox() {
  const waiting = readOutbox();
  if (!waiting.length) return;
  localStorage.removeItem(OUTBOX_KEY);
  for (const r of waiting) await sendReport(r);
}
