// Small presentational pieces used by both the passenger and operator screens.
import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CalendarClock, Calculator, CircleCheck, Clock, LogIn, LogOut, PencilLine, TrainFront, TriangleAlert, X,
} from "lucide-react";
import { useAuth } from "../auth";
import { dayLabel, hhmm } from "../lib";

export function Layout({ children, wide = false }) {
  const { user, logout, isOperator } = useAuth();
  const navigate = useNavigate();
  const width = wide ? "max-w-6xl" : "max-w-2xl";
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 bg-[#0b3d91] text-white shadow-sm">
        <div className={`mx-auto flex items-center justify-between gap-3 px-4 py-3 ${width}`}>
          <Link to={isOperator ? "/operator" : "/"} className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <TrainFront className="h-5 w-5" aria-hidden /> RailPulse
          </Link>
          {user ? (
            <div className="flex items-center gap-2 text-sm">
              {isOperator && (
                <Link to="/" className="hidden rounded-lg px-2 py-1 hover:bg-white/10 sm:block">Passenger view</Link>
              )}
              <span className="hidden max-w-56 truncate text-white/80 md:block">{user.name}</span>
              <span className="rounded-md bg-white/15 px-2 py-0.5 text-xs font-semibold">{user.role}</span>
              <button onClick={() => { logout(); navigate("/login"); }} aria-label="Log out"
                className="flex items-center gap-1 rounded-lg px-2 py-1.5 hover:bg-white/10">
                <LogOut className="h-4 w-4" aria-hidden /><span className="hidden sm:inline">Log out</span>
              </button>
            </div>
          ) : (
            <Link to="/login" className="flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-sm font-medium hover:bg-white/25">
              <LogIn className="h-4 w-4" aria-hidden /> Log in
            </Link>
          )}
        </div>
      </header>
      <main className={`mx-auto px-4 py-5 ${width}`}>{children}</main>
    </div>
  );
}

export function DelayChip({ min, big = false }) {
  if (min === null || min === undefined) return null;
  let text, cls;
  if (min === 0) [text, cls] = ["On time", "bg-emerald-100 text-emerald-800 ring-emerald-200"];
  else if (min < 0) [text, cls] = [`${-min} min early`, "bg-sky-100 text-sky-800 ring-sky-200"];
  else if (min <= 15) [text, cls] = [`${min} min late`, "bg-amber-100 text-amber-900 ring-amber-200"];
  else [text, cls] = [`${min} min late`, "bg-red-100 text-red-800 ring-red-200"];
  return (
    <span className={`inline-block whitespace-nowrap rounded-full font-semibold ring-1 ring-inset ${cls} ${big ? "px-3 py-1 text-base" : "px-2 py-0.5 text-xs"}`}>
      {text}
    </span>
  );
}

// Headline delay of a train, with the station it applies to ("20 min late · at Jhansi").
export function DelayAt({ min, at, big = false }) {
  if (min === null || min === undefined) return null;
  return (
    <span className="inline-flex flex-col items-center">
      <DelayChip min={min} big={big} />
      {at && <span className="mt-0.5 max-w-28 text-center text-xs leading-tight text-slate-600">at {at}</span>}
    </span>
  );
}

const SOURCES = {
  TIMETABLE: ["Timetable", "bg-slate-100 text-slate-700", CalendarClock],
  SYSTEM: ["Calculated", "bg-blue-50 text-blue-800", Calculator],
  OPERATOR: ["Crew estimate", "bg-violet-100 text-violet-800", PencilLine],
  ACTUAL: ["Actual", "bg-emerald-50 text-emerald-800", CircleCheck],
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
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-xs font-medium ${cls}`}>
      <ShownIcon className="h-3.5 w-3.5" aria-hidden /> {point.clock_adjusted ? "No update yet" : label}
    </span>
  );
}

export function Time({ iso, strike = false, className = "" }) {
  const day = dayLabel(iso);
  return (
    <span className={`tabular ${strike ? "text-slate-400 line-through" : ""} ${className}`}>
      {hhmm(iso)}
      {day && <span className="ml-1 text-xs font-normal text-slate-500">{day}</span>}
    </span>
  );
}

export function Card({ children, className = "" }) {
  return <div className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm ${className}`}>{children}</div>;
}

// Shown on a run that was archived (demo restarted): read-only, with a way back to today's runs.
export function ArchivedNote({ to, label }) {
  return (
    <Card className="mt-4 border-amber-300 bg-amber-50 text-amber-900">
      <div className="font-semibold">This journey has ended</div>
      <div className="text-sm">
        The demo restarted, so this run was archived. Its full history is kept below.{" "}
        <Link to={to} className="font-medium underline">{label}</Link>
      </div>
    </Card>
  );
}

export function ErrorNote({ error }) {
  if (!error) return null;
  return (
    <div role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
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
      {Array.from({ length: rows }).map((_, i) => <div key={i} className="h-20 rounded-2xl bg-slate-200/80" />)}
    </div>
  );
}

export const Spinner = Skeleton;

// Floating message at the bottom (never moves the page under the operator's thumb).
export function Toast({ children, action }) {
  return (
    <div role="status" aria-live="polite" className="fixed inset-x-0 bottom-4 z-40 mx-auto max-w-md px-4">
      <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-900 px-4 py-3 font-medium text-white shadow-xl">
        <span className="flex items-center gap-2"><CircleCheck className="h-5 w-5 shrink-0 text-emerald-400" aria-hidden />{children}</span>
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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Close">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
