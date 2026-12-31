import { useState } from "react";
import { t } from "../locales";
import { Icon } from "./Icons";
import { routeHash } from "./navigation";

const steps = [
  { title: "setup.laptop", text: "setup.laptopText" },
  { title: "setup.sheet", text: "setup.sheetText" },
  { title: "setup.align", text: "setup.alignText" },
];

function SetupDiagram({ step }: { step: number }) {
  const highlight = (index: number) => step === index ? "#2459d3" : "#8295b2";
  return <svg viewBox="0 0 420 250" className="setup-diagram" role="img" aria-label={t("setup.diagram")}>
    <defs>
      <pattern id="setup-grid" width="20" height="20" patternUnits="userSpaceOnUse">
        <path d="M20 0H0V20" stroke="#dce7f6" fill="none" />
      </pattern>
      <marker id="ray-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto">
        <path d="M0 0l6 3-6 3z" fill="#d48719" />
      </marker>
    </defs>
    <rect width="420" height="250" rx="12" fill="url(#setup-grid)" />
    <path d="M20 207h380" stroke="#a7b7cd" strokeWidth="2" />
    <path d="M91 184h267l-12 15H103z" fill="#c3d2e6" stroke={highlight(0)} strokeWidth="2" />
    <rect x="97" y="173" width="254" height="11" rx="4" fill="#233b5c" stroke={highlight(0)} strokeWidth="3" />
    <path d="M109 175h229" stroke="#80d6ff" strokeWidth="3" />
    <path d="M174 172 299 47l10 10-125 125z" fill="#b8e9ff" fillOpacity=".55" stroke={highlight(1)} strokeWidth="2.5" />
    <path d="M178 170h38" stroke="#667e9e" strokeWidth="1.5" />
    <path d="M208 170a30 30 0 0 0-9-21" fill="none" stroke={highlight(1)} strokeWidth="2" />
    <text x="218" y="158" fontSize="12" fill="#3e5372">45°</text>
    <g stroke="#d48719" strokeWidth={step === 2 ? 3 : 2} fill="none" strokeDasharray="5 4" markerEnd="url(#ray-arrow)">
      <path d="M215 172v-41" />
      <path d="M215 131H66" />
    </g>
    <path d="M25 130q17-19 34 0-17 19-34 0z" fill="#e2edff" stroke={highlight(2)} strokeWidth="2" />
    <circle cx="42" cy="130" r="5" fill={highlight(2)} />
    {[{ x: 330, y: 219 }, { x: 309, y: 34 }, { x: 43, y: 103 }].map(({ x, y }, index) =>
      <g key={index}><circle cx={x} cy={y} r="12" fill={highlight(index)} />
        <text x={x} y={y + 4} textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">{index + 1}</text></g>)}
  </svg>;
}

export function HologramSetup({ moduleId }: { moduleId?: string }) {
  const [step, setStep] = useState(0);
  const back = moduleId ? routeHash({ page: "module", moduleId }) : routeHash({ page: "guide" });
  return <main>
    <div className="page-heading"><div><p className="eyebrow">{t("nav.guide")}</p>
      <h1>{t("setup.title")}</h1><p>{t("setup.subtitle")}</p></div></div>
    <div className="setup-layout">
      <figure className="setup-figure"><SetupDiagram step={step} />
        <figcaption>{t("setup.caption")}</figcaption></figure>
      <section className="guide-detail setup-step" aria-label={t("setup.steps")}>
        <div className="setup-step-tabs">
          {steps.map((item, index) => <button type="button" key={item.title}
            className={step === index ? "btn btn-small btn-active" : "btn btn-small"}
            aria-pressed={step === index} onClick={() => setStep(index)}>{index + 1}</button>)}
        </div>
        <p className="eyebrow">{t("setup.step")} {step + 1} / {steps.length}</p>
        <h2>{t(steps[step].title)}</h2><p>{t(steps[step].text)}</p>
        <div className="feature-actions">
          <button className="btn" type="button" disabled={step === 0} onClick={() => setStep(step - 1)}>{t("setup.previous")}</button>
          {step < steps.length - 1 && <button className="btn btn-primary" type="button" onClick={() => setStep(step + 1)}>{t("setup.next")} <Icon name="arrow" size={17} /></button>}
        </div>
      </section>
    </div>
    <p className="notice-banner setup-link-row">{t("setup.caution")}</p>
    <a className="btn btn-secondary" href={back}>{t(moduleId ? "setup.backModule" : "setup.backGuide")}</a>
  </main>;
}
