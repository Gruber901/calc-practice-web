import { VIEWS } from "./revolution3d";

/** One-click 3D views, under the solid. */
export default function ViewBar({ onView }: { onView: (name: string) => void }) {
  return (
    <div className="row" style={{ justifyContent: "center", gap: 8, fontSize: 15 }}>
      <span>3D view:</span>
      {Object.keys(VIEWS).map((v) => (
        <button key={v} onClick={() => onView(v)}>{v}</button>
      ))}
      <span>(drag to rotate, scroll to zoom)</span>
    </div>
  );
}
