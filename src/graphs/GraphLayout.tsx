import type { ReactNode } from "react";

/** Controls on the left (they scroll in a short window), the plot filling the rest. */
export default function GraphLayout({ header, panel, plot, below }: { header: ReactNode; panel: ReactNode; plot: ReactNode; below?: ReactNode }) {
  return (
    <div className="graph-view">
      <div className="graph-panel">
        {header}
        {panel}
      </div>
      <div className="graph-right">
        <div className="graph-plot">{plot}</div>
        {below && <div className="graph-below">{below}</div>}
      </div>
    </div>
  );
}

export interface GraphProps {
  header: ReactNode;
}
