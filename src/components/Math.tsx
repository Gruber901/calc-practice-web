import { type ElementType } from "react";
import type { FigureImage, Topic } from "../lib/content";
import { renderTex, richHtml } from "../lib/math";

/** Text with $...$ pieces drawn as inline math. */
export function Rich({ text, as: Tag = "div", className = "" }: { text: string; as?: ElementType; className?: string }) {
  return <Tag className={`rich ${className}`} dangerouslySetInnerHTML={{ __html: richHtml(text) }} />;
}

/** One TeX string as math (display style). */
export function Tex({ tex, display = true, className = "" }: { tex: string; display?: boolean; className?: string }) {
  return <span className={className} dangerouslySetInnerHTML={{ __html: renderTex(tex, display) }} />;
}

/** A topic's formula: its latex (stacked lines if a list), else the plain formula text. */
export function Formula({ topic }: { topic: Topic }) {
  const { latex, formula = "" } = topic;
  if (Array.isArray(latex) && latex.length)
    return (
      <div className="formula stacked">
        {latex.map((l, i) => <Tex key={i} tex={l} />)}
      </div>
    );
  if (typeof latex === "string" && latex) return <div className="formula"><Tex tex={latex} /></div>;
  return <div className="formula">{formula}</div>;
}

export function Figure({ image }: { image?: FigureImage }) {
  if (!image) return null;
  return (
    <div className="figure">
      <img src={`./figures/${image.file}`} width={image.w} height={image.h} alt={image.alt ?? ""} loading="lazy" />
    </div>
  );
}
