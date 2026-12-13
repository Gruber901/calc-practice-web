// Graphs: gallery of cards, and one graph at a time.
import { Component, type ComponentType, type ReactNode, Suspense, lazy } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { levelIncludes, levelLabel, store } from "../lib/content";
import { currentLevel, useUserData } from "../lib/userData";
import { VISIBLE_GRAPHS, graphById } from "../graphs/registry";
import type { GraphProps } from "../graphs/GraphLayout";
import ShareButton from "../components/ShareButton";

const WIDGETS: Record<string, React.LazyExoticComponent<ComponentType<GraphProps>>> = {
  "derivative-definition": lazy(() => import("../graphs/DerivativeDefinition")),
  "area-plot": lazy(() => import("../graphs/AreaPlot")),
  "unit-circle": lazy(() => import("../graphs/UnitCircle")),
  "f-fprime-F": lazy(() => import("../graphs/FFPrimeF")),
  "volume-revolution": lazy(() => import("../graphs/VolumeRevolution")),
  "integral-approx": lazy(() => import("../graphs/IntegralApprox")),
  "arc-length": lazy(() => import("../graphs/ArcLength")),
  "surface-area": lazy(() => import("../graphs/SurfaceArea")),
  "partial-sums": lazy(() => import("../graphs/PartialSums")),
  "integral-test": lazy(() => import("../graphs/IntegralTest")),
  "taylor-builder": lazy(() => import("../graphs/TaylorBuilder")),
};

/** A graph whose code won't load (offline before it was ever opened, or a dropped connection)
 *  shows a message instead of taking the whole app down with it. */
class GraphError extends Component<{ header: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="graph-failed">
        {this.props.header}
        <p>
          {navigator.onLine
            ? "This graph didn't load. Check your connection and try again."
            : "You're offline, and this graph hasn't been opened on this device yet (or since the last update). It needs a connection the first time."}
        </p>
        <button className="primary" onClick={() => window.location.reload()}>Try again</button>
      </div>
    );
  }
}

export default function Graphs() {
  const { graphId } = useParams();
  const [params] = useSearchParams();
  const level = currentLevel(useUserData());

  if (graphId) {
    const entry = graphById(graphId);
    const Widget = WIDGETS[graphId];
    if (!entry || !Widget) return <Navigate to="/graphs" replace />;
    const from = params.get("from");
    const lessonOk = store().lessonExists(entry.lessonId);
    const header = (
      <>
        {from && store().lessonExists(from)
          ? <Link className="back" to={`/learn/${from}`}>← Back to {store().titles.get(from)}</Link>
          : <Link className="back" to="/graphs">← All graphs</Link>}
        <h2>{entry.title}</h2>
        <div className="hint">{entry.hint}</div>
        {lessonOk && !from && <Link to={`/learn/${entry.lessonId}`}>Learn more: {store().titles.get(entry.lessonId)}</Link>}
        <ShareButton route={`/graphs/${graphId}`} title={`${entry.title} · Calculus Practice`} text="An interactive calculus graph" />
      </>
    );
    return (
      <GraphError key={graphId} header={header}>
        <Suspense fallback={<div className="hint" style={{ padding: 24 }}>Loading graph…</div>}>
          <Widget key={graphId} header={header} />
        </Suspense>
      </GraphError>
    );
  }

  const graphs = [...VISIBLE_GRAPHS].sort((a, b) => Number(!levelIncludes(level, a.level)) - Number(!levelIncludes(level, b.level)));
  return (
    <div className="gallery" data-tour="gallery">
      {graphs.map((g) => (
        <Link key={g.id} to={`/graphs/${g.id}`} className="graph-card" title={g.hint}>
          <div className="thumb"><img src={`./thumbnails/${g.id}.png`} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.visibility = "hidden")} /></div>
          <h3>
            {g.title}
            {!levelIncludes(level, g.level) && <span className="tag">{levelLabel(g.level)}</span>}
          </h3>
        </Link>
      ))}
    </div>
  );
}
