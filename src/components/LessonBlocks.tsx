import { useState } from "react";
import type { FigureImage } from "../lib/content";
import { Figure, Rich } from "./Math";

const TRIES_BEFORE_REVEAL = 2; // wrong answers allowed before the correct choice is shown
const letter = (i: number) => String.fromCharCode(65 + i);

/** Multiple choice: one retry, then the answer is shown. Locks once right or revealed. */
export function QuestionBlock({ data, number, figure, onCorrect }: {
  data: { prompt: string; choices: string[]; answer: number; feedback?: string };
  number: number;
  figure?: FigureImage;
  onCorrect?: () => void; // answered right (first or second try), for progress
}) {
  const [chosen, setChosen] = useState<number | null>(null);
  const [misses, setMisses] = useState(0);
  const [state, setState] = useState<null | "right" | "wrong" | "reveal">(null);
  const locked = state === "right" || state === "reveal";
  const explanation = data.feedback ?? "";

  const check = () => {
    if (chosen === data.answer) {
      onCorrect?.();
      return setState("right");
    }
    const m = misses + 1;
    setMisses(m);
    setState(m < TRIES_BEFORE_REVEAL ? "wrong" : "reveal");
  };
  const text =
    state === "right" ? `Correct. ${explanation}` :
    state === "wrong" ? "Not quite. Try again." :
    state === "reveal" ? `The answer is ${letter(data.answer)}. ${explanation}` : "";

  return (
    <div className="card-box">
      <Rich text={`${number}. ${data.prompt}`} />
      <Figure image={figure} />
      <div role="radiogroup">
        {data.choices.map((c, i) => {
          const cls = state === "reveal" ? (i === data.answer ? "answer" : "") : chosen === i ? "selected" : "";
          return (
            <label key={i} className={`choice ${cls} ${locked ? "locked" : ""}`}>
              <input type="radio" checked={chosen === i} disabled={locked} onChange={() => setChosen(i)} />
              <span className="letter">{letter(i)}.</span>
              <Rich text={c} as="span" />
            </label>
          );
        })}
      </div>
      <div><button disabled={chosen === null || locked} onClick={check}>Submit</button></div>
      <div aria-live="polite">{state && <Rich className={`feedback ${state}`} text={text} />}</div>
    </div>
  );
}

export function ExampleBlock({ data, number, figure }: {
  data: { problem: string; solution: string };
  number: number;
  figure?: FigureImage;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="card-box">
      <Rich text={`Example ${number}: ${data.problem}`} />
      <Figure image={figure} />
      <div><button className={open ? "checked" : ""} onClick={() => setOpen(!open)}>{open ? "Hide solution" : "Show solution"}</button></div>
      {open && <Rich text={data.solution} />}
    </div>
  );
}
