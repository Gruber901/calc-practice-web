// Global search over lessons, lesson sections, topics and graphs (port of app/search.py).
// Ranking: 0 title starts with the query, 1 every word starts a title word,
// 2 every word in the title, 3 every word in title or subtitle. Ties: kind, then title.
import { type ContentStore, store } from "./content";

export const KINDS = ["lesson", "section", "topic", "graph"] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_LABELS: Record<Kind, string> = { lesson: "Lesson", section: "Section", topic: "Topic", graph: "Graph" };

export interface SearchHit {
  kind: Kind;
  title: string;
  subtitle: string;
  target: string | [string, number]; // lesson id, [lesson id, heading index], topic id or graph id
  level: string;
}

export interface GraphInfo {
  id: string;
  title: string;
  hint: string;
  level: string;
  hidden?: boolean;
}

export function normalize(text: string): string {
  return (text ?? "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
}

function plain(text: string): string {
  return (text ?? "").replace(/\$/g, "").replace(/\\([A-Za-z]+)/g, "$1").trim();
}

interface Entry {
  hit: SearchHit;
  title: string;
  titleWords: string[];
  rest: string;
}

function entry(hit: SearchHit, keywords = ""): Entry {
  const title = normalize(hit.title);
  return { hit, title, titleWords: title.split(/[^0-9a-z]+/).filter(Boolean), rest: normalize(`${hit.subtitle} ${keywords}`) };
}

export function buildIndex(content: ContentStore = store(), graphs: GraphInfo[] = []): Entry[] {
  const entries: Entry[] = [];
  const walk = (nodes: ContentStore["outline"], path: string[]) => {
    for (const n of nodes) {
      if (n.children) walk(n.children, [...path, n.title]);
      else if (n.lesson && content.lessonExists(n.lesson))
        entries.push(entry({ kind: "lesson", title: n.title, subtitle: path.join(" › "), target: n.lesson, level: content.levelOfLesson(n.lesson) }));
    }
  };
  walk(content.outline, []);

  for (const [lessonId, data] of content.lessons) {
    const lessonTitle = content.titles.get(lessonId) ?? lessonId;
    data.blocks
      .filter((b) => b.type === "heading")
      .forEach((b, i) => entries.push(entry({ kind: "section", title: plain((b as { text: string }).text), subtitle: lessonTitle, target: [lessonId, i], level: content.levelOfLesson(lessonId) })));
  }
  for (const t of content.topics)
    entries.push(entry({ kind: "topic", title: t.name, subtitle: t.formula ?? "", target: t.id, level: t.level ?? "calc1" }, t.id));
  for (const g of graphs) {
    if (g.hidden) continue;
    entries.push(entry({ kind: "graph", title: g.title, subtitle: g.hint, target: g.id, level: g.level }));
  }
  return entries;
}

function score(e: Entry, query: string, words: string[]): number | null {
  if (e.title.startsWith(query)) return 0;
  if (words.every((w) => e.titleWords.some((tw) => tw.startsWith(w)))) return 1;
  if (words.every((w) => e.title.includes(w))) return 2;
  if (words.every((w) => e.title.includes(w) || e.rest.includes(w))) return 3;
  return null;
}

export function search(query: string, index: Entry[], limit = 12): SearchHit[] {
  const q = normalize(query).split(/\s+/).filter(Boolean).join(" ");
  if (!q) return [];
  const words = q.split(" ");
  const ranked: [number, number, string, SearchHit][] = [];
  for (const e of index) {
    const s = score(e, q, words);
    if (s !== null) ranked.push([s, KINDS.indexOf(e.hit.kind), e.title, e.hit]);
  }
  ranked.sort((a, b) => a[0] - b[0] || a[1] - b[1] || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0));
  return ranked.slice(0, limit).map((r) => r[3]);
}
