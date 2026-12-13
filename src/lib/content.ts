// All topic, outline and lesson data, bundled at build time.
// The JSON in src/content is the source of truth: edit it directly.
import figureManifest from "../figures.json";

export type Level = "calc1" | "calc2";
/** The user's setting: Calc 1 is calc1 content only, Calc 2 is everything (it builds on Calc 1). */
export type LevelSetting = Level;

export interface Topic {
  id: string;
  name: string;
  name_latex?: string;
  category?: string;
  level: Level;
  formula?: string;
  latex?: string | string[];
  distractors?: string[];
  explanation?: string;
  video?: string;
  related?: string[];
  source?: string;
  user?: boolean;
}

export interface OutlineNode {
  title: string;
  lesson?: string;
  level?: Level;
  unit?: string;
  children?: OutlineNode[];
}

export type Block =
  | { type: "text"; text: string }
  | { type: "heading"; text: string }
  | { type: "summary"; title?: string; ids: string[] }
  | { type: "topic"; id: string }
  | { type: "question"; prompt: string; choices: string[]; answer: number; feedback?: string; figure?: unknown }
  | { type: "example"; problem: string; solution: string; figure?: unknown }
  | { type: "figure"; figure: unknown }
  | { type: "graph"; id: string };

export interface Lesson {
  blocks: Block[];
}

export interface FigureImage {
  file: string;
  w: number;
  h: number;
  alt?: string; // what the picture shows, for screen readers (question figures have one)
}

export const LEVELS: Level[] = ["calc1", "calc2"];
export const LEVEL_LABELS: Record<LevelSetting, string> = { calc1: "Calc 1", calc2: "Calc 2" };
const CALC2_SOURCES = new Set(["techniques"]);
// Card files that aren't flashcards (reference material); the quiz skips them too.
export const NON_CARD_SOURCES = new Set(["unit1_foundations", "unit2_unit_circle", "extra_rules"]);
export const COMING_SOON: Lesson = { blocks: [{ type: "text", text: "Lesson coming soon." }] };

/** The old "both" setting (saved by earlier versions, locally or in an account) now means Calc 2. */
export function normalizeLevel(value: unknown): LevelSetting | null {
  if (value === "both") return "calc2";
  return value === "calc1" || value === "calc2" ? value : null;
}

/** True if content tagged `level` belongs to the setting `current`: Calc 2 holds everything. */
export function levelIncludes(current: LevelSetting | "both", level: string): boolean {
  return level === "calc1" || normalizeLevel(current) === "calc2";
}

export function levelLabel(value: string): string {
  return LEVEL_LABELS[value as LevelSetting] ?? value;
}

export function* iterLeaves(nodes: OutlineNode[]): Generator<OutlineNode> {
  for (const n of nodes) {
    if (n.children) yield* iterLeaves(n.children);
    else yield n;
  }
}

const stem = (path: string) => path.split("/").pop()!.replace(/\.json$/, "");

export class ContentStore {
  topics: Topic[] = [];
  topicsById = new Map<string, Topic>();
  outline: OutlineNode[];
  titles = new Map<string, string>();
  lessonLevel = new Map<string, Level>();
  lessonUnit = new Map<string, string>();
  units: string[] = [];
  lessons = new Map<string, Lesson>();
  topicLesson = new Map<string, string>();
  figures: Record<string, FigureImage>;

  constructor(
    topicFiles: Record<string, Topic[]>,
    outline: OutlineNode[],
    lessonFiles: Record<string, Lesson>,
    figures: Record<string, FigureImage> = {},
  ) {
    this.figures = figures;
    for (const path of Object.keys(topicFiles).sort()) {
      const source = stem(path);
      for (const raw of topicFiles[path]) {
        const t: Topic = { ...raw, source };
        if (!t.level) t.level = CALC2_SOURCES.has(source) ? "calc2" : "calc1";
        this.topics.push(t);
      }
    }
    for (const t of this.topics) this.topicsById.set(t.id, t);

    this.outline = outline;
    for (const leaf of iterLeaves(outline)) if (leaf.lesson) this.titles.set(leaf.lesson, leaf.title);

    const walk = (nodes: OutlineNode[], level: Level | undefined, unit: string | undefined) => {
      for (const n of nodes) {
        const lvl = n.level ?? level;
        const u = n.unit ?? unit ?? n.title;
        if (n.children) walk(n.children, lvl, u);
        else if (n.lesson) {
          if (lvl) this.lessonLevel.set(n.lesson, lvl);
          this.lessonUnit.set(n.lesson, u);
          if (!this.units.includes(u)) this.units.push(u);
        }
      }
    };
    walk(outline, undefined, undefined);

    const byId = new Map(Object.entries(lessonFiles).map(([p, l]) => [stem(p), l]));
    for (const id of this.titles.keys()) {
      const l = byId.get(id);
      if (l && Array.isArray(l.blocks)) this.lessons.set(id, l);
    }
    for (const [lessonId, data] of this.lessons) {
      for (const b of data.blocks) {
        if (b.type === "topic" && !this.topicLesson.has(b.id)) this.topicLesson.set(b.id, lessonId);
      }
    }
  }

  lessonExists(id: string) {
    return this.lessons.has(id);
  }
  lesson(id: string): Lesson {
    return this.lessons.get(id) ?? COMING_SOON;
  }
  levelOfLesson(id: string): Level {
    return this.lessonLevel.get(id) ?? "calc1";
  }
  /** The quiz unit of a topic card: its lesson's unit, else its category ("Trig"). */
  cardUnit(topic: Topic): string {
    const lessonId = this.topicLesson.get(topic.id);
    if (lessonId && this.lessonUnit.has(lessonId)) return this.lessonUnit.get(lessonId)!;
    const c = topic.category ?? "";
    return c.charAt(0).toUpperCase() + c.slice(1);
  }
  unitLevels(): Map<string, Set<Level>> {
    const out = new Map<string, Set<Level>>(this.units.map((u) => [u, new Set()]));
    for (const [lessonId, unit] of this.lessonUnit) out.get(unit)!.add(this.levelOfLesson(lessonId));
    return out;
  }
  /** The exported image for the figure on block `index` of a lesson. */
  figure(lessonId: string, index: number): FigureImage | undefined {
    return this.figures[`${lessonId}/${index}`];
  }
  firstLessonId(level: LevelSetting): string {
    const written = [...iterLeaves(this.outline)].map((l) => l.lesson!).filter((l) => l && this.lessonExists(l));
    return written.find((l) => levelIncludes(level, this.levelOfLesson(l))) ?? written[0];
  }
}

let shared: ContentStore | undefined;

/** The app's shared ContentStore, built from the bundled JSON on first use. */
export function store(): ContentStore {
  if (!shared) {
    const topicFiles = import.meta.glob<Topic[]>("../content/topics/**/*.json", { eager: true, import: "default" });
    const lessonFiles = import.meta.glob<Lesson>(["../content/lessons/*.json", "!../content/lessons/outline.json"], {
      eager: true,
      import: "default",
    });
    const outline = import.meta.glob<OutlineNode[]>("../content/lessons/outline.json", { eager: true, import: "default" });
    shared = new ContentStore(
      topicFiles,
      Object.values(outline)[0] ?? [],
      lessonFiles,
      figureManifest as Record<string, FigureImage>,
    );
  }
  return shared;
}
