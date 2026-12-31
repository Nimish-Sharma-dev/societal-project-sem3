import { useEffect, useRef, useState } from "react";
import { t } from "../locales";

/** A lightweight, small-angle illustration. The module uses the physics engine. */
export function LandingDemo() {
  const [playing, setPlaying] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [length, setLength] = useState(1.2);
  const [angle, setAngle] = useState(Math.PI / 6);
  const phase = useRef(0);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let previous: number | undefined;
    const tick = (now: number) => {
      if (previous !== undefined) {
        const dt = Math.min((now - previous) / 1000, 0.05);
        phase.current = (phase.current + dt * Math.sqrt(9.81 / length)) % (2 * Math.PI);
        setAngle(Math.PI / 6 * Math.cos(phase.current));
      }
      previous = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, length]);

  const rodLength = 72 + length * 35;
  const x = 150 + rodLength * Math.sin(angle);
  const y = 34 + rodLength * Math.cos(angle);
  const period = 2 * Math.PI * Math.sqrt(length / 9.81);
  const reset = () => {
    phase.current = 0;
    setAngle(Math.PI / 6);
  };

  return <section className="landing-demo" aria-labelledby="demo-heading">
    <div className="demo-copy">
      <p className="eyebrow">{t("demo.kicker")}</p>
      <h2 id="demo-heading">{t("demo.title")}</h2>
      <p>{t("demo.description")}</p>
      <ol className="demo-steps">
        <li>{t("demo.stepExplore")}</li>
        <li>{t("demo.stepControl")}</li>
        <li>{t("demo.stepAsk")}</li>
      </ol>
    </div>
    <div className="demo-interactive">
      <svg viewBox="0 0 300 210" className="demo-pendulum" role="img" aria-label={t("demo.diagram")}>
        <path d="M91 30h118" stroke="#b7d5ff" strokeWidth="7" strokeLinecap="round" />
        <path d={`M${150 - rodLength / 2} ${34 + rodLength * Math.cos(Math.PI / 6)} A ${rodLength} ${rodLength} 0 0 0 ${150 + rodLength / 2} ${34 + rodLength * Math.cos(Math.PI / 6)}`}
          fill="none" stroke="#7298c9" strokeWidth="1.5" strokeDasharray="4 5" />
        <path d={`M150 34v${rodLength}`} stroke="#5276a6" strokeDasharray="4 5" />
        <path d={`M150 34L${x} ${y}`} stroke="#d3efff" strokeWidth="3" strokeLinecap="round" />
        <circle cx="150" cy="34" r="5" fill="#e5f7ff" />
        <circle cx={x} cy={y} r="13" fill="#56bbff" stroke="#d3efff" strokeWidth="2" />
      </svg>
      <div className="demo-controls">
        <label htmlFor="demo-length">{t("demo.length")} <strong>{length.toFixed(1)} m</strong></label>
        <input id="demo-length" type="range" min="0.5" max="2" step="0.1" value={length}
          onChange={(event) => setLength(Number(event.target.value))} />
        <div className="demo-control-row">
          <span>{t("demo.period")} <strong>{period.toFixed(2)} s</strong></span>
          <button className="btn btn-small" type="button" onClick={() => setPlaying((value) => !value)}>
            {t(playing ? "demo.pause" : "demo.play")}
          </button>
          <button className="btn btn-small" type="button" onClick={reset}>{t("demo.reset")}</button>
        </div>
      </div>
    </div>
  </section>;
}
