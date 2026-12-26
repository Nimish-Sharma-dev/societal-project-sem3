import type { CSSProperties } from "react";
import { t } from "../locales";

export type IconName = "dashboard" | "modules" | "saved" | "guide" | "status" | "arrow" | "search" |
  "bookmark" | "lab" | "clock" | "check" | "mic" | "hand" | "screen" | "menu" | "progress" | "about";

const paths: Record<IconName, React.ReactNode> = {
  dashboard: <><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="15" y="3" width="6" height="8" rx="2" /><rect x="3" y="15" width="8" height="6" rx="2" /><rect x="15" y="15" width="6" height="6" rx="2" /></>,
  modules: <><path d="M3 5.5c3.5-1.5 6-1.2 9 1v14c-3-2.2-5.5-2.5-9-1z" /><path d="M21 5.5c-3.5-1.5-6-1.2-9 1v14c3-2.2 5.5-2.5 9-1z" /></>,
  saved: <path d="M6 3.5h12v17l-6-4-6 4z" />,
  guide: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.6 2.6 0 1 1 4.3 2c-1.4 1-1.8 1.6-1.8 3" /><path d="M12 17h.01" /></>,
  status: <><path d="M3 12h4l2.5-6 4 12 3-8 1.5 2H21" /></>,
  progress: <><path d="M4 20h16M7 16v-4m5 4V8m5 8V4" /></>,
  about: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5m0-8h.01" /></>,
  arrow: <><path d="M4 12h15M14 7l5 5-5 5" /></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></>,
  bookmark: <path d="M6 3.5h12v17l-6-4-6 4z" />,
  lab: <><path d="M9 3h6M10 3v7l-6 9a1.5 1.5 0 0 0 1.3 2h13.4a1.5 1.5 0 0 0 1.3-2l-6-9V3" /><path d="M7 15h10" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>,
  check: <path d="m5 12 4.5 4.5L19 7" />,
  mic: <><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6" /></>,
  hand: <><path d="M8 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v5c0 4-2.5 7-6 7h-2c-2 0-3.5-1-5-3l-3-4a1.6 1.6 0 0 1 2.5-2z" /></>,
  screen: <><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M12 17v4M8 21h8" /></>,
  menu: <path d="M3 6h18M3 12h18M3 18h18" />,
};

export function Icon({ name, size = 20, style }: { name: IconName; size?: number; style?: CSSProperties }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={style}>{paths[name]}</svg>;
}

export function LabMark() {
  return <svg aria-hidden="true" viewBox="0 0 40 40" fill="none" className="lab-mark">
    <rect width="40" height="40" rx="12" fill="#2459d3" />
    <path d="M9 10h22M20 10v3m0 0 7 15" stroke="white" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M12 27c4 4 12 5 19 0" stroke="#a9c8ff" strokeWidth="1.7" strokeLinecap="round" strokeDasharray="2 3" />
    <circle cx="20" cy="13" r="2" fill="white" /><circle cx="27" cy="28" r="3.5" fill="white" />
  </svg>;
}

export function PendulumIllustration() {
  return <svg className="pendulum-illustration" viewBox="0 0 360 220" role="img" aria-label={t("dashboard.pendulumDiagram")}>
    <defs>
      <pattern id="diagram-grid" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" fill="none" stroke="#cfddf6" strokeWidth="1" /></pattern>
      <linearGradient id="bob-fill" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#6797fa" /><stop offset="1" stopColor="#2459d3" /></linearGradient>
    </defs>
    <rect width="360" height="220" fill="url(#diagram-grid)" />
    <path d="M96 37h168" stroke="#44618f" strokeWidth="4" strokeLinecap="round" />
    <path d="M100 36l9-10m9 10 9-10m9 10 9-10m9 10 9-10m9 10 9-10m9 10 9-10m9 10 9-10m9 10 9-10m9 10 9-10" stroke="#809ac4" strokeWidth="1.7" />
    <path d="M105 161Q180 217 255 161" fill="none" stroke="#7596ce" strokeWidth="2" strokeDasharray="5 6" />
    <path d="M180 43v142" stroke="#9db4dc" strokeWidth="1.7" strokeDasharray="4 5" />
    <path d="M180 43l69 118" stroke="#315889" strokeWidth="3" strokeLinecap="round" />
    <path d="M180 76a33 33 0 0 0 16-4" fill="none" stroke="#547dce" strokeWidth="2" />
    <circle cx="180" cy="43" r="5" fill="#315889" />
    <circle cx="249" cy="161" r="15" fill="url(#bob-fill)" stroke="#2459d3" strokeWidth="2" />
    <circle cx="244" cy="155" r="4" fill="#b7d1ff" opacity=".8" />
  </svg>;
}
