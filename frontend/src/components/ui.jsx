// Small presentational pieces used by both the passenger and operator screens.
import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import { dayLabel, hhmm } from "../lib";

export function Layout({ children, wide = false }) {
  const { user, logout, isOperator } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="min-h-screen">
      <header className="bg-[#0b3d91] text-white">
        <div className={`mx-auto flex items-center justify-between px-4 py-3 ${wide ? "max-w-5xl" : "max-w-2xl"}`}>
          <Link to={isOperator ? "/operator" : "/"} className="flex items-center gap-2 text-lg font-bold">
            <span aria-hidden>🚆</span> RailPulse
          </Link>
          {user && (
            <div className="flex items-center gap-3 text-sm">
              {isOperator && (
                <Link to="/" className="hidden rounded px-2 py-1 hover:bg-white/10 sm:block">Passenger view</Link>
              )}
              <span className="hidden text-white/80 sm:block">{user.name}</span>
              <span className="rounded bg-white/15 px-2 py-0.5 text-xs font-semibold">{user.role}</span>
              <button
                onClick={() => { logout(); navigate("/login"); }}
                className="rounded px-2 py-1 hover:bg-white/10"
              >
                Log out
              </button>
            </div>
          )}
        </div>
      </header>
      <main className={`mx-auto px-4 py-5 ${wide ? "max-w-5xl" : "max-w-2xl"}`}>{children}</main>
    </div>
  );
}

export function DelayChip({ min, big = false }) {
  if (min === null || min === undefined) return null;
  let text, cls;
  if (min === 0) [text, cls] = ["On time", "bg-emerald-100 text-emerald-800"];
  else if (min < 0) [text, cls] = [`${-min} min early`, "bg-sky-100 text-sky-800"];
  else if (min <= 15) [text, cls] = [`${min} min late`, "bg-amber-100 text-amber-900"];
  else [text, cls] = [`${min} min late`, "bg-red-100 text-red-800"];
  return (
    <span className={`inline-block whitespace-nowrap rounded-full font-semibold ${cls} ${big ? "px-3 py-1 text-base" : "px-2 py-0.5 text-xs"}`}>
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
      {at && <span className="mt-0.5 text-[11px] text-slate-500">at {at}</span>}
    </span>
  );
}

const SOURCES = {
  TIMETABLE: ["Timetable", "bg-slate-100 text-slate-600", "📅"],
  SYSTEM: ["Estimated", "bg-blue-50 text-blue-700", "🧮"],
  OPERATOR: ["Crew estimate", "bg-violet-100 text-violet-800", "✏️"],
  ACTUAL: ["Actual", "bg-emerald-50 text-emerald-700", "✅"],
};

export function SourceBadge({ point }) {
  if (!point?.source) return null;
  if (point.needs_review)
    return <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[11px] font-semibold text-orange-800">⚠️ Needs review</span>;
  const [label, cls, icon] = SOURCES[point.source] || [point.source, "bg-slate-100", ""];
  return (
    <span className={`whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-medium ${cls}`}>
      {icon} {point.clock_adjusted ? "No update yet" : label}
    </span>
  );
}

export function Time({ iso, strike = false, className = "" }) {
  const day = dayLabel(iso);
  return (
    <span className={`tabular ${strike ? "text-slate-400 line-through" : ""} ${className}`}>
      {hhmm(iso)}
      {day && <span className="ml-1 text-[11px] font-normal text-slate-500">{day}</span>}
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
  return <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error.message || String(error)}</div>;
}

export function Spinner({ text = "Loading…" }) {
  return <div className="py-10 text-center text-slate-500">{text}</div>;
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
          <button onClick={onClose} className="rounded-full px-3 py-1 text-xl text-slate-500 hover:bg-slate-100" aria-label="Close">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}
