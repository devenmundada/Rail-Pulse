// Shared building blocks. One visual language everywhere:
// - navy = RailPulse / Indian Railways, yellow nameboards = stations (Hindi + English, like the real boards),
// - signal lamps for lateness: green on time, yellow up to 15 min late, red beyond, blue early.
import { useEffect } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  CalendarClock, Calculator, ChevronLeft, CircleCheck, Clock, LogIn, LogOut, PencilLine, TrainFront, TriangleAlert, X,
} from "lucide-react";
import { useAuth } from "../auth";
import { dayLabel, hhmm } from "../lib";
import { HINDI } from "../stations";

export function Logo({ className = "h-8 w-8" }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="8" fill="#fff" fillOpacity=".12" />
      <path d="M4 19h6l3-8 4 13 3-8h8" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="26" cy="16" r="2.6" fill="#ffd200" />
    </svg>
  );
}

export function Layout({ children, wide = false }) {
  const { user, logout, isOperator } = useAuth();
  const navigate = useNavigate();
  const width = wide ? "max-w-6xl" : "max-w-3xl";
  const nav = ({ isActive }) => `rounded-lg px-2.5 py-1.5 ${isActive ? "bg-white/15 text-white" : "text-white/80 hover:bg-white/10 hover:text-white"}`;
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 bg-rail text-white shadow-[0_1px_0_rgb(0_0_0/0.1)]">
        <div className={`mx-auto flex h-14 items-center justify-between gap-3 px-4 ${width}`}>
          <Link to={isOperator ? "/operator" : "/"} className="flex items-center gap-2.5">
            <Logo />
            <span className="leading-none">
              <span className="block text-[17px] font-bold tracking-tight">RailPulse</span>
              <span className="hidden text-[11px] font-medium text-white/65 sm:block">Live times from the train crew</span>
            </span>
          </Link>
          {user ? (
            <nav className="flex items-center gap-1 text-sm font-medium">
              {isOperator && (
                <>
                  <NavLink to="/operator" className={nav} end>My trains</NavLink>
                  <NavLink to="/" className={(a) => `${nav(a)} hidden sm:block`} end>Passenger view</NavLink>
                </>
              )}
              <span className="ml-1 hidden max-w-52 truncate text-white/70 lg:block" title={user.name}>{user.name.split(" (")[0]}</span>
              <span className="rounded-md bg-board px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-black">{user.role}</span>
              <button onClick={() => { logout(); navigate("/login"); }} aria-label="Log out"
                className="flex h-9 items-center gap-1 rounded-lg px-2 text-white/85 hover:bg-white/10 hover:text-white">
                <LogOut className="h-4 w-4" aria-hidden /><span className="hidden sm:inline">Log out</span>
              </button>
            </nav>
          ) : (
            <Link to="/login" className="flex h-9 items-center gap-1.5 rounded-lg bg-white px-3 text-sm font-semibold text-rail hover:bg-rail-soft">
              <LogIn className="h-4 w-4" aria-hidden /> Crew log in
            </Link>
          )}
        </div>
        <div className="h-1 bg-board" />
      </header>
      <main className={`mx-auto w-full flex-1 px-4 py-5 sm:py-7 ${width}`}>{children}</main>
      <footer className="border-t border-slate-200 bg-white/60">
        <div className={`mx-auto flex flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 ${width}`}>
          <span>All times are Indian Standard Time · updates appear within 5 seconds</span>
          <span className="flex items-center gap-3"><Lamp tone="go" /> on time <Lamp tone="caution" /> up to 15 min late <Lamp tone="stop" /> more than 15 min late</span>
        </div>
      </footer>
    </div>
  );
}

export function BackLink({ to, children }) {
  return (
    <Link to={to} className="-ml-1 inline-flex h-8 items-center gap-0.5 rounded-lg px-1 text-sm font-medium text-rail hover:bg-rail-soft">
      <ChevronLeft className="h-4 w-4" aria-hidden /> {children}
    </Link>
  );
}

export function Eyebrow({ children, className = "" }) {
  return <div className={`text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 ${className}`}>{children}</div>;
}

// ───────────── lateness as a signal lamp ─────────────
export function tone(min) {
  if (min === null || min === undefined) return "none";
  if (min < 0) return "early";
  if (min === 0) return "go";
  return min <= 15 ? "caution" : "stop";
}
const LAMP = { go: "bg-go", caution: "bg-[#e0a000]", stop: "bg-stop", early: "bg-early", none: "bg-slate-300" };
const CHIP = {
  go: "bg-go-soft text-go", caution: "bg-caution-soft text-caution", stop: "bg-stop-soft text-stop",
  early: "bg-early-soft text-early", none: "bg-slate-100 text-slate-600",
};
export const TONE_TEXT = { go: "text-go", caution: "text-caution", stop: "text-stop", early: "text-early", none: "text-ink" };

export function Lamp({ tone: t = "none", className = "" }) {
  return <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${LAMP[t]} ${className}`} aria-hidden />;
}

export function delayText(min) {
  if (min === null || min === undefined) return "";
  if (min === 0) return "On time";
  return min < 0 ? `${-min} min early` : `${min} min late`;
}

export function DelayChip({ min, big = false }) {
  if (min === null || min === undefined) return null;
  const t = tone(min);
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-semibold ${CHIP[t]} ${big ? "px-3 py-1 text-sm" : "px-2 py-0.5 text-xs"}`}>
      <Lamp tone={t} className={big ? "h-2.5 w-2.5" : ""} />{delayText(min)}
    </span>
  );
}

// Headline delay of a train, with the station it applies to ("6 min late · at Agra Cantt").
export function DelayAt({ min, at, big = false }) {
  if (min === null || min === undefined) return null;
  return (
    <span className="inline-flex flex-col items-end">
      <DelayChip min={min} big={big} />
      {at && <span className="mt-1 max-w-32 text-right text-xs leading-tight text-slate-500">at {at}</span>}
    </span>
  );
}

// Likely vs best case. The time shown everywhere is the likely one: how this train really ran on
// past journeys. The best case assumes every spare minute in the timetable is won back. The API
// only sends `best` where it is earlier than the likely time.
export function BestCase({ point, className = "" }) {
  if (!point?.best) return null;
  return (
    <span className={`whitespace-nowrap text-xs text-slate-500 ${className}`}
      title="If the train wins back every spare minute in the timetable">
      best case <span className="tabular font-semibold text-go">{hhmm(point.best)}</span>
    </span>
  );
}

const SOURCES = {
  TIMETABLE: ["Timetable", "bg-slate-100 text-slate-700", CalendarClock],
  SYSTEM: ["Calculated", "bg-rail-soft text-rail", Calculator],
  OPERATOR: ["Crew estimate", "bg-violet-50 text-violet-800", PencilLine],
  ACTUAL: ["Actual", "bg-go-soft text-go", CircleCheck],
};

export function SourceBadge({ point }) {
  if (!point?.source) return null;
  if (point.needs_review)
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-orange-100 px-1.5 py-0.5 text-xs font-semibold text-orange-800">
        <TriangleAlert className="h-3.5 w-3.5" aria-hidden /> Needs review
      </span>
    );
  const [label, cls, Icon] = SOURCES[point.source] || [point.source, "bg-slate-100 text-slate-700", Clock];
  const ShownIcon = point.clock_adjusted ? Clock : Icon;
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-xs font-medium ${point.clock_adjusted ? "bg-slate-100 text-slate-700" : cls}`}>
      <ShownIcon className="h-3.5 w-3.5" aria-hidden /> {point.clock_adjusted ? "No update yet" : label}
    </span>
  );
}

export function Time({ iso, strike = false, display = false, className = "" }) {
  const day = dayLabel(iso);
  return (
    <span className={`${display ? "time" : "tabular"} ${strike ? "text-slate-400 line-through" : ""} ${className}`}>
      {hhmm(iso)}
      {day && <span className="ml-1 font-sans text-xs font-normal tracking-normal text-slate-500">{day}</span>}
    </span>
  );
}

export function Card({ children, className = "", as: Tag = "div", ...rest }) {
  return <Tag className={`rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card ${className}`} {...rest}>{children}</Tag>;
}

// ───────────── railway objects ─────────────
// Station nameboard: yellow, black frame, Hindi above English, station code on the side.
export function Nameboard({ code, name, size = "md", className = "" }) {
  const hi = HINDI[code];
  const big = size === "lg";
  const sm = size === "sm";
  return (
    <div className={`inline-flex items-stretch overflow-hidden rounded-md border-2 border-black bg-board text-black shadow-[0_2px_0_rgb(0_0_0/0.15)] ${className}`}>
      <div className={`min-w-0 text-center ${big ? "px-5 py-2" : sm ? "px-2 py-0.5" : "px-3 py-1"}`}>
        {hi && !sm && <div lang="hi" className={`font-deva font-semibold leading-tight ${big ? "text-lg" : "text-xs"}`}>{hi}</div>}
        <div className={`font-display font-bold uppercase leading-tight tracking-wide ${big ? "text-3xl" : sm ? "text-sm" : "text-lg"}`}>{name}</div>
      </div>
      {code && (
        <div className={`flex items-center border-l-2 border-black bg-black font-display font-bold tracking-wider text-board ${big ? "px-3 text-xl" : sm ? "px-1.5 text-xs" : "px-2 text-sm"}`}>
          {code}
        </div>
      )}
    </div>
  );
}

// Train number the way it's painted on the coach: a plate.
export function TrainPlate({ number, className = "" }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-md bg-rail px-2 py-0.5 font-display text-lg font-bold tracking-wider text-white ${className}`}>
      <TrainFront className="h-4 w-4 text-board" aria-hidden />{number}
    </span>
  );
}

// Every station as a dot on a line: filled where the train has been, the train where it is now.
// `dark` is for use on the navy train header.
export function RouteStrip({ strip, dark = false, className = "" }) {
  if (!strip?.length) return null;
  const hereIdx = strip.findIndex((s) => s.here);
  const nextIdx = strip.findIndex((s) => !s.passed);
  // Train between stations: halfway along the segment before the next station.
  const trainAt = hereIdx >= 0 ? hereIdx : nextIdx > 0 && strip[nextIdx - 1].passed ? nextIdx - 0.5 : null;
  const n = strip.length - 1;
  const pct = (i) => `${(i / n) * 100}%`;
  const doneTo = trainAt ?? (strip.every((s) => s.passed) ? n : 0);
  const c = dark
    ? { base: "bg-white/20", done: "bg-board", dotDone: "border-board bg-board", dot: "border-white/40 bg-rail", train: "bg-board text-rail ring-rail", label: "text-white/60" }
    : { base: "bg-slate-200", done: "bg-rail", dotDone: "border-rail bg-rail", dot: "border-slate-300 bg-white", train: "bg-rail text-white ring-white", label: "text-slate-500" };
  return (
    <div className={className}>
      <div className="relative mx-2 h-6" role="img"
        aria-label={`Route: ${strip.filter((s) => s.passed).length} of ${strip.length} stations done`}>
        <div className={`absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full ${c.base}`} />
        <div className={`absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full ${c.done}`} style={{ width: pct(doneTo) }} />
        {strip.map((s, i) => (
          <span key={s.code} title={s.name}
            className={`absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 ${s.passed ? c.dotDone : c.dot}`}
            style={{ left: pct(i) }} />
        ))}
        {trainAt !== null && (
          <span className={`absolute top-1/2 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full ring-[3px] ${c.train}`}
            style={{ left: pct(trainAt) }}>
            <TrainFront className="h-3.5 w-3.5" aria-hidden />
          </span>
        )}
      </div>
      <div className={`mt-1 flex justify-between font-display text-xs font-semibold tracking-wider ${c.label}`}>
        <span>{strip[0].code}</span><span>{strip[n].code}</span>
      </div>
    </div>
  );
}

export function LiveBadge({ dark = false, className = "" }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${
      dark ? "bg-white/12 text-white ring-1 ring-white/20" : "bg-go-soft text-go"} ${className}`}>
      <span className={`live-dot h-1.5 w-1.5 rounded-full ${dark ? "bg-[#4ade80]" : "bg-go"}`} aria-hidden /> Live
    </span>
  );
}

// Segmented tabs (one row, never wraps on a phone).
export function Tabs({ tabs, value, onChange, className = "" }) {
  return (
    <div role="tablist" className={`inline-flex max-w-full gap-1 overflow-x-auto rounded-xl bg-slate-200/70 p-1 ${className}`}>
      {tabs.map(([k, label, Icon]) => (
        <button key={k} role="tab" aria-selected={value === k} onClick={() => onChange(k)}
          className={`flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-sm font-semibold transition ${
            value === k ? "bg-white text-rail shadow-card" : "text-slate-600 hover:text-ink"}`}>
          {Icon && <Icon className="h-4 w-4" aria-hidden />}{label}
        </button>
      ))}
    </div>
  );
}

// Shown on a run that was archived (demo restarted): read-only, with a way back to today's runs.
export function ArchivedNote({ to, label }) {
  return (
    <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
      <div className="font-semibold">This journey has ended</div>
      <div className="text-sm">
        The demo restarted, so this run was archived. Its full history is kept below.{" "}
        <Link to={to} className="font-semibold underline">{label}</Link>
      </div>
    </div>
  );
}

export function ErrorNote({ error }) {
  if (!error) return null;
  return (
    <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-stop-soft px-3 py-2.5 text-sm text-red-900">
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <span>{error.message || String(error)}</span>
    </div>
  );
}

// Grey placeholder blocks shaped like the content, instead of a "Loading…" line.
export function Skeleton({ rows = 3 }) {
  return (
    <div className="animate-pulse space-y-3" aria-busy="true" aria-label="Loading">
      <div className="h-7 w-2/3 rounded-lg bg-slate-200" />
      {Array.from({ length: rows }).map((_, i) => <div key={i} className="h-24 rounded-2xl bg-slate-200/70" />)}
    </div>
  );
}

export const Spinner = Skeleton;

// Floating message at the bottom (never moves the page under the operator's thumb).
export function Toast({ children, action }) {
  return (
    <div role="status" aria-live="polite" className="fixed inset-x-0 bottom-4 z-40 mx-auto max-w-md px-4 pb-[env(safe-area-inset-bottom)]">
      <div className="sheet-in flex items-center justify-between gap-3 rounded-2xl bg-rail-ink px-4 py-3 font-medium text-white shadow-2xl ring-1 ring-white/10">
        <span className="flex items-center gap-2"><CircleCheck className="h-5 w-5 shrink-0 text-board" aria-hidden />{children}</span>
        {action}
      </div>
    </div>
  );
}

export function Sheet({ open, onClose, title, children }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-rail-ink/50 backdrop-blur-[2px] sm:items-center" onClick={onClose}>
      <div
        className="sheet-in max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2 shadow-2xl sm:rounded-3xl sm:pt-5"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" aria-hidden />
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="text-lg font-bold leading-snug">{title}</h2>
          <button onClick={onClose} className="-mr-2 -mt-1 rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Close">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
