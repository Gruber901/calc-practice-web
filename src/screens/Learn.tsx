// Learn: outline sidebar + lesson page.
import { tourActive } from "../lib/tour";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ExampleBlock, QuestionBlock } from "../components/LessonBlocks";
import { Figure, Formula, Rich } from "../components/Math";
import { type OutlineNode, iterLeaves, levelIncludes, levelLabel, store } from "../lib/content";
import { currentLevel, markProgress, update, useUserData } from "../lib/userData";
import { VISIBLE_GRAPHS, graphById } from "../graphs/registry";
import { anotherExamplePrompt } from "../lib/askAI";
import { AskAIButton } from "../components/AskAIDialog";
import ShareButton from "../components/ShareButton";

function nodeLevels(node: OutlineNode): Set<string> {
  const leaves = node.children ? [...iterLeaves(node.children)] : [node];
  return new Set(leaves.filter((l) => l.lesson).map((l) => store().levelOfLesson(l.lesson!)));
}

function containsLesson(node: OutlineNode, id: string): boolean {
  return node.children ? node.children.some((c) => containsLesson(c, id)) : node.lesson === id;
}

function TreeNodes({ nodes, current, dimmed, level, onPick }: {
  nodes: OutlineNode[]; current: string; dimmed: boolean; level: string; onPick: () => void;
}) {
  const inLevel = (n: OutlineNode) => [...nodeLevels(n)].some((l) => levelIncludes(level as never, l));
  const ordered = [...nodes].sort((a, b) => Number(!inLevel(a)) - Number(!inLevel(b))); // stable: in-level first
  return (
    <ul className="tree">
      {ordered.map((n) => (
        <TreeNode key={n.title} node={n} current={current} out={!inLevel(n)} dimmed={dimmed} level={level} onPick={onPick} />
      ))}
    </ul>
  );
}

function TreeNode({ node, current, out, dimmed, level, onPick }: {
  node: OutlineNode; current: string; out: boolean; dimmed: boolean; level: string; onPick: () => void;
}) {
  const navigate = useNavigate();
  const hasCurrent = containsLesson(node, current);
  const [open, setOpen] = useState(hasCurrent || !out);
  useEffect(() => {
    if (hasCurrent) setOpen(true);
  }, [hasCurrent]);
  const tag = out && !dimmed ? [...nodeLevels(node)].sort().map(levelLabel).join(" / ") : "";
  const cls = `node ${out ? "out" : ""}`;

  if (node.children)
    return (
      <li>
        <button className={cls} onClick={() => setOpen(!open)} aria-expanded={open}>
          <span className="caret">{open ? "▾" : "▸"}</span>
          {node.title}
          {tag && <span className="tag">{tag}</span>}
        </button>
        {open && <TreeNodes nodes={node.children} current={current} dimmed={dimmed || out} level={level} onPick={onPick} />}
      </li>
    );
  const written = store().lessonExists(node.lesson!);
  return (
    <li>
      <button
        className={`${cls} ${node.lesson === current ? "current" : ""}`}
        disabled={!written}
        title={written ? node.title : `${node.title}: coming soon`}
        onClick={() => {
          navigate(`/learn/${node.lesson}`);
          onPick();
        }}
      >
        <span className="caret" />
        {written ? node.title : `${node.title} (soon)`}
        {tag && <span className="tag">{tag}</span>}
      </button>
    </li>
  );
}

function TopicBlock({ id, showName = true }: { id: string; showName?: boolean }) {
  const topic = store().topicsById.get(id);
  if (!topic) return <div>Unknown topic id: {id}</div>;
  const related = (topic.related ?? []).map((r) => store().topicsById.get(r)).filter((t) => t !== undefined);
  return (
    <div id={`topic-${id}`}>
      {showName && <div className="topic-name">{topic.name}</div>}
      <Formula topic={topic} />
      {topic.explanation && <div>{topic.explanation}</div>}
      {topic.video && <a href={topic.video} target="_blank" rel="noreferrer">Watch video</a>}
      {related.length > 0 && (
        <div>
          Related:{" "}
          {related.map((r, i) => (
            <Fragment key={r.id}>
              {i > 0 && ", "}
              <TopicLink id={r.id}>{r.name}</TopicLink>
            </Fragment>
          ))}
        </div>
      )}
    </div>
  );
}

/** Link to a topic: its lesson, scrolled to it (or the topic on its own if it's in no lesson). */
export function topicPath(id: string): string {
  const lessonId = store().topicLesson.get(id);
  return lessonId ? `/learn/${lessonId}?topic=${encodeURIComponent(id)}` : `/learn/topic/${encodeURIComponent(id)}`;
}

function TopicLink({ id, children }: { id: string; children: React.ReactNode }) {
  return <Link to={topicPath(id)}>{children}</Link>;
}

function GraphLinks({ prefix, ids, lessonId, tour }: { prefix: string; ids: string[]; lessonId: string; tour?: string }) {
  return (
    <div className="see-it" data-tour={tour}>
      {prefix}
      {ids.map((id, i) => (
        <Fragment key={id}>
          {i > 0 && " · "}
          <Link to={`/graphs/${id}?from=${encodeURIComponent(lessonId)}`}>{graphById(id)!.title}</Link>
        </Fragment>
      ))}
    </div>
  );
}

function LessonPage({ lessonId }: { lessonId: string }) {
  const content = store();
  const lesson = content.lesson(lessonId);
  const graphs = VISIBLE_GRAPHS.filter((g) => g.lessonId === lessonId).map((g) => g.id);
  const counts = { question: 0, example: 0, heading: 0 };
  const askAI = (
    <div key="ask-ai" className="ask-ai-row">
      <AskAIButton label="Get another example question" prompt={anotherExamplePrompt(lessonId)} />
      <span className="hint">Ask ChatGPT or Claude for a new practice problem on this lesson. It may take a second to load.</span>
    </div>
  );
  // The button goes just above the recap (the last summary box, or a "Recap" heading), else at the end.
  const types = lesson.blocks.map((b) => b.type);
  let recap = types.lastIndexOf("summary");
  if (recap < 0) recap = lesson.blocks.map((b) => b.type === "heading" && /^recap\b/i.test(b.text)).lastIndexOf(true);
  if (recap < 0) recap = lesson.blocks.length;
  return (
    <div className="page">
      <div className="title-row">
        <h1>{content.titles.get(lessonId) ?? ""}</h1>
        <ShareButton route={`/learn/${lessonId}`} title={`${content.titles.get(lessonId) ?? "Lesson"} · Calculus Practice`} text="A calculus lesson with practice questions" />
      </div>
      {graphs.length > 0 && <GraphLinks prefix="See it: " ids={graphs} lessonId={lessonId} tour="see-it" />}
      {lesson.blocks.map((b, i) => [i === recap && askAI, block(b, i)])}
      {recap === lesson.blocks.length && askAI}
    </div>
  );

  function block(b: (typeof lesson.blocks)[number], i: number) {
    switch (b.type) {
      case "text":
        return <Rich key={i} text={b.text} />;
      case "heading":
        return <Rich key={i} as="h2" className="lesson-heading" text={b.text} {...{ id: `heading-${counts.heading++}` }} />;
      case "summary":
        return (
          <div key={i} className="card-box">
            <div className="topic-name">{b.title ?? "Recap"}</div>
            {b.ids.map((tid) => {
              const t = content.topicsById.get(tid);
              if (!t) return <div key={tid}>Unknown topic id: {tid}</div>;
              return (
                <div key={tid}>
                  <TopicLink id={tid}>{t.name}</TopicLink>
                  <Formula topic={t} />
                </div>
              );
            })}
          </div>
        );
      case "topic":
        return <TopicBlock key={i} id={b.id} />;
      case "question": {
        const n = ++counts.question;
        return <QuestionBlock key={`${lessonId}-${i}`} data={b} number={n} figure={content.figure(lessonId, i)}
          onCorrect={() => markProgress("lessonQs", [`${lessonId}#${n}`])} />;
      }
      case "example":
        return <ExampleBlock key={`${lessonId}-${i}`} data={b} number={++counts.example} figure={content.figure(lessonId, i)} />;
      case "figure":
        return <Figure key={i} image={content.figure(lessonId, i)} />;
      case "graph":
        return graphById(b.id) ? <GraphLinks key={i} prefix="▶ See it: " ids={[b.id]} lessonId={lessonId} /> : null;
      default:
        return null;
    }
  }
}

function OrphanTopicPage({ topicId }: { topicId: string }) {
  const topic = store().topicsById.get(topicId)!;
  return (
    <div className="page">
      <h1>{topic.name}</h1>
      <div>This Topic isn't in a lesson yet.</div>
      <TopicBlock id={topicId} showName={false} />
    </div>
  );
}

export default function Learn() {
  const { lessonId, topicId } = useParams();
  const [params] = useSearchParams();
  const user = useUserData();
  const level = currentLevel(user);
  const content = store();
  const scroller = useRef<HTMLDivElement>(null);
  const [showSidebar, setShowSidebar] = useState(false);
  const fallback = useMemo(() => user.lastLesson && content.lessonExists(user.lastLesson) ? user.lastLesson : content.firstLessonId(level), [user.lastLesson, level, content]);

  const topic = params.get("topic");
  const heading = params.get("heading");

  // Remember the lesson for Home's Continue button.
  useEffect(() => {
    if (lessonId && content.lessonExists(lessonId) && user.lastLesson !== lessonId && !tourActive()) update({ lastLesson: lessonId });
  }, [lessonId, content, user.lastLesson]);

  // Scroll to the topic or heading asked for, else the top.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const target = topic ? document.getElementById(`topic-${topic}`) : heading !== null ? document.getElementById(`heading-${heading}`) : null;
    if (target) el.scrollTo({ top: el.scrollTop + target.getBoundingClientRect().top - el.getBoundingClientRect().top - 20 });
    else el.scrollTo({ top: 0 });
  }, [lessonId, topicId, topic, heading]);

  if (!lessonId && !topicId) return <Navigate to={`/learn/${fallback}`} replace />;
  if (topicId && !content.topicsById.has(topicId)) return <Navigate to={`/learn/${fallback}`} replace />;
  if (lessonId && !content.titles.has(lessonId)) return <Navigate to={`/learn/${fallback}`} replace />;

  return (
    <div className={`learn ${showSidebar ? "show-sidebar" : ""}`}>
      <nav className="sidebar" aria-label="Lessons" data-tour="sidebar">
        <TreeNodes nodes={content.outline} current={lessonId ?? ""} dimmed={false} level={level} onPick={() => setShowSidebar(false)} />
      </nav>
      <div className="content paper" ref={scroller}>
        <button className="sidebar-toggle" data-tour="sidebar" aria-expanded={showSidebar} onClick={() => setShowSidebar(!showSidebar)}>☰ Lessons</button>
        {lessonId ? <LessonPage key={lessonId} lessonId={lessonId} /> : <OrphanTopicPage topicId={topicId!} />}
      </div>
    </div>
  );
}
