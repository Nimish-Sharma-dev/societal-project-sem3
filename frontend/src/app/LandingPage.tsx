import { t } from "../locales";
import { Icon, LabMark } from "./Icons";
import { routeHash } from "./navigation";
import { LandingDemo } from "./LandingDemo";

function HologramArt() {
  return <svg className="landing-art" viewBox="0 0 520 440" aria-hidden="true">
    <defs>
      <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#9ce6ff" stopOpacity=".38" /><stop offset="1" stopColor="#568bff" stopOpacity=".04" />
      </linearGradient>
      <linearGradient id="metal" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#a9dcff" /><stop offset=".45" stopColor="#467ce0" /><stop offset="1" stopColor="#25499c" />
      </linearGradient>
      <radialGradient id="orb">
        <stop stopColor="#e0ffff" /><stop offset=".35" stopColor="#78dfff" /><stop offset="1" stopColor="#3271e0" />
      </radialGradient>
      <radialGradient id="halo">
        <stop stopColor="#327bff" stopOpacity=".42" /><stop offset="1" stopColor="#327bff" stopOpacity="0" />
      </radialGradient>
      <pattern id="art-grid" width="26" height="26" patternUnits="userSpaceOnUse">
        <path d="M26 0H0V26" fill="none" stroke="#8bb9ff" strokeOpacity=".15" />
      </pattern>
      <filter id="art-glow" x="-70%" y="-70%" width="240%" height="240%">
        <feGaussianBlur stdDeviation="8" />
      </filter>
    </defs>
    <rect width="520" height="440" fill="url(#art-grid)" />
    <ellipse cx="270" cy="239" rx="238" ry="190" fill="url(#halo)" />
    <g fill="none" stroke="#8fc8ff" strokeOpacity=".42">
      <ellipse cx="260" cy="330" rx="168" ry="42" />
      <ellipse cx="260" cy="330" rx="142" ry="34" />
      <ellipse cx="260" cy="330" rx="108" ry="25" strokeDasharray="4 6" />
    </g>
    <path d="M112 306 261 273 408 306 260 345Z" fill="#213b78" stroke="#81baff" strokeWidth="1.5" />
    <path d="M112 306v13l148 41 148-41v-13l-148 39Z" fill="#172c60" stroke="#5689d4" />
    <path d="M139 303 261 277 382 305 260 336Z" fill="#427bea" fillOpacity=".35" stroke="#8ddaff" />
    <path d="M150 299 257 104 374 129 267 324Z" fill="url(#glass)" stroke="#94d8ff" strokeOpacity=".8" />
    <path d="M157 288 257 104 374 129" fill="none" stroke="#dcf8ff" strokeOpacity=".8" />
    <g fill="none" strokeLinecap="round">
      <path d="M158 102h197" stroke="#274d9a" strokeWidth="13" />
      <path d="M158 98h197" stroke="url(#metal)" strokeWidth="7" />
      <path d="M174 104v17m163-17v17" stroke="#649df4" strokeWidth="5" />
      <path d="M176 120h159" stroke="#406dc3" strokeWidth="4" />
      <path d="M188 249Q260 304 333 249" stroke="#8edaff" strokeWidth="2" strokeDasharray="5 7" />
      <path d="M258 111v163" stroke="#86b8ff" strokeOpacity=".65" strokeDasharray="4 6" />
      <path d="M258 111l65 130" stroke="#7cdcff" strokeWidth="9" opacity=".45" filter="url(#art-glow)" />
      <path d="M258 111l65 130" stroke="#b9ebff" strokeWidth="3" />
      <path d="M258 148a37 37 0 0 0 16-4" stroke="#91c9ff" strokeWidth="2" />
    </g>
    <circle cx="258" cy="111" r="6" fill="#d3f2ff" stroke="#5089e9" strokeWidth="2" />
    <circle cx="323" cy="241" r="23" fill="#59cfff" opacity=".7" filter="url(#art-glow)" />
    <circle cx="323" cy="241" r="16" fill="url(#orb)" stroke="#b6efff" strokeWidth="1.5" />
    <g fill="#a4dcff">
      <circle cx="102" cy="151" r="2" /><circle cx="402" cy="179" r="2" />
      <circle cx="132" cy="235" r="1.5" /><circle cx="385" cy="82" r="1.5" />
    </g>
  </svg>;
}

export function LandingPage() {
  const features = [
    { icon: "screen" as const, title: "landing.feature3d", text: "landing.feature3dText" },
    { icon: "lab" as const, title: "landing.featureHologram", text: "landing.featureHologramText" },
    { icon: "mic" as const, title: "landing.featureLocal", text: "landing.featureLocalText" },
  ];
  return <div className="landing-page">
    <header className="landing-header">
      <div className="landing-brand"><LabMark /><span>{t("app.title")}</span></div>
    </header>
    <main className="landing-main">
      <section className="landing-hero">
        <div className="landing-copy">
          <p className="landing-kicker"><span />{t("landing.kicker")}</p>
          <h1>{t("landing.title")}</h1>
          <p className="landing-description">{t("landing.description")}</p>
          <a className="btn btn-primary landing-cta" href={routeHash({ page: "dashboard" })}>
            {t("landing.openDashboard")} <Icon name="arrow" size={19} />
          </a>
          <p className="landing-note">{t("landing.note")}</p>
        </div>
        <div className="landing-visual"><HologramArt /></div>
      </section>
      <section className="landing-features" aria-label={t("landing.featuresLabel")}>
        {features.map((feature) => <article className="landing-feature" key={feature.title}>
          <span className="landing-feature-icon"><Icon name={feature.icon} size={22} /></span>
          <div><h2>{t(feature.title)}</h2><p>{t(feature.text)}</p></div>
        </article>)}
      </section>
      <LandingDemo />
    </main>
  </div>;
}
